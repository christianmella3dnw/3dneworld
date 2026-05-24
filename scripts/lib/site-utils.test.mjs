import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractSameOriginAssetUrls,
  isHtmlUrl,
  rewriteSameOriginUrls,
  toOutputPath
} from './site-utils.mjs';

const origin = 'https://3dneworld.com';

describe('toOutputPath', () => {
  it('maps the homepage to public/index.html', () => {
    assert.equal(toOutputPath(new URL('https://3dneworld.com/')), 'index.html');
  });

  it('maps trailing-slash pages to nested index.html files', () => {
    assert.equal(
      toOutputPath(new URL('https://3dneworld.com/bigrep-altra-280/')),
      'bigrep-altra-280/index.html'
    );
  });

  it('keeps asset paths without adding index.html', () => {
    assert.equal(
      toOutputPath(new URL('https://3dneworld.com/wp-content/uploads/logo.png')),
      'wp-content/uploads/logo.png'
    );
  });
});

describe('isHtmlUrl', () => {
  it('treats extensionless WordPress URLs as HTML pages', () => {
    assert.equal(isHtmlUrl(new URL('https://3dneworld.com/contacto-2-2/')), true);
  });

  it('treats CSS and image paths as assets', () => {
    assert.equal(isHtmlUrl(new URL('https://3dneworld.com/wp-content/theme/style.css')), false);
    assert.equal(isHtmlUrl(new URL('https://3dneworld.com/wp-content/uploads/photo.jpg')), false);
  });
});

describe('rewriteSameOriginUrls', () => {
  it('rewrites absolute same-origin links to root-relative links', () => {
    const html = '<a href="https://3dneworld.com/contacto-2-2/">Contacto</a>';

    assert.equal(
      rewriteSameOriginUrls(html, origin),
      '<a href="/contacto-2-2/">Contacto</a>'
    );
  });

  it('rewrites legacy http same-origin links to root-relative links', () => {
    const html = '<img src="http://3dneworld.com/wp-content/uploads/old.jpg">';

    assert.equal(
      rewriteSameOriginUrls(html, origin),
      '<img src="/wp-content/uploads/old.jpg">'
    );
  });

  it('leaves external links untouched', () => {
    const html = '<iframe src="https://www.youtube.com/embed/demo"></iframe>';

    assert.equal(rewriteSameOriginUrls(html, origin), html);
  });
});

describe('extractSameOriginAssetUrls', () => {
  it('extracts same-origin assets from src, href, srcset, and CSS urls', () => {
    const html = `
      <link rel="stylesheet" href="/wp-content/themes/astra/style.css?ver=1">
      <img src="http://3dneworld.com/wp-content/uploads/legacy.jpg">
      <img src="https://3dneworld.com/wp-content/uploads/a.jpg">
      <img srcset="/wp-content/uploads/a-300.jpg 300w, https://cdn.example.com/x.jpg 600w">
      <style>.x{background:url('/wp-content/uploads/bg.png')}</style>
      <a href="/contacto-2-2/">page</a>
    `;

    assert.deepEqual(
      Array.from(extractSameOriginAssetUrls(html, new URL('https://3dneworld.com/'))).sort(),
      [
        'https://3dneworld.com/wp-content/themes/astra/style.css?ver=1',
        'https://3dneworld.com/wp-content/uploads/a-300.jpg',
        'https://3dneworld.com/wp-content/uploads/a.jpg',
        'https://3dneworld.com/wp-content/uploads/bg.png',
        'https://3dneworld.com/wp-content/uploads/legacy.jpg'
      ].sort()
    );
  });

  it('ignores JavaScript template placeholders that look like relative URLs', () => {
    const js = `
      const avatar = url("\${t.avatar}");
      const params = url(swiper.params.url);
    `;
    const scriptUrl = new URL(
      'https://3dneworld.com/wp-content/plugins/wp-whatsapp/assets/dist/js/main.js'
    );

    assert.deepEqual(Array.from(extractSameOriginAssetUrls(js, scriptUrl)), []);
  });
});
