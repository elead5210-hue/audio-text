{
  "tasks": [
    {
      "path": ".dockerignore",
      "action": "create",
      "description": "Add a .dockerignore that excludes .env files, virtual environments, __pycache__, .git, .intentforge/, workflows/, responses/ and other non-runtime files from the Docker build context while keeping .env.example out of the image as well",
      "needsFileContent": true,
      "needsMetadata": false,
      "confident": true
    }
  ]
}