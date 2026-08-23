from fastapi import FastAPI, File, UploadFile

from fastapi.middleware.cors import CORSMiddleware

import shutil
import os
import uuid

<<<<<<< HEAD
from inference.classify import predict as predict_usage

from inference.classify_type import predict as predict_type

from inference.color_extract import get_dominant_color
=======
from backend.inference.classify import predict as predict_usage
from backend.inference.classify_type import predict as predict_type
from backend.inference.color_extract import get_dominant_color
from backend.authentication.router import router as auth_router
>>>>>>> origin/merged

from inference.classify_stain import predict_stain


app = FastAPI()
app.include_router(auth_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


UPLOAD_DIR = "uploads"

os.makedirs(
    UPLOAD_DIR,
    exist_ok=True
)


@app.post("/classify")
async def classify_garment(
    front: UploadFile = File(...),
    back: UploadFile = File(...)
):

    front_path = os.path.join(
        UPLOAD_DIR,
        f"{uuid.uuid4()}_front.jpg"
    )

    back_path = os.path.join(
        UPLOAD_DIR,
        f"{uuid.uuid4()}_back.jpg"
    )


    with open(
        front_path,
        "wb"
    ) as f:

        shutil.copyfileobj(
            front.file,
            f
        )


    with open(
        back_path,
        "wb"
    ) as f:

        shutil.copyfileobj(
            back.file,
            f
        )


    # ==========================================
    # EXISTING MODEL
    # ==========================================

    usage_result = predict_usage(
        front_path,
        back_path
    )


    # ==========================================
    # CLOTHING TYPE
    # ==========================================

    type_result = predict_type(
        front_path
    )


    # ==========================================
    # COLOR
    # ==========================================

    color = get_dominant_color(
        front_path
    )


    # ==========================================
    # NEW STAIN MODEL
    # ==========================================

    stain_result = predict_stain(
        front_path
    )


    # ==========================================
    # DELETE TEMPORARY FILES
    # ==========================================

    os.remove(
        front_path
    )

    os.remove(
        back_path
    )


    # ==========================================
    # FINAL RESPONSE
    # ==========================================

    return {

        # Existing model
        "prediction":
            usage_result["prediction"],

        "confidence":
            usage_result["confidence"],


        # Clothing type
        "garment_type":
            type_result["prediction"],

        "type_confidence":
            type_result["confidence"],


        # Color
        "color":
            color,


        # NEW stain model
        "stain_level":
            stain_result["stain_level"],

        "stain_label":
            stain_result["stain_label"],

        "stain_confidence":
            stain_result["stain_confidence"]
    }


@app.get("/")
def health_check():

    return {
        "status":
            "backend running"
    }