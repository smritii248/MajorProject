from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
import uuid
from pathlib import Path

from authentication.router import router as auth_router
from environmental_impact import calculate_impact

app = FastAPI()

app.include_router(auth_router)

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


@app.get("/")
def health_check():
    return {"status": "backend running"}
