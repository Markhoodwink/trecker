import { spawnSync } from 'node:child_process';
import esbuild from 'esbuild';

const isWin = process.platform === 'win32';
const viteBin = isWin ? 'node_modules\\.bin\\vite.cmd' : 'node_modules/.bin/vite';

console.log('[build] Сборка клиентского PWA (Vite)...');
const clientRes = spawnSync(viteBin, ['build'], {
  stdio: 'inherit',
  shell: isWin,
});

if (clientRes.status !== 0) {
  process.exit(clientRes.status ?? 1);
}

console.log('[build] Сборка серверного API (esbuild)...');
await esbuild.build({
  entryPoints: ['server/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outfile: 'dist-server/index.js',
  sourcemap: false,
});

console.log('[build] Готово: dist/ и dist-server/index.js');
