#!/usr/bin/env python3
"""Build plugin ZIPs and the Angel Live subscription index.

Usage: python3 scripts/build.py [base_url]
Default base_url is the GitHub Pages site for this repo.
Output: public/index.json and public/plugins/<pluginId>-<version>.zip
"""
import hashlib
import json
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
DEFAULT_BASE = "https://xianhuchen-cmyk.github.io/angel-live-subscription"


def build(base_url: str) -> dict:
    base_url = base_url.rstrip("/")
    (PUBLIC / "plugins").mkdir(parents=True, exist_ok=True)
    plugins = []
    for plugin_dir in sorted((ROOT / "plugins").iterdir()):
        manifest_path = plugin_dir / "manifest.json"
        if not manifest_path.exists():
            continue
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        entry = manifest.get("entry", "index.js")
        zip_name = f"{manifest['pluginId']}-{manifest['version']}.zip"
        zip_path = PUBLIC / "plugins" / zip_name
        # ZIP root must directly contain manifest.json (no wrapping folder).
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.write(manifest_path, "manifest.json")
            zf.write(plugin_dir / entry, entry)
            for extra in manifest.get("preloadScripts", []) or []:
                zf.write(plugin_dir / extra, extra)
        sha256 = hashlib.sha256(zip_path.read_bytes()).hexdigest()
        plugins.append(
            {
                "pluginId": manifest["pluginId"],
                "version": manifest["version"],
                "zipURL": f"{base_url}/plugins/{zip_name}",
                "sha256": sha256,
                "changelog": manifest.get("changelog", []),
            }
        )
        print(f"built {zip_name} sha256={sha256}")
    index = {
        "apiVersion": 1,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "plugins": plugins,
    }
    (PUBLIC / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"wrote public/index.json with {len(plugins)} plugin(s)")
    return index


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_BASE)
