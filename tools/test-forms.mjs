#!/usr/bin/env node
/**
 * Tests the WhatsApp message format of every form (pure functions, no DOM, no dependencies).
 * Usage: npm run test:forms
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/assets/js/whatsapp-message.js'), 'utf8'), sandbox);
const WA = sandbox.ConviveWhatsApp;
assert.ok(WA, 'ConviveWhatsApp must be defined');

const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/site.json'), 'utf8'));
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  - ' + name); };

test('site.json exposes the WhatsApp number once', () => {
  assert.equal(site.whatsapp, '51920062207');
  assert.equal(site.forms, undefined);
});

test('Contacto: structure, labels and skipped empty fields', () => {
  const text = WA.buildMessage({
    form: 'Contacto', page: 'Contacto – Convive 360',
    sections: [{fields: [
      {label: 'Nombre', value: ' Ana  Pérez '},
      {label: 'Teléfono', value: '+51 999 888 777'},
      {label: 'Correo', value: 'ana@example.com'},
      {label: 'Mensaje', value: 'Hola,\nquiero cotizar.', long: true}
    ]}]
  });
  assert.equal(text, [
    '*Nuevo mensaje desde convive360.com*',
    '*Formulario:* Contacto',
    '*Página:* Contacto – Convive 360',
    '',
    '*Nombre:* Ana Pérez',
    '*Teléfono:* +51 999 888 777',
    '*Correo:* ana@example.com',
    '*Mensaje:* Hola,\nquiero cotizar.'
  ].join('\n'));
  const noMsg = WA.buildMessage({form: 'Contacto', sections: [{fields: [{label: 'Nombre', value: 'Ana'}, {label: 'Mensaje', value: '  ', long: true}]}]});
  assert.ok(!noMsg.includes('Mensaje'), 'empty optional field must be skipped');
});

test('Inicio consulta: select sends visible text', () => {
  const text = WA.buildMessage({
    form: 'Consulta (Inicio)', page: 'Convive 360',
    sections: [{fields: [
      {label: 'Nombre', value: 'Luis'}, {label: 'Teléfono', value: '999111222'},
      {label: 'Correo', value: 'luis@example.com'}, {label: 'Soy', value: 'Inversionista'}
    ]}]
  });
  assert.match(text, /\*Formulario:\* Consulta \(Inicio\)/);
  assert.match(text, /\*Soy:\* Inversionista/);
});

test('Suscripción: intro line and optional name', () => {
  const text = WA.buildMessage({
    form: 'Suscripción', page: 'Convive 360',
    sections: [{fields: [
      {label: 'Solicitud', value: 'Quiero recibir novedades, ofertas y oportunidades de inversión de Convive 360.'},
      {label: 'Nombre', value: ''}, {label: 'Correo', value: 'luis@example.com'}
    ]}]
  });
  assert.match(text, /\*Solicitud:\* Quiero recibir novedades/);
  assert.match(text, /\*Correo:\* luis@example\.com/);
  assert.ok(!text.includes('*Nombre:*'));
});

const libroValues = {
  nombres: 'María', paterno: 'Rojas', materno: 'Vega', tipo_doc: 'DNI', nro_doc: '12345678', cel: '987654321',
  dep: 'LIMA', prov: 'Lima', dist: 'Jesús María', direccion: 'Av. Brasil 123', referencia: '', correo: 'maria@example.com',
  flag_menor: '0', tipo_consumo: 'Servicio', nro_pedido: 'A-001', proveedor: '', monto_reclamado: '500',
  descripcion: 'Servicio de mantenimiento', fch_compra: '2026-12-01', fch_consumo: '', fch_vencimiento: '',
  tipo_reclamo: 'Reclamo (1)', fch_reclamo: '26/12/2026', detalle_reclamo: 'El servicio no se prestó.', pedido_cliente: 'Devolución del monto.',
  acepto: '1'
};
const libroText = v => WA.buildMessage({form: 'Libro de Reclamaciones', page: 'Libro de Reclamaciones – Convive 360', sections: WA.libroSections(v)});

test('Libro: sections, visible option text and date format', () => {
  const text = libroText(libroValues);
  const order = ['*Datos del consumidor*', '*Identificación del bien contratado*', '*Detalle de la reclamación/queja*', '*Pedido del consumidor*'];
  let last = -1;
  for (const title of order) { const i = text.indexOf(title); assert.ok(i > last, `${title} missing or out of order`); last = i; }
  assert.match(text, /\*Formulario:\* Libro de Reclamaciones/);
  assert.match(text, /\*Nombre completo:\* María Rojas Vega/);
  assert.match(text, /\*Documento:\* DNI 12345678/);
  assert.match(text, /\*Tipo de consumo:\* Servicio/);
  assert.match(text, /\*Tipo:\* Reclamo\n/);
  assert.match(text, /\*Fecha:\* 26\/12\/2026/);
  assert.match(text, /\*Fecha de compra:\* 01\/12\/2026/);
  assert.ok(!text.includes('Referencia'), 'empty optional field skipped');
  assert.ok(!text.includes('Tutor'), 'tutor section only for minors');
  assert.ok(!/politica|privacidad/i.test(text), 'consent must not be in the message');
});

test('Libro: minor adds the tutor section', () => {
  const text = libroText({...libroValues, flag_menor: '1', nombre_tutor: 'Ana Vega', correo_tutor: 'ana@example.com', tipo_doc_tutor: 'DNI', nro_doc_tutor: '87654321'});
  assert.match(text, /\*Menor de edad:\* Sí/);
  assert.match(text, /\*Padre \/ Madre \/ Tutor\*\n\*Nombre:\* Ana Vega/);
});

test('Libro: queja and long free text stay under ~1,800 characters with an ellipsis', () => {
  const long = 'x'.repeat(2000);
  const text = libroText({...libroValues, tipo_reclamo: 'Queja (2)', descripcion: long, detalle_reclamo: long, pedido_cliente: long});
  assert.match(text, /\*Tipo:\* Queja\n/);
  assert.ok(text.length <= WA.MAX_LENGTH, `length ${text.length} > ${WA.MAX_LENGTH}`);
  assert.ok(text.includes('…'), 'trimmed fields end with an ellipsis');
});

test('URL: wa.me with encoded text', () => {
  const url = WA.buildUrl('51920062207', '*Hola*\nñ');
  assert.equal(url, 'https://wa.me/51920062207?text=' + encodeURIComponent('*Hola*\nñ'));
  assert.ok(url.includes('%0A') && !url.includes(' '));
});

console.log(`\n${passed} tests passed.`);
