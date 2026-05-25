import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { removeRetiredDownloadLinks } from './retired-downloads.mjs';

describe('removeRetiredDownloadLinks', () => {
  it('removes visible brochure download blocks', () => {
    const html = '<div class="wpb_text_column wpb_content_element " ><div class="wpb_wrapper"><div><a href="/wp-content/uploads/2015/06/Brochure_Rangevision-Smart.pdf">Descargue la descripcion del Producto</a></div></div></div><p>next</p>';

    assert.equal(removeRetiredDownloadLinks(html), '<p>next</p>');
  });

  it('removes icon-only links pointing to retired PDFs', () => {
    const html = '<span>before</span><a class="vc_icon_element-link" href="https://assets.3dneworld.com/wp-content/uploads/2015/06/Brochure_Range_Vision.pdf" title="PDF"></a><span>after</span>';

    assert.equal(removeRetiredDownloadLinks(html), '<span>before</span><span>after</span>');
  });

  it('keeps unrelated PDF links', () => {
    const html = '<a href="/descargas/makert145/t145-presentacion.pdf">PDF de Producto</a>';

    assert.equal(removeRetiredDownloadLinks(html), html);
  });
});
