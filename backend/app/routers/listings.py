from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Listing, User


router = APIRouter(
    tags=["Listings"]
)


@router.get("/my-listings")
def get_my_listings(
    user_id: int,
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    listings = (
        db.query(Listing)
        .filter(Listing.user_id == user_id)
        .all()
    )

    return listings


@router.patch("/listings/{listing_id}/mark-sold")
def mark_listing_sold(
    listing_id: int,
    db: Session = Depends(get_db)
):
    listing = (
        db.query(Listing)
        .filter(Listing.id == listing_id)
        .first()
    )

    if not listing:
        raise HTTPException(
            status_code=404,
            detail="Listing not found"
        )

    listing.status = "sold"

    db.commit()
    db.refresh(listing)

    return listing