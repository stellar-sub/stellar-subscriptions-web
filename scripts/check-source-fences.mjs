// Markdown fences inside source files break compilers (#478).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = /\.(ts|tsx|js|mjs|yml|yaml)$/;
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (['.git', 'node_modules', 'dist', '.next'].includes(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (SOURCE.test(name)) out.push(path);
  }
  return out;
}

let failed = false;
for (const file of walk('.')) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (line.trim().startsWith('```')) {
      console.error(`Markdown fence in source: ${file}:${i + 1}`);
      failed = true;
    }
  });
}
if (failed) process.exit(1);
console.log('No Markdown fences found in source files.');
