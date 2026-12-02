import sys,os,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"deploy/ubuntu"))
from push_state import push_keys

class PushStateTests(unittest.TestCase):
 def test_create_once_preserve_and_reject_bad_mode(self):
  with tempfile.TemporaryDirectory() as folder:
   key=Path(folder)/"private"/"vapid.json"
   generated=json.dumps({"publicKey":"B"+"a"*86,"privateKey":"b"*43})
   with patch("push_state.subprocess.run",return_value=SimpleNamespace(stdout=generated)) as run:
    push_keys(key,os.getuid(),os.getgid(),Path(folder))
    before=key.read_bytes();push_keys(key,os.getuid(),os.getgid(),Path(folder))
    self.assertEqual(key.read_bytes(),before);self.assertEqual(run.call_count,1)
    key.chmod(0o644)
    with self.assertRaises(ValueError):push_keys(key,os.getuid(),os.getgid(),Path(folder))
 def test_symlink_and_corrupt_keys_never_adopted(self):
  with tempfile.TemporaryDirectory() as folder:
   parent=Path(folder)/"private";parent.mkdir(mode=0o700);key=parent/"vapid.json"
   key.symlink_to(parent/"absent")
   with self.assertRaises(ValueError):push_keys(key,os.getuid(),os.getgid(),Path(folder))
   key.unlink();key.write_text("{}");key.chmod(0o600)
   with self.assertRaises(ValueError):push_keys(key,os.getuid(),os.getgid(),Path(folder))
if __name__=="__main__":unittest.main()
