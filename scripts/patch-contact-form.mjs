import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { patchContactFormHtml } from './lib/contact-form-html.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTACT_PAGE = path.join(ROOT_DIR, 'public', 'contacto-2-2', 'index.html');

const html = await readFile(CONTACT_PAGE, 'utf8');
const patched = patchContactFormHtml(html);
await writeFile(CONTACT_PAGE, patched);

console.log('Contact form patched: /contacto-2-2/ -> /api/contact');
