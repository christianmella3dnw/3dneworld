import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { patchContactFormHtml } from './contact-form-html.mjs';

describe('patchContactFormHtml', () => {
  it('points the existing Contact Form 7 form to the Cloudflare Function', () => {
    const html =
      '<form action="/contacto-2-2/#wpcf7" method="post" class="wpcf7-form init"><fieldset class="hidden-fields-container"></fieldset></form></body>';
    const patched = patchContactFormHtml(html);

    assert.match(patched, /action="\/api\/contact"/);
    assert.match(patched, /name="website"/);
    assert.match(patched, /\/contact-form\.js/);
  });

  it('does not insert the client script twice', () => {
    const html =
      '<form action="/api/contact" method="post" class="wpcf7-form init"><input type="text" name="website"></form><script src="/contact-form.js" defer></script></body>';

    assert.equal(
      patchContactFormHtml(html).match(/contact-form\.js/g).length,
      1
    );
  });
});
