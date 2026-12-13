"""No host mutation or network: installer contracts, archives and address changes."""
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import shutil
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import Request

CONTROL=Path(__file__).resolve().parents[1]/"deploy/ubuntu"
sys.path.insert(0,str(CONTROL))
import bootstrap
import native_install
import native_services
import platform_check
import public_origin

spec=importlib.util.spec_from_file_location("change_origin",CONTROL/"change-origin.py")
change=importlib.util.module_from_spec(spec);spec.loader.exec_module(change)


def archive(files=None, extra=None):
    files=files or {"source/deploy/ubuntu/install-native.sh":b"#!/bin/bash\n","source/deploy/ubuntu/native_install.py":b"# control\n","source/package-lock.json":b"{}"}
    stream=io.BytesIO()
    with tarfile.open(fileobj=stream,mode="w:gz") as output:
        for name,value in files.items():
            entry=tarfile.TarInfo(name);entry.size=len(value);entry.mode=0o7777;output.addfile(entry,io.BytesIO(value))
        if extra is not None:output.addfile(extra)
    return stream.getvalue()


class InstallerContracts(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix="nora-installer-test-");self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)

    def test_supported_versions_architectures_and_rejections(self):
        for version in ("22.04","24.04","26.04","26.10"):
            self.assertEqual(platform_check.ubuntu(version,"ubuntu","x86_64"),"amd64")
            self.assertEqual(platform_check.ubuntu(version,"ubuntu","aarch64"),"arm64")
        for version,system,arch in [("20.04","ubuntu","x86_64"),("22.4","ubuntu","x86_64"),("24.04","debian","x86_64"),("24.04","ubuntu","armv7l")]:
            with self.assertRaises(ValueError):platform_check.ubuntu(version,system,arch)

    def test_https_origins_ip_dns_and_closed_syntax(self):
        for text,expected in [("https://8.8.8.8:443/","https://8.8.8.8"),("https://[2606:4700:4700:0::1111]/","https://[2606:4700:4700::1111]"),("https://NORA.example.COM/","https://nora.example.com")]:
            self.assertEqual(public_origin.origin(text),expected)
        for text in ["http://8.8.8.8","https://user@8.8.8.8","https://a:b@example.com","https://example.com:8443","https://example.com/path","https://example.com?x=1","https://example.com#fragment","https://x\nrespond-injected","https://a..example.com","https://-bad.com","https://999.1.1.1","https://8.8.8.8%25zone"]:
            with self.assertRaises(ValueError,msg=text):public_origin.origin(text)

    def test_public_detection_ssh_and_nothing_private(self):
        with patch.dict(os.environ,{"SSH_CONNECTION":"10.0.0.2 56000 8.8.8.8 2222"}),patch.object(public_origin.subprocess,"check_output") as command,patch.object(public_origin,"urlopen") as network:
            self.assertEqual(public_origin.detect_origin(),"https://8.8.8.8");command.assert_not_called();network.assert_not_called()
        for value in ("127.0.0.1","10.0.0.1","192.168.1.1","::1","not-an-ip"):
            self.assertIsNone(public_origin.public_ip(value))

    def test_caddy_ip_public_requires_real_shortlived_issuer(self):
        template=(CONTROL.parents[1]/"deploy/caddy/preview.caddy").read_text()
        text=public_origin.render_site(template,"https://8.8.8.8")
        self.assertIn("profile shortlived",text);self.assertIn(public_origin.ACME,text)
        self.assertNotIn("tls internal",text)
        self.assertIn("reverse_proxy 127.0.0.1:8788",text)
        self.assertNotIn("shortlived",public_origin.render_site(template,"https://nora.example.com"))
        with self.assertRaises(ValueError):public_origin.render_site(template,"https://127.0.0.1")
        self.assertIn("tls internal",public_origin.render_site(template,"https://127.0.0.1","internal"))
        for value in ("v2.11.0","v2.11.9 build"):public_origin.caddy_version(value)
        for value in ("v2.10.2","unknown"):
            with self.assertRaises(ValueError):public_origin.caddy_version(value)

    def test_caddy_defaults_are_idempotent_and_removable_without_touching_cohosts(self):
        original="# existing\nexample.org {\n respond ok\n}\n"
        ip=public_origin.configure_main(original,"https://8.8.8.8")
        self.assertEqual(public_origin.configure_main(ip,"https://8.8.8.8"),ip)
        self.assertEqual(ip.count("default_sni"),1);self.assertIn(original,ip)
        dns=public_origin.configure_main(ip,"https://nora.example.com")
        self.assertNotIn("default_sni",dns);self.assertIn(original,dns)
        self.assertEqual(dns.count("import /etc/caddy/sites-enabled/*.caddy"),1)
        with self.assertRaises(ValueError):public_origin.configure_main("{\n email owner@example.com\n}\n","https://8.8.8.8")

    @unittest.skipUnless(shutil.which("caddy"),"Caddy adapter not installed on this runner")
    def test_real_caddy_adapts_public_ipv4_ipv6_and_internal_tls(self):
        template=(CONTROL.parents[1]/"deploy/caddy/preview.caddy").read_text()
        for value,tls in [("https://8.8.8.8","public"),("https://[2606:4700:4700::1111]","public"),("https://127.0.0.1","internal")]:
            site=public_origin.render_site(template,value,tls)
            text=public_origin.configure_main("",value).replace("import /etc/caddy/sites-enabled/*.caddy",site)
            file=self.root/"Caddyfile";file.write_text(text)
            result=subprocess.run(["caddy","adapt","--adapter","caddyfile","--config",str(file)],capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            adapted=json.loads(result.stdout)
            self.assertIn("tls",adapted["apps"])
            policies=adapted["apps"]["tls"]["automation"]["policies"]
            if tls=="public":
                self.assertTrue(any(issuer.get("profile")=="shortlived" for policy in policies for issuer in policy["issuers"]))
            else:
                self.assertTrue(any(issuer.get("module")=="internal" for policy in policies for issuer in policy["issuers"]))

    def test_public_bundle_checks_helper_digest_and_truncated_entry_cannot_run(self):
        import hashlib
        source=(CONTROL.parents[1]/"install.sh").read_text()
        public=CONTROL.parents[1]/"apps/web/dist"
        if (public/"install.sh").is_file():
            helper=(public/"install/bootstrap.py").read_bytes()
            entry=(public/"install.sh").read_text()
            self.assertIn(hashlib.sha256(helper).hexdigest(),entry)
            self.assertNotIn("@BOOTSTRAP_SHA256@",entry)
            self.assertEqual(entry,source)
            self.assertEqual(helper,(CONTROL/"bootstrap.py").read_bytes())
        self.assertIn("nora_bootstrap() {",source)
        self.assertIn("https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/deploy/ubuntu/bootstrap.py",source)
        self.assertNotIn("https://dev.natio.re",source)
        self.assertIn(hashlib.sha256((CONTROL/"bootstrap.py").read_bytes()).hexdigest(),source)
        partial=source.split('python3 "$bootstrap_dir/bootstrap.py"')[0]
        result=subprocess.run(["bash"],input=partial,text=True,capture_output=True)
        self.assertNotEqual(result.returncode,0)

    def test_archive_root_paths_links_limits_and_private_artifacts(self):
        file=self.root/"source.tar.gz";file.write_bytes(archive({**{"source/deploy/ubuntu/install-native.sh":b"shell","source/deploy/ubuntu/native_install.py":b"python","source/package-lock.json":b"{}"},"source/output/secret.txt":b"fixture","source/design/history.png":b"big","source/design/station-claire/renderer/keep.css":b"ok"}))
        target=self.root/"extracted";target.mkdir();bootstrap.extract_source(file,target)
        self.assertFalse((target/"output").exists());self.assertFalse((target/"design/history.png").exists())
        self.assertTrue((target/"design/station-claire/renderer/keep.css").is_file())
        self.assertEqual((target/"package-lock.json").stat().st_mode&0o7777,0o755)
        for kind,name in [(tarfile.SYMTYPE,"source/link"),(tarfile.LNKTYPE,"source/hard"),(tarfile.FIFOTYPE,"source/pipe")]:
            item=tarfile.TarInfo(name);item.type=kind;item.linkname="../../escape"
            file.write_bytes(archive(extra=item))
            with self.assertRaises(ValueError):bootstrap.extract_source(file,self.root/("bad-"+kind.decode()))
        for path in ("/escape","source/../../escape","other/root"):
            file.write_bytes(archive({"source/package-lock.json":b"{}",path:b"bad"}))
            with self.assertRaises(ValueError):bootstrap.extract_source(file,self.root/"bad")
        file.write_bytes(archive())
        with patch.object(bootstrap,"MAX_CONTENT",1):
            with self.assertRaises(ValueError):bootstrap.extract_source(file,self.root/"bad-limit")
        self.assertFalse((self.root.parent/"escape").exists())

    def test_runtime_git_archive_excludes_history_but_keeps_renderer(self):
        root=CONTROL.parents[1]
        if not (root/".git").exists():
            self.skipTest("Source archives deliberately exclude Git metadata")
        path=self.root/"runtime.tar"
        with path.open("wb") as out:
            subprocess.run(["git","-c","safe.directory="+str(root),"archive","--worktree-attributes","HEAD"],cwd=root,stdout=out,check=True)
        with tarfile.open(path) as source:
            names=source.getnames()
        self.assertTrue(any(n.startswith("design/station-claire/renderer/") for n in names))
        self.assertFalse(any(n.startswith(("output/","qualification/",".nora/")) for n in names))
        self.assertFalse(any(n.startswith("design/") and n!="design/station-claire" and not n.startswith("design/station-claire/renderer") for n in names))
        self.assertLess(path.stat().st_size,bootstrap.MAX_ARCHIVE)

    def test_github_revision_and_archive_download_never_put_credentials_in_urls(self):
        key="SYNTHETIC_GITHUB_TOKEN"
        body=archive();requests=[]
        class Opener:
            def open(inner,request,timeout):
                requests.append(request)
                if "/tarball/" in request.full_url:return io.BytesIO(body)
                return io.BytesIO(json.dumps({"sha":"a"*40}).encode())
        with patch.object(bootstrap,"build_opener",return_value=Opener()):
            previous=os.umask(0o002)
            try:
                sha=bootstrap.github_source("owner/repo","main",self.root/"checkout",key,prompt=False)
            finally:
                os.umask(previous)
        self.assertEqual((self.root/"checkout").stat().st_mode&0o777,0o755)
        self.assertEqual(sha,"a"*40)
        self.assertEqual(len(requests),2)
        for request in requests:
            self.assertNotIn(key,request.full_url)
            self.assertEqual(request.get_header("Authorization"),"Bearer "+key)
        self.assertFalse((self.root/(sha+".tar.gz")).exists())
        self.assertTrue((self.root/"checkout/package-lock.json").is_file())

    def test_public_git_refs_and_exact_sha_download_without_rest_or_credentials(self):
        requests=[];sha="a"*40
        class Opener:
            def open(inner,request,timeout):
                requests.append(request)
                self.assertEqual(request.full_url,"https://codeload.github.com/owner/repo/tar.gz/"+sha)
                self.assertIsNone(request.get_header("Authorization"))
                return io.BytesIO(archive())
        for ref in ("main",sha):
            command=subprocess.CompletedProcess([],0,sha+"\trefs/heads/main\n","")
            with patch.object(bootstrap,"build_opener",return_value=Opener()),patch.object(bootstrap.subprocess,"run",return_value=command) as git:
                self.assertEqual(bootstrap.github_source("owner/repo",ref,self.root/ref,token=None,prompt=False),sha)
                if ref=="main":
                    self.assertEqual(git.call_args.kwargs["env"]["GIT_TERMINAL_PROMPT"],"0")
                    self.assertEqual(git.call_args.kwargs["env"]["GIT_CEILING_DIRECTORIES"],git.call_args.kwargs["cwd"])
                else:git.assert_not_called()
        self.assertEqual(len(requests),2)

    def test_auth_not_forwarded_to_archive_redirect_or_unknown_hosts(self):
        request=Request("https://api.github.com/repos/a/b/tarball/main",headers={"Authorization":"Bearer SYNTHETIC"})
        result=bootstrap.GithubRedirect().redirect_request(request,None,302,"",{},"https://codeload.github.com/a/b/legacy.tar.gz/main")
        self.assertIsNone(result.get_header("Authorization"))
        for target in ("http://codeload.github.com/a/b","https://example.com/a"):
            with self.assertRaises(ValueError):bootstrap.GithubRedirect().redirect_request(request,None,302,"",{},target)

    def test_token_files_private_and_never_adopt_symlinks(self):
        private=self.root/"token";private.write_text("SYNTHETIC");private.chmod(0o600)
        self.assertEqual(bootstrap.read_token(private),"SYNTHETIC")
        private.write_text("v1.SYNTHETIC.jwt.token:+/=|")
        self.assertEqual(bootstrap.read_token(private),"v1.SYNTHETIC.jwt.token:+/=|")
        private.chmod(0o644)
        with self.assertRaises(ValueError):bootstrap.read_token(private)
        private.chmod(0o600);link=self.root/"link";link.symlink_to(private)
        with self.assertRaises(ValueError):bootstrap.read_token(link)
        private.write_text("value\ninjected")
        with self.assertRaises(ValueError):bootstrap.read_token(private)

    def test_apparmor_22_no_userns_mediation_needs_no_parser_change(self):
        sysctl=self.root/"absent"
        with patch.object(platform_check.subprocess,"run") as run:
            self.assertFalse(platform_check.configure_codex_apparmor("/bin/codex",self.root/"profile",sysctl));run.assert_not_called()
        sysctl.write_text("0")
        with patch.object(platform_check.subprocess,"run") as run:
            self.assertFalse(platform_check.configure_codex_apparmor("/bin/codex",self.root/"profile",sysctl));run.assert_not_called()
        self.assertFalse((self.root/"profile").exists())

    def test_apparmor_restricted_kernel_requires_supported_exact_binary_profile(self):
        sysctl=self.root/"sysctl";sysctl.write_text("1")
        with patch.object(platform_check.subprocess,"run") as run:
            run.return_value.returncode=1
            with self.assertRaises(ValueError):platform_check.configure_codex_apparmor("/opt/nora/codex",self.root/"profile",sysctl)
        self.assertFalse((self.root/"profile").exists());self.assertEqual(sysctl.read_text(),"1")
        with patch.object(platform_check.subprocess,"run") as run:
            run.return_value.returncode=0
            self.assertTrue(platform_check.configure_codex_apparmor("/opt/nora/codex",self.root/"profile",sysctl))
        self.assertIn("profile nora-codex-native /opt/nora/codex", (self.root/"profile").read_text())
        self.assertEqual(sysctl.read_text(),"1")

    @unittest.skipUnless(os.geteuid()==0,"Ancestor trust fixtures require root ownership")
    def test_source_ancestors_cannot_be_replaced_through_writable_opt(self):
        base=self.root/"opt";base.mkdir(mode=0o755)
        source=base/"nora/source-releases"
        bootstrap.trusted_source_directory(source,base)
        base.chmod(0o777)
        with self.assertRaises(ValueError):bootstrap.trusted_source_directory(source,base)
        base.chmod(0o755)
        (base/"nora").rename(base/"real-nora")
        (base/"nora").symlink_to(base/"real-nora",target_is_directory=True)
        with self.assertRaises(ValueError):bootstrap.trusted_source_directory(source,base)

    def test_firewall_preserves_socket_activated_ssh_without_sudo_environment(self):
        calls=[]
        def command(args,**kw):
            value="0.0.0.0:2222 (Stream) [::]:2222 (Stream)" if "ssh.socket" in args else "port 22" if "-T" in args else ""
            return subprocess.CompletedProcess(args,0,value,"")
        with patch.dict(os.environ,{"SSH_CONNECTION":""}),patch.object(native_install.subprocess,"check_output",return_value="LISTEN 0 1 0.0.0.0:2222 *:* users:((\"systemd\",pid=1,fd=3))"),patch.object(native_install.subprocess,"run",side_effect=command),patch.object(native_install.shutil,"which",return_value="/fake/sshd"),patch.object(Path,"exists",return_value=True):
            native_install.configure_firewall(calls.append)
        self.assertIn(["ufw","allow","2222/tcp"],calls)
        self.assertIn(["ufw","allow","22/tcp"],calls)
        self.assertEqual(calls[-1],["ufw","--force","enable"])
        self.assertFalse(any("reset" in call for call in calls))

    def test_private_admin_survives_address_changes(self):
        main = public_origin.configure_main(":80 {\n respond ok\n}\n", "https://8.8.8.8", True)
        for value in ("https://example.org", "https://1.1.1.1", "https://1.1.1.1"):
            main = public_origin.configure_main(main, value)
            self.assertEqual(main.count("admin unix//run/caddy-admin/admin.sock"), 1)
            self.assertEqual(main.count("import /etc/caddy/nora-managed/*.caddy"), 1)
            self.assertEqual(main.count("default_sni"), int("example.org" not in value))

    def test_operator_requires_private_primary_device(self):
        from bind_admin import primary
        directory = self.root / "account"
        directory.mkdir()
        state = directory / "installation.json"
        value = {"version":1,"server":"https://mcps.natio.re"}
        state.write_text(json.dumps(value))
        state.chmod(0o600)
        self.assertIsNone(primary(self.root, os.getuid()))
        owner = "10000000-0000-4000-8000-000000000001"
        value.update(account={"id":owner}, services={"memory":{}})
        state.write_text(json.dumps(value))
        self.assertEqual(primary(self.root, os.getuid()), owner)
        state.chmod(0o644)
        with self.assertRaises(ValueError):primary(self.root, os.getuid())
        state.unlink()
        state.symlink_to("/dev/null")
        with self.assertRaises(OSError):primary(self.root, os.getuid())

    def test_all_necessary_services_private_state_and_no_extra_whisper_install(self):
        units=native_services.services()
        self.assertEqual(set(units),{"nora-api","nora-worker","nora-web","nora-engine-setup","nora-automations"})
        for value in units.values():
            self.assertIn("KillMode=control-group",value);self.assertIn("ProtectSystem=strict",value)
        self.assertIn("User=nora-api",units["nora-api"])
        self.assertIn("Group=nora-web",units["nora-engine-setup"])
        self.assertIn("RuntimeDirectory=nora-engine-setup",units["nora-engine-setup"])
        text=(CONTROL/"native_install.py").read_text()
        self.assertIn('NORA_WEB_TOKEN_FILE',text)
        self.assertIn("qualify-engine-sandbox.mjs",text)
        with patch.dict(os.environ,{"GH_TOKEN":"SYNTHETIC","ACTIONS_RUNTIME_TOKEN":"SYNTHETIC","AWS_SECRET_ACCESS_KEY":"SYNTHETIC"}):
            self.assertEqual(native_install.build_environment(),{"PATH":os.environ["PATH"],"LANG":"C.UTF-8"})
        self.assertNotIn("install-voice-assets",text)

    @unittest.skipUnless(os.geteuid()==0,"Recovery fixtures require root file ownership")
    def test_address_recovery_validates_complete_backup_then_restores_every_file(self):
        backups=self.root/"backups";backups.mkdir(mode=0o700)
        backup=backups/"address-fixture";backup.mkdir(mode=0o700)
        files=tuple(self.root/("state-"+str(i)) for i in range(5))
        journal=self.root/"journal"
        for i,path in enumerate(files):
            path.write_text("changed-"+str(i));path.chmod(0o600)
            item=backup/str(i);item.write_text("original-"+str(i));item.chmod(0o600)
        journal.write_text(json.dumps({"backup":str(backup),"done":False}));journal.chmod(0o600)
        with patch.object(change,"FILES",files),patch.object(change,"JOURNAL",journal),patch.object(change,"BACKUPS",backups),patch.object(change,"run"),patch.object(change,"wait_json"):
            (backup/"4").chmod(0o644)
            with self.assertRaises(ValueError):change.recover()
            self.assertTrue(all(path.read_text().startswith("changed") for path in files))
            (backup/"4").chmod(0o600)
            change.recover()
            self.assertTrue(json.loads(journal.read_text())["restored"])
            self.assertTrue(all(path.read_text()=="original-"+str(i) for i,path in enumerate(files)))
            self.assertEqual(files[3].stat().st_mode&0o777,0o644)

    def test_atomic_private_state_preserves_original_if_replace_fails(self):
        target=self.root/"state";target.write_text("original")
        with patch.object(native_install.os,"replace",side_effect=OSError("fixture")):
            with self.assertRaises(OSError):native_install.atomic(target,"replacement",uid=os.getuid(),gid=os.getgid())
        self.assertEqual(target.read_text(),"original");self.assertEqual(len(list(self.root.iterdir())),1)
        native_install.atomic(target,"replacement",uid=os.getuid(),gid=os.getgid())
        self.assertEqual(target.read_text(),"replacement");self.assertEqual(target.stat().st_mode&0o777,0o600)


if __name__=="__main__":unittest.main()
