{
  "tasks": [
    {
      "path": "docker-compose.yml",
      "action": "create",
      "description": "Add a docker-compose.yml with a single service that builds the Dockerfile, loads .env, maps port 8000, mounts a named volume at /tmp/whisper-models, and defines a /health healthcheck and a restart policy",
      "needsFileContent": true,
      "needsMetadata": false,
      "confident": true
    }
  ]
}