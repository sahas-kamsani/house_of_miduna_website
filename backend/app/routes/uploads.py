import os
import uuid
from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename
from app.auth_utils import admin_required

uploads_bp = Blueprint("uploads", __name__)

ALLOWED_EXT = {"png", "jpg", "jpeg", "webp", "gif", "svg", "mp4", "webm", "mov"}


def _safe_join_upload(filename: str):
    clean = os.path.basename(filename or "")
    upload_dir = os.path.abspath(current_app.config["UPLOAD_DIR"])
    full = os.path.abspath(os.path.join(upload_dir, clean))
    if not full.startswith(upload_dir + os.sep):
        return None, None
    return clean, full


@uploads_bp.post("")
@admin_required
def upload_media():
    if "file" not in request.files:
        return jsonify({"error": "No file part in request"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No selected file"}), 400

    original = secure_filename(file.filename)
    ext = original.rsplit(".", 1)[-1].lower() if "." in original else ""
    if ext not in ALLOWED_EXT:
        return jsonify({"error": f"File type .{ext} is not allowed."}), 400

    filename = f"{uuid.uuid4().hex[:12]}_{original}"
    dest = os.path.join(current_app.config["UPLOAD_DIR"], filename)
    file.save(dest)
    size_bytes = os.path.getsize(dest)
    media_type = "video" if ext in {"mp4", "webm", "mov"} else "image"
    return jsonify(
        {
            "filename": filename,
            "type": media_type,
            "url": f"/api/uploads/{filename}",
            "size_bytes": size_bytes,
        }
    ), 201


@uploads_bp.get("/list")
@admin_required
def list_uploads():
    upload_dir = current_app.config["UPLOAD_DIR"]
    files = []
    if os.path.isdir(upload_dir):
        for name in sorted(os.listdir(upload_dir), reverse=True):
            full = os.path.join(upload_dir, name)
            if not os.path.isfile(full):
                continue
            ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
            if ext not in ALLOWED_EXT:
                continue
            st = os.stat(full)
            files.append(
                {
                    "filename": name,
                    "url": f"/api/uploads/{name}",
                    "type": "video" if ext in {"mp4", "webm", "mov"} else "image",
                    "size_bytes": st.st_size,
                    "uploaded_at": datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).isoformat(),
                }
            )
    return jsonify({"assets": files, "total": len(files)})


@uploads_bp.delete("/<path:filename>")
@admin_required
def delete_upload(filename: str):
    clean, full = _safe_join_upload(filename)
    if not clean or not os.path.isfile(full):
        return jsonify({"error": "Asset not found."}), 404
    os.remove(full)
    return jsonify({"deleted": True, "filename": clean})


@uploads_bp.get("/<path:filename>")
def serve_upload(filename: str):
    clean, full = _safe_join_upload(filename)
    if not clean or not os.path.isfile(full):
        return jsonify({"error": "Asset not found."}), 404
    return send_from_directory(current_app.config["UPLOAD_DIR"], clean)
