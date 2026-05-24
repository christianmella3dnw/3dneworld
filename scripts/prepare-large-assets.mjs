import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PAGES_MAX_ASSET_BYTES,
  rewriteLargeAssetReferences,
  toLargeAssetPublicUrl,
  toPosixPath
} from './lib/large-assets.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const R2_DIR = path.join(ROOT_DIR, 'r2-assets');
const ASSET_ORIGIN = process.env.LARGE_ASSET_ORIGIN || 'https://assets.3dneworld.com';
const MANIFEST_PATH = path.join(R2_DIR, '.large-assets-manifest.json');
const TEXT_EXTENSIONS = new Set(['.css', '.html', '.js', '.json', '.svg', '.txt', '.xml']);

const publicRoot = path.resolve(PUBLIC_DIR);
const r2Root = path.resolve(R2_DIR);

await main();

async function main() {
  const files = await listFiles(PUBLIC_DIR);
  const largeAssets = [];

  for (const filePath of files) {
    const fileStat = await stat(filePath);
    if (fileStat.size <= PAGES_MAX_ASSET_BYTES) {
      continue;
    }

    const relativePath = toPosixPath(path.relative(PUBLIC_DIR, filePath));
    const targetPath = path.join(R2_DIR, relativePath);
    assertInside(publicRoot, filePath);
    assertInside(r2Root, targetPath);

    await mkdir(path.dirname(targetPath), { recursive: true });
    await copyFile(filePath, targetPath);
    await rm(filePath);

    largeAssets.push({
      relativePath,
      publicUrl: toLargeAssetPublicUrl(relativePath, ASSET_ORIGIN),
      bytes: fileStat.size
    });
  }

  const existingLargeAssets = await readExistingLargeAssets();
  const assetsForRewrite =
    largeAssets.length > 0
      ? largeAssets
      : existingLargeAssets.length > 0
        ? existingLargeAssets
        : await listExistingR2Assets();
  if (assetsForRewrite.length > 0) {
    await rewriteTextFiles(PUBLIC_DIR, assetsForRewrite);
  }

  await mkdir(R2_DIR, { recursive: true });
  await writeFile(
    MANIFEST_PATH,
    `${JSON.stringify(
      {
        assetOrigin: ASSET_ORIGIN,
        maxPagesAssetBytes: PAGES_MAX_ASSET_BYTES,
        assets: assetsForRewrite
      },
      null,
      2
    )}\n`
  );

  console.log(`Large assets prepared for R2: ${largeAssets.length}`);
  for (const asset of assetsForRewrite) {
    console.log(`${formatBytes(asset.bytes)} ${asset.relativePath} -> ${asset.publicUrl}`);
  }
}

async function readExistingLargeAssets() {
  try {
    const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
    return Array.isArray(manifest.assets) ? manifest.assets : [];
  } catch {
    return [];
  }
}

async function listExistingR2Assets() {
  try {
    const files = await listFiles(R2_DIR);
    const assets = [];

    for (const filePath of files) {
      if (path.basename(filePath) === '.large-assets-manifest.json') {
        continue;
      }

      const fileStat = await stat(filePath);
      const relativePath = toPosixPath(path.relative(R2_DIR, filePath));
      assets.push({
        relativePath,
        publicUrl: toLargeAssetPublicUrl(relativePath, ASSET_ORIGIN),
        bytes: fileStat.size
      });
    }

    return assets;
  } catch {
    return [];
  }
}

async function rewriteTextFiles(rootDir, largeAssets) {
  const files = await listFiles(rootDir);

  for (const filePath of files) {
    if (!TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase())) {
      continue;
    }

    const content = await readFile(filePath, 'utf8');
    const rewritten = rewriteLargeAssetReferences(content, largeAssets);
    if (rewritten !== content) {
      await writeFile(filePath, rewritten);
    }
  }
}

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(fullPath)));
    } else if (entry.isFile()) {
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

function formatBytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}
