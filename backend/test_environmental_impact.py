import os
import unittest
from unittest.mock import patch

from environmental_impact import CATEGORIES, calculate_impact


class EnvironmentalImpactTests(unittest.TestCase):
    def test_category_estimates_and_units(self):
        with patch.dict(os.environ, {"ECOTHREAD_REUSE_DISPLACEMENT": "0.28"}):
            tee = calculate_impact("short_sleeve_top")
            jacket = calculate_impact("long_sleeve_outwear")
        self.assertEqual(tee["co2_saved_kg"], round(0.12 * (1.326 + 10.169) * 0.28, 3))
        self.assertEqual(tee["water_saved_l"], round(0.12 * (1559 + 237.132) * 0.28, 1))
        self.assertEqual(jacket["waste_diverted_kg"], 0.75)
        self.assertNotEqual(tee["co2_saved_kg"], jacket["co2_saved_kg"])

    def test_displacement_does_not_change_mass(self):
        with patch.dict(os.environ, {"ECOTHREAD_REUSE_DISPLACEMENT": "0"}):
            result = calculate_impact("skirt")
        self.assertEqual(result["co2_saved_kg"], 0)
        self.assertEqual(result["water_saved_l"], 0)
        self.assertEqual(result["waste_diverted_kg"], 0.2)

    def test_unknown_and_invalid_configuration(self):
        self.assertIsNone(calculate_impact("unknown")["co2_saved_kg"])
        for value in ("-1", "1.1", "nan", "invalid"):
            with patch.dict(os.environ, {"ECOTHREAD_REUSE_DISPLACEMENT": value}):
                with self.assertRaises(ValueError):
                    calculate_impact("skirt")

    def test_all_reference_categories_have_positive_mass(self):
        self.assertEqual(len(CATEGORIES), 13)
        for category in CATEGORIES:
            self.assertGreater(calculate_impact(category)["reference_mass_kg"], 0)


if __name__ == "__main__":
    unittest.main()
