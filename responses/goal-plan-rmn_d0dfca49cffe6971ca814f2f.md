{
  "tasks": [
    {
      "path": "Dockerfile",
      "action": "create",
      "description": "Add a python:3.11-slim Dockerfile that installs requirements.txt, copies app/, creates /tmp/whisper-models and /tmp/uploads owned by a non-root user, exposes 8000, and starts uvicorn app.main:app using LISTEN_HOST and LISTEN_PORT",
      "needsFileContent": true,
      "needsMetadata": false,
      "confident": true
    }
  ]
}