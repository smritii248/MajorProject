import base64
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.orm import joinedload, load_only

from authentication.auth import get_current_user
from authentication.database import get_db
from authentication.models import User
from demo_database import get_demo_db
from listing_models import Listing
from marketplace_models import MarketplaceDetails

router = APIRouter()


def listing_response(item: Listing) -> dict:
    encoded = base64.b64encode(item.image_data).decode("ascii")
    classification = item.classification or {}
    details = item.marketplace_details
    return {
        "id": item.id,
        "name": item.name,
        "garment_type": item.garment_type,
        "listing_type": item.listing_type,
        "status": item.status,
        "image_url": f"data:{item.image_media_type};base64,{encoded}",
        "environmental_impact": classification.get("environmental_impact"),
        "marketplace": ({"category": details.category, "size": details.size, "condition": details.condition,
                         "description": details.description, "price": str(details.price)} if details else None),
        "created_at": item.created_at,
    }


def impact_totals(items: list[Listing]) -> dict:
    impacts = [(item.classification or {}).get("environmental_impact") or {} for item in items]
    return {
        "potential_co2_kg": round(sum(i.get("co2_saved_kg") or 0 for i in impacts), 3),
        "potential_water_l": round(sum(i.get("water_saved_l") or 0 for i in impacts), 1),
        "potential_waste_kg": round(sum(i.get("waste_diverted_kg") or 0 for i in impacts), 3),
        "potential_reuse_items": len(items),
    }


def listings_for_query(query):
    items = query.options(joinedload(Listing.marketplace_details)).order_by(Listing.id.desc()).all()
    return {"listings": [listing_response(item) for item in items], "impact_totals": impact_totals(items)}


@router.get("/my-listings")
def my_listings(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return listings_for_query(db.query(Listing).filter(Listing.user_id == current_user.id))


@router.get("/demo/my-listings")
def demo_listings(session_id: UUID, db: Session = Depends(get_demo_db)):
    return listings_for_query(db.query(Listing).filter(Listing.demo_session_id == str(session_id)))


def saved_report_response(item):
    if item is None:
        raise HTTPException(status_code=404, detail="Listing not found")
    listing = listing_response(item)
    return {"id": item.id, "image_url": listing["image_url"], "report": item.classification or None}


@router.get("/listings/{listing_id}/report")
def listing_report(listing_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(Listing).filter(Listing.id == listing_id, Listing.user_id == current_user.id).first()
    return saved_report_response(item)


@router.get("/demo/listings/{listing_id}/report")
def demo_listing_report(listing_id: int, session_id: UUID, db: Session = Depends(get_demo_db)):
    item = db.query(Listing).filter(Listing.id == listing_id, Listing.demo_session_id == str(session_id)).first()
    return saved_report_response(item)


@router.get("/my-impact")
def my_impact(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Listing).options(load_only(Listing.classification)).filter(Listing.user_id == current_user.id).all()
    return impact_totals(items)


@router.get("/demo/my-impact")
def demo_impact(session_id: UUID, db: Session = Depends(get_demo_db)):
    items = db.query(Listing).options(load_only(Listing.classification)).filter(Listing.demo_session_id == str(session_id)).all()
    return impact_totals(items)


@router.patch("/listings/{listing_id}/mark-sold")
def mark_sold(listing_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(Listing).filter(Listing.id == listing_id, Listing.user_id == current_user.id).first()
    return mark_listing_sold(item, db)


@router.patch("/demo/listings/{listing_id}/mark-sold")
def demo_mark_sold(listing_id: int, session_id: UUID, db: Session = Depends(get_demo_db)):
    item = db.query(Listing).filter(Listing.id == listing_id, Listing.demo_session_id == str(session_id)).first()
    return mark_listing_sold(item, db)


def mark_listing_sold(item, db):
    if item is None:
        raise HTTPException(status_code=404, detail="Listing not found")
    if item.listing_type != "Sell":
        raise HTTPException(status_code=409, detail="Only sale listings can be marked sold")
    item.status = "sold"
    db.commit()
    return {"id": item.id, "status": item.status}
