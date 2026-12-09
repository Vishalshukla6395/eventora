import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const files = [];
function visit(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) visit(path);
    else if (path.endsWith('.js')) files.push(path);
  }
}
visit(resolve('src'));
for (const file of files) execFileSync(process.execPath, ['--check', file]);
console.info(
  `Validated JavaScript syntax in ${files.length} API files. The API runs directly on Node.js; no transpilation is required.`,
);
