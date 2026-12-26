/**
 * Form handling for the static site: every <form data-site-form="..."> opens WhatsApp with a structured message.
 *
 *   1. intercepts the submit (capture phase, before Elementor's own AJAX handler),
 *   2. validates the form (HTML5 + jQuery Validate on the Libro de Reclamaciones),
 *   3. builds the message with ConviveWhatsApp (assets/js/whatsapp-message.js),
 *   4. opens https://wa.me/<number>?text=... in a new tab (falls back to this tab if the popup is blocked),
 *   5. shows a confirmation and resets the form.
 *
 * The WhatsApp number comes from <body data-whatsapp="..."> (site.json -> "whatsapp").
 * Consent checkboxes (name="consent" / "politica") are validated but never added to the message.
 */
(function () {
  'use strict';

  var WA = window.ConviveWhatsApp;

  var MESSAGES = {
    success: 'Se abrió WhatsApp para enviar tu mensaje. Revisa el texto y pulsa «Enviar» en WhatsApp para completar el envío.',
    noNumber: 'No se pudo abrir WhatsApp. Escríbenos a comercial@convive360.com.'
  };

  var FORM_NAMES = {
    contact: 'Contacto',
    subscribe: 'Suscripción',
    libro: 'Libro de Reclamaciones'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var d = new Date();
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function showMessage(form, text, ok) {
    var box = form.querySelector('.site-form-message');
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('role', 'status');
      form.appendChild(box);
    }
    box.className = 'site-form-message elementor-message ' + (ok ? 'is-success elementor-message-success' : 'is-error elementor-message-danger');
    box.textContent = text;
  }

  /** Visible text of the selected option (never its value). */
  function selectedText(select) {
    var option = select.options[select.selectedIndex];
    return option && option.value !== '' ? option.text : '';
  }

  /** Libro form: values keyed by field name. */
  function collectByName(form) {
    var values = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'hidden' || el.type === 'submit' || el.name === 'politica' || el.name === 'consent') return;
      if (el.type === 'radio') { if (el.checked) values[el.name] = el.value; return; }
      if (el.type === 'checkbox') { values[el.name] = el.checked ? el.value : ''; return; }
      values[el.name] = el.tagName === 'SELECT' ? selectedText(el) : el.value;
    });
    return values;
  }

  /** Generic forms: every field that declares data-wa-label becomes a "*Label:* value" row, in DOM order. */
  function collectLabelled(form) {
    var fields = [];
    Array.prototype.forEach.call(form.querySelectorAll('[data-wa-label]'), function (el) {
      var value = el.tagName === 'SELECT' ? selectedText(el) : el.value;
      fields.push({label: el.getAttribute('data-wa-label'), value: value, long: el.tagName === 'TEXTAREA'});
    });
    return fields;
  }

  function buildSpec(form, kind) {
    var spec = {form: form.getAttribute('data-wa-form') || FORM_NAMES[kind] || 'Formulario', page: document.title};
    if (kind === 'libro') {
      var values = collectByName(form);
      if (!values.fch_reclamo) values.fch_reclamo = today();
      spec.sections = WA.libroSections(values);
    } else {
      var intro = form.getAttribute('data-wa-intro');
      var fields = collectLabelled(form);
      if (intro) fields.unshift({label: 'Solicitud', value: intro});
      spec.sections = [{fields: fields}];
    }
    return spec;
  }

  function openWhatsApp(url) {
    var win = null;
    try { win = window.open(url, '_blank', 'noopener'); } catch (e) { win = null; }
    if (!win) window.location.href = url;   // popup blocked: continue in this tab
  }

  function resetForm(form, kind) {
    form.reset();
    if (kind === 'libro') {
      var field = form.querySelector('input[name="fch_reclamo"]');
      if (field) field.value = today();
      ['title_tutor', 'datos_tutor', 'doc_tutor'].forEach(function (id) {
        var node = document.getElementById(id);
        if (node) node.style.display = 'none';
      });
      if (window.jQuery && window.jQuery.fn.validate) window.jQuery(form).validate().resetForm();
    }
  }

  // The original page printed today's date in the (read-only) claim date field.
  document.addEventListener('DOMContentLoaded', function () {
    var field = document.querySelector('input[name="fch_reclamo"]');
    if (field && !field.value) field.value = today();
  });

  // Capture phase on document: runs before Elementor's jQuery submit handler bound on the form.
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.matches || !form.matches('form[data-site-form]')) return;

    event.preventDefault();
    event.stopPropagation();

    var kind = form.getAttribute('data-site-form');
    if (kind === 'libro' && window.jQuery && window.jQuery.fn.validate) {
      if (!window.jQuery(form).valid()) return;
    } else if (form.checkValidity && !form.checkValidity()) {
      form.reportValidity();
      return;
    }

    var number = (document.body.getAttribute('data-whatsapp') || '').replace(/\D/g, '');
    if (!number) { showMessage(form, MESSAGES.noNumber, false); return; }

    var text = WA.buildMessage(buildSpec(form, kind));
    openWhatsApp(WA.buildUrl(number, text));
    showMessage(form, MESSAGES.success, true);
    resetForm(form, kind);
  }, true);
})();
