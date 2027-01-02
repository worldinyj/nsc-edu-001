"""Create a source-only, private-preview package for Google AI Studio Build."""
import argparse
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
FILES = [
    ROOT / "content/catalog.snapshot.json",
    ROOT / "content/attributes.json",
    ROOT / "content/samples/DEMO-0001_v1.json",
    ROOT / "src",
    ROOT / "browser",
    ROOT / "public",
]

README = """# SAFE CHOICE - Google AI Studio private preview\n\nDevelopment build: v1.0.0-RC17 (dev). This is a source-only preview package. It is not approved for public production deployment.\n\n## Runtime\n- Node.js 22\n- `npm install`\n- `npm run build`\n- `npm run dev` (or `npm start`)\n\n## Environment\n`src/preview-start.mjs` sets the private-preview defaults (preview profile, memory storage, snapshot catalog).\n- `TEACHER_KEY` (optional): at least 24 characters. Without it a random key is made at every start and written to the server log only.\n- `PUBLIC_ORIGIN` (optional): HTTPS origin for the QR code; `APP_URL` is used when it is missing.\n\nNever write a teacher key into the source code. Do not loosen the CSP or frame rules: if the embedded panel stays empty, open the preview in a new tab.\n\n## Content\n12 fictional demos and 42 cases based on public incident reports. The 42 cases are approved by the product owner only; they have not had an expert review. The 1994, 1997 and 1999 cases rest on weak sources and say so.\n\nThe app binds to `0.0.0.0` and uses the platform-provided `PORT`.\nThe memory store loses sessions when an instance restarts and is not suitable for a public classroom deployment.\nDo not publish publicly until Firebase Authentication, durable Firestore storage, instructor custom claims, retention, and concurrent-write tests have been completed.\n\nNo credentials, `.env` files, session data, service-account keys, test fixtures, or authoring scripts are included.\n"""

MANIFEST = {
    "name": "safe-choice-ai-studio-preview",
    "version": "1.0.0-rc.17-dev",
    "private": True,
    "type": "module",
    "engines": {"node": ">=22"},
    "packageManager": "npm@10.9.2",
    "scripts": {
        "start": "node src/preview-start.mjs",
        "dev": "node src/preview-start.mjs",
        "build": "esbuild browser/firebase-client.mjs --bundle --format=esm --outfile=public/firebase-client.js",
        "preflight": "node src/preflight.mjs",
    },
    "dependencies": {"firebase": "11.0.0", "qrcode": "1.5.4"},
    "devDependencies": {"esbuild": "0.25.0"},
    # Same pin as the repository package.json; Firebase 11 otherwise resolves a vulnerable transitive version.
    "overrides": {"@grpc/grpc-js": "1.14.7"},
}

# Name and description shown in AI Studio.
METADATA = {
    "name": "SAFE CHOICE RC17 dev (NSC-EDU-001)",
    "description": "안전문화 판단 교육의 비공개 개발 미리보기. 실제 사건 사례는 소유자 승인이며 전문가 검토 전입니다. 운영 사용 금지.",
    "requestFramePermissions": [],
}


def collect():
    result = []
    for entry in FILES:
        if entry.is_file():
            result.append(entry)
        elif entry.is_dir():
            result.extend(p for p in entry.rglob("*") if p.is_file())
    result.extend([
        ROOT / "content/catalog.snapshot.json",
        ROOT / "content/attributes.json",
    ])
    unique = sorted(set(result))
    filtered = []

    for path in unique:
        if path.is_symlink() or path.resolve() != path or ROOT not in path.parents:
            raise SystemExit(f"Unsafe source path: {path}")

        rel = path.relative_to(ROOT).as_posix()

        if any(part in {"node_modules", ".data", ".git", "__pycache__"} for part in path.parts):
            raise SystemExit(f"Forbidden directory: {rel}")

        if path.name.startswith(".env") or "service-account" in path.name.lower():
            raise SystemExit(f"Forbidden secret-like file: {rel}")

        # Generated build artifacts and lockfiles are excluded.
        if path.name in {"firebase-client.js", "package-lock.json"}:
            continue

        filtered.append(path)

    required = {
        "src/server.mjs",
        "src/preflight.mjs",
        "public/index.html",
        "content/catalog.snapshot.json"
    }

    present = {p.relative_to(ROOT).as_posix() for p in filtered}

    if not required.issubset(present):
        raise SystemExit(f"Missing required files: {sorted(required - present)}")

    return filtered



def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=pathlib.Path)
    args = parser.parse_args()
    files = collect()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("README_AI_STUDIO.md", README)
        archive.writestr("package.json", json.dumps(MANIFEST, indent=2) + "\n")
        archive.writestr("metadata.json", json.dumps(METADATA, ensure_ascii=False, indent=2) + "\n")
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())
    print(f"Exported {len(files) + 3} files to {args.output}; preview only; no deployment performed")


if __name__ == "__main__":
    main()
