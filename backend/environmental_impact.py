"""Potential reuse benefits under a documented cotton reference scenario.

This is a gross avoided-production estimate, conditional on reuse. It does not
measure an uploaded garment or establish that reuse has occurred.
"""
import math
import os


SOURCES = {
    "wrap": "https://www.readkong.com/page/valuing-our-clothes-the-cost-of-uk-fashion-1496946",
    "displacement": "https://ckh.wrap.org.uk/clothingKnowledgeHub/detail/147",
    "mass": "https://cf-assets-tup.thredup.com/about/pwa/LCAReport-ResaleTextiles-ThredUP-101022.pdf",
    "cotton": "https://resource.cottoninc.com/LCA/2016-LCA-Full-Report-Update.pdf",
}

# Green Story, Comparative LCA of Resale vs Linear Clothing Systems (2022),
# Table 1, kg per representative garment. These are category proxies, not
# measurements of the uploaded item. Classifier labels map to the nearest group.
# The second field selects a hypothetical cotton fabric construction.
CATEGORIES = {
    "long_sleeve_dress": (0.235, "woven"),
    "short_sleeve_dress": (0.235, "woven"),
    "sling_dress": (0.235, "woven"),
    "vest_dress": (0.235, "woven"),
    "long_sleeve_outwear": (0.75, "woven"),
    "short_sleeve_outwear": (0.75, "woven"),
    "long_sleeve_top": (0.175, "knit_shirt"),
    "short_sleeve_top": (0.12, "knit_tee"),
    "shorts": (0.2, "woven"),
    "skirt": (0.2, "woven"),
    "sling": (0.12, "knit_tee"),
    "trousers": (0.35, "woven"),
    "vest": (0.12, "knit_tee"),
}

# Names accepted by the standalone report. A hoodie uses the study's
# sweatshirt/fleece mass and a knit-shirt fabric scenario. The image model
# does not distinguish hoodies from jackets or jeans from other trousers.
NAMED_CATEGORIES = {
    "t-shirt": (0.12, "knit_tee"),
    "shirt": (0.175, "knit_shirt"),
    "jeans": (0.35, "woven"),
    "dress": (0.235, "woven"),
    "jacket": (0.75, "woven"),
    "hoodie": (0.45, "knit_shirt"),
}

# Cotton Incorporated / The Cotton Foundation, Life Cycle Assessment of
# Cotton Fiber & Fabric (2016). Table 4-2: cultivation, per 1,000 kg fiber
# (GWP without biogenic carbon credit; blue water consumption in m³).
# Tables 4-3/4-4/4-5: textile manufacturing per 1,000 kg fabric. Convert
# m³ to litres and divide by 1,000 kg. 1 kg water is approximately 1 litre.
CULTIVATION = {"co2_kg_per_kg": 1.326, "water_l_per_kg": 1559.0}
FABRIC = {
    "knit_tee": {"co2_kg_per_kg": 10.169, "water_l_per_kg": 237.132},
    "knit_shirt": {"co2_kg_per_kg": 10.184, "water_l_per_kg": 237.484},
    "woven": {"co2_kg_per_kg": 10.701, "water_l_per_kg": 182.0},
}


def displacement_rate():
    """WRAP UK clothing reuse survey estimate, configurable from 0 to 1."""
    rate = float(os.environ.get("ECOTHREAD_REUSE_DISPLACEMENT", "0.28"))
    if not math.isfinite(rate) or not 0 <= rate <= 1:
        raise ValueError("ECOTHREAD_REUSE_DISPLACEMENT must be between 0 and 1")
    return rate


def calculate_impact(garment_type):
    """Estimate gross benefits if the whole garment is reused.

    Assume one kg of cotton fiber per kg of fabric and use garment mass as
    fabric mass. Excludes cutting losses, sewing, transport, care and reuse
    operations. Waste is mass potentially kept in use, conditional on reuse.
    """
    name = garment_type.strip().lower() if isinstance(garment_type, str) else ""
    category = CATEGORIES.get(name) or NAMED_CATEGORIES.get(name)
    rate = displacement_rate()
    if category is None:
        return {
            "co2_saved_kg": None, "water_saved_l": None,
            "waste_diverted_kg": None, "displacement_rate": rate,
            "estimate_type": "potential", "scenario": "unavailable",
        }
    mass, construction = category
    fabric = FABRIC[construction]
    return {
        "co2_saved_kg": round(mass * (CULTIVATION["co2_kg_per_kg"] + fabric["co2_kg_per_kg"]) * rate, 3),
        "water_saved_l": round(mass * (CULTIVATION["water_l_per_kg"] + fabric["water_l_per_kg"]) * rate, 1),
        "waste_diverted_kg": mass,
        "displacement_rate": rate,
        "reference_mass_kg": mass,
        "estimate_type": "potential",
        "scenario": "cotton_reference_if_reused",
    }
