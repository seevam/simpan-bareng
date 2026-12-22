import { spawn } from 'node:child_process'

const api = spawn(process.execPath, ['--experimental-sqlite', 'server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '8787' },
})

const web = spawn(process.execPath, ['./node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', '5173'], {
  stdio: 'inherit',
})

function shutdown() {
  api.kill('SIGTERM')
  web.kill('SIGTERM')
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
api.on('exit', (code) => {
  if (code) process.exit(code)
})
