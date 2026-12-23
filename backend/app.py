from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
import uuid
import hashlib
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from typing import Literal

from PIL import Image
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from authentication.auth import get_current_user
from authentication.database import get_db
from authentication.models import User
from authentication.router import router as auth_router
from demo_database import get_demo_db
from environmental_impact import calculate_impact
from listing_models import Listing
from listings import router as listings_router
from marketplace import router as marketplace_router, store_marketplace_details
from places import router as places_router

app = FastAPI()

app.include_router(auth_router)
app.include_router(listings_router)
app.include_router(marketplace_router)
app.include_router(places_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BACKEND_DIR = Path(__file__).resolve().parent
MODEL_DIR = BACKEND_DIR / "models"
UPLOAD_DIR = BACKEND_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
REQUIRED_MODELS = (
    "best_model.pt",
    "best_model_finetuned.pth",
    "stain_model_v3_best.pt",
)

@app.post("/classify")
async def classify_garment(
    front: UploadFile = File(...),
    back: UploadFile = File(...)
):
    missing_models = [name for name in REQUIRED_MODELS if not (MODEL_DIR / name).is_file()]
    if missing_models:
        raise HTTPException(
            status_code=503,
            detail={
                "message": "Classification unavailable because model weights are missing.",
                "missing_models": missing_models,
            },
        )

    from inference.classify import predict as predict_usage
    from inference.classify_type import predict as predict_type
    from inference.color_extract import get_dominant_color
    from inference.classify_stain import predict_stain

    front_path = UPLOAD_DIR / f"{uuid.uuid4()}_front.jpg"
    back_path = UPLOAD_DIR / f"{uuid.uuid4()}_back.jpg"

    try:
        with open(front_path, "wb") as f:
            shutil.copyfileobj(front.file, f)
        with open(back_path, "wb") as f:
            shutil.copyfileobj(back.file, f)

        usage_result = predict_usage(str(front_path), str(back_path))
        type_result = predict_type(str(front_path))
        color = get_dominant_color(str(front_path))
        stain_result = predict_stain(str(front_path))

        return {
            "prediction": usage_result["prediction"],
            "confidence": usage_result["confidence"],
            "garment_type": type_result["prediction"],
            "type_confidence": type_result["confidence"],
            "color": color,
            "stain_level": stain_result["stain_level"],
            "stain_label": stain_result["stain_label"],
            "stain_confidence": stain_result["stain_confidence"],
            "environmental_impact": calculate_impact(type_result["prediction"])
        }
    finally:
        for path in (front_path, back_path):
            if path.exists():
                os.remove(path)


@app.post("/listings/upload")
async def upload_listing(
    front: UploadFile = File(...),
    back: UploadFile = File(...),
    name: str = Form("", max_length=120),
    listing_type: Literal["Sell", "Donate", "Exchange"] = Form("Sell"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await save_uploaded_listing(front, back, name, listing_type, db, user_id=current_user.id)


@app.post("/demo/listings/upload")
async def upload_demo_listing(
    front: UploadFile = File(...),
    back: UploadFile = File(...),
    session_id: uuid.UUID = Form(...),
    name: str = Form("", max_length=120),
    listing_type: Literal["Sell", "Donate", "Exchange"] = Form("Sell"),
    db: Session = Depends(get_demo_db),
):
    return await save_uploaded_listing(front, back, name, listing_type, db, demo_session_id=str(session_id))


@app.post("/demo/session")
def create_demo_listing_session():
    return {"session_id": str(uuid.uuid4())}


def marketplace_form(
    name: str = Form(..., min_length=1, max_length=120),
    category: str = Form(..., min_length=1, max_length=80),
    size: str = Form(..., min_length=1, max_length=40),
    condition: str = Form(..., min_length=1, max_length=40),
    description: str = Form(..., min_length=1, max_length=4000),
    price: Decimal = Form(..., gt=0, max_digits=12, decimal_places=2),
):
    values = {"name": name, "category": category, "size": size, "condition": condition, "description": description}
    values = {key: value.strip() for key, value in values.items()}
    if not all(values.values()):
        raise HTTPException(status_code=422, detail="Complete all listing fields.")
    return {**values, "price": price}


@app.post("/marketplace/publish")
async def publish_listing(
    front: UploadFile = File(...), back: UploadFile = File(...),
    details: dict = Depends(marketplace_form),
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return await save_uploaded_listing(front, back, details["name"], "Sell", db,
                                       user_id=current_user.id, market_details=details, seller_name=current_user.name)


@app.post("/demo/marketplace/publish")
async def publish_demo_listing(
    front: UploadFile = File(...), back: UploadFile = File(...),
    session_id: uuid.UUID = Form(...), seller_name: str = Form("EcoThread seller", max_length=100),
    details: dict = Depends(marketplace_form), db: Session = Depends(get_demo_db),
):
    return await save_uploaded_listing(front, back, details["name"], "Sell", db,
                                       demo_session_id=str(session_id), market_details=details, seller_name=seller_name)


async def save_uploaded_listing(front, back, name, listing_type, db, user_id=None, demo_session_id=None,
                                market_details=None, seller_name=""):
    image_data = await front.read()
    await front.seek(0)
    digest = hashlib.sha256(image_data).hexdigest()

    def existing_listing():
        return db.query(Listing).filter(
            Listing.user_id == user_id, Listing.demo_session_id == demo_session_id, Listing.image_digest == digest
        ).first()

    existing = existing_listing()
    if existing:
        if market_details:
            store_marketplace_details(existing, market_details, db, seller_name)
            db.commit()
        return {**existing.classification, "listing_id": existing.id, "already_saved": True}

    # Reuse the existing classifier and its environmental calculation.
    result = await classify_garment(front, back)
    with Image.open(BytesIO(image_data)) as image:
        media_type = Image.MIME.get(image.format, "application/octet-stream")
    category = result["garment_type"]
    display_name = name.strip() or category.replace("_", " ").title()
    item = Listing(
        user_id=user_id, demo_session_id=demo_session_id, name=display_name, garment_type=category,
        listing_type=listing_type, status="active", image_digest=digest,
        image_data=image_data, image_media_type=media_type, classification=result,
    )
    db.add(item)
    try:
        if market_details:
            db.flush()
            store_marketplace_details(item, market_details, db, seller_name)
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = existing_listing()
        if existing is None:
            raise
        if market_details:
            store_marketplace_details(existing, market_details, db, seller_name)
            db.commit()
        return {**existing.classification, "listing_id": existing.id, "already_saved": True}
    db.refresh(item)
    return {**result, "listing_id": item.id, "already_saved": False}


@app.get("/")
def health_check():
    return {"status": "backend running"}
