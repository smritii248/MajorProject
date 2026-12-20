"""Run the backend's environmental calculation tests."""
from pathlib import Path
import unittest

if __name__ == "__main__":
    tests = unittest.defaultTestLoader.discover(str(Path(__file__).resolve().parents[1] / "backend"), pattern="test_environmental_impact.py")
    result = unittest.TextTestRunner(verbosity=2).run(tests)
    raise SystemExit(not result.wasSuccessful())
