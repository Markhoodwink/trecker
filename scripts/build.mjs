import { spawnSync } from 'node:child_process';
import path from 'node:path';
import esbuild from 'esbuild';

const viteEntry = path.resolve('node_modules/vite/bin/vite.js');

console.log('[build] Сборка клиентского PWA (Vite)...');
const clientRes = spawnSync(process.execPath, [viteEntry, 'build'], {
  stdio: 'inherit',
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
