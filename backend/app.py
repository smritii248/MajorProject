from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import shutil
import os
import uuid

from dotenv import load_dotenv
load_dotenv()
from inference.classify import predict as predict_usage
from inference.classify_type import predict as predict_type
from inference.color_extract import get_dominant_color
from inference.classify_stain import predict_stain
from authentication.router import router as auth_router

app = FastAPI()

from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from market import market, me_router, upload_router

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
app.include_router(market)
app.include_router(me_router)
app.include_router(upload_router)

app.include_router(auth_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@app.post("/classify")
async def classify_garment(
    front: UploadFile = File(...),
    back: UploadFile = File(...)
):
    front_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4()}_front.jpg")
    back_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4()}_back.jpg")

    with open(front_path, "wb") as f:
        shutil.copyfileobj(front.file, f)
    with open(back_path, "wb") as f:
        shutil.copyfileobj(back.file, f)

    usage_result = predict_usage(front_path, back_path)
    type_result = predict_type(front_path)
    color = get_dominant_color(front_path)
    stain_result = predict_stain(front_path)

    os.remove(front_path)
    os.remove(back_path)

    return {
        "prediction": usage_result["prediction"],
        "confidence": usage_result["confidence"],
        "garment_type": type_result["prediction"],
        "type_confidence": type_result["confidence"],
        "color": color,
        "stain_level": stain_result["stain_level"],
        "stain_label": stain_result["stain_label"],
        "stain_confidence": stain_result["stain_confidence"]
    }

@app.get("/")
def health_check():
    return {"status": "backend running"}