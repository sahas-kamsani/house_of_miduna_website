FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 FLASK_APP=run
WORKDIR /store/backend
RUN --mount=type=bind,target=/source --mount=type=secret,id=ca \
    set -eu; \
    if [ -f /run/secrets/ca ]; then export PIP_CERT=/run/secrets/ca; fi; \
    pip install --no-cache-dir -r /source/backend/requirements.txt; \
    useradd -u 10001 -m store; \
    mkdir -p instance/uploads /store/pages-site; \
    chown -R store instance; \
    cp -r /source/backend/app /source/backend/migrations /source/backend/run.py .; \
    cp /source/pages-site/catalog.json /store/pages-site/
RUN chmod -R a+rX app migrations run.py /store/pages-site
USER store
CMD ["gunicorn","--bind=0.0.0.0:5001","--workers=2","--threads=4","--timeout=60","run:app"]
