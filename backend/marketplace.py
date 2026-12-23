from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from authentication.auth import get_current_user
from authentication.database import get_db
from authentication.models import User
from demo_database import get_demo_db
from listing_models import Listing
from marketplace_models import MarketplaceDetails, SellerProfile

router = APIRouter()


class SellerContact(BaseModel):
    display_name: str = Field(default="", max_length=100)
    location: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)


def seller_profile(db, user_id=None, demo_session_id=None):
    return db.query(SellerProfile).filter(
        SellerProfile.user_id == user_id, SellerProfile.demo_session_id == demo_session_id
    ).first()


def contact_response(profile, name=""):
    return {
        "display_name": profile.display_name if profile else name,
        "location": profile.location if profile else "",
        "phone": profile.phone if profile else "",
    }


def save_contact(data, db, user_id=None, demo_session_id=None, name=""):
    profile = seller_profile(db, user_id, demo_session_id)
    if profile is None:
        profile = SellerProfile(user_id=user_id, demo_session_id=demo_session_id)
        db.add(profile)
    profile.display_name = name or data.display_name.strip()
    profile.location = data.location.strip()
    profile.phone = data.phone.strip()
    db.commit()
    return contact_response(profile)


@router.get("/marketplace/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return contact_response(seller_profile(db, user_id=current_user.id), current_user.name)


@router.put("/marketplace/profile")
def put_profile(data: SellerContact, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return save_contact(data, db, user_id=current_user.id, name=current_user.name)


@router.get("/demo/marketplace/profile")
def get_demo_profile(session_id: UUID, db: Session = Depends(get_demo_db)):
    return contact_response(seller_profile(db, demo_session_id=str(session_id)))


@router.put("/demo/marketplace/profile")
def put_demo_profile(data: SellerContact, session_id: UUID, db: Session = Depends(get_demo_db)):
    return save_contact(data, db, demo_session_id=str(session_id))


def store_marketplace_details(item, details, db, seller_name):
    entry = db.get(MarketplaceDetails, item.id)
    if entry is None:
        entry = MarketplaceDetails(listing_id=item.id)
        db.add(entry)
    for field in ("category", "size", "condition", "description", "price"):
        setattr(entry, field, details[field])
    item.name = details["name"]
    item.listing_type = "Sell"
    item.status = "active"
    profile = seller_profile(db, item.user_id, item.demo_session_id)
    if profile is None:
        db.add(SellerProfile(user_id=item.user_id, demo_session_id=item.demo_session_id,
                             display_name=seller_name, location="", phone=""))
    elif not profile.display_name:
        profile.display_name = seller_name


def marketplace_response(db):
    import base64

    rows = (db.query(Listing, MarketplaceDetails)
            .join(MarketplaceDetails, MarketplaceDetails.listing_id == Listing.id)
            .filter(Listing.listing_type == "Sell", Listing.status == "active")
            .order_by(MarketplaceDetails.published_at.desc()).all())
    profiles = {}
    results = []
    for item, details in rows:
        key = (item.user_id, item.demo_session_id)
        if key not in profiles:
            profiles[key] = seller_profile(db, *key)
        encoded = base64.b64encode(item.image_data).decode("ascii")
        results.append({
            "id": item.id, "name": item.name, "category": details.category,
            "size": details.size, "condition": details.condition, "description": details.description,
            "price": str(details.price), "status": item.status,
            "image_url": f"data:{item.image_media_type};base64,{encoded}",
            "report": item.classification, "seller": contact_response(profiles[key], "EcoThread seller"),
        })
    return {"listings": results}


@router.get("/marketplace")
def browse_marketplace(db: Session = Depends(get_db)):
    return marketplace_response(db)


@router.get("/demo/marketplace")
def browse_demo_marketplace(db: Session = Depends(get_demo_db)):
    return marketplace_response(db)
