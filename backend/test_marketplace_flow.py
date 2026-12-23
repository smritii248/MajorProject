"""Exercise marketplace persistence with an isolated database and classifier stub."""
from decimal import Decimal
from unittest import TestCase, main
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import publish_demo_listing, upload_demo_listing
from authentication.models import Base
from listings import demo_listing_report, demo_listings, demo_mark_sold
from marketplace import (SellerContact, browse_demo_marketplace, get_demo_profile,
                         put_demo_profile)
from test_listing_flow import complete_in_memory, make_test_image, upload_file


class MarketplaceFlowTest(TestCase):
    def test_publish_saved_report_and_new_image(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(engine)
        session_id = uuid4()
        report = {"garment_type": "skirt", "color": "Blue", "environmental_impact": {"co2_saved_kg": 0.4}}
        details = {"name": "Blue skirt", "category": "Skirt", "size": "M", "condition": "Good",
                   "description": "Cotton skirt", "price": Decimal("450.00")}

        def with_images(image, call):
            front, back = upload_file(image), upload_file(image)
            try:
                return complete_in_memory(call(front, back))
            finally:
                front.file.close()
                back.file.close()

        try:
            with sessionmaker(bind=engine)() as db, patch("app.classify_garment", new_callable=AsyncMock, return_value=report) as classify:
                self.assertEqual(browse_demo_marketplace(db)["listings"], [])
                put_demo_profile(SellerContact(display_name="Seller", location="Kathmandu", phone="12345"), session_id, db)
                self.assertEqual(get_demo_profile(session_id, db)["location"], "Kathmandu")
                image = make_test_image("blue")
                saved = with_images(image, lambda f, b: upload_demo_listing(f, b, session_id, "Original", "Sell", db))
                published = with_images(image, lambda f, b: publish_demo_listing(f, b, session_id, "Seller", details, db))
                self.assertEqual(saved["listing_id"], published["listing_id"])
                self.assertEqual(classify.await_count, 1)
                self.assertEqual(demo_listing_report(saved["listing_id"], session_id, db)["report"], report)
                market = browse_demo_marketplace(db)["listings"]
                self.assertEqual(len(market), 1)
                self.assertEqual(market[0]["seller"]["phone"], "12345")
                self.assertEqual(market[0]["price"], "450.00")
                self.assertEqual(market[0]["report"], report)
                self.assertEqual(demo_listings(session_id, db)["listings"][0]["marketplace"]["size"], "M")

                second = with_images(make_test_image("red"), lambda f, b: publish_demo_listing(
                    f, b, session_id, "Seller", {**details, "name": "Second skirt"}, db))
                self.assertEqual(classify.await_count, 2)
                self.assertEqual(len(browse_demo_marketplace(db)["listings"]), 2)
                demo_mark_sold(second["listing_id"], session_id, db)
                self.assertEqual(len(browse_demo_marketplace(db)["listings"]), 1)

                other_session = uuid4()
                other = with_images(make_test_image("green"), lambda f, b: publish_demo_listing(
                    f, b, other_session, "Other seller", {**details, "name": "Green skirt"}, db))
                shared_ids = {item["id"] for item in browse_demo_marketplace(db)["listings"]}
                own_ids = {item["id"] for item in demo_listings(session_id, db)["listings"]}
                self.assertEqual(shared_ids - own_ids, {other["listing_id"]})
        finally:
            engine.dispose()


if __name__ == "__main__":
    main()
