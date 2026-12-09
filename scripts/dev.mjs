import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

const server = spawn(process.execPath, ['server.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '3001' },
});

const vite = spawn(npxCmd, ['vite', '--host', '127.0.0.1', '--port', '5173'], {
  stdio: 'inherit',
  shell: isWin,
});

function shutdown() {
  server.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('exit', (code) => {
  if (code !== 0) process.exit(code ?? 1);
});
vite.on('exit', (code) => {
  if (code !== 0) process.exit(code ?? 1);
});
