import { spawn } from 'node:child_process';
import path from 'node:path';

const tsxEntry = path.resolve('node_modules/tsx/dist/cli.mjs');
const viteEntry = path.resolve('node_modules/vite/bin/vite.js');

const serverProc = spawn(process.execPath, [tsxEntry, 'watch', 'server/index.ts'], {
  stdio: 'inherit',
});

const clientProc = spawn(process.execPath, [viteEntry], {
  stdio: 'inherit',
});

const shutdown = () => {
  serverProc.kill('SIGINT');
  clientProc.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
serverProc.on('exit', (code) => {
  if (code && code !== 0) {
    clientProc.kill('SIGINT');
    process.exit(code);
  }
});
clientProc.on('exit', (code) => {
  if (code && code !== 0) {
    serverProc.kill('SIGINT');
    process.exit(code);
  }
});
