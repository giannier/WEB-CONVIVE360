# Convive 360 – sitio estático

Clon estático de https://convive360.com (WordPress + Elementor + Hello). Funciona sin conexión salvo las tipografías de Google Fonts.

## Comandos

```bash
npm run dev     # compila, vigila cambios y sirve en http://localhost:3000 (recarga automática)
npm run build   # genera dist/
npm run watch   # compila al guardar, sin servidor
npm run check   # verifica que dist/ no tenga assets faltantes
npm run check:links  # enlaces, anclas y requisitos básicos de cada página
npm run test:forms   # prueba el formato de los mensajes de WhatsApp
```

Solo requiere Node >= 18 (sin dependencias).

## Estructura

```
src/layouts/base.html          <head>, scripts y esqueleto (usa {{header}} {{content}} {{footer}})
src/layouts/header.html        cabecera compartida (el ítem activo se marca solo)
src/layouts/footer.html        pie compartido (+ footer-bar.html con copyright y enlaces legales)
src/layouts/listing.html       plantilla de las páginas de detalle (propiedades/*, vehiculos/*)
src/pages/*.html               una página = front matter + contenido
src/assets/                    css, js, fuentes e imágenes (se copian tal cual)
src/site.json                  valores globales ({{site.name}}, {{site.whatsapp}}, {{site.legal.ruc}}...)
```

## Editar header / footer

Edita `src/layouts/header.html` o `footer.html`; el cambio se aplica a todas las páginas. Los estilos de la cabecera están en `src/assets/css/layout.css`; los del pie (clases `cv-footer*`) en la sección «Footer» de `src/assets/css/custom.css`, que se carga al final. El pie tiene 4 columnas (marca y redes, enlaces, contacto, Libro de Reclamaciones) y una barra inferior con el copyright (`legal.name` de `site.json`) y los enlaces legales.

## Agregar una publicación (página de detalle)

Las tarjetas de Inicio y Servicios enlazan a una página de detalle con la imagen grande (clic = ampliar), ficha, precio y botones de WhatsApp / llamada. Todas usan `src/layouts/listing.html`.

1. Copia una página existente, por ejemplo `src/pages/propiedades/casa-la-encantada-de-villa.html`, a `src/pages/propiedades/<nombre>.html` (o `vehiculos/`). La URL sale de la ruta.
2. Cambia el front matter: `title`, `description`, `path`, `elementor_id` (número que no se repita), `heading`, `breadcrumb`, `badge`, `price` (déjalo vacío si no hay precio), `image` / `image_zoom` (ruta bajo `assets/`; para afiches usa la versión de 1200 px y otra de 1600 px), `image_alt` (sin comillas), `cta_label` y `wa_text` (el mensaje de WhatsApp; el enlace de la página se añade solo).
3. Edita los dos bloques del final: `<!-- @slot specs -->` (una `<li>` por característica) y `<!-- @slot details -->` (párrafos de descripción).
4. Para que aparezca en «Otras oportunidades» agrega una tarjeta en `listing.html` (con su `{{#unless is_xxx}}`) y pon `is_xxx: 1` en su propia página para que no se muestre a sí misma.
5. Enlaza el botón de la tarjeta de Inicio/Servicios a `{{root}}propiedades/<nombre>/`. El sitemap se actualiza solo.

Imágenes: nunca modifiques los originales de la raíz del proyecto; exporta copias redimensionadas a `src/assets/images/uploads/`.

El front matter admite además `menu_active: servicios/` (resalta ese ítem del menú) y `listing: true` (carga `assets/css/listing.css` y `assets/js/lightbox.js`).

Nota: si tienes `npm run dev` abierto desde antes de editar `build.mjs`, reinícialo para que use el motor actualizado.

## Agregar una página

Crea `src/pages/mi-pagina.html`:

