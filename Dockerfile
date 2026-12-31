# Root Dockerfile for platforms (like Render) that default to repo root build context.
# Builds the House of Midhuna Flask API from backend/.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY backend/ .

RUN mkdir -p /app/instance/uploads

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT:-5001}/api/health || exit 1

CMD ["sh", "-c", "FLASK_APP=run.py flask db upgrade && exec gunicorn 'app:create_app()' --bind 0.0.0.0:${PORT:-5001} --workers 2 --threads 4 --timeout 120 --access-logfile - --error-logfile -"]
