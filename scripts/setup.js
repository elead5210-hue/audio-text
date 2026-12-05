// FILE: scripts/setup.js
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VENV_DIR = path.join(ROOT, '.venv');
const REQUIREMENTS = path.join(ROOT, 'requirements.txt');
const ENV_EXAMPLE = path.join(ROOT, '.env.example');
const ENV_FILE = path.join(ROOT, '.env');

const IS_WINDOWS = process.platform === 'win32';
const VENV_PYTHON = IS_WINDOWS
  ? path.join(VENV_DIR, 'Scripts', 'python.exe')
  : path.join(VENV_DIR, 'bin', 'python');

const PYTHON_MAJOR = 3;
const MIN_MINOR = 9;
// onnxruntime (required by faster-whisper) has no wheels for newer versions yet.
const MAX_MINOR = 14;
const SUPPORTED_RANGE = `${PYTHON_MAJOR}.${MIN_MINOR} to ${PYTHON_MAJOR}.${MAX_MINOR}`;

const INSTALL_HELP =
  'Install a supported version, for example with "brew install python@3.13" on macOS\n' +
  'or from https://www.python.org/downloads/, make sure it is on your PATH,\n' +
  'then run this script again.';

class SetupError extends Error {}

function log(message) {
  console.log(`[setup] ${message}`);
}

function getPythonVersion(command, args) {
  const result = spawnSync(
    command,
    [...args, '-c', 'import sys; print("%d.%d.%d" % sys.version_info[:3])'],
    { encoding: 'utf8', windowsHide: true }
  );

  if (result.error || result.status !== 0) {
    return null;
  }

  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(result.stdout.trim());
  if (!match) {
    return null;
  }

  return {
    text: match[0],
    major: Number(match[1]),
    minor: Number(match[2]),
  };
}

function isSupported(version) {
  return (
    version.major === PYTHON_MAJOR && version.minor >= MIN_MINOR && version.minor <= MAX_MINOR
  );
}

function pythonCandidates() {
  const versions = [];
  for (let minor = MAX_MINOR; minor >= MIN_MINOR; minor -= 1) {
    versions.push(`${PYTHON_MAJOR}.${minor}`);
  }

  return [
    ...versions.map((version) => ({ command: `python${version}`, args: [] })),
    ...(IS_WINDOWS ? versions.map((version) => ({ command: 'py', args: [`-${version}`] })) : []),
    { command: 'python3', args: [] },
    { command: 'python', args: [] },
    { command: 'py', args: ['-3'] },
  ];
}

function findPython() {
  const rejected = [];

  for (const candidate of pythonCandidates()) {
    const version = getPythonVersion(candidate.command, candidate.args);
    if (!version) {
      continue;
    }

    const label = [candidate.command, ...candidate.args].join(' ');
    if (isSupported(version)) {
      return { ...candidate, label, version };
    }
    rejected.push(`${label} (${version.text})`);
  }

  const found = rejected.length
    ? ` Found only unsupported versions: ${rejected.join(', ')}.`
    : '';
  throw new SetupError(`Python ${SUPPORTED_RANGE} was not found.${found}\n${INSTALL_HELP}`);
}

function run(command, args, description) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });

  if (result.error) {
    throw new SetupError(`${description} failed: ${result.error.message}`);
  }
  if (result.signal) {
    throw new SetupError(`${description} was interrupted by signal ${result.signal}.`);
  }
  if (result.status !== 0) {
    throw new SetupError(`${description} failed with exit code ${result.status}.`);
  }
}

function removeVenv() {
  try {
    fs.rmSync(VENV_DIR, { recursive: true, force: true });
  } catch (error) {
    throw new SetupError(
      `Could not remove the old .venv folder: ${error.message}\n` +
        'Delete it manually and run this script again.'
    );
  }
}

function ensureVenv() {
  const exists = fs.existsSync(VENV_DIR);
  let problem = null;

  if (exists) {
    const version = getPythonVersion(VENV_PYTHON, []);
    if (version && isSupported(version)) {
      log(`Using existing virtual environment (Python ${version.text}).`);
      return;
    }
    problem = version
      ? `The existing .venv uses unsupported Python ${version.text}.`
      : 'The existing .venv is broken or was created on another system.';
    log(problem);
  }

  // Find a replacement first, so .venv is left untouched if there is none.
  const python = findPython();

  if (exists) {
    log('Removing the old .venv...');
    removeVenv();
  }

  log(`Creating .venv with ${python.label} (Python ${python.version.text})...`);

  try {
    run(python.command, [...python.args, '-m', 'venv', VENV_DIR], 'Creating the virtual environment');
  } catch (error) {
    // Remove the partial folder so that the next run starts cleanly.
    fs.rmSync(VENV_DIR, { recursive: true, force: true });
    throw new SetupError(
      `${error.message}\n` +
        'On Debian or Ubuntu you may need to install the venv package first: ' +
        'sudo apt install python3-venv'
    );
  }
}

function installRequirements() {
  if (!fs.existsSync(REQUIREMENTS)) {
    throw new SetupError('requirements.txt was not found in the project root.');
  }

  log('Installing Python dependencies (this can take a few minutes)...');
  run(
    VENV_PYTHON,
    ['-m', 'pip', 'install', '-r', REQUIREMENTS],
    'Installing dependencies from requirements.txt'
  );
}

function ensureEnvFile() {
  if (fs.existsSync(ENV_FILE)) {
    log('.env already exists, leaving it unchanged.');
    return;
  }
  if (!fs.existsSync(ENV_EXAMPLE)) {
    throw new SetupError('.env.example was not found, so .env could not be created.');
  }

  fs.copyFileSync(ENV_EXAMPLE, ENV_FILE, fs.constants.COPYFILE_EXCL);
  log('Created .env from .env.example.');
}

function main() {
  ensureVenv();
  installRequirements();
  ensureEnvFile();
  log('Setup complete.');
}

try {
  main();
} catch (error) {
  const message = error instanceof SetupError ? error.message : error.stack || String(error);
  console.error(`[setup] ERROR: ${message}`);
  process.exitCode = 1;
}