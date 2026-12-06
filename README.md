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
├── package.json        # npm commands (setup, start)
├── requirements.txt    # Python dependencies
├── scripts/
│   ├── setup.js        # Creates .venv, installs dependencies, creates .env
│   └── start.js        # Loads .env and starts the server
└── app/
    ├── __init__.py
    ├── config.py       # Loads and validates configuration
    ├── main.py         # FastAPI application (served with uvicorn)
    └── transcriber.py  # Audio transcription logic
```

## Requirements

- Python 3.9 to 3.14
- The packages listed in `requirements.txt`
- Node.js 14.14 or newer with npm (only for the npm commands)

Python 3.15 is not supported yet: `onnxruntime`, which `faster-whisper`
requires, has no compatible package for it, so installing the dependencies
fails.

### Installing a supported Python version

On macOS with Homebrew:

```bash
brew install python@3.13
```

On other systems, install a supported version from
https://www.python.org/downloads/ or with your package manager, and make sure
it is on your `PATH`. Newer versions can stay installed. Then run setup again:

```bash
npm run setup
```

## Quick start with npm

Run these commands from the project root:

```bash
npm run setup
npm start
```

- `npm run setup` creates the `.venv` virtual environment with a supported
  Python version if it is missing. If an existing `.venv` is broken or uses an
  unsupported version, setup replaces it, but only after finding a supported
  interpreter (any packages you added to it yourself are removed). It then
  installs `requirements.txt` into `.venv`, and copies `.env.example` to `.env`
  if `.env` does not exist. An existing `.env` is never overwritten. There
  is no need to activate the virtual environment or run `npm install`.
- `npm start` loads `.env` and starts the server, by default on
  `0.0.0.0:8000`. Change this with `LISTEN_HOST` and `LISTEN_PORT`.
  Variables already set in your shell take precedence over values in `.env`.
  Press `Ctrl+C` to stop the server.

The first start may take a while because the Whisper model is downloaded.
Once the server is ready, check it from a second terminal:

```bash
curl http://localhost:8000/health
```

A ready service returns `{"status": "ok", "model_loaded": true}`. If you
changed `LISTEN_PORT`, use that port in the URL.

On Debian or Ubuntu, you may need to run `sudo apt install python3-venv`
before setup can create the virtual environment.

## Manual setup

1. Create and activate a virtual environment using a supported Python version
   (3.13 is shown here). If `.venv` already exists with an unsupported version,
   delete it first.

   ```bash
   python3.13 -m venv .venv    # On Windows: py -3.13 -m venv .venv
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

The application reads its configuration from environment variables.
`npm start` and Docker Compose load them from a `.env` file in the project
root; running `uvicorn` directly does not load `.env`. The file
`.env.example` lists every supported setting. Copy it to `.env` (or run
`npm run setup`) and adjust the values for your environment (for example,
model options).

By default, uploads with the `.ogg` and `.m4a` extensions are accepted. Change
the accepted formats with `ALLOWED_EXTENSIONS` and `ALLOWED_CONTENT_TYPES`
(comma-separated lists). The m4a defaults for content types are `audio/mp4`,
`audio/x-m4a`, `audio/m4a`, `audio/aac` and `video/mp4`.

Do not commit your real `.env` file to version control.

## Usage

The application is a FastAPI service served with uvicorn. Start it with
`npm start`, or run uvicorn yourself from the project root with the virtual
environment activated:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The service exposes:

- `GET /health` returns `{"status": "ok", "model_loaded": true|false}`.
- `POST /transcribe` accepts a multipart upload in the `file` field (an
  `.ogg` or `.m4a` file by default) and returns JSON with `text`, `language`
  and `duration`.

Example:

```bash
curl -F "file=@sample.ogg;type=audio/ogg" http://localhost:8000/transcribe
```

To transcribe an m4a file:

```bash
curl -F "file=@sample.m4a;type=audio/mp4" http://localhost:8000/transcribe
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