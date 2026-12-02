import importlib.util
import os
from pathlib import Path
import tempfile
import unittest

module_path = Path(__file__).resolve().parents[1] / "deploy/ubuntu/private_state.py"
spec = importlib.util.spec_from_file_location("private_state", module_path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PrivateStateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="nora-private-state-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.uid, self.gid = os.getuid(), os.getgid()

    def test_private_key_created_once_and_never_adopted(self):
        key = self.root / "keys" / "master"
        module.private_key(key, self.uid, self.gid)
        before = key.read_bytes()
        module.private_key(key, self.uid, self.gid)
        self.assertEqual(key.read_bytes(), before)
        key.chmod(0o644)
        with self.assertRaises(ValueError): module.private_key(key, self.uid, self.gid)
        key.chmod(0o600)
        key.write_text("corrupt")
        with self.assertRaises(ValueError): module.private_key(key, self.uid, self.gid)
        key.unlink()
        key.symlink_to(self.root / "missing")
        with self.assertRaises(ValueError): module.private_key(key, self.uid, self.gid)

    def test_create_and_preserve_existing_state(self):
        state = self.root / "personas"
        module.private_directory(state, self.uid, self.gid)
        self.assertEqual(state.stat().st_mode & 0o777, 0o700)
        data = state / "custom.md"
        data.write_text("Existing personality")
        module.private_directory(state, self.uid, self.gid)
        self.assertEqual(data.read_text(), "Existing personality")

    def test_reject_broad_permissions_without_changing_them(self):
        state = self.root / "broad"
        state.mkdir()
        state.chmod(0o755)
        with self.assertRaises(ValueError):
            module.private_directory(state, self.uid, self.gid)
        self.assertEqual(state.stat().st_mode & 0o777, 0o755)

    def test_reject_foreign_owner(self):
        state = self.root / "foreign"
        state.mkdir(mode=0o700)
        with self.assertRaises(ValueError):
            module.private_directory(state, self.uid + 1, self.gid)
        self.assertEqual(state.stat().st_uid, self.uid)

    def test_reject_file_and_symlink_without_touching_target(self):
        target = self.root / "target"
        target.mkdir(mode=0o700)
        link = self.root / "linked"
        link.symlink_to(target, target_is_directory=True)
        with self.assertRaises(ValueError):
            module.private_directory(link, self.uid, self.gid)
        file = self.root / "file"
        file.write_text("Preserved")
        with self.assertRaises(ValueError):
            module.private_directory(file, self.uid, self.gid)
        self.assertEqual(file.read_text(), "Preserved")
        self.assertEqual(target.stat().st_mode & 0o777, 0o700)


if __name__ == "__main__":
    unittest.main()
