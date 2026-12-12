import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Publish dist/ to the gh-pages branch that GitHub Pages serves.
 * Run with `npm run deploy` after committing your source changes.
 */
const repo = process.env.GH_PAGES_REPO || 'https://github.com/Princeg0210/3d-restaurant-creation.git';
const dist = path.resolve('dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('No dist/index.html - run npm run build first.');
  process.exit(1);
}
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ghpages-'));
fs.cpSync(dist, work, { recursive: true });
fs.writeFileSync(path.join(work, '.nojekyll'), '');
const run = (cmd) => execSync(cmd, { cwd: work, stdio: 'inherit' });
run('git init -q -b gh-pages');
run('git add -A');
run('git -c user.name=Princeg0210 -c user.email=Princeg0210@users.noreply.github.com commit -q -m "Deploy: static build of The Terrace"');
run('git push -f ' + repo + ' gh-pages');
fs.rmSync(work, { recursive: true, force: true });
console.log('Deployed to https://princeg0210.github.io/3d-restaurant-creation/');
