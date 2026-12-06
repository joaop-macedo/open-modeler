// Post-build: lock the single-file app down with a hash-based Content-Security-Policy.
// No network access at all (connect-src 'none'); only the inlined, hashed script may run.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = new URL('../dist/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');
const hashes = [];
const re = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
let m;
while ((m = re.exec(html))) {
  if (m[1].trim()) hashes.push(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
}
if (!hashes.length) throw new Error('csp: no inline script found in dist/index.html');
const csp = [
  "default-src 'none'",
  `script-src ${hashes.join(' ')}`,
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');
if (!html.includes('<!--CSP-->')) throw new Error('csp: placeholder missing');
html = html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${csp}" />`);
writeFileSync(file, html);
console.log(`csp: ${hashes.length} script hash(es) written`);
