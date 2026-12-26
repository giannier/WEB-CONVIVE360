/**
 * Minimal dependency-free image lightbox.
 * Any <a data-lightbox href="full-size.jpg"> opens its image in a full-screen overlay.
 *  - click the image: toggle between "fit to screen" and full size (scrollable)
 *  - Esc, the close button or a click on the dark background: close
 *  - focus moves to the close button and returns to the link afterwards; Tab is kept inside the overlay
 * Without JavaScript the link simply opens the image.
 */
(function () {
  'use strict';

  var overlay = null;
  var lastFocus = null;

  var CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>';

  function close() {
    if (!overlay) return;
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    overlay = null;
    document.body.classList.remove('cv-lightbox-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      // The close button is the only focusable element: keep focus on it.
      e.preventDefault();
      overlay.querySelector('button').focus();
    }
  }

  function open(link) {
    if (overlay) return;
    lastFocus = link;

    var src = link.getAttribute('href');
    var thumb = link.querySelector('img');

    overlay = document.createElement('div');
    overlay.className = 'cv-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', (thumb && thumb.alt) || 'Imagen ampliada');

    var img = document.createElement('img');
    img.src = src;
    img.alt = (thumb && thumb.alt) || '';
    img.addEventListener('click', function (e) {
      e.stopPropagation();
      var zoomed = overlay.classList.toggle('is-zoomed');
      img.title = zoomed ? 'Clic para ajustar a la pantalla' : 'Clic para ver a tamaño completo';
    });
    img.title = 'Clic para ver a tamaño completo';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cv-lightbox-close';
    btn.setAttribute('aria-label', 'Cerrar imagen ampliada');
    btn.innerHTML = CLOSE_ICON;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      close();
    });

    overlay.addEventListener('click', close);
    overlay.appendChild(img);
    overlay.appendChild(btn);
    document.body.appendChild(overlay);
    document.body.classList.add('cv-lightbox-open');
    document.addEventListener('keydown', onKey, true);
    btn.focus();
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest && e.target.closest('a[data-lightbox]');
    if (!link) return;
    e.preventDefault();
    open(link);
  });
})();
