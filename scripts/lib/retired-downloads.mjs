export const RETIRED_DOWNLOADS = [
  {
    filename: 'Brochure_Rangevision-Smart.pdf',
    paths: ['wp-content/uploads/2015/06/Brochure_Rangevision-Smart.pdf']
  },
  {
    filename: 'Brochure_Range_Vision.pdf',
    paths: ['wp-content/uploads/2015/06/Brochure_Range_Vision.pdf']
  }
];

export function removeRetiredDownloadLinks(html) {
  let cleaned = html;

  for (const download of RETIRED_DOWNLOADS) {
    for (const retiredPath of download.paths) {
      const pathPattern = escapeRegExp(retiredPath);
      const filenamePattern = escapeRegExp(download.filename);

      cleaned = cleaned.replace(
        new RegExp(
          String.raw`<div class="wpb_text_column wpb_content_element\s*"\s*>\s*<div class="wpb_wrapper">\s*<div[^>]*>\s*<a[^>]+(?:${pathPattern}|${filenamePattern})[^>]*>.*?<\/a>\s*<\/div>\s*<\/div>\s*<\/div>`,
          'gis'
        ),
        ''
      );

      cleaned = cleaned.replace(
        new RegExp(
          String.raw`<div class="wpb_text_column wpb_content_element\s*"\s*>\s*<div[^>]*>\s*<a[^>]+(?:${pathPattern}|${filenamePattern})[^>]*>.*?<\/a>\s*<\/div>\s*<\/div>`,
          'gis'
        ),
        ''
      );

      cleaned = cleaned.replace(
        new RegExp(
          String.raw`<a\b[^>]*class="vc_icon_element-link"[^>]*href="[^"]*(?:${pathPattern}|${filenamePattern})[^"]*"[^>]*>\s*<\/a>`,
          'gis'
        ),
        ''
      );

      cleaned = cleaned.replace(
        new RegExp(
          String.raw`<a\b[^>]*href="[^"]*(?:${pathPattern}|${filenamePattern})[^"]*"[^>]*>.*?<\/a>`,
          'gis'
        ),
        ''
      );
    }
  }

  return cleaned;
}

export function retiredDownloadPaths() {
  return RETIRED_DOWNLOADS.flatMap((download) => download.paths);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
