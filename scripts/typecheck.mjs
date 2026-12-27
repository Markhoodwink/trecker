import { spawnSync } from 'node:child_process';

const isWin = process.platform === 'win32';
const tscBin = isWin ? 'node_modules\\.bin\\tsc.cmd' : 'node_modules/.bin/tsc';

const checks = [
  { label: 'client + shared', args: ['--noEmit', '-p', 'tsconfig.json'] },
  { label: 'server + scripts', args: ['--noEmit', '-p', 'tsconfig.server.json'] },
];

for (const check of checks) {
  console.log(`[typecheck] Проверка ${check.label}...`);
  const res = spawnSync(tscBin, check.args, {
    stdio: 'inherit',
    shell: isWin,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log('[typecheck] Ошибок типов не обнаружено.');
