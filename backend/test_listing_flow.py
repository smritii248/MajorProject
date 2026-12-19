"""Exercise listing persistence and the real classifier on isolated test images.

Calls route handlers directly so the test also works where local socket creation
is unavailable. The SQLite database exists only in memory.
"""
from io import BytesIO
from tempfile import SpooledTemporaryFile
import unittest
from uuid import uuid4

from fastapi import UploadFile
from PIL import Image, ImageDraw
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import upload_demo_listing
from authentication.models import Base
from environmental_impact import calculate_impact
from listings import demo_impact, demo_listings


def make_test_image(color):
    image = Image.new("RGB", (384, 384), "white")
    ImageDraw.Draw(image).rectangle((90, 60, 294, 330), fill=color)
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def upload_file(data):
    file = SpooledTemporaryFile(max_size=len(data) + 1)
    file.write(data)
    file.seek(0)
    return UploadFile(file=file, filename="test.png")


def complete_in_memory(coroutine):
    # In-memory UploadFile operations complete without scheduling disk work.
    try:
        coroutine.send(None)
    except StopIteration as result:
        return result.value
    raise AssertionError("Unexpected asynchronous suspension")


class ListingFlowTest(unittest.TestCase):
    def test_zero_one_multiple_and_repeat_upload(self):
        import torch
        torch.set_num_threads(2)
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(engine)
        session_id = uuid4()
        try:
            with sessionmaker(bind=engine)() as db:
                def listings():
                    return demo_listings(session_id, db)

                def upload(image, name, kind):
                    front, back = upload_file(image), upload_file(image)
                    try:
                        return complete_in_memory(upload_demo_listing(front, back, session_id, name, kind, db))
                    finally:
                        front.file.close()
                        back.file.close()

                empty = listings()
                self.assertEqual(empty["listings"], [])
                self.assertEqual(empty["impact_totals"]["potential_reuse_items"], 0)
                self.assertEqual(empty["impact_totals"]["potential_co2_kg"], 0)
                self.assertEqual(empty["impact_totals"]["potential_water_l"], 0)

                first_image = make_test_image("blue")
                first = upload(first_image, "Blue garment", "Sell")
                one = listings()
                self.assertEqual(len(one["listings"]), 1)
                self.assertEqual(one["listings"][0]["name"], "Blue garment")
                self.assertTrue(one["listings"][0]["image_url"].startswith("data:image/png;base64,"))
                self.assertEqual(one["impact_totals"]["potential_co2_kg"], first["environmental_impact"]["co2_saved_kg"])

                second = upload(make_test_image("red"), "Red garment", "Donate")
                repeat = upload(first_image, "Duplicate", "Exchange")
                self.assertTrue(repeat["already_saved"])
                self.assertEqual(repeat["listing_id"], first["listing_id"])
                many = listings()
                self.assertEqual(len(many["listings"]), 2)
                self.assertEqual(many["impact_totals"]["potential_reuse_items"], 2)
                expected = round(first["environmental_impact"]["water_saved_l"] + second["environmental_impact"]["water_saved_l"], 1)
                self.assertEqual(many["impact_totals"]["potential_water_l"], expected)
                self.assertEqual(first["environmental_impact"], calculate_impact(first["garment_type"]))
                self.assertEqual(demo_impact(session_id, db), many["impact_totals"])
        finally:
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
