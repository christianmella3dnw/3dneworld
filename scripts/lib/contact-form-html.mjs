export function patchContactFormHtml(html) {
  let patched = html.replace(
    /<form\s+action="[^"]*"\s+method="post"\s+class="wpcf7-form/gi,
    '<form action="/api/contact" method="post" class="wpcf7-form'
  );

  if (!/\bname=["']website["']/.test(patched)) {
    patched = patched.replace(
      /<fieldset class="hidden-fields-container">/i,
      '<fieldset class="hidden-fields-container"><input type="text" name="website" value="" autocomplete="off" tabindex="-1" style="display:none" aria-hidden="true" />'
    );
  }

  if (!patched.includes('/contact-form.js')) {
    patched = patched.replace(
      /<\/body>/i,
      '<script src="/contact-form.js" defer></script>\n</body>'
    );
  }

  return patched;
}
