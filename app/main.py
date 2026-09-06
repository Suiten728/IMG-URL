from pathlib import Path
import re
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).resolve().parent.parent
IMAGE_DIR = BASE / "Image"
PUBLIC_DIR = BASE / "public"
ALLOWED = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif"
}
NAME_RE = re.compile(r"^[A-Za-z0-9_-]{1,80}$")
MAX_SIZE = 10 * 1024 * 1024

app = FastAPI(title="ImageURL")
IMAGE_DIR.mkdir(parents=True, exist_ok=True)

def safe_filename(filename: str) -> str:
    p = Path(filename).name
    if "." not in p:
        raise HTTPException(415, "拡張子がありません。")
    stem, suffix = p.rsplit(".", 1)
    suffix = "." + suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(415, "対応していない画像形式です。")
    if not NAME_RE.fullmatch(stem):
        raise HTTPException(400, "名前は英数字・_・-のみ、1〜80文字です。")
    return stem + suffix

@app.get("/api/health")
async def health():
    return {"status": "ok"}

@app.post("/api/check-name")
async def check_name(filename: str = Form(...)):
    name = safe_filename(filename)
    return {"filename": name, "available": not (IMAGE_DIR / name).exists()}

@app.post("/api/upload")
async def upload(image: UploadFile = File(...)):
    filename = safe_filename(image.filename or "")
    destination = IMAGE_DIR / filename

    # First check: fast feedback for the UI.
    if destination.exists():
        raise HTTPException(409, "そのファイル名は既に使用されています。")

    data = await image.read(MAX_SIZE + 1)
    if not data:
        raise HTTPException(400, "画像が空です。")
    if len(data) > MAX_SIZE:
        raise HTTPException(413, "画像サイズは10MB以下にしてください。")

    expected = ALLOWED[Path(filename).suffix]
    if image.content_type and image.content_type != expected:
        raise HTTPException(415, "拡張子とMIMEタイプが一致しません。")

    # Second check: exclusive creation prevents overwriting in a race.
    try:
        with destination.open("xb") as f:
            f.write(data)
    except FileExistsError:
        raise HTTPException(409, "同名ファイルが作成されました。別名を選んでください。")

    return JSONResponse(
        status_code=201,
        content={
            "success": True,
            "filename": filename,
            "url": f"/Image/{filename}",
            "size": len(data),
            "type": expected,
        },
    )

@app.get("/Image/{filename}")
async def get_image(filename: str):
    filename = safe_filename(filename)
    path = IMAGE_DIR / filename
    if not path.is_file():
        raise HTTPException(404, "画像が見つかりません。")
    return FileResponse(
        path,
        media_type=ALLOWED[path.suffix],
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff"
        }
    )

app.mount("/", StaticFiles(directory=PUBLIC_DIR, html=True), name="public")
