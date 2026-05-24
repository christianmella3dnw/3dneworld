import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  extractSameOriginAssetUrls,
  rewriteSameOriginUrls,
  toOutputPath
} from './lib/site-utils.mjs';

const SITE_ORIGIN = 'https://3dneworld.com';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PAGE_LIMIT = numberFromEnv('SNAPSHOT_PAGE_LIMIT');
const ASSET_LIMIT = numberFromEnv('SNAPSHOT_ASSET_LIMIT');
const CONCURRENCY = numberFromEnv('SNAPSHOT_CONCURRENCY') || 8;

const pageFailures = [];
const assetFailures = [];
const downloadedAssetPaths = new Map();

await main();

async function main() {
  await mkdir(PUBLIC_DIR, { recursive: true });

  const pageUrls = await getSitemapPageUrls();
  const selectedPageUrls = PAGE_LIMIT ? pageUrls.slice(0, PAGE_LIMIT) : pageUrls;
  const assetQueue = new Set();

  console.log(`Snapshot source: ${SITE_ORIGIN}`);
  console.log(`Pages in sitemap: ${pageUrls.length}`);
  console.log(`Pages selected: ${selectedPageUrls.length}`);

  await runPool(selectedPageUrls, CONCURRENCY, async (href, index) => {
    const assets = await snapshotPage(href);
    for (const asset of assets) {
      assetQueue.add(asset);
    }
    if ((index + 1) % 25 === 0 || index + 1 === selectedPageUrls.length) {
      console.log(`Pages saved: ${index + 1}/${selectedPageUrls.length}`);
    }
  });

  const assetUrls = Array.from(assetQueue);
  const selectedAssetUrls = ASSET_LIMIT ? assetUrls.slice(0, ASSET_LIMIT) : assetUrls;
  console.log(`Initial same-origin assets: ${assetUrls.length}`);
  console.log(`Assets selected: ${selectedAssetUrls.length}`);

  await drainAssetQueue(selectedAssetUrls);

  const manifest = {
    source: SITE_ORIGIN,
    createdAt: new Date().toISOString(),
    pages: {
      total: pageUrls.length,
      selected: selectedPageUrls.length,
      failures: pageFailures
    },
    assets: {
      downloaded: downloadedAssetPaths.size,
      failures: assetFailures
    }
  };

  await writeFile(
    path.join(PUBLIC_DIR, '.snapshot-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`
  );

  console.log(`Assets saved: ${downloadedAssetPaths.size}`);
  console.log(`Page failures: ${pageFailures.length}`);
  console.log(`Asset failures: ${assetFailures.length}`);

  if (pageFailures.length > 0) {
    process.exitCode = 1;
  }
}

async function getSitemapPageUrls() {
  const rootSitemap = await fetchText(`${SITE_ORIGIN}/wp-sitemap.xml`);
  const sitemapUrls = extractLocs(rootSitemap).filter((href) => href.endsWith('-sitemap.xml'));
  const pageUrls = new Set();

  for (const sitemapUrl of sitemapUrls) {
    const xml = await fetchText(sitemapUrl);
    for (const href of extractLocs(xml)) {
      if (href.startsWith(SITE_ORIGIN)) {
        pageUrls.add(href);
      }
    }
  }

  return Array.from(pageUrls);
}

async function snapshotPage(href) {
  const pageUrl = new URL(href);

  try {
    const html = await fetchText(pageUrl.href);
    const assets = extractSameOriginAssetUrls(html, pageUrl);
    const rewrittenHtml = rewriteSameOriginUrls(html, SITE_ORIGIN);
    await writePublicFile(toOutputPath(pageUrl), rewrittenHtml);
    return assets;
  } catch (error) {
    pageFailures.push({ url: pageUrl.href, error: error.message });
    console.warn(`Page failed: ${pageUrl.href} (${error.message})`);
    return new Set();
  }
}

async function drainAssetQueue(initialUrls) {
  const queue = [...initialUrls];
  let cursor = 0;

  async function worker() {
    while (cursor < queue.length) {
      const current = queue[cursor];
      cursor += 1;

      const discovered = await snapshotAsset(current);
      for (const href of discovered) {
        if (!queue.includes(href) && (!ASSET_LIMIT || queue.length < ASSET_LIMIT)) {
          queue.push(href);
        }
      }

      if (downloadedAssetPaths.size > 0 && downloadedAssetPaths.size % 100 === 0) {
        console.log(`Assets saved: ${downloadedAssetPaths.size}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
}

async function runPool(items, concurrency, workerFn) {
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await workerFn(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
}

async function snapshotAsset(href) {
  const assetUrl = new URL(href);
  const outputPath = toOutputPath(assetUrl);

  if (downloadedAssetPaths.has(outputPath)) {
    return new Set();
  }

  downloadedAssetPaths.set(outputPath, assetUrl.href);

  try {
    const response = await fetchWithRetry(assetUrl.href);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') ?? '';
    const bytes = Buffer.from(await response.arrayBuffer());

    if (isTextAsset(contentType, outputPath)) {
      const text = rewriteSameOriginUrls(bytes.toString('utf8'), SITE_ORIGIN);
      const discovered = extractSameOriginAssetUrls(text, assetUrl);
      await writePublicFile(outputPath, text);
      return discovered;
    }

    await writePublicFile(outputPath, bytes);
    return new Set();
  } catch (error) {
    assetFailures.push({ url: assetUrl.href, outputPath, error: error.message });
    console.warn(`Asset failed: ${assetUrl.href} (${error.message})`);
    return new Set();
  }
}

async function fetchText(href) {
  const response = await fetchWithRetry(href);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.text();
}

async function fetchWithRetry(href, attempts = 3) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(href, {
        headers: {
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) 3DNeWorld static migration'
        }
      });
    } catch (error) {
      lastError = error;
      await delay(attempt * 750);
    }
  }

  throw lastError;
}

async function writePublicFile(relativePath, content) {
  const outputPath = path.join(PUBLIC_DIR, relativePath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, content);
}

function extractLocs(xml) {
  return Array.from(xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?(.+?)(?:\]\]>)?\s*<\/loc>/gis), (match) =>
    decodeXml(match[1].trim())
  );
}

function decodeXml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
}

function isTextAsset(contentType, outputPath) {
  return (
    contentType.startsWith('text/') ||
    contentType.includes('javascript') ||
    contentType.includes('json') ||
    outputPath.endsWith('.css') ||
    outputPath.endsWith('.js') ||
    outputPath.endsWith('.json') ||
    outputPath.endsWith('.svg')
  );
}

function numberFromEnv(name) {
  const value = process.env[name];
  if (!value) {
    return 0;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
