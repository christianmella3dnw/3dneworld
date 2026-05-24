(function () {
  function setStatus(form, message, status) {
    var output = form.querySelector('.wpcf7-response-output');
    if (!output) return;
    output.textContent = message;
    output.setAttribute('aria-hidden', 'false');
    form.dataset.status = status;
  }

  document.addEventListener(
    'submit',
    async function (event) {
      var form = event.target.closest && event.target.closest('form.wpcf7-form');
      if (!form) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      var submit = form.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      setStatus(form, 'Enviando...', 'submitting');

      try {
        var response = await fetch('/api/contact', {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form)
        });
        var payload = await response.json().catch(function () {
          return {};
        });

        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || 'send_failed');
        }

        form.reset();
        setStatus(form, 'Gracias por tu mensaje. Te contactaremos a la brevedad.', 'sent');
      } catch (error) {
        setStatus(form, 'No se pudo enviar el mensaje. Por favor escribinos a ventas@3dneworld.com.', 'failed');
      } finally {
        if (submit) submit.disabled = false;
      }
    },
    true
  );
})();
