{
  "tasks": [
    {
      "path": ".env.example",
      "action": "modify",
      "description": "Add .m4a to ALLOWED_EXTENSIONS and the m4a content types (audio/mp4, audio/x-m4a, audio/m4a, audio/aac, video/mp4) to ALLOWED_CONTENT_TYPES",
      "needsFileContent": true,
      "needsMetadata": false,
      "confident": true
    },
    {
      "path": "README.md",
      "action": "modify",
      "description": "Document that .ogg and .m4a uploads are supported in the /transcribe description, add an m4a curl example, and update the configuration notes",
      "needsFileContent": true,
      "needsMetadata": false,
      "confident": true
    }
  ]
}