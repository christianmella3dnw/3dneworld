import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rewriteLargeAssetReferences } from './large-assets.mjs';

describe('rewriteLargeAssetReferences', () => {
  it('rewrites root-relative large asset links to the configured asset origin', () => {
    const html = '<a href="/wp-content/uploads/file.pdf">PDF</a><video src="/videos/demo.mp4"></video>';
    const result = rewriteLargeAssetReferences(html, [
      {
        relativePath: 'wp-content/uploads/file.pdf',
        publicUrl: 'https://assets.3dneworld.com/wp-content/uploads/file.pdf'
      }
    ]);

    assert.equal(
      result,
      '<a href="https://assets.3dneworld.com/wp-content/uploads/file.pdf">PDF</a><video src="/videos/demo.mp4"></video>'
    );
  });

  it('rewrites escaped JSON-style large asset links', () => {
    const json = '{"url":"\\/wp-content\\/uploads\\/file.pdf"}';
    const result = rewriteLargeAssetReferences(json, [
      {
        relativePath: 'wp-content/uploads/file.pdf',
        publicUrl: 'https://assets.3dneworld.com/wp-content/uploads/file.pdf'
      }
    ]);

    assert.equal(
      result,
      '{"url":"https:\\/\\/assets.3dneworld.com\\/wp-content\\/uploads\\/file.pdf"}'
    );
  });

  it('collapses old descarga.php links to the large asset URL', () => {
    const html =
      '<a href="/descarga.php?file=/wp-content/uploads/file.pdf.pdf">Download</a>';
    const result = rewriteLargeAssetReferences(html, [
      {
        relativePath: 'wp-content/uploads/file.pdf',
        publicUrl: 'https://assets.3dneworld.com/wp-content/uploads/file.pdf'
      }
    ]);

    assert.equal(
      result,
      '<a href="https://assets.3dneworld.com/wp-content/uploads/file.pdf">Download</a>'
    );
  });

  it('does not rewrite an already externalized large asset URL again', () => {
    const html =
      '<a href="https://assets.3dneworld.com/wp-content/uploads/file.pdf">PDF</a>';
    const result = rewriteLargeAssetReferences(html, [
      {
        relativePath: 'wp-content/uploads/file.pdf',
        publicUrl: 'https://assets.3dneworld.com/wp-content/uploads/file.pdf'
      }
    ]);

    assert.equal(result, html);
  });
});
