from flask import Blueprint, current_app, jsonify, request, send_from_directory
from app.auth_utils import admin_required
from app.services.storage import (
    delete_media_file,
    list_media_files,
    resolve_local_upload,
    save_media_file,
)

uploads_bp = Blueprint("uploads", __name__)


@uploads_bp.post("")
@admin_required
def upload_media():
    if "file" not in request.files:
        return jsonify({"error": "No file part in request"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No selected file"}), 400
    try:
        saved = save_media_file(file)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception:
        return jsonify({"error": "Media upload failed. Check storage configuration."}), 502
    return jsonify(saved), 201


@uploads_bp.get("/list")
@admin_required
def list_uploads():
    return jsonify(list_media_files())


@uploads_bp.delete("/<path:filename>")
@admin_required
def delete_upload(filename: str):
    deleted = delete_media_file(filename)
    if not deleted:
        return jsonify({"error": "Asset not found."}), 404
    return jsonify({"deleted": True, "filename": deleted})


@uploads_bp.get("/<path:filename>")
def serve_upload(filename: str):
    clean, full = resolve_local_upload(filename)
    if not clean or not full:
        return jsonify({"error": "Asset not found."}), 404
    import os

    if not os.path.isfile(full):
        return jsonify({"error": "Asset not found."}), 404
    return send_from_directory(current_app.config["UPLOAD_DIR"], clean)
