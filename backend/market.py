import os, uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Request
from sqlalchemy.orm import Session
from authentication.database import get_db            # adjust to your path
from authentication.auth import get_current_user      # adjust to your path
from authentication.models import Listing, Category, Scan, User

market = APIRouter(prefix="/listings", tags=["market"])
me_router = APIRouter(tags=["user"])

GRADES_FOR_SALE = ("Reusable", "Repairable")   # better: import from your grading module

def require_admin(user=Depends(get_current_user)):
    if not user.is_admin:
        raise HTTPException(403, "Admin only")
    return user

def to_dict(l: Listing):
    return {"id": l.id, "title": l.title, "category": l.category, "size": l.size,
            "condition": l.condition, "listing_type": l.listing_type,
            "price_npr": l.price_npr, "description": l.description,
            "phone": l.phone, "area": l.area, "image_url": l.image_url,
            "ai_verified": l.scan_id is not None, "created_at": l.created_at}

@market.get("/meta")
def meta(db: Session = Depends(get_db)):
    cats = [c.name for c in db.query(Category).filter(Category.active).order_by(Category.name)]
    return {"categories": cats,
            "types": [{"value": "sell", "label": "For sale"},
                      {"value": "donate", "label": "Free"}],
            "conditions": list(GRADES_FOR_SALE)}

@market.get("")
def browse(q: str = "", category: str = "", listing_type: str = "",
           db: Session = Depends(get_db)):
    query = db.query(Listing).filter(Listing.status == "active")
    if q:            query = query.filter(Listing.title.ilike(f"%{q}%"))
    if category:     query = query.filter(Listing.category == category)
    if listing_type: query = query.filter(Listing.listing_type == listing_type)
    return [to_dict(l) for l in query.order_by(Listing.created_at.desc()).limit(50)]

@market.post("")
def create(data: dict, db: Session = Depends(get_db), user=Depends(get_current_user)):
    if data.get("category") not in {c.name for c in db.query(Category)}:
        raise HTTPException(422, "Unknown category")
    if data.get("condition") not in GRADES_FOR_SALE:
        raise HTTPException(422, "Invalid condition")

    scan_id = data.get("scan_id")
    if scan_id:                                   # badge only for the seller's own scan
        scan = db.get(Scan, scan_id)
        if not scan or scan.user_id != user.id:
            scan_id = None

    allowed = {"title", "category", "size", "condition", "listing_type",
               "price_npr", "description", "phone", "area", "image_url"}
    fields = {k: v for k, v in data.items() if k in allowed}
    if fields.get("listing_type") == "donate":
        fields["price_npr"] = 0
    item = Listing(seller_id=user.id, scan_id=scan_id, **fields)
    db.add(item); db.commit(); db.refresh(item)
    return to_dict(item)

@market.patch("/{listing_id}/sold")
def mark_sold(listing_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    l = db.get(Listing, listing_id)
    if not l or l.seller_id != user.id:
        raise HTTPException(404, "Listing not found")
    l.status = "sold"; db.commit()
    return {"ok": True}

@market.post("/categories")
def add_category(data: dict, db: Session = Depends(get_db), admin=Depends(require_admin)):
    db.add(Category(name=data["name"].strip())); db.commit()
    return {"ok": True}

# ---- user contact details ----
@me_router.get("/me")
def me(user=Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "phone": user.phone, "area": user.area}

@me_router.patch("/me")
def update_me(data: dict, db: Session = Depends(get_db), user=Depends(get_current_user)):
    u = db.get(User, user.id)
    if "phone" in data: u.phone = data["phone"]
    if "area" in data:  u.area = data["area"]
    db.commit()
    return {"phone": u.phone, "area": u.area}

# ---- image upload ----
os.makedirs("uploads", exist_ok=True)
upload_router = APIRouter(tags=["upload"])

@upload_router.post("/upload-image")
async def upload_image(request: Request, file: UploadFile = File(...),
                       user=Depends(get_current_user)):
    if file.content_type not in {"image/jpeg", "image/png"}:
        raise HTTPException(415, "JPEG or PNG only")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "Max 5 MB")
    name = f"{uuid.uuid4().hex}.{'png' if file.content_type == 'image/png' else 'jpg'}"
    with open(f"uploads/{name}", "wb") as f:
        f.write(data)
    return {"url": f"{request.base_url}uploads/{name}"}