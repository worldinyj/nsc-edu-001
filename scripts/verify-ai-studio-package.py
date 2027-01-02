"""Verify an AI Studio handoff ZIP without extracting or executing it."""
import argparse
import json
import pathlib
import zipfile

FORBIDDEN = {".env", ".env.example", "package-lock.json", "firebase-client.js"}
FORBIDDEN_PARTS = {".git", "node_modules", ".data", "__pycache__", "tests"}
REQUIRED = {"README_AI_STUDIO.md", "package.json", "src/server.mjs", "src/preview-start.mjs", "src/preflight.mjs", "public/index.html", "content/catalog.snapshot.json"}


def verify(path: pathlib.Path):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ValueError("Duplicate archive paths")
        if not REQUIRED.issubset(set(names)):
            raise ValueError(f"Missing required entries: {sorted(REQUIRED - set(names))}")
        for name in names:
            p = pathlib.PurePosixPath(name)
            if p.is_absolute() or ".." in p.parts:
                raise ValueError(f"Unsafe path: {name}")
            if p.name in FORBIDDEN or any(part in FORBIDDEN_PARTS for part in p.parts):
                raise ValueError(f"Forbidden entry: {name}")
            if p.name.startswith(".env") or "service-account" in p.name.lower():
                raise ValueError(f"Secret-like entry: {name}")
        manifest = json.loads(archive.read("package.json"))
        if manifest.get("version") != "1.0.0-rc.17-dev":
            raise ValueError("Unexpected preview manifest version")
        if manifest.get("scripts", {}).get("start") != "node src/preview-start.mjs":
            raise ValueError("Unexpected start command")
        if manifest.get("packageManager") != "npm@10.9.2":
            raise ValueError("Unexpected package manager")
        for group in ("dependencies", "devDependencies"):
            for name, version in manifest.get(group, {}).items():
                if not isinstance(version, str) or not __import__("re").fullmatch(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?", version):
                    raise ValueError(f"Non-exact preview dependency: {name}")
        if "firebase-admin" in manifest.get("dependencies", {}) or "firebase-admin" in manifest.get("optionalDependencies", {}):
            raise ValueError("Admin SDK must not be in the memory-only preview package")
        server = archive.read("src/server.mjs").decode("utf-8")
        if "0.0.0.0" not in server or "process.env.PORT" not in server:
            raise ValueError("Server must bind to 0.0.0.0 and use platform PORT")
        return len(names), sum(x.file_size for x in archive.infolist())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=pathlib.Path)
    args = parser.parse_args()
    count, size = verify(args.archive)
    print(f"PASS: {count} entries, {size} uncompressed bytes; preview-only manifest")


if __name__ == "__main__":
    main()
