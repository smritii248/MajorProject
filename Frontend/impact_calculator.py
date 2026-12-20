"""Compatibility entry point for the standalone impact report.

The FastAPI backend owns the reference data and calculations. Fabric and
condition arguments are retained for older callers and do not alter the
conditional reuse scenario.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.environmental_impact import calculate_impact as _calculate_impact


def calculate_impact(garment_type, fabric_type=None, condition_grade=None):
    return _calculate_impact(garment_type)


def generate_report(garment_type, fabric_type, condition_grade, detected_defects=None):
    return {
        "garment_type": garment_type.capitalize(),
        "fabric_type": fabric_type.capitalize(),
        "condition_grade": condition_grade,
        "detected_defects": detected_defects or ["None detected"],
        "environmental_impact": calculate_impact(garment_type),
        "recommended_action": {"Reusable": "Sell", "Repairable": "Donate", "Recycle": "Recycle"}.get(condition_grade),
    }
