// Fails fast on invalid JSON anywhere in the repository (#478).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (name.endsWith('.json')) out.push(path);
  }
  return out;
}

let failed = false;
for (const file of walk('.')) {
  try { JSON.parse(readFileSync(file, 'utf8')); }
  catch (err) { console.error(`Invalid JSON: ${file}: ${err.message}`); failed = true; }
}
if (failed) process.exit(1);
console.log('All JSON files parse successfully.');
