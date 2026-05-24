const ASSET_EXTENSIONS = new Set([
  '.avif',
  '.css',
  '.eot',
  '.gif',
  '.ico',
  '.jpeg',
  '.jpg',
  '.js',
  '.json',
  '.map',
  '.mp4',
  '.otf',
  '.pdf',
  '.png',
  '.svg',
  '.ttf',
  '.webm',
  '.webp',
  '.woff',
  '.woff2'
]);

export function isHtmlUrl(url) {
  const pathname = url.pathname;
  if (pathname.endsWith('/')) {
    return true;
  }

  const lastSegment = pathname.split('/').pop() ?? '';
  return !lastSegment.includes('.');
}

export function toOutputPath(url) {
  let pathname = decodePathname(url.pathname).replace(/^\/+/, '');

  if (pathname === '') {
    return 'index.html';
  }

  if (isHtmlUrl(url)) {
    return pathname.endsWith('/') ? `${pathname}index.html` : `${pathname}/index.html`;
  }

  return sanitizeOutputPath(pathname);
}

export function rewriteSameOriginUrls(content, origin) {
  const parsedOrigin = new URL(origin);
  const hostVariants = [parsedOrigin.host];
  if (!parsedOrigin.host.startsWith('www.')) {
    hostVariants.push(`www.${parsedOrigin.host}`);
  }

  let rewritten = content;
  for (const host of hostVariants) {
    for (const protocol of ['https:', 'http:']) {
      const plainOrigin = `${protocol}//${host}`;
      const escapedOrigin = plainOrigin.replaceAll('/', '\\/');
      rewritten = rewritten.split(plainOrigin).join('').split(escapedOrigin).join('');
    }
  }

  return rewritten;
}

export function extractSameOriginAssetUrls(content, pageUrl) {
  const urls = new Set();
  const attrPattern = /\b(?:href|src|poster|data-src|data-lazy-src|data-bg|data-background)=["']([^"']+)["']/gi;
  const srcsetPattern = /\bsrcset=["']([^"']+)["']/gi;
  const cssUrlPattern = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;

  for (const value of matchValues(content, attrPattern)) {
    addAssetUrl(urls, value, pageUrl);
  }

  for (const srcset of matchValues(content, srcsetPattern)) {
    for (const part of srcset.split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      addAssetUrl(urls, candidate, pageUrl);
    }
  }

  for (const value of matchValues(content, cssUrlPattern)) {
    addAssetUrl(urls, value, pageUrl);
  }

  return urls;
}

export function isDownloadableAsset(url) {
  if (normalizeHost(url.host) !== '3dneworld.com') {
    return false;
  }

  const pathname = url.pathname;
  if (pathname.includes('/wp-admin/admin-ajax.php') || pathname.endsWith('/xmlrpc.php')) {
    return false;
  }

  const extension = extensionOf(pathname);
  return ASSET_EXTENSIONS.has(extension);
}

function addAssetUrl(urls, value, pageUrl) {
  if (!value || shouldIgnoreUrl(value)) {
    return;
  }

  let url;
  try {
    url = new URL(value, pageUrl);
  } catch {
    return;
  }

  if (isSameSiteUrl(url, pageUrl) && !isHtmlUrl(url) && isDownloadableAsset(url)) {
    url.protocol = pageUrl.protocol;
    url.host = pageUrl.host;
    urls.add(url.href);
  }
}

function* matchValues(content, pattern) {
  let match;
  while ((match = pattern.exec(content)) !== null) {
    yield match[1];
  }
}

function shouldIgnoreUrl(value) {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed === '' ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('javascript:')
  );
}

function extensionOf(pathname) {
  const filename = pathname.split('/').pop() ?? '';
  const dot = filename.lastIndexOf('.');
  return dot === -1 ? '' : filename.slice(dot).toLowerCase();
}

function isSameSiteUrl(url, pageUrl) {
  return normalizeHost(url.host) === normalizeHost(pageUrl.host);
}

function normalizeHost(host) {
  return host.toLowerCase().replace(/^www\./, '');
}

function decodePathname(pathname) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function sanitizeOutputPath(pathname) {
  return pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.replace(/[<>:"|?*]/g, '_'))
    .join('/');
}
