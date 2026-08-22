from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import shutil, os, uuid

from backend.inference.classify import predict as predict_usage
from backend.inference.classify_type import predict as predict_type
from backend.inference.color_extract import get_dominant_color
from backend.authentication.router import router as auth_router

app = FastAPI()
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
async def classify_garment(front: UploadFile = File(...), back: UploadFile = File(...)):
    front_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4()}_front.jpg")
    back_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4()}_back.jpg")

    with open(front_path, "wb") as f:
        shutil.copyfileobj(front.file, f)
    with open(back_path, "wb") as f:
        shutil.copyfileobj(back.file, f)

    usage_result = predict_usage(front_path, back_path)
    type_result = predict_type(front_path)
    color = get_dominant_color(front_path)

    os.remove(front_path)
    os.remove(back_path)

    return {
        "prediction": usage_result["prediction"],
        "confidence": usage_result["confidence"],
        "garment_type": type_result["prediction"],
        "type_confidence": type_result["confidence"],
        "color": color,
    }

@app.get("/")
def health_check():
    return {"status": "backend running"}