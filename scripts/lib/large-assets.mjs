export const PAGES_MAX_ASSET_BYTES = 25 * 1024 * 1024;

export function toLargeAssetPublicUrl(relativePath, assetOrigin) {
  return `${assetOrigin.replace(/\/+$/, '')}/${toPosixPath(relativePath)}`;
}

export function rewriteLargeAssetReferences(content, largeAssets) {
  let rewritten = content;

  for (const asset of largeAssets) {
    const rootRelativePath = `/${toPosixPath(asset.relativePath)}`;
    const escapedRootRelativePath = rootRelativePath.replaceAll('/', '\\/');
    const escapedPublicUrl = asset.publicUrl.replaceAll('/', '\\/');

    for (const downloadUrl of [
      `/descarga.php?file=${rootRelativePath}.pdf`,
      `/descarga.php?file=${rootRelativePath}`
    ]) {
      rewritten = rewritten
        .split(downloadUrl)
        .join(asset.publicUrl)
        .split(downloadUrl.replaceAll('/', '\\/'))
        .join(escapedPublicUrl);
    }

    rewritten = replaceRootRelativeReference(rewritten, rootRelativePath, asset.publicUrl);
    rewritten = replaceRootRelativeReference(rewritten, escapedRootRelativePath, escapedPublicUrl);
  }

  return rewritten;
}

export function toPosixPath(value) {
  return value.replaceAll('\\', '/').replace(/^\/+/, '');
}

function replaceRootRelativeReference(content, rootRelativePath, publicUrl) {
  const pattern = new RegExp(`(?<![A-Za-z0-9.:])${escapeRegExp(rootRelativePath)}`, 'g');
  return content.replace(pattern, publicUrl);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
