// FILE: audio-to-text/README.md
# audio-to-text

A small Python application that transcribes audio files to text.

## Project Structure

```
audio-to-text/
├── .dockerignore       # Files excluded from the Docker build context
├── .env.example        # Template for environment configuration
├── Dockerfile          # Container image definition
├── docker-compose.yml  # Local Docker run configuration
├── requirements.txt    # Python dependencies
└── app/
    ├── __init__.py
    ├── config.py       # Loads and validates configuration
    ├── main.py         # FastAPI application (served with uvicorn)
    └── transcriber.py  # Audio transcription logic
```

## Requirements

- Python 3.9 or newer
- The packages listed in `requirements.txt`

## Setup

1. Create and activate a virtual environment:

   ```bash
   python -m venv .venv
   source .venv/bin/activate   # On Windows: .venv\Scripts\activate
   ```

2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Create your local configuration file from the template:

   ```bash
   cp .env.example .env
   ```

## Configuration

Configuration is read from a `.env` file in the project root. The file
`.env.example` lists every supported setting. Copy it to `.env` and fill in
the values for your environment (for example, any API keys or model options).

Do not commit your real `.env` file to version control.

## Usage

The application is a FastAPI service served with uvicorn. Run it from the
project root:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The service exposes:

- `GET /health` returns `{"status": "ok", "model_loaded": true|false}`.
- `POST /transcribe` accepts a multipart upload in the `file` field (an
  `.ogg` file by default) and returns JSON with `text`, `language` and
  `duration`.

Example:

```bash
curl -F "file=@sample.ogg;type=audio/ogg" http://localhost:8000/transcribe
```

The Whisper model is loaded at startup and downloaded on first run, so the
service may take a while before it is ready.

## Docker

The service can be run in a container without installing Python locally.

### Build the image

```bash
docker build -t audio-text .
```

### Run with Docker

```bash
docker run --rm -p 8000:8000 \
  --env-file .env \
  -v whisper-models:/tmp/whisper-models \
  audio-text
```

Omit `--env-file .env` to use the built-in defaults.

### Run with Docker Compose

```bash
cp .env.example .env   # optional; defaults are used if .env is missing
docker compose up --build
```

Compose builds the image, maps port 8000, loads `.env` if present, and
restarts the container unless it is stopped manually.

### Configuration

Pass settings to the container through your `.env` file (see
`.env.example` for every supported variable). If you change `LISTEN_PORT`,
change the published port mapping to match.

### Model cache

The Whisper model is downloaded to `/tmp/whisper-models` inside the
container. The Compose file mounts a named volume (`whisper-models`) there so
the model is not downloaded again each time the container starts. Remove it
with `docker compose down -v` if you want a fresh download.

### Health check

Check that the service is up and the model is loaded:

```bash
curl http://localhost:8000/health
```

Compose also runs this check automatically; view the result with
`docker compose ps`. Allow a couple of minutes on first start while the model
downloads.

## Development

- Application settings live in `app/config.py`.
- Transcription logic lives in `app/transcriber.py`.
- The entry point is `app/main.py`.

## License

Add license information here.