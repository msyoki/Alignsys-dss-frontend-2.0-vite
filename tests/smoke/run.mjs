// Runs every smoke test against a fresh dev server on port 3010.
//   npm run smoke            (Chrome path: CHROME_PATH, default Windows install)
//   npm run smoke -- admin   only the tests whose file name contains "admin"
// Each test prints PASS/FAIL lines; any FAIL makes this exit with code 1.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync } from 'node:fs';

const PORT = 3010;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync('tests/smoke/shots', { recursive: true });

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { shell: true, stdio: 'ignore' });
const stop = () => { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); else server.kill(); };

let up = false;
for (let i = 0; i < 60 && !up; i++) {
  try { up = (await fetch(BASE)).ok; } catch { await new Promise((r) => setTimeout(r, 1000)); }
}
if (!up) { console.error('Dev server did not start'); stop(); process.exit(1); }
// Warm up: the first page load on a fresh server compiles a lot; tests shouldn't pay for it.
for (const path of ['/qr/preview/none', '/src/main.jsx', '/src/App.jsx']) { try { await (await fetch(BASE + path)).text(); } catch { /* ignore */ } }

let failed = 0;
for (const file of readdirSync('tests/smoke').filter((f) => f.endsWith('.mjs') && f !== 'run.mjs' && (!process.argv[2] || f.includes(process.argv[2]))).sort()) {
  const r = spawnSync('node', [`tests/smoke/${file}`], { encoding: 'utf8', env: { ...process.env, SMOKE_BASE: BASE }, timeout: 300000 });
  const lines = `${r.stdout}${r.stderr}`.split('\n').filter((l) => /^(PASS|FAIL)/.test(l));
  const fails = lines.filter((l) => l.startsWith('FAIL'));
  if (!lines.length) fails.push(`FAIL ${file}: no results (${(r.stderr || '').trim().split('\n').pop()})`);
  failed += fails.length;
  console.log(`${fails.length ? '✗' : '✓'} ${file}: ${lines.length - fails.length} passed, ${fails.length} failed`);
  fails.forEach((l) => console.log('   ' + l.slice(0, 220)));
}
stop();
process.exit(failed ? 1 : 0);
