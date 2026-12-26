/**
 * Pure helpers that turn form data into a WhatsApp message (no DOM access).
 * Loaded by every page before forms.js, and evaluated by tools/test-forms.mjs.
 * Exposes a single global: ConviveWhatsApp.
 */
(function (root) {
  'use strict';

  var MAX_LENGTH = 1800;       // soft cap for the whole message (characters, before URL encoding)
  var HEADLINE = 'Nuevo mensaje desde convive360.com';
  var ELLIPSIS = '…';

  /** Normalises whitespace; returns '' for null/undefined. */
  function clean(value) {
    return String(value == null ? '' : value)
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function truncate(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, Math.max(0, max - 1)).replace(/\s+$/, '') + ELLIPSIS;
  }

  function render(spec, longCap) {
    var lines = ['*' + (spec.headline || HEADLINE) + '*', '*Formulario:* ' + spec.form];
    if (spec.page) lines.push('*Página:* ' + clean(spec.page));
    (spec.sections || []).forEach(function (section) {
      var rows = [];
      (section.fields || []).forEach(function (field) {
        var value = clean(field.value);
        if (!value) return;                       // skip empty optional fields
        if (field.long) value = truncate(value, longCap);
        rows.push('*' + field.label + ':* ' + value);
      });
      if (!rows.length) return;
      lines.push('');
      if (section.title) lines.push('*' + section.title + '*');
      lines.push.apply(lines, rows);
    });
    return lines.join('\n');
  }

  /**
   * spec = {form, page, headline?, sections: [{title?, fields: [{label, value, long?}]}]}
   * Free-text fields flagged `long` are trimmed (with an ellipsis) until the message fits MAX_LENGTH.
   */
  function buildMessage(spec) {
    var cap = 700, text = render(spec, cap);
    while (text.length > MAX_LENGTH && cap > 40) {
      cap = Math.floor(cap * 0.7);
      text = render(spec, cap);
    }
    return text;
  }

  function buildUrl(number, text) {
    return 'https://wa.me/' + String(number).replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
  }

  // ---------------------------------------------------------------- Libro de Reclamaciones

  /** "Reclamo (1)" -> "Reclamo" (the footnote marker is only meaningful on the form). */
  function stripMarker(text) { return clean(text).replace(/\s*\(\d\)\s*$/, ''); }

  /** "2026-12-26" -> "26/12/2026"; anything else is returned untouched. */
  function formatDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(value));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : clean(value);
  }

  function join(parts, sep) {
    return parts.map(clean).filter(Boolean).join(sep);
  }

  /**
   * v = values of the Libro form keyed by field name. Selects must already carry their visible text
   * (not the option value); flag_menor is '1' / '0'.
   */
  function libroSections(v) {
    var minor = v.flag_menor === '1';
    var sections = [
      {
        title: 'Datos del consumidor',
        fields: [
          {label: 'Nombre completo', value: join([v.nombres, v.paterno, v.materno], ' ')},
          {label: 'Documento', value: join([v.tipo_doc, v.nro_doc], ' ')},
          {label: 'Celular', value: v.cel},
          {label: 'Correo electrónico', value: v.correo},
          {label: 'Dirección', value: v.direccion},
          {label: 'Referencia', value: v.referencia},
          {label: 'Ubicación (distrito, provincia, departamento)', value: join([v.dist, v.prov, v.dep], ', ')},
          {label: 'Menor de edad', value: v.flag_menor === '1' ? 'Sí' : (v.flag_menor === '0' ? 'No' : '')}
        ]
      }
    ];
    if (minor) {
      sections.push({
        title: 'Padre / Madre / Tutor',
        fields: [
          {label: 'Nombre', value: v.nombre_tutor},
          {label: 'Correo electrónico', value: v.correo_tutor},
          {label: 'Documento', value: join([v.tipo_doc_tutor, v.nro_doc_tutor], ' ')}
        ]
      });
    }
    sections.push(
      {
        title: 'Identificación del bien contratado',
        fields: [
          {label: 'Tipo de consumo', value: v.tipo_consumo},
          {label: 'N° de pedido', value: v.nro_pedido},
          {label: 'Proveedor', value: v.proveedor},
          {label: 'Monto reclamado (S/)', value: v.monto_reclamado},
          {label: 'Descripción', value: v.descripcion, long: true},
          {label: 'Fecha de compra', value: formatDate(v.fch_compra)},
          {label: 'Fecha de consumo', value: formatDate(v.fch_consumo)},
          {label: 'Fecha de caducidad', value: formatDate(v.fch_vencimiento)}
        ]
      },
      {
        title: 'Detalle de la reclamación/queja',
        fields: [
          {label: 'Tipo', value: stripMarker(v.tipo_reclamo)},
          {label: 'Fecha', value: formatDate(v.fch_reclamo)},
          {label: 'Detalle', value: v.detalle_reclamo, long: true}
        ]
      },
      {
        title: 'Pedido del consumidor',
        fields: [{label: 'Pedido', value: v.pedido_cliente, long: true}]
      },
      {
        title: 'Declaración',
        fields: [{label: 'Declaración jurada de veracidad', value: v.acepto ? 'Aceptada' : ''}]
      }
    );
    return sections;
  }

  root.ConviveWhatsApp = {
    MAX_LENGTH: MAX_LENGTH,
    HEADLINE: HEADLINE,
    clean: clean,
    truncate: truncate,
    buildMessage: buildMessage,
    buildUrl: buildUrl,
    libroSections: libroSections,
    stripMarker: stripMarker,
    formatDate: formatDate
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
