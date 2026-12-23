/* Íconos y rótulos del mapa, dibujados en un solo lienzo.
   Cada ícono y rótulo sigue siendo un elemento de la página (#anclas): ahí están sus estilos (css/app.css), el toque, el teclado y el lector de pantalla,
   pero es transparente. Lo que se ve es su copia: se pinta una vez en un atlas y luego solo se estampa donde corresponde en cada cuadro.
   Motivo: con más de 250 elementos moviéndose por separado, cada cambio de capítulo congelaba la imagen hasta medio segundo. */
(function () {
  'use strict';
  function sombras(t) {   // «rgb(…) x y desenfoque extensión, …» → lista
    var l = [], re = /(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+(-?[\d.]+)px)?/g, m;
    while ((m = re.exec(t))) l.push({ c: m[1], x: +m[2], y: +m[3], b: +m[4], s: +(m[5] || 0) }); return l;
  }
  function redondo(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill();
  }
  window.Rotulos = function (capa, cv, avisar) {
    var cx = cv.getContext('2d'), atlas = document.createElement('canvas'), at = atlas.getContext('2d'), copias = {}, epoca = 0, dpr = 1, W = 0, H = 0, px = 0, py = 0, alto = 0, TANDA = 12;
    function vaciar() { copias = {}; epoca++; px = py = alto = 0; at.setTransform(1, 0, 0, 1, 0, 0); at.clearRect(0, 0, atlas.width, atlas.height); }
    function tamano(w, h) {
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      atlas.width = 2048; atlas.height = dpr > 1.3 ? 4096 : 2048; vaciar(); [].forEach.call(capa.children, function (e) { e._copia = null; }); avisar();
    }
    function limpia(el) { return el.className.replace(/\s*\boculto\b/, ''); }
    function clave(el) { return (/\b(dep|ctx|pais|ciudad)\b/.test(el.className) ? capa.className : /\blejos\b/.test(capa.className) ? 'lejos' : '') + '|' + limpia(el) + '|' + (el.dataset.n || '') + '|' + (el.style.cssText.match(/--[^;]+/g) || '') + (el.matches(':hover') ? 'h' : '') + (el.matches(':focus-visible') ? 'f' : '') + '|' + el.innerHTML; }
    function hijo(n) { while (n && n.parentNode !== capa) n = n.parentNode; return n; }
    var clase = capa.className;
    new MutationObserver(function (l) {
      var cambia = false;
      if (capa.className !== clase) { clase = capa.className; [].forEach.call(capa.children, function (e) { e._copia = null; }); cambia = true; }
      l.forEach(function (m) { if (m.target === capa) return; var e = hijo(m.target); if (!e || e._copia === null) return; if (m.type !== 'attributes' || m.attributeName !== 'class' || m.target !== e || e._clase !== limpia(e)) { e._copia = null; cambia = true; } });
      if (cambia) avisar();
    }).observe(capa, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-n'] });
    ['mouseover', 'mouseout', 'focusin', 'focusout'].forEach(function (n) { capa.addEventListener(n, function (e) { var x = hijo(e.target); if (x) { x._copia = null; avisar(); } }); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { vaciar(); [].forEach.call(capa.children, function (e) { e._copia = null; }); avisar(); });

    function caja(c, s, x, y, w, h) {
      var r = /%/.test(s.borderTopLeftRadius) ? w / 2 : parseFloat(s.borderTopLeftRadius) || 0, b = parseFloat(s.borderTopWidth) || 0, vacia = /, 0\)$|transparent/.test(s.backgroundColor);
      sombras(s.boxShadow).reverse().forEach(function (q) {
        c.save(); if (q.b) { c.shadowColor = q.c; c.shadowBlur = q.b * dpr; c.shadowOffsetX = q.x * dpr; c.shadowOffsetY = q.y * dpr; c.fillStyle = '#fff'; redondo(c, x, y, w, h, r); }
        else { c.fillStyle = q.c; redondo(c, x + q.x - q.s, y + q.y - q.s, w + 2 * q.s, h + 2 * q.s, r + q.s); } c.restore();
      });
      if (vacia && !b) return;
      if (b) { c.fillStyle = s.borderTopColor; redondo(c, x, y, w, h, r); }
      if (!vacia) { c.fillStyle = s.backgroundColor; redondo(c, x + b, y + b, w - 2 * b, h - 2 * b, r - b); }
    }
    function letra(c, s) { c.font = s.fontStyle + ' ' + s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; if ('letterSpacing' in c) c.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing; c.textBaseline = 'alphabetic'; }
    function texto(c, s, t, x, y, h) {   // devuelve la línea base
      if (s.textTransform === 'uppercase') t = t.toUpperCase(); letra(c, s); var m = c.measureText(t), asc = m.fontBoundingBoxAscent || h * 0.8, base = y + (h - asc - (m.fontBoundingBoxDescent || h * 0.2)) / 2 + asc;
      c.fillStyle = s.color; sombras(s.textShadow).forEach(function (q) { c.save(); c.shadowColor = q.c; c.shadowBlur = q.b * dpr; c.fillText(t, x, base); c.restore(); }); c.fillText(t, x, base); return base;
    }
    function icono(c, svg, x, y, w) {
      c.save(); c.translate(x, y); c.scale(w / 24, w / 24);
      [].forEach.call(svg.querySelectorAll('path,circle'), function (f) {
        var s = getComputedStyle(f), p; if (f.tagName === 'circle') { p = new Path2D(); p.arc(+f.getAttribute('cx'), +f.getAttribute('cy'), +f.getAttribute('r'), 0, 7); } else p = new Path2D(f.getAttribute('d'));
        if (s.fill !== 'none') { c.fillStyle = s.fill; c.fill(p); } if (s.stroke !== 'none') { c.strokeStyle = s.stroke; c.lineWidth = parseFloat(s.strokeWidth); c.lineCap = s.strokeLinecap; c.lineJoin = s.strokeLinejoin; c.stroke(p); }
      }); c.restore();
    }
    function copiar(a) {
      var el = a.el, k = clave(el), s = getComputedStyle(el), v = copias[k]; el._clase = limpia(el);
      a.op = parseFloat(s.opacity); a.z = parseInt(s.zIndex, 10) || 0;
      if (v === undefined) {
        var R = el.getBoundingClientRect(); if (!R.width) return (el._copia = copias[k] = { e: epoca, w: 0 });
        var rem = parseFloat(getComputedStyle(document.documentElement).fontSize), m = Math.ceil(rem * 0.9), w = Math.ceil((R.width + 2 * m) * dpr), h = Math.ceil((R.height + 2 * m) * dpr);
        if (px + w > atlas.width) { px = 0; py += alto; alto = 0; } if (py + h > atlas.height) { vaciar(); [].forEach.call(capa.children, function (e) { e._copia = null; }); }
        var c = at; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(px, py, w, h); c.clip(); c.setTransform(dpr, 0, 0, dpr, px + (m - R.left) * dpr, py + (m - R.top) * dpr);
        var base = null; caja(c, s, R.left, R.top, R.width, R.height);
        if (el.matches(':focus-visible')) { c.strokeStyle = '#1d1d1c'; c.lineWidth = rem * 0.15; c.beginPath(); c.rect(R.left - 3, R.top - 3, R.width + 6, R.height + 6); c.stroke(); }
        (function baja(n) {
          [].forEach.call(n.childNodes, function (q) {
            if (q.nodeType === 3) { if (!q.nodeValue.trim()) return; var g = document.createRange(); g.selectNodeContents(q); var t = g.getBoundingClientRect(); if (t.width) { var b = texto(c, getComputedStyle(n), q.nodeValue, t.left, t.top, t.height); if (base === null) base = b; } return; }
            if (q.nodeType !== 1) return; var r = q.getBoundingClientRect(); if (!r.width) return;
            if (q.tagName.toLowerCase() === 'svg') { icono(c, q, r.left, r.top, r.width); return; }
            caja(c, getComputedStyle(q), r.left, r.top, r.width, r.height); baja(q);
          });
        })(el);
        ['::before', '::after'].forEach(function (n) {
          var p = getComputedStyle(el, n); if (p.content === 'none' || p.content === 'normal' || p.display === 'none') return;
          var pw = parseFloat(p.width), ph = parseFloat(p.height), bl = parseFloat(s.borderLeftWidth) || 0, bt = parseFloat(s.borderTopWidth) || 0, x, y;
          if (p.position === 'absolute') { x = R.left + bl + parseFloat(p.left) + parseFloat(p.marginLeft); y = R.top + bt + parseFloat(p.top); }
          else { x = R.left + bl + parseFloat(s.paddingLeft); y = (base === null ? R.bottom : base) - rem * 0.08 - ph; }
          caja(c, p, x, y, pw, ph); var t = p.content.replace(/^["']|["']$/g, ''); if (t) { letra(c, p); texto(c, p, t, x + (pw - c.measureText(t).width) / 2, y, ph); }
        });
        c.restore();
        v = copias[k] = { e: epoca, x: px, y: py, w: w, h: h, dx: (a.centrar ? -R.width / 2 : a.pr ? 0 : -6) + parseFloat(s.marginLeft) - m, dy: (a.centrar ? -R.height / 2 : a.pr ? 0 : -9) + parseFloat(s.marginTop) - m };
        px += w; alto = Math.max(alto, h);
      }
      return (el._copia = v);
    }
    // lista: anclas con a.sx, a.sy (posición en pantalla) y a.ve (si debe verse). Devuelve true mientras quede algo por aparecer o desaparecer
    function pintar(lista, dt, quieto, directo) {
      var mov = false, n = directo ? 1e9 : TANDA, l = [];
      lista.forEach(function (a, i) {
        if (a.ve && !a.el._copia) { if (n) { n--; copiar(a); } else mov = true; }
        if (a.el._copia) a.previa = a.el._copia; var v = a.previa && a.previa.e === epoca ? a.previa : null, meta = a.ve && a.el._copia ? a.op : a.ve ? a.al || 0 : 0; if (a.al === undefined) a.al = 0;
        if (a.al !== meta) { a.al = directo ? meta : a.al + Math.max(-dt * 5, Math.min(dt * 5, meta - a.al)); if (Math.abs(a.al - meta) > 0.001) mov = true; else a.al = meta; }
        if (a.al > 0 && v && v.w) l.push({ a: a, v: v, i: i });
      });
      l.sort(function (p, q) { return (p.a.z || 0) - (q.a.z || 0) || p.i - q.i; });
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
      l.forEach(function (o) {
        var v = o.v, x = (o.a.sx + v.dx) * dpr, y = (o.a.sy + v.dy) * dpr; if (quieto) { x = Math.round(x); y = Math.round(y); }
        cx.globalAlpha = o.a.al; cx.drawImage(atlas, v.x, v.y, v.w, v.h, x, y, v.w, v.h);
      });
      cx.globalAlpha = 1; return mov;
    }
    return { pintar: pintar, tamano: tamano, preparar: function (a) { if (!a.el._copia) copiar(a); } };
  };
})();
