#!/usr/bin/env node
// Starts the local Copilot bridge and the Seidr web app together: `pnpm start`.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appPort = 8080;
const bridgePort = Number(process.env.SEIDR_COPILOT_PORT || 3001);
const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  fail(`Seidr needs Node.js 22.18 or newer (found ${process.versions.node}). Install it from https://nodejs.org.`);
}

const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
if (!existsSync(viteBin) || !existsSync(join(root, 'node_modules', '@github', 'copilot-sdk'))) {
  fail('Dependencies are missing. Run "pnpm install" first.');
}

const portFree = (port) => new Promise((resolve) => {
  const probe = createServer()
    .once('error', () => resolve(false))
    .once('listening', () => probe.close(() => resolve(true)))
    .listen(port, '127.0.0.1');
});
for (const [port, what] of [[appPort, 'the Seidr web app'], [bridgePort, 'the Copilot bridge (set SEIDR_COPILOT_PORT to change it)']]) {
  if (!(await portFree(port))) fail(`Port ${port} is already in use; it is needed for ${what}. Close the other program or Seidr instance and try again.`);
}

const hasToken = ['GH_TOKEN', 'GITHUB_TOKEN', 'COPILOT_GITHUB_TOKEN'].some((name) => process.env[name]);
if (!hasToken && spawnSync('gh', ['--version'], { stdio: 'ignore', shell: false }).error) {
  console.log('ℹ GitHub CLI ("gh") was not found. Install it from https://cli.github.com and run "gh auth login --web"');
  console.log('  to use your GitHub Copilot account and private repositories (or sign in with "copilot login").\n');
}

const children = [];
let exiting = false;
const shutdown = (code = 0) => {
  if (exiting) return;
  exiting = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  setTimeout(() => process.exit(code), 500).unref();
};

const run = (label, args) => {
  const child = spawn(process.execPath, args, { cwd: root, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (stream, target) => {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) target.write(`[${label}] ${line}\n`);
    });
  };
  prefix(child.stdout, process.stdout);
  prefix(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (!exiting) {
      console.error(`\n✗ ${label} stopped (exit code ${code}). Shutting down Seidr.`);
      shutdown(code || 1);
    }
  });
  children.push(child);
};

run('copilot', ['--env-file-if-exists=.env', 'src/server/copilotServer.mjs']);
run('web', [viteBin]);

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
console.log(`Starting Seidr… open http://127.0.0.1:${appPort} once it is ready. Press Ctrl+C to stop.\n`);
