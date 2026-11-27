"""Deployment guard qualification: no service, filesystem root or network mutation."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location(
    "nora_deploy_web", Path(__file__).resolve().parents[1] / "deploy/ubuntu/deploy-web.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ProductBuildTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(prefix="nora-product-build-")
        self.source = Path(self.folder.name)
        (self.source / "assets").mkdir()
        self.routes = [{"id": "S003", "title": "QG", "domain": "Accueil", "format": "mobile"}]
        self.coverage = {"screens": 1, "views": [{"id": "S003", "mode": "product"}]}
        self.save()

    def tearDown(self):
        self.folder.cleanup()

    def save(self):
        (self.source / "assets/catalog.json").write_text(json.dumps(self.routes))
        (self.source / "assets/coverage.json").write_text(json.dumps(self.coverage))

    def test_accepts_current_product_and_real_build(self):
        self.assertEqual(module.validate_product_build(self.source), self.routes)
        built = Path(__file__).resolve().parents[1] / "apps/web/dist"
        self.assertTrue(module.validate_product_build(built))

    def test_rejects_historical_mockup_and_stale_coverage(self):
        self.routes[0]["html"] = "<main>fixture</main>"
        self.save()
        with self.assertRaises(ValueError):
            module.validate_product_build(self.source)
        del self.routes[0]["html"]
        self.coverage["screens"] = 128
        self.save()
        with self.assertRaises(ValueError):
            module.validate_product_build(self.source)

    def test_rejects_duplicate_routes_and_preview_asset(self):
        self.routes.append(self.routes[0].copy())
        self.save()
        with self.assertRaises(ValueError):
            module.validate_product_build(self.source)
        self.routes.pop()
        self.save()
        (self.source / "assets/preview.js").write_text("// fixture")
        with self.assertRaises(ValueError):
            module.validate_product_build(self.source)


if __name__ == "__main__":
    unittest.main()
