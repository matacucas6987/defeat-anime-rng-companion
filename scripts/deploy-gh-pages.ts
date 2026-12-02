import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const TMP = path.join(ROOT, '.gh-pages-tmp');

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html no existe. Ejecuta npm run build:all primero.');
  process.exit(1);
}

const remoteUrl = git(ROOT, ['remote', 'get-url', 'origin']);
const userName = git(ROOT, ['config', 'user.name']) || 'matacucas6987';
const userEmail = git(ROOT, ['config', 'user.email']) || '235954398+matacucas6987@users.noreply.github.com';

fs.rmSync(TMP, { recursive: true, force: true });
fs.cpSync(DIST, TMP, { recursive: true });

try {
  git(TMP, ['init', '-b', 'gh-pages']);
  git(TMP, ['config', 'user.name', userName]);
  git(TMP, ['config', 'user.email', userEmail]);
  git(TMP, ['add', '-A']);
  git(TMP, ['commit', '-m', `Deploy GitHub Pages (${new Date().toISOString()})`]);
  git(TMP, ['remote', 'add', 'origin', remoteUrl]);
  execFileSync('git', ['push', '--force', 'origin', 'gh-pages:gh-pages'], {
    cwd: TMP,
    stdio: 'inherit',
  });
  console.log('Rama gh-pages publicada correctamente en', remoteUrl);
} finally {
  fs.rmSync(TMP, { recursive: true, force: true });
}
