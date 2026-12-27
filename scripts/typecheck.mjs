import { spawnSync } from 'node:child_process';
import path from 'node:path';

const tscEntry = path.resolve('node_modules/typescript/bin/tsc');

const checks = [
  { label: 'client + shared', args: ['--noEmit', '-p', 'tsconfig.json'] },
  { label: 'server + scripts', args: ['--noEmit', '-p', 'tsconfig.server.json'] },
];

for (const check of checks) {
  console.log(`[typecheck] Проверка ${check.label}...`);
  const res = spawnSync(process.execPath, [tscEntry, ...check.args], {
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log('[typecheck] Ошибок типов не обнаружено.');
