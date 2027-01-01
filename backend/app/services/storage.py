import os
import uuid
from datetime import datetime, timezone
from flask import current_app
from werkzeug.utils import secure_filename

ALLOWED_EXT = {"png", "jpg", "jpeg", "webp", "gif", "svg", "mp4", "webm", "mov"}

CONTENT_TYPES = {
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
    "gif": "image/gif",
    "svg": "image/svg+xml",
    "mp4": "video/mp4",
    "webm": "video/webm",
    "mov": "video/quicktime",
}


def is_cloud_storage_enabled() -> bool:
    cfg = current_app.config
    return bool(
        cfg.get("S3_BUCKET")
        and cfg.get("S3_ACCESS_KEY_ID")
        and cfg.get("S3_SECRET_ACCESS_KEY")
    )


def _s3_client():
    import boto3

    cfg = current_app.config
    kwargs = {
        "service_name": "s3",
        "aws_access_key_id": cfg["S3_ACCESS_KEY_ID"],
        "aws_secret_access_key": cfg["S3_SECRET_ACCESS_KEY"],
        "region_name": cfg.get("S3_REGION") or "auto",
    }
    if cfg.get("S3_ENDPOINT_URL"):
        endpoint = cfg["S3_ENDPOINT_URL"].rstrip("/")
        bucket = (cfg.get("S3_BUCKET") or "").strip("/")
        if bucket and endpoint.endswith(f"/{bucket}"):
            endpoint = endpoint[: -(len(bucket) + 1)]
        kwargs["endpoint_url"] = endpoint
    return boto3.client(**kwargs)


def _public_url_for_key(key: str) -> str:
    cfg = current_app.config
    base = (cfg.get("S3_PUBLIC_BASE_URL") or "").rstrip("/")
    if base:
        return f"{base}/{key}"
    endpoint = (cfg.get("S3_ENDPOINT_URL") or "").rstrip("/")
    bucket = cfg["S3_BUCKET"]
    if endpoint:
        return f"{endpoint}/{bucket}/{key}"
    region = cfg.get("S3_REGION") or "ap-south-1"
    return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"


def _safe_join_local(filename: str):
    clean = os.path.basename(filename or "")
    upload_dir = os.path.abspath(current_app.config["UPLOAD_DIR"])
    full = os.path.abspath(os.path.join(upload_dir, clean))
    if not full.startswith(upload_dir + os.sep):
        return None, None
    return clean, full


def save_media_file(file_storage) -> dict:
    """Stores an uploaded image/video in Cloudflare R2 / S3 when configured, else local disk."""
    original = secure_filename(file_storage.filename or "")
    ext = original.rsplit(".", 1)[-1].lower() if "." in original else ""
    if ext not in ALLOWED_EXT:
        raise ValueError(f"File type .{ext} is not allowed.")

    filename = f"{uuid.uuid4().hex[:12]}_{original}"
    media_type = "video" if ext in {"mp4", "webm", "mov"} else "image"

    if is_cloud_storage_enabled():
        bucket = current_app.config["S3_BUCKET"]
        key = f"uploads/{filename}"
        body = file_storage.read()
        client = _s3_client()
        client.put_object(
            Bucket=bucket,
            Key=key,
            Body=body,
            ContentType=CONTENT_TYPES.get(ext, "application/octet-stream"),
            CacheControl="public, max-age=31536000, immutable",
        )
        return {
            "filename": filename,
            "type": media_type,
            "url": _public_url_for_key(key),
            "size_bytes": len(body),
            "storage": "s3_r2",
        }

    dest = os.path.join(current_app.config["UPLOAD_DIR"], filename)
    file_storage.save(dest)
    return {
        "filename": filename,
        "type": media_type,
        "url": f"/api/uploads/{filename}",
        "size_bytes": os.path.getsize(dest),
        "storage": "local_disk",
    }


def list_media_files() -> dict:
    if is_cloud_storage_enabled():
        from botocore.exceptions import ClientError

        bucket = current_app.config["S3_BUCKET"]
        client = _s3_client()
        try:
            resp = client.list_objects_v2(Bucket=bucket, Prefix="uploads/")
        except ClientError as exc:
            code = (exc.response.get("Error") or {}).get("Code", "")
            if code in ("NoSuchKey", "404"):
                return {"assets": [], "total": 0, "storage": "s3_r2"}
            raise
        assets = []
        for obj in sorted(resp.get("Contents") or [], key=lambda x: x["LastModified"], reverse=True):
            key = obj["Key"]
            name = os.path.basename(key)
            ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
            if ext not in ALLOWED_EXT:
                continue
            assets.append(
                {
                    "filename": name,
                    "url": _public_url_for_key(key),
                    "type": "video" if ext in {"mp4", "webm", "mov"} else "image",
                    "size_bytes": int(obj.get("Size") or 0),
                    "uploaded_at": obj["LastModified"].astimezone(timezone.utc).isoformat(),
                    "storage": "s3_r2",
                }
            )
        return {"assets": assets, "total": len(assets), "storage": "s3_r2"}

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
                    "storage": "local_disk",
                }
            )
    return {"assets": files, "total": len(files), "storage": "local_disk"}


def delete_media_file(filename: str) -> str | None:
    clean = os.path.basename(filename or "")
    if not clean or ".." in (filename or ""):
        return None
    if is_cloud_storage_enabled():
        bucket = current_app.config["S3_BUCKET"]
        _s3_client().delete_object(Bucket=bucket, Key=f"uploads/{clean}")
        return clean

    safe_clean, full = _safe_join_local(filename)
    if not safe_clean or not os.path.isfile(full):
        return None
    os.remove(full)
    return safe_clean


def resolve_local_upload(filename: str):
    return _safe_join_local(filename)