```html
---
title: Mi página – Convive 360
description: Texto para SEO (opcional)
elementor_id: 70
body_class: page elementor-page
---
<section>...contenido principal...</section>

<!-- @slot head -->
<link rel="stylesheet" href="{{root}}assets/css/pages/mi-pagina.css">
```

Sale como `dist/mi-pagina/index.html`. Slots opcionales: `head`, `scripts`, `before_header`, `after_footer`. Añade el enlace en `header.html` con `href="{{root}}mi-pagina/"`. `{{root}}` es la ruta relativa a la raíz. Sin `elementor_id` no se carga el runtime de Elementor. Opciones de front matter: `path`, `header`, `footer`, `layout`.

## Formularios (envío por WhatsApp)

Aquí **no hay backend**. Todos los formularios (Contacto, Inicio: consulta y suscripción, Libro de Reclamaciones) abren WhatsApp hacia el número de `src/site.json` (`whatsapp`, solo dígitos con código de país) con un mensaje estructurado en español (`https://wa.me/<número>?text=...`, etiquetas en *negrita* y saltos de línea).

- `assets/js/forms.js`: intercepta el envío, valida (HTML5 y jQuery Validate en el Libro), arma el mensaje, abre WhatsApp en una pestaña nueva (si el navegador la bloquea, continúa en la misma), muestra la confirmación y limpia el formulario. El número se lee de `<body data-whatsapp>`.
- `assets/js/whatsapp-message.js`: funciones puras que generan el texto (sin DOM). El Libro de Reclamaciones se arma por secciones y recorta los textos largos con «…» para no superar ~1.800 caracteres.
- Contacto e Inicio: cada campo con `data-wa-label="Etiqueta"` se envía como `*Etiqueta:* valor` (los vacíos se omiten; los selects envían el texto visible). `data-wa-form` define el nombre del formulario y `data-wa-intro` agrega una línea «Solicitud».
- Todos los formularios llevan la casilla obligatoria «He leído y acepto la Política de privacidad» (no se incluye en el mensaje).
- Prueba del formato de los mensajes: `npm run test:forms`.
- Provincia y Distrito del Libro de Reclamaciones son campos de texto libre.

## Datos legales y SEO

- `src/site.json`: `url` (canonical, `og:url` y `sitemap.xml`), `whatsapp`, `email` y `legal` (`name`, `ruc`, `address`), disponibles como `{{site.legal.name}}`, etc.
- `build.mjs` genera `dist/sitemap.xml` con todas las páginas; `src/public/robots.txt` lo referencia.
- Páginas legales: `terminos-de-uso`, `politica-de-privacidad` y `politica-de-cookies` (enlazadas en el pie). Son borradores: revísalos con un abogado, y completa el marcador resaltado `[N° de registro ANPD, si corresponde]` en la política de privacidad. Actualiza la política de cookies si agregas analítica, píxeles u otros servicios de terceros.

## Despliegue

### Despliegue en cPanel (Git Version Control)

`dist/` **se versiona** (cPanel solo copia archivos, no ejecuta npm). `.cpanel.yml` copia `dist/` a `public_html`.

1. Una sola vez: en `.cpanel.yml` cambia `CPANELUSER` por tu usuario de cPanel.
2. Una sola vez: cPanel → Git™ Version Control → Create → clona el repo de GitHub (HTTPS, o SSH con deploy key si es privado).
3. Cada cambio: edita `src/` → `npm run build` → commit (incluye `dist/`) → `git push`.
4. cPanel → Git Version Control → Manage → **Pull or Deploy** → *Update from Remote* y luego *Deploy HEAD Commit*.

Requisitos de cPanel: el repo debe tener el working tree limpio y `.cpanel.yml` commiteado en la rama desplegada.
`.htaccess` y `robots.txt` viven en `src/public/` y salen en la raíz de `dist/`. Activa la redirección a HTTPS en `.htaccess` cuando el SSL esté activo. `url` en `site.json` define el canonical y el sitemap. `_raw/` está en `.gitignore`.
