// FILE: Dockerfile
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    LISTEN_HOST=0.0.0.0 \
    LISTEN_PORT=8000 \
    WHISPER_MODEL_CACHE_DIR=/tmp/whisper-models \
    UPLOAD_TEMP_DIR=/tmp/uploads

WORKDIR /srv

# Create an unprivileged user and the writable directories used at runtime
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --home-dir /srv --shell /usr/sbin/nologin app \
    && mkdir -p /tmp/whisper-models /tmp/uploads \
    && chown -R app:app /tmp/whisper-models /tmp/uploads /srv

# Install dependencies first to take advantage of layer caching
COPY requirements.txt ./
RUN pip install -r requirements.txt

# Copy the application package
COPY --chown=app:app app/ ./app/

USER app

EXPOSE 8000

# Shell form so LISTEN_HOST and LISTEN_PORT are expanded at container start;
# exec replaces the shell so uvicorn receives stop signals directly.
CMD ["sh", "-c", "exec uvicorn app.main:app --host \"${LISTEN_HOST:-0.0.0.0}\" --port \"${LISTEN_PORT:-8000}\""]