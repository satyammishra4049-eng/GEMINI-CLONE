require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');

const backendDir = __dirname;
const command = process.platform === 'win32' ? 'cmd.exe' : 'npx';
const args = process.platform === 'win32'
  ? ['/c', 'npx', 'tsx', 'src/server.ts']
  : ['tsx', 'src/server.ts'];

const child = spawn(command, args, {
  cwd: backendDir,
  stdio: 'inherit',
  shell: false
});

child.on('exit', (code) => {
  process.exit(code);
});

child.on('error', (err) => {
  console.error('Failed to start backend process:', err);
  process.exit(1);
});
