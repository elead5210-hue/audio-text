// FILE: scripts/start.js
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');

const IS_WINDOWS = process.platform === 'win32';
const VENV_PYTHON = IS_WINDOWS
  ? path.join(ROOT, '.venv', 'Scripts', 'python.exe')
  : path.join(ROOT, '.venv', 'bin', 'python');

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = '8000';

function log(message) {
  console.log(`[start] ${message}`);
}

function fail(message) {
  console.error(`[start] ERROR: ${message}`);
  process.exit(1);
}

function parseValue(raw) {
  const value = raw.trim();
  const quoted = /^(["'])(.*?)\1\s*(?:#.*)?$/.exec(value);
  if (quoted) {
    return quoted[2];
  }
  // In unquoted values, "#" starts a comment only at the start or after whitespace.
  return value.replace(/(^|\s)#.*$/, '').trim();
}

function parseEnv(content) {
  const entries = {};

  for (const line of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (match) {
      entries[match[1]] = parseValue(match[2]);
    }
  }

  return entries;
}

function buildEnvironment() {
  // Copying process.env into a plain object loses the case-insensitive lookup
  // that Windows provides, so names are compared explicitly there.
  const env = { ...process.env };
  const normalize = (name) => (IS_WINDOWS ? name.toUpperCase() : name);
  const shellNames = new Set(Object.keys(env).map(normalize));

  if (!fs.existsSync(ENV_FILE)) {
    log('No .env file found, using shell variables and built-in defaults.');
    return env;
  }

  let content;
  try {
    content = fs.readFileSync(ENV_FILE, 'utf8');
  } catch (error) {
    fail(`Could not read .env: ${error.message}`);
  }

  for (const [name, value] of Object.entries(parseEnv(content))) {
    if (!shellNames.has(normalize(name))) {
      env[name] = value;
    }
  }

  log('Loaded settings from .env (shell variables take precedence).');
  return env;
}

function getSetting(env, name, fallback) {
  // On Windows the shell may define the name with different casing.
  const key = IS_WINDOWS
    ? Object.keys(env).find((candidate) => candidate.toUpperCase() === name)
    : name;
  const value = ((key && env[key]) || '').trim();
  return value || fallback;
}

function startServer() {
  if (!fs.existsSync(VENV_PYTHON)) {
    fail('The .venv virtual environment is missing or incomplete. Run "node scripts/setup.js" first.');
  }

  const env = buildEnvironment();
  const host = getSetting(env, 'LISTEN_HOST', DEFAULT_HOST);
  const port = getSetting(env, 'LISTEN_PORT', DEFAULT_PORT);

  log(`Starting uvicorn on ${host}:${port}...`);

  const child = spawn(
    VENV_PYTHON,
    ['-m', 'uvicorn', 'app.main:app', '--host', host, '--port', port],
    { cwd: ROOT, env, stdio: 'inherit' }
  );

  const handlers = {};
  const signals = IS_WINDOWS ? ['SIGINT', 'SIGTERM', 'SIGBREAK'] : ['SIGINT', 'SIGTERM', 'SIGHUP'];

  for (const signal of signals) {
    handlers[signal] = () => {
      // Windows delivers console events to the child itself, and so does a
      // terminal for Ctrl+C. Sending it again would force uvicorn to quit
      // without shutting down cleanly (or kill it outright on Windows).
      const alreadyDelivered =
        (IS_WINDOWS && signal !== 'SIGTERM') || (signal === 'SIGINT' && process.stdin.isTTY);
      if (!alreadyDelivered) {
        child.kill(signal);
      }
    };
    process.on(signal, handlers[signal]);
  }

  child.on('error', (error) => {
    fail(`Could not start the server: ${error.message}`);
  });

  child.on('exit', (code, signal) => {
    for (const [name, handler] of Object.entries(handlers)) {
      process.removeListener(name, handler);
    }

    if (signal) {
      process.exitCode = 128 + (os.constants.signals[signal] || 0);
    } else {
      process.exitCode = code === null ? 1 : code;
    }
  });
}

startServer();