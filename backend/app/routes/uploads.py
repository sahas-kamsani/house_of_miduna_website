import os
import uuid
from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename
from app.auth_utils import admin_required

uploads_bp = Blueprint("uploads", __name__)

ALLOWED_EXT = {"png", "jpg", "jpeg", "webp", "gif", "mp4", "webm", "mov"}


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
    media_type = "video" if ext in {"mp4", "webm", "mov"} else "image"
    return jsonify(
        {
            "filename": filename,
            "type": media_type,
            "url": f"/api/uploads/{filename}",
        }
    ), 201


@uploads_bp.get("/<path:filename>")
def serve_upload(filename: str):
    return send_from_directory(current_app.config["UPLOAD_DIR"], filename)
