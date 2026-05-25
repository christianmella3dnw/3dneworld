import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  RETIRED_DOWNLOADS,
  removeRetiredDownloadLinks,
  retiredDownloadPaths
} from './lib/retired-downloads.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const R2_DIR = path.join(ROOT_DIR, 'r2-assets');
const R2_MANIFEST_PATH = path.join(R2_DIR, '.large-assets-manifest.json');

await main();

async function main() {
  const htmlFiles = await listFiles(PUBLIC_DIR, '.html');
  let changedHtml = 0;

  for (const filePath of htmlFiles) {
    const html = await readFile(filePath, 'utf8');
    const cleaned = removeRetiredDownloadLinks(html);
    if (cleaned !== html) {
      await writeFile(filePath, cleaned);
      changedHtml += 1;
    }
  }

  const removedFiles = [];
  for (const retiredPath of retiredDownloadPaths()) {
    for (const root of [PUBLIC_DIR, R2_DIR]) {
      const candidate = path.join(root, retiredPath);
      assertInside(path.resolve(root), candidate);
      try {
        await rm(candidate);
        removedFiles.push(path.relative(ROOT_DIR, candidate).replaceAll('\\', '/'));
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
  }

  await writeR2Manifest();

  console.log(`Retired download links removed from HTML files: ${changedHtml}`);
  console.log(`Retired download files removed: ${removedFiles.length}`);
  for (const file of removedFiles) {
    console.log(`- ${file}`);
  }
}

async function writeR2Manifest() {
  await mkdir(R2_DIR, { recursive: true });
  await writeFile(
    R2_MANIFEST_PATH,
    `${JSON.stringify(
      {
        assetOrigin: 'https://assets.3dneworld.com',
        maxPagesAssetBytes: 25 * 1024 * 1024,
        assets: []
      },
      null,
      2
    )}\n`
  );
}

async function listFiles(dir, extension) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(fullPath, extension)));
    } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === extension) {
      files.push(fullPath);
    }
  }

  return files;
}

function assertInside(root, candidate) {
  const resolved = path.resolve(candidate);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Refusing to operate outside ${root}: ${resolved}`);
  }
}
