/* Eje Sur del Perú · Territorio en capas — motor del mapa (Three.js r159, sin módulos ni internet).
   Datos: window.DATOS (Excel → herramientas/excel-a-datos.ps1), window.GEO y window.RELIEVE (herramientas/procesar-geo.ps1). */
(function () {
  'use strict';
  var D = window.DATOS, G = window.GEO, R = window.RELIEVE, B = window.BASE, MAPA = B.mapa;   // MAPA: capítulos, capas e indicadores (datos/mapa/*.csv)
  var qs = new URLSearchParams(location.search);
  var ESTATICO = qs.has('estatico') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (ESTATICO) document.body.classList.add('estatico');
  // Pantalla táctil: controles más grandes y gestos. Se detecta sola; ?tactil=1 o ?tactil=0 la fijan
  var TACTIL = qs.has('tactil') ? qs.get('tactil') !== '0' : matchMedia('(any-pointer: coarse)').matches, puntero = '', ultimoToque = -1e9, largo = false;
  function modoTactil() { TACTIL = true; document.documentElement.classList.add('tactil'); }
  if (TACTIL) modoTactil();
  var EJE = ['Ica', 'Ayacucho', 'Apurímac', 'Cusco', 'Madre de Dios', 'Puno', 'Arequipa', 'Moquegua', 'Tacna'];
  var $ = function (s) { return document.querySelector(s); };
  // Ejes logísticos (datos/mapa/ejes.csv) y a qué eje pertenece cada departamento (departamentos_peru.csv)
  var NORMA = { 'Ancash': 'Áncash', 'El Callao': 'Callao' }, COD = EJE.slice();   // COD[m - 1] = departamento del código m de la máscara
  var AMB = {}, EJES = {}, DEP = {};
  MAPA.departamentos.forEach(function (d) { AMB[d.departamento] = d.ambito; });
  MAPA.ejes.forEach(function (e) { EJES[e.id] = e; });
  D.departamentos.forEach(function (d) { DEP[d.nombre] = d; });
  var ORDEN_EJES = ['norte', 'centro', 'sur', 'peru'], NOM_EJE = { peru: 'Perú' };
  MAPA.ejes.forEach(function (e) { NOM_EJE[e.id] = e.nombre; });

  // ---------------------------------------------------------------- Íconos
  var ICO = {
    capas: '<path d="M12 3 2 8l10 5 10-5z"/><path d="m2 13 10 5 10-5"/><path d="m2 17.5 10 5 10-5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    comparar: '<path d="M4 20V10h5v10zM15 20V4h5v16z"/><path d="M12 3v18"/>',
    cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
    casa: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    menos: '<path d="M5 12h14"/>',
    play: '<path class="f" d="M8 5v14l11-7z"/>',
    pausa: '<path d="M8 5v14M16 5v14"/>',
    mano: '<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5m0 0V8.500a1.500 1.500 0 0 1 3 0V11m0-1a1.500 1.500 0 0 1 3 0v4.500a6 6 0 0 1-6 6h-.8a6 6 0 0 1-4.700-2.300L4.300 15a1.600 1.600 0 0 1 2.400-2.100L9 15v-4"/>',
    ampliar: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
    pantalla: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    ant: '<path d="M15 6l-6 6 6 6"/>', sig: '<path d="M9 6l6 6-6 6"/>',
    terreno: '<path d="m3 19 6-10 4 6 3-4 5 8z"/>',
    infra: '<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9 21v-6h6v6"/>',
    servicios: '<path class="f" d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    sectores: '<path d="M3 21V9l6 4V9l6 4V5h6v16z"/>',
    oportunidades: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    Transporte: '<path d="M8 21 10 3M16 21 14 3M12 5v2M12 11v2M12 17v2"/>',
    'Logística portuaria': '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8M5 14a7 7 0 0 0 14 0"/>',
    Aeroportuario: '<path class="f" d="M21 15.5v-2l-8-5V4a1.5 1.5 0 0 0-3 0v4.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z"/>',
    'Energía': '<path class="f" d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    Hidrocarburos: '<path class="f" d="M12 2c1.2 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-3 1.8-4.4 2.2-7 1.8 1.2 2.8 3 2.9 5 1.3-2.4 1-6 .4-9z"/>',
    Saneamiento: '<path class="f" d="M12 3c3 4 6.2 7.4 6.2 11a6.2 6.2 0 0 1-12.4 0C5.8 10.4 9 7 12 3z"/>',
    'Agricultura e irrigación': '<path d="M12 21v-8"/><path class="f" d="M12 13C12 9 9 7 4.5 7c0 4 3 6 7.5 6zM12 11c0-4 3-6 7.5-6 0 4-3 6-7.5 6z"/>',
    'Minería': '<path d="M4 20 13 11"/><path class="f" d="M6.5 5.5c4-2.4 9.5-2 13.5 1.5-3.7-1-7.5-.4-10.6 1.8z"/>',
    'Educación': '<path class="f" d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c3.5 2.3 8.5 2.3 12 0v-4.5M21 10v5"/>',
    'Turismo': '<path d="M3 5 21 9"/><path d="M12 7v4"/><path class="f" d="M8 11h8v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z"/><path d="M3 21h18"/>',
    'Industria': '<path d="M3 21V11l6 3v-3l6 3V4h4v17z"/><path d="M8 17.5h.01M12 17.5h.01M16 17.5h.01"/>',
    'Telecomunicaciones': '<path d="M12 11v10M8 21h8"/><path d="M8.5 7.5a5 5 0 0 0 0 7M15.5 7.5a5 5 0 0 1 0 7M5.5 4.5a9 9 0 0 0 0 13M18.5 4.5a9 9 0 0 1 0 13"/><circle class="f" cx="12" cy="11" r="1.6"/>',
    'Salud': '<path class="f" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    'Inmuebles': '<path d="M4 21V4h10v17M14 10h6v11M2 21h20"/><path d="M7.5 8h3M7.5 12h3M7.5 16h3M17 14v.01M17 17.5v.01"/>',
    'Tecnología': '<path d="M7 7h10v10H7z"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>'
  };
  function ico(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICO[n] || ICO.oportunidades) + '</svg>'; }
  // Proyectos con un módulo de estudio propio en la plataforma
  var SECTOR_COLOR = { 'Transporte': '#00AC69', 'Logística portuaria': '#00AC69', 'Aeroportuario': '#00AC69', 'Energía': '#F1CB00', 'Hidrocarburos': '#F1CB00', 'Minería': '#F1CB00', 'Saneamiento': '#0070B7', 'Agricultura e irrigación': '#0070B7', 'Educación': '#755C83', 'Turismo': '#755C83', 'Telecomunicaciones': '#755C83', 'Industria': '#755C83', 'Salud': '#755C83', 'Inmuebles': '#755C83', 'Tecnología': '#755C83' };
  var OSCURO = { 'Energía': 1, 'Hidrocarburos': 1, 'Minería': 1 };  // ícono oscuro sobre amarillo
  var ESTADO_COLOR = { 'Adjudicado': '#00AC69', 'En operación': '#00AC69', 'Cartera': '#C3261F', 'Potencial': '#755C83' };
  function esFuturo(e) { return e === 'Cartera' || e === 'Potencial' || e === 'Factibilidad' || e === 'Ingeniería de detalle' || e === 'En ejecución'; }

  // ---------------------------------------------------------------- Formato
  function fmt(v, dec) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    var s = dec !== undefined ? v.toFixed(dec) : String(Math.round(v * 10) / 10);
    var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return p[1] ? p[0] + ',' + p[1] : p[0];
  }
  function dinero(v, mon) { return v == null ? '—' : (mon === 'S/' ? 'S/ ' : 'USD ') + fmt(v) + ' M'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------------------------------------------------------------- Capas y métricas
  function suma(a, b) { return (a == null && b == null) ? null : (a || 0) + (b || 0); }
  // Capítulos, capas e indicadores vienen de la base (datos/mapa/*.csv → js/base.js): para sumar uno no se toca el código.
  var FMT_IND = { porcentaje: function (v) { return fmt(v, 1) + ' %'; }, decimal: function (v) { return fmt(v, 1); }, usd: function (v) { return dinero(v, 'USD'); }, soles: function (v) { return dinero(v, 'S/'); } };
  var METRICA = {};
  MAPA.indicadores.forEach(function (m) {
    METRICA[m.id] = { id: m.id, l: m.etiqueta, c: m.corta, fuente: m.fuente, v: function (d) { var x = m.valores[d.nombre]; return x == null ? null : x; }, f: FMT_IND[m.formato] || function (v) { return fmt(v); } };
  });
  var CAPAS = MAPA.capitulos.map(function (c) {
    return { id: c.id, n: c.nombre, guia: c.guia, aviso: c.aviso, ejes: c.ejes || [], capas: c.capas, encuadre: c.encuadre, metricas: c.indicadores.map(function (i) { return METRICA[i]; }) };
  });
  var CAPA_INFO = {}; MAPA.capas.forEach(function (c) { CAPA_INFO[c.id] = c; });
  var estado = { capa: 0, metrica: CAPAS.map(function () { return 0; }), indGlobal: '', sel: null, selDep: null, on: {}, foco: null, eje: EJES[qs.get('eje')] ? qs.get('eje') : 'peru' };
  function idxCap(id) { for (var i = 0; i < CAPAS.length; i++) if (CAPAS[i].id === id) return i; return -1; }
  (function () {   // ?cap=<id>; ?capa=1…5 conserva los enlaces de la versión anterior
    var ant = ['terreno', 'infra', 'servicios', 'sectores', 'oportunidades'], c = qs.get('cap'), n = parseInt(qs.get('capa'), 10);
    if (c === 'pseco') c = 'oportunidades';   // enlaces de cuando el Puerto Seco era un capítulo
    var i = c ? idxCap(c) : (n >= 1 && n <= 5 ? idxCap(ant[n - 1]) : -1); if (i >= 0) estado.capa = i;
  })();
  // El selector manda siempre: ningún capítulo cambia de región. Si el capítulo no tiene nada del eje elegido, queda «Pendiente».
  function ejeVigente() { return estado.eje; }
  function pendiente(c) {
    var e = estado.eje; if (e === 'peru' || c.id === 'ejes' || c.id === 'fuentes') return false;
    if (c.ejes.length) return c.ejes.indexOf(e) < 0;
    return !D.cifras[c.id + ':' + e] && !c.metricas.some(conDatos) && !D.proyectos.some(function (p) { return p.capas.indexOf(c.id) >= 0 && proyEnEje(p); });
  }
  function ejesCon(c) { var e0 = estado.eje, l = ['norte', 'centro', 'sur'].filter(function (e) { estado.eje = e; return !pendiente(c); }); estado.eje = e0; return l; }   // ejes que sí tienen información del capítulo
  function enEje(n) { var e = ejeVigente(); return e === 'peru' || AMB[n] === EJES[e].ambito; }
  function ejesDe(p) { if (p.ejesCalc) return p.ejesCalc; var s = {}, me = Object.keys(p.montosEje || {}); if (me.length) return (p.ejesCalc = me); if (p.eje) s[p.eje.toLowerCase()] = 1; else p.deps.forEach(function (d) { MAPA.ejes.forEach(function (e) { if (AMB[d] === e.ambito) s[e.id] = 1; }); }); return (p.ejesCalc = Object.keys(s)); }
  function proyEnEje(p) { var e = ejeVigente(); return e === 'peru' || ejesDe(p).indexOf(e) >= 0; }
  function capasPorDefecto() { var c = CAPAS[estado.capa]; estado.on = {}; (pendiente(c) ? ['departamentos', 'vias'] : c.capas).forEach(function (k) { estado.on[k] = true; }); }
  capasPorDefecto();

  // ---------------------------------------------------------------- Geometría base
  function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  var W = R.w, H = R.h;
  var ALT = new Uint16Array(b64(R.alt).buffer), MASK = b64(R.mask);
  var LONC = (R.lon0 + R.lon1) / 2, LATC = (R.lat0 + R.lat1) / 2;
  var KX = 111.32 * Math.cos(LATC * Math.PI / 180) / 10, KZ = 110.57 / 10;   // 1 unidad = 10 km
  var EXAG = 0.0005;                                                         // ×5 en vertical
  function X(lon) { return (lon - LONC) * KX; }
  function Z(lat) { return -(lat - LATC) * KZ; }
  function LON(x) { return x / KX + LONC; }
  function LAT(z) { return -z / KZ + LATC; }
  function celda(lon, lat) {
    var i = Math.floor((lon - R.lon0) / (R.lon1 - R.lon0) * W), j = Math.floor((R.lat1 - lat) / (R.lat1 - R.lat0) * H);
    if (i < 0 || j < 0 || i >= W || j >= H) return -1; return j * W + i;
  }
  var S = 2, MW = Math.floor((W - 1) / S) + 1, MH = Math.floor((H - 1) / S) + 1;
  var HM = new Float32Array(MW * MH);
  for (var j = 0; j < MH; j++) for (var i = 0; i < MW; i++) {
    var k = (j * S) * W + i * S, m = MASK[k];
    HM[j * MW + i] = (m === 0) ? 0 : ALT[k] * EXAG;
  }
  function altura(lon, lat) {
    var u = ((lon - R.lon0) / (R.lon1 - R.lon0) * W - 0.5) / S, v = ((R.lat1 - lat) / (R.lat1 - R.lat0) * H - 0.5) / S;
    u = Math.max(0, Math.min(MW - 1.001, u)); v = Math.max(0, Math.min(MH - 1.001, v));
    var i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    var a = HM[j0 * MW + i0], b = HM[j0 * MW + i0 + 1], c = HM[(j0 + 1) * MW + i0], d = HM[(j0 + 1) * MW + i0 + 1];
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
  }
  function pos(lon, lat, alto) { return new THREE.Vector3(X(lon), altura(lon, lat) + (alto || 0), Z(lat)); }

  // La máscara del relieve solo distingue los nueve departamentos del sur (1 a 9) y «resto del Perú» (100):
  // aquí se rellenan los demás con su propio código (10 en adelante), a partir de sus límites.
  (function () {
    var dl = (R.lon1 - R.lon0) / W, dt = (R.lat1 - R.lat0) / H;
    G.deps.forEach(function (d) {
      if (d.eje) return;
      COD.push(NORMA[d.n] || d.n); var cod = COD.length;
      d.r.forEach(function (r) {
        for (var j = 0; j < H; j++) {
          var lat = R.lat1 - (j + 0.5) * dt, xs = [], n = r.length / 2;
          for (var a = 0, b = n - 1; a < n; b = a++) { var ya = r[a * 2 + 1], yb = r[b * 2 + 1]; if ((ya > lat) !== (yb > lat)) xs.push(r[a * 2] + (lat - ya) / (yb - ya) * (r[b * 2] - r[a * 2])); }
          xs.sort(function (u, v) { return u - v; });
          for (var q = 0; q + 1 < xs.length; q += 2) for (var i = Math.max(0, Math.ceil((xs[q] - R.lon0) / dl - 0.5)), f = Math.min(W - 1, (xs[q + 1] - R.lon0) / dl - 0.5); i <= f; i++) if (MASK[j * W + i] === 100) MASK[j * W + i] = cod;
        }
      });
    });
    // El límite de Lima en geoBoundaries deja fuera la provincia de Lima (Lima Metropolitana): ese vacío también es Lima
    var cLima = COD.indexOf('Lima') + 1, j0 = Math.round((R.lat1 + 11.4) / dt), j1 = Math.round((R.lat1 + 12.6) / dt), i0 = Math.round((-77.35 - R.lon0) / dl), i1 = Math.round((-76.4 - R.lon0) / dl);
    for (var jl = j0; jl <= j1; jl++) for (var il = i0; il <= i1; il++) if (MASK[jl * W + il] === 100) MASK[jl * W + il] = cLima;
    for (var v = 0; v < 4; v++) { var cambios = []; for (var k = W + 1; k < W * H - W - 1; k++) if (MASK[k] === 100) { var c = [MASK[k - 1], MASK[k + 1], MASK[k - W], MASK[k + W]].filter(function (x) { return x >= 1 && x < 100; })[0]; if (c) cambios.push(k, c); } for (var z = 0; z < cambios.length; z += 2) MASK[cambios[z]] = cambios[z + 1]; }
  })();
  // Costa: al oeste de la primera cumbre de más de 1 800 m de cada fila (el resto de tierras bajas es selva)
  var FIN_COSTA = new Uint16Array(H);
  for (var jc = 0; jc < H; jc++) { var ic0 = 0; while (ic0 < W && ALT[jc * W + ic0] < 1800) ic0++; FIN_COSTA[jc] = ic0; }

  // ---------------------------------------------------------------- Escena
  var lienzo = $('#escena');
  var render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, preserveDrawingBuffer: ESTATICO });
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  render.setClearColor(0xCFE2EC, 1);   // mar
  var escena = new THREE.Scene();
  var camara = new THREE.PerspectiveCamera(32, 1, 1, 2000);

  // Textura del terreno: color por máscara, altura y sombreado; se recolorea al cambiar de capa
  var PIX = new Uint8Array(W * H * 4);
  var tex = new THREE.DataTexture(PIX, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;   // el sombreador trabaja directamente con los colores de pantalla
  var SOMBRA = new Float32Array(W * H);
  (function sombreado() {
    var dx = (R.lon1 - R.lon0) / W * 111320 * Math.cos(LATC * Math.PI / 180), dy = (R.lat1 - R.lat0) / H * 110570, zf = 2.2;
    var az = 315 * Math.PI / 180, alt = 45 * Math.PI / 180;
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var k = j * W + i;
      var l = ALT[j * W + Math.max(0, i - 1)], r = ALT[j * W + Math.min(W - 1, i + 1)], t = ALT[Math.max(0, j - 1) * W + i], b = ALT[Math.min(H - 1, j + 1) * W + i];
      var gx = (r - l) / (2 * dx) * zf, gy = (b - t) / (2 * dy) * zf;
      var slope = Math.atan(Math.sqrt(gx * gx + gy * gy)), aspect = Math.atan2(gy, -gx);
      var s = Math.cos(alt) * Math.cos(slope) + Math.sin(alt) * Math.sin(slope) * Math.cos(az - aspect);
      SOMBRA[k] = Math.max(0, s);
    }
  })();
  function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function mezcla(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var C_MAR = hex('#CFE2EC'), C_LAGO = hex('#BBD7E7'), C_COSTA = hex('#F2ECDD'), C_SIERRA = hex('#ECE8DF'), C_PUNA = hex('#E4E3DD'), C_NIEVE = hex('#FBFBFA'), C_SELVA = hex('#DDE9D4');
  var RAMPA0 = hex('#F6D3D0'), RAMPA1 = hex('#C3261F');
  function metricaActual() {
    if (!estado.on.departamentos) return null;
    if (estado.indGlobal) return METRICA[estado.indGlobal];
    var l = CAPAS[estado.capa].metricas, m = l[estado.metrica[estado.capa]] || null;
    return m && !conDatos(m) ? (l.filter(conDatos)[0] || m) : m;   // si el eje no tiene ese indicador, el primero que sí tenga
  }
  function conDatos(m) { return D.departamentos.some(function (d) { return enEje(d.nombre) && m.v(d) != null; }); }
  function valoresMetrica() {
    var m = metricaActual();
    if (!m) return null;
    var vals = {}, mn = Infinity, mx = -Infinity;
    D.departamentos.forEach(function (d) { if (!enEje(d.nombre)) return; var v = m.v(d); vals[d.nombre] = v; if (v != null) { mn = Math.min(mn, v); mx = Math.max(mx, v); } });
    return { m: m, vals: vals, mn: mn, mx: mx, vacio: mn === Infinity };
  }
  // El relieve se pinta una sola vez (color y, en el canal alfa, su sombra). El tinte de cada departamento lo pone la tarjeta gráfica con una paleta,
  // así cambiar de capítulo no repinta nada y un color se funde con el otro.
  // Paleta por zona: 0 mar y lagos; 1 a 25 departamentos; 26 y 27 territorio sin datos. TIN = rojo, verde, azul y fuerza; LAV = lavado a gris y lavado por selección
  var NPAL = 28, TIN = new Float32Array(NPAL * 4), LAV = new Float32Array(NPAL * 2), palDe = null, palA = null, palT = 1, ZONA = new Uint8Array(W * H);
  (function pintarBase() {
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var k = j * W + i, m = MASK[k], a = ALT[k], c, sh = 1, o = k * 4;
      if (m === 0) c = C_MAR;
      else if (m === 200 || m === 201) c = C_LAGO;
      else {
        if (a > 5000) c = mezcla(C_PUNA, C_NIEVE, Math.min(1, (a - 5000) / 500));
        else if (a > 3500) c = C_PUNA;
        else if (a < 1300 && R.lat1 - (j + 0.5) / H * (R.lat1 - R.lat0) > -14.3 && i > FIN_COSTA[j]) c = C_SELVA;
        else if (a < 900) c = C_COSTA;
        else c = C_SIERRA;
        sh = 0.62 + 0.5 * SOMBRA[k]; ZONA[k] = m <= COD.length ? m : m <= 100 ? 26 : 27;
      }
      PIX[o] = Math.min(255, c[0] * sh); PIX[o + 1] = Math.min(255, c[1] * sh); PIX[o + 2] = Math.min(255, c[2] * sh); PIX[o + 3] = Math.min(255, SOMBRA[k] * 255);
    }
    tex.needsUpdate = true;
  })();
  var texZona = new THREE.DataTexture(ZONA, W, H, THREE.RedFormat); texZona.magFilter = texZona.minFilter = THREE.NearestFilter; texZona.unpackAlignment = 1; texZona.needsUpdate = true;
  var matTerreno = new THREE.ShaderMaterial({
    uniforms: { base: { value: tex }, zona: { value: texZona }, tam: { value: new THREE.Vector2(W, H) }, tin: { value: TIN }, lav: { value: LAV } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D base; uniform sampler2D zona; uniform vec2 tam; uniform vec4 tin[28]; uniform vec2 lav[28]; varying vec2 vUv;\n' +
      'void main() { vec4 b = texture2D(base, vUv); vec2 p = vUv * tam - 0.5, i = floor(p), f = p - i; vec4 t = vec4(0.0); vec2 l = vec2(0.0);\n' +
      'for (int q = 0; q < 4; q++) { vec2 o = vec2(float(q - (q / 2) * 2), float(q / 2)); float w = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y);\n' +
      'int z = int(texture2D(zona, (i + o + 0.5) / tam).r * 255.0 + 0.5); vec4 c = tin[z]; t += vec4(c.rgb * c.a, c.a) * w; l += lav[z] * w; }\n' +
      'vec3 c = b.rgb * (1.0 - t.a) + t.rgb * (0.8 + 0.25 * b.a); c = mix(c, vec3(0.98), l.y); c = mix(c, vec3(0.965, 0.965, 0.961), l.x); gl_FragColor = vec4(c, 1.0); }' });
  function colorear() {
    var mv = valoresMetrica(), T = new Float32Array(NPAL * 4), L = new Float32Array(NPAL * 2), q;
    var cmpD = estado.cmp && estado.cmp.tipo === 'dep' ? estado.cmp.ids : [], haySel = estado.selDep || cmpD.length;
    COD.forEach(function (n, e) {
      var z = e + 1, v = mv ? mv.vals[n] : null, c, enCmp = cmpD.indexOf(n) >= 0, fuera = !enCmp && (ejeVigente() === 'peru' ? !DEP[n] : !enEje(n));
      if (fuera) { L[z * 2] = 0.55; return; }
      if (v != null) { c = mezcla(RAMPA0, RAMPA1, mv.mx > mv.mn ? (v - mv.mn) / (mv.mx - mv.mn) : 1); T.set([c[0] / 255, c[1] / 255, c[2] / 255, 0.55], z * 4); }
      if (haySel && estado.selDep !== n && !enCmp) L[z * 2 + 1] = 0.35;
    });
    L[52] = 0.55; L[54] = 0.68;
    Object.keys(ROT_DEP).forEach(function (n) { ROT_DEP[n].el.classList.toggle('en-cmp', cmpD.indexOf(n) >= 0); });
    var primera = !palA; if (!primera && palA.T.every(function (x, k) { return x === T[k]; }) && palA.L.every(function (x, k) { return x === L[k]; })) return;
    var D0 = { T: TIN.slice(), L: LAV.slice() }, A = { T: T, L: L };
    palA = { T: T.slice(), L: L.slice() };
    for (q = 0; q < NPAL; q++) {   // sin tinte en un extremo: se usa el color del otro, para que solo cambie la fuerza
      var k = q * 4; if (!T[k + 3]) for (var r = 0; r < 3; r++) T[k + r] = D0.T[k + r]; else if (!D0.T[k + 3]) for (var s = 0; s < 3; s++) D0.T[k + s] = T[k + s];
    }
    palDe = { de: D0, a: A }; palT = primera || ESTATICO ? 1 : 0; fundirPaleta(0); pedir();
  }
  function fundirPaleta(dt) {
    if (!palDe) return false; palT = Math.min(1, palT + dt / 0.55); var e = palT * palT * (3 - 2 * palT), i;
    for (i = 0; i < TIN.length; i++) TIN[i] = palDe.de.T[i] + (palDe.a.T[i] - palDe.de.T[i]) * e;
    for (i = 0; i < LAV.length; i++) LAV[i] = palDe.de.L[i] + (palDe.a.L[i] - palDe.de.L[i]) * e;
    if (palT >= 1) palDe = null; return true;
  }

  // Malla del relieve (paso 2) con zócalo
  var TERRENO = [];
  (function malla() {
    var n = MW * MH, P = new Float32Array(n * 3), UV = new Float32Array(n * 2);
    for (var j = 0; j < MH; j++) for (var i = 0; i < MW; i++) {
      var v = j * MW + i, lon = R.lon0 + (i * S + 0.5) / W * (R.lon1 - R.lon0), lat = R.lat1 - (j * S + 0.5) / H * (R.lat1 - R.lat0);
      P[v * 3] = X(lon); P[v * 3 + 1] = HM[v]; P[v * 3 + 2] = Z(lat);
      UV[v * 2] = (i * S + 0.5) / W; UV[v * 2 + 1] = (j * S + 0.5) / H;
    }
    // En bloques, para dibujar solo los que se ven. De lejos se usa la mitad del detalle: a esa distancia no se distingue
    var pos = new THREE.BufferAttribute(P, 3), uv = new THREE.BufferAttribute(UV, 2), mat = matTerreno, B = 64, F = 16;
    [1, 2].forEach(function (d) {
      var gr = new THREE.Group(); gr.visible = d === 1; escena.add(gr); TERRENO.push(gr); if (d === 2) gr.position.y = -0.12;
      for (var j0 = 0; j0 < MH - 1; j0 += B) for (var i0 = 0; i0 < MW - 1; i0 += B) {
        var ix = [], i1 = Math.min(i0 + B, MW - 1), j1 = Math.min(j0 + B, MH - 1), lo = 1e9, hi = -1e9;
        for (var f = i0; f < i1; f += F) for (var j = j0; j < j1; j += d) for (var i = f; i < Math.min(f + F, i1); i += d) {   // en franjas angostas: la tarjeta gráfica reutiliza más vértices
          var i2 = Math.min(i + d, MW - 1), j2 = Math.min(j + d, MH - 1), a = j * MW + i, b = j2 * MW + i, c = j * MW + i2, e = j2 * MW + i2; ix.push(a, b, c, c, b, e); lo = Math.min(lo, HM[a]); hi = Math.max(hi, HM[a]);
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('uv', uv); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
        var p0 = new THREE.Vector3(P[(j0 * MW + i0) * 3], lo, P[(j0 * MW + i0) * 3 + 2]), p1 = new THREE.Vector3(P[(j1 * MW + i1) * 3], hi, P[(j1 * MW + i1) * 3 + 2]);
        g.boundingSphere = new THREE.Sphere(p0.clone().add(p1).multiplyScalar(0.5), p0.distanceTo(p1) / 2 + 1); gr.add(new THREE.Mesh(g, mat));
      }
    });

  })();
  // Entorno: mar y tierra alrededor del relieve nacional (js/entorno.js), para que el mapa no muestre su corte
  (function entorno() {
    var N = window.ENTORNO; if (!N) return;
    var alt = b64(N.alt), xs = [], ys = [], P = [], UV = [], idx = [], q, lonF = N.alon + (N.aw - 1) * N.paso, latF = N.alat - (N.ah - 1) * N.paso;
    [-300, N.lon0, -100, -90].forEach(function (v) { xs.push(v); }); for (q = 0; q < N.aw; q++) xs.push(N.alon + q * N.paso); [lonF + 1.5, lonF + 4, -50, N.lon1, 150].forEach(function (v) { xs.push(v); });
    [180, N.lat1, 12, N.alat + 4, N.alat + 1.5].forEach(function (v) { ys.push(v); }); for (q = 0; q < N.ah; q++) ys.push(N.alat - q * N.paso); [latF - 1.5, latF - 4, -34, N.lat0, -200].forEach(function (v) { ys.push(v); });
    function h(lon, lat) {   // fuera de la zona con relieve, la altura del borde baja hasta el llano
      var i = Math.max(0, Math.min(N.aw - 1, Math.round((lon - N.alon) / N.paso))), j = Math.max(0, Math.min(N.ah - 1, Math.round((N.alat - lat) / N.paso)));
      var d = Math.max(N.alon - lon, lon - lonF, lat - N.alat, latF - lat, 0); return alt[j * N.aw + i] * 25 * EXAG * Math.max(0, 1 - d / 4) - 0.02;
    }
    ys.forEach(function (la) { xs.forEach(function (lo) { P.push(X(lo), h(lo, la), Z(la)); UV.push(Math.max(0, Math.min(1, (lo - N.lon0) / (N.lon1 - N.lon0))), Math.max(0, Math.min(1, (la - N.lat0) / (N.lat1 - N.lat0)))); }); });
    var n = xs.length, m = N.paso;
    for (var j = 0; j < ys.length - 1; j++) for (var i = 0; i < n - 1; i++) {
      if (xs[i] > R.lon0 + m && xs[i + 1] < R.lon1 - m && ys[j] < R.lat1 - m && ys[j + 1] > R.lat0 + m) continue;   // bajo el relieve nacional no hace falta
      var v = j * n + i; idx.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(idx);
    var img = new Image(); img.onload = function () {
      var te = new THREE.Texture(img); te.colorSpace = THREE.SRGBColorSpace; te.anisotropy = 4; te.needsUpdate = true;
      escena.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: te }))); pedir();
    };
    img.src = N.img;
  })();

  // Líneas apoyadas en el relieve
  function lineas(listas, color, opac, alto, paso) {
    var P = [];
    listas.forEach(function (p) {
      var prev = null;
      for (var q = 0; q < p.length; q += 2) {
        var cur = [p[q], p[q + 1]];
        if (prev) {
          var n = Math.max(1, Math.ceil(Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) / paso));
          for (var s = 0; s < n; s++) {
            var a0 = prev[0] + (cur[0] - prev[0]) * s / n, b0 = prev[1] + (cur[1] - prev[1]) * s / n;
            var a1 = prev[0] + (cur[0] - prev[0]) * (s + 1) / n, b1 = prev[1] + (cur[1] - prev[1]) * (s + 1) / n;
            P.push(X(a0), altura(a0, b0) + alto, Z(b0), X(a1), altura(a1, b1) + alto, Z(b1));
          }
        }
        prev = cur;
      }
    });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    var ml = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opac, depthWrite: false });
    ml.onBeforeCompile = function (s) {   // ríos y vías se desvanecen al llegar al borde de los datos, en vez de cortarse
      s.uniforms.caja = { value: new THREE.Vector4(X(R.lon0), Z(R.lat1), X(R.lon1), Z(R.lat0)) };
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vXZ;\nvoid main() {\nvXZ = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vXZ; uniform vec4 caja;\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nvec2 bd = min(vXZ - caja.xy, caja.zw - vXZ); gl_FragColor.a *= smoothstep(0.0, 7.0, min(bd.x, bd.y));');
    };
    var l = new THREE.LineSegments(g, ml);
    escena.add(l); return l;
  }
  var depsEje = [], depsOtros = [];
  G.deps.forEach(function (d) { d.r.forEach(function (r) { (DEP[NORMA[d.n] || d.n] ? depsEje : depsOtros).push(r); }); });
  lineas(G.rios.map(function (r) { return r.p; }), 0x6FA6CF, 0.75, 0.03, 0.02);
  var LVIAS = [lineas(G.vias.filter(function (v) { return v.c === 'p'; }).map(function (v) { return v.p; }), 0xB09A84, 0.55, 0.035, 0.02),
    lineas(G.vias.filter(function (v) { return v.c === 't'; }).map(function (v) { return v.p; }), 0x8C7660, 0.75, 0.04, 0.02)];
  var LFERRO = G.ferrocarril ? lineas(G.ferrocarril.map(function (v) { return v.p; }), 0x3D3D3C, 0.85, 0.045, 0.02) : null;   // Ferrocarril del Sur y ramales (OSM)
  lineas(depsOtros, 0xB8BABA, 0.9, 0.04, 0.02);
  lineas(depsEje, 0x6E6F6F, 1, 0.05, 0.015);

  // Centro de cada departamento (para rótulos), desde la máscara
  var CENTRO = {};
  (function () {
    var tam = COD.length + 1, sx = new Float64Array(tam), sy = new Float64Array(tam), n = new Float64Array(tam);
    for (var j = 0; j < H; j += 2) for (var i = 0; i < W; i += 2) { var m = MASK[j * W + i]; if (m >= 1 && m < tam) { sx[m] += i; sy[m] += j; n[m]++; } }
    for (var m = 1; m < tam; m++) if (n[m]) CENTRO[COD[m - 1]] = { lon: R.lon0 + (sx[m] / n[m] + 0.5) / W * (R.lon1 - R.lon0), lat: R.lat1 - (sy[m] / n[m] + 0.5) / H * (R.lat1 - R.lat0) };
  })();
  // Posición de los rótulos de departamento (dentro de cada departamento, sin chocar con los vecinos)
  var ROTULO = { 'Ica': [-76.15, -13.95], 'Ayacucho': [-73.85, -15.15], 'Apurímac': [-72.85, -14.3], 'Cusco': [-71.95, -13.3], 'Madre de Dios': [-70.4, -11.85],
    'Puno': [-70.0, -14.55], 'Arequipa': [-72.8, -16.06], 'Moquegua': [-70.7, -16.85], 'Tacna': [-70.0, -17.75],
    'Tumbes': [-82.0, -3.55], 'Piura': [-82.6, -5.0], 'Lambayeque': [-82.0, -6.65], 'Cajamarca': [-78.7, -6.5], 'Amazonas': [-77.9, -4.75], 'La Libertad': [-81.1, -8.15], 'Áncash': [-80.2, -9.75], 'San Martín': [-76.5, -7.35], 'Loreto': [-74.6, -4.55],
    'Lima': [-78.45, -10.95], 'Callao': [-78.15, -12.65], 'Huánuco': [-76.2, -9.35], 'Pasco': [-74.95, -10.2], 'Junín': [-74.75, -11.75], 'Huancavelica': [-75.05, -13.4], 'Ucayali': [-73.4, -9.9] };   // la costa norte va sobre el mar, para no encimarse

  // ---------------------------------------------------------------- Rutas sobre vías reales
  var GRS = {}, NAVEGABLES = /huallaga|mara[ñn][oó]n|amazonas/i;   // red: false = vías, true = ferrocarril, 'rio' = ríos del Canal de Navegación Amazónico
  function grafo(fer) {
    var red = fer || 'vias'; if (GRS[red]) return GRS[red];
    var id = new Map(), lon = [], lat = [], adj = [], fin = [];
    function nodo(x, y) { var k = Math.round(x * 1e4) + ',' + Math.round(y * 1e4), v = id.get(k); if (v === undefined) { v = lon.length; id.set(k, v); lon.push(x); lat.push(y); adj.push([]); } return v; }
    function km(a, b) { var dx = (lon[a] - lon[b]) * 108, dy = (lat[a] - lat[b]) * 110.6; return Math.sqrt(dx * dx + dy * dy); }
    (fer === 'rio' ? G.rios.filter(function (v) { return NAVEGABLES.test(v.n || ''); }) : fer ? G.ferrocarril || [] : G.vias).forEach(function (v) {
      var p = v.p, f = fer || v.c === 't' ? 1 : 1.25, prev = -1;
      for (var q = 0; q < p.length; q += 2) {
        var n = nodo(p[q], p[q + 1]);
        if (prev >= 0 && prev !== n) { var w = km(prev, n) * f; adj[prev].push(n, w); adj[n].push(prev, w); }
        if (q === 0 || q === p.length - 2) fin.push(n);
        prev = n;
      }
    });
    var CEL = 0.02, hash = new Map();
    function hk(x, y) { return Math.floor(x / CEL) + ',' + Math.floor(y / CEL); }
    for (var i = 0; i < lon.length; i++) { var k = hk(lon[i], lat[i]); var a = hash.get(k); if (!a) hash.set(k, a = []); a.push(i); }
    function cerca(x, y, rad, fn) {
      var r = Math.ceil(rad / CEL), cx = Math.floor(x / CEL), cy = Math.floor(y / CEL);
      for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) { var l = hash.get((cx + a) + ',' + (cy + b)); if (l) l.forEach(fn); }
    }
    // une extremos sueltos con el nodo más cercano (cruces sin nodo común en OSM)
    fin.forEach(function (e) {
      var mejor = -1, md = fer === 'rio' ? 0.06 : fer ? 0.03 : 0.004;   // en el ferrocarril de OSM hay cortes de hasta ~3 km
      cerca(lon[e], lat[e], md, function (v) {
        if (v === e) return;
        var d = Math.hypot(lon[v] - lon[e], lat[v] - lat[e]); if (d >= md) return;
        for (var q = 0; q < adj[e].length; q += 2) if (adj[e][q] === v) return;
        md = d; mejor = v;
      });
      if (mejor >= 0) { var w = km(e, mejor) + 0.05; adj[e].push(mejor, w); adj[mejor].push(e, w); }
    });
    var g = { lon: lon, lat: lat, adj: adj, cerca: cerca, n: lon.length };
    if (!fer) {   // componente conexa de cada nodo: los tramos sueltos no sirven para trazar rutas
      var comp = new Int32Array(g.n).fill(-1), tamC = [], pila = [];
      for (var s0 = 0; s0 < g.n; s0++) { if (comp[s0] >= 0) continue; var c0 = tamC.length; tamC.push(0); pila.push(s0); comp[s0] = c0; while (pila.length) { var u0 = pila.pop(); tamC[c0]++; for (var q0 = 0; q0 < adj[u0].length; q0 += 2) if (comp[adj[u0][q0]] < 0) { comp[adj[u0][q0]] = c0; pila.push(adj[u0][q0]); } } }
      g.comp = comp; g.mayor = tamC.indexOf(Math.max.apply(null, tamC));
    }
    return (GRS[red] = g);
  }
  function acercar(x, y, fer) {
    var g = grafo(fer), mejor = -1, md = Infinity;
    [0.03, 0.1, 0.3].some(function (rad) { g.cerca(x, y, rad, function (v) { if (g.comp && g.comp[v] !== g.mayor) return; var d = Math.hypot(g.lon[v] - x, g.lat[v] - y); if (d < md) { md = d; mejor = v; } }); return mejor >= 0; });
    return mejor;
  }
  function camino(a, b, fer) {
    var g = grafo(fer), n = g.n, dist = new Float64Array(n).fill(Infinity), de = new Int32Array(n).fill(-1), hecho = new Uint8Array(n);
    var heap = [[0, a]]; dist[a] = 0;
    function push(it) { heap.push(it); var c = heap.length - 1; while (c > 0) { var p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; var t = heap[p]; heap[p] = heap[c]; heap[c] = t; c = p; } }
    function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var c = 0; for (;;) { var l = 2 * c + 1, r = l + 1, m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; var t = heap[m]; heap[m] = heap[c]; heap[c] = t; c = m; } } return top; }
    while (heap.length) {
      var it = pop(), u = it[1]; if (hecho[u]) continue; hecho[u] = 1; if (u === b) break;
      var ad = g.adj[u];
      for (var q = 0; q < ad.length; q += 2) { var v = ad[q], nd = dist[u] + ad[q + 1]; if (nd < dist[v]) { dist[v] = nd; de[v] = u; push([nd, v]); } }
    }
    if (dist[b] === Infinity) return null;
    var out = []; for (var c = b; c >= 0; c = de[c]) out.push([g.lon[c], g.lat[c]]);
    return out.reverse();
  }
  var TRAZO = {};   // id de ruta -> lista de ramas [[lon,lat],...]
  function trazar(rid) {
    if (TRAZO[rid]) return TRAZO[rid];
    var r = D.rutas[rid], ramas = [], red = r.modo === 'Fluvial' ? 'rio' : false;
    r.ramas.forEach(function (seq) {
      var pts = [];
      for (var q = 0; q < seq.length - 1; q++) {
        var A = D.puntos[seq[q]], B = D.puntos[seq[q + 1]], tramo = null;
        var directo = r.trazo !== 'vias' || /externo|mar/.test(A.tipo) || /externo|mar/.test(B.tipo);
        if (!directo) {
          var na = acercar(A.lon, A.lat, red), nb = acercar(B.lon, B.lat, red);
          if (na >= 0 && nb >= 0) tramo = camino(na, nb, red);
          if (tramo) { tramo.unshift([A.lon, A.lat]); tramo.push([B.lon, B.lat]); }
          else { console.warn('Sin camino por vías entre', seq[q], 'y', seq[q + 1], '→ línea directa'); (window.__avisos = window.__avisos || []).push(rid + ': ' + seq[q] + ' > ' + seq[q + 1] + ' sin camino'); }
        }
        if (!tramo) tramo = [[A.lon, A.lat], [B.lon, B.lat]];
        if (pts.length) tramo.shift();
        pts = pts.concat(tramo);
      }
      ramas.push(pts);
    });
    return (TRAZO[rid] = ramas);
  }

  // Cintas (rutas) con brillo animado
  var VS = 'attribute vec3 dir; attribute float lado; attribute float largo; uniform float ancho; varying float vL; varying float vS;' +
    'void main(){ vec3 p = position + dir * lado * ancho; vL = largo; vS = lado; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
  var FS = 'uniform vec3 color; uniform float opac; uniform float t; uniform float guion; uniform float brillo; varying float vL; varying float vS;' +
    'void main(){ if (guion > 0.5 && fract(vL / 1.6) > 0.58) discard;' +
    ' float borde = 1.0 - smoothstep(0.55, 1.0, abs(vS)); vec3 c = color;' +
    ' if (brillo > 0.5) { float ph = fract(vL / 9.0 - t * 0.45); float pul = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.06, 0.4, ph)); c = mix(c, vec3(1.0), pul * 0.8); }' +
    ' gl_FragColor = vec4(c, opac * (0.45 + 0.55 * borde));\n#include <colorspace_fragment>\n}';
  function esquematica(r) { return r.trazo !== 'vias' || (r.modo !== 'Vial' && r.modo !== 'Fluvial'); }
  var CINTAS = {};  // id de ruta -> { mesh, mat }
  function cinta(rid) {
    if (CINTAS[rid]) return CINTAS[rid];
    var r = D.rutas[rid];
    return cintaDe(rid, trazar(rid), r.modo === 'Ducto' ? '#D9A400' : (ESTADO_COLOR[r.estado] || '#575756'), esquematica(r), r.modo === 'Marítima');
  }
  function cintaDe(clave, ramas, col, guion, mar) {   // rutas DSI, corredores (crl:) y rutas E2 (e2:)
    var P = [], DIR = [], LADO = [], LAR = [], IDX = [], base = 0;
    ramas.forEach(function (pts) {
      var den = [];
      for (var q = 0; q < pts.length - 1; q++) {
        var a = pts[q], b = pts[q + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.025));
        for (var s = 0; s < n; s++) den.push([a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n]);
      }
      den.push(pts[pts.length - 1]);
      var acum = 0;
      for (var q2 = 0; q2 < den.length; q2++) {
        var p = den[q2], x = X(p[0]), z = Z(p[1]);
        var y = mar ? 0.08 : altura(p[0], p[1]) + 0.09;
        var pa = den[Math.max(0, q2 - 1)], pb = den[Math.min(den.length - 1, q2 + 1)];
        var tx = X(pb[0]) - X(pa[0]), tz = Z(pb[1]) - Z(pa[1]), tl = Math.hypot(tx, tz) || 1;
        if (q2 > 0) acum += Math.hypot(x - X(den[q2 - 1][0]), z - Z(den[q2 - 1][1]));
        for (var sd = -1; sd <= 1; sd += 2) { P.push(x, y, z); DIR.push(-tz / tl, 0, tx / tl); LADO.push(sd); LAR.push(acum); }
        if (q2 < den.length - 1) { var v = base + q2 * 2; IDX.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
      }
      base += den.length * 2;
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('dir', new THREE.Float32BufferAttribute(DIR, 3));
    g.setAttribute('lado', new THREE.Float32BufferAttribute(LADO, 1)); g.setAttribute('largo', new THREE.Float32BufferAttribute(LAR, 1)); g.setIndex(IDX);
    var mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
      uniforms: { color: { value: new THREE.Color(col) }, opac: { value: 0.9 }, t: { value: 0 }, guion: { value: guion ? 1 : 0 }, brillo: { value: 0 }, ancho: { value: 0.3 } } });
    var mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 5; mesh.visible = false; escena.add(mesh);
    return (CINTAS[clave] = { mesh: mesh, mat: mat, color: col, k: 1 });
  }

  // Corredores logísticos (Infraplan E1) y rutas al Puerto Seco (E2), trazadas sobre la red vial
  var C_CRL = '#2F6E9E', C_E2 = '#6B4C9A';
  var CRL = {}; B.corredores.forEach(function (c) { CRL[c.id] = c; });
  var CRL_INFO = {}; B.corredoresInfo.forEach(function (c) { CRL_INFO[c.id_crl] = c; });
  var E2 = {}; B.rutasE2.forEach(function (r) { E2[r.id_ruta_e2] = r; });
  function parE2(r) { return [r.id_nodo_origen, r.id_nodo_destino].sort().join('|'); }   // ida y vuelta comparten trazo
  var TRAZO_E2 = {};
  function trazarE2(r) {
    var k = parE2(r); if (TRAZO_E2[k]) return TRAZO_E2[k];
    var A = D.puntos[r.id_nodo_origen], Bp = D.puntos[r.id_nodo_destino], t = null;
    if (A && Bp) { var na = acercar(A.lon, A.lat), nb = acercar(Bp.lon, Bp.lat); if (na >= 0 && nb >= 0) t = camino(na, nb); if (t) { t.unshift([A.lon, A.lat]); t.push([Bp.lon, Bp.lat]); } else t = [[A.lon, A.lat], [Bp.lon, Bp.lat]]; }
    return (TRAZO_E2[k] = t ? [t] : []);
  }
  function cintaCrl(id) { var k = 'crl:' + id, c = CINTAS[k] || cintaDe(k, CRL[id].lineas, C_CRL, false, false); c.k = 0.8; return c; }
  function cintaE2(par) { var k = 'e2:' + par; if (CINTAS[k]) return CINTAS[k]; var r = B.rutasE2.filter(function (x) { return parE2(x) === par; })[0]; return cintaDe(k, trazarE2(r), C_E2, false, false); }
  // Ejes logísticos nacionales: rutas con la columna «Eje» llena; la hidrovía va punteada
  var RUTAS_EJE = {}; MAPA.ejes.forEach(function (e) { RUTAS_EJE[e.id] = Object.keys(D.rutas).filter(function (r) { return (D.rutas[r].eje || '').toLowerCase() === e.id; }); });
  function cintaEje(rid) { var k = 'eje:' + rid, r = D.rutas[rid]; if (CINTAS[k]) return CINTAS[k]; var c = cintaDe(k, trazar(rid), EJES[r.eje.toLowerCase()].color, r.modo === 'Fluvial', false); c.k = 1.7; return c; }
  function parteEje(id) { var s = (D.series.participacion || []).filter(function (x) { return (x.eje || '').toLowerCase() === id; })[0]; return s ? s.v : null; }
  var PARES_E2 = {}; B.rutasE2.forEach(function (r) { (PARES_E2[parE2(r)] = PARES_E2[parE2(r)] || []).push(r.id_ruta_e2); });

  // ---------------------------------------------------------------- Anclas DOM (marcadores y rótulos)
  // Los elementos de #anclas son transparentes: reciben el toque y el teclado. Lo que se ve lo dibuja js/rotulos.js en un solo lienzo
  var anclas = [], capaDom = $('#anclas'), ROT = window.Rotulos(capaDom, $('#rotulos'), function () { pedir(); });
  function ancla(el, lon, lat, alto) { var a = { el: el, p: pos(lon, lat, alto || 0.12), vis: true }; anclas.push(a); capaDom.appendChild(el); return a; }
  // rótulos de departamento
  var ROT_DEP = {};
  D.departamentos.map(function (d) { return d.nombre; }).forEach(function (n) {
    if (!ROTULO[n]) ROTULO[n] = CENTRO[n] ? [CENTRO[n].lon, CENTRO[n].lat] : [-75, -9];
    var el = document.createElement('div'); el.className = 'rot dep'; el.innerHTML = '<span class="nom">' + esc(n) + '</span><span class="fila"><span class="badge" hidden></span><span class="min" hidden></span></span>';
    el.addEventListener('click', function (ev) { ev.stopPropagation(); abrirDep(n); });
    ROT_DEP[n] = ancla(el, ROTULO[n][0], ROTULO[n][1], 0.3); ROT_DEP[n].centrar = true;
  });
  // contexto nacional (sin interacción): demás departamentos, Lima, países vecinos y el océano
  var ROT_CTX = { 'El Callao': null, 'Lambayeque': [-79.75, -6.35], 'Ancash': [-78.15, -9.35], 'Huánuco': [-75.8, -9.75], 'La Libertad': [-78.95, -7.95], 'Cajamarca': [-78.75, -7.05], 'Lima': [-76.55, -11.75], 'Piura': [-80.4, -5.0], 'Amazonas': [-77.85, -5.75], 'San Martín': [-76.45, -6.85], 'Ucayali': [-73.4, -10.1] };
  var ROT_PAIS = { 'Chile': [-69.2, -19.15], 'Bolivia': [-67.95, -12.4] };
  G.deps.forEach(function (d) {
    if (DEP[NORMA[d.n] || d.n]) return;
    if (ROT_CTX[d.n] === null) return;
    var mayor = d.r.reduce(function (a, b) { return b.length > a.length ? b : a; }, []), sx = 0, sy = 0, k = mayor.length / 2;
    for (var q = 0; q < mayor.length; q += 2) { sx += mayor[q]; sy += mayor[q + 1]; }
    var nom = d.n === 'Ancash' ? 'Áncash' : d.n, el = document.createElement('div'); el.className = 'rot ctx'; el.textContent = nom;
    var pr = ROT_CTX[d.n] || [sx / k, sy / k]; ancla(el, pr[0], pr[1], 0.2).centrar = true;
  });
  (G.capitales || []).forEach(function (c) {
    if (c.cap !== 2) return;   // solo la capital nacional
    var el = document.createElement('div'); el.className = 'rot ciudad lima'; el.textContent = c.n; ancla(el, c.lon, c.lat, 0.1);
  });
  (G.vecinos || []).forEach(function (v) { var el = document.createElement('div'); el.className = 'rot pais'; el.textContent = v.n; var pp = ROT_PAIS[v.n] || [v.lon, v.lat]; ancla(el, pp[0], pp[1], 0.1).centrar = true; });
  (function () { var el = document.createElement('div'); el.className = 'rot pais oceano'; el.textContent = 'Océano Pacífico'; ancla(el, -81.0, -14.6, 0.05).centrar = true; })();
  // rótulos de ciudades y puntos de red
  var CAPITALES = { c_ica: 1, c_ayacucho: 1, c_abancay: 1, c_cusco: 1, c_pmaldonado: 1, c_puno: 1, c_arequipa: 1, c_moquegua: 1, c_tacna: 1, c_trujillo: 1, c_cajamarca: 1, pt_iquitos: 1, c_pucallpa: 1, c_huancayo: 1, c_huanuco: 1, c_cerropasco: 1, c_huancavelica: 1, c_huaraz: 1, c_chiclayo: 1, c_tumbes: 1 };
  var ROT_PT = {};
  Object.keys(D.puntos).forEach(function (id) {
    var p = D.puntos[id]; if (p.tipo === 'mar' || p.tipo === 'proyecto' || p.tipo === 'aeropuerto') return;
    var el = document.createElement('div');
    el.className = 'rot ' + (p.tipo === 'externo' ? 'ext' : 'ciudad') + (p.tipo === 'puerto' ? ' puerto' : '');
    el.textContent = p.tipo === 'externo' ? '→ ' + p.nombre : p.nombre.replace(/^Puerto (del|de) /, '');
    ROT_PT[id] = ancla(el, p.lon, p.lat, 0.1); ROT_PT[id].tipo = p.tipo; ROT_PT[id].id = id;
    if (p.tipo === 'externo') ROT_PT[id].centrar = true;
  });
  // marcadores de proyectos (uno por proyecto y punto)
  var MK = [];
  function enTierra(lon, lat) {   // si el punto cae en una celda de mar (muelles, por la resolución del relieve), usa la tierra más cercana
    var k = celda(lon, lat); if (k < 0 || MASK[k] !== 0) return [lon, lat];
    for (var r = 0.005; r < 0.15; r += 0.005) for (var g = 0; g < 24; g++) { var lo = lon + Math.cos(g * Math.PI / 12) * r, la = lat + Math.sin(g * Math.PI / 12) * r, m = celda(lo, la); if (m >= 0 && MASK[m] !== 0) return [lo, la]; }
    return [lon, lat];
  }
  D.proyectos.forEach(function (pr) {
    pr.puntos.forEach(function (pid) {
      var p = D.puntos[pid]; if (!p) return;
      var el = document.createElement('button'), col = SECTOR_COLOR[pr.sector] || '#575756';
      el.className = 'mk' + (esFuturo(pr.estado) ? ' hueco' : '') + (OSCURO[pr.sector] && !esFuturo(pr.estado) ? ' oscuro' : '');
      el.style.setProperty('--c', col); el.innerHTML = ico(pr.sector); el.setAttribute('aria-label', pr.nombre);
      el.addEventListener('click', function (ev) { ev.stopPropagation(); tocarMarca(a); });
      el.addEventListener('mouseenter', function () { if (a.junto && a.junto.length) tip(el, (a.junto.length + 1) + ' proyectos en esta zona', textoGrupo(a)); else tip(el, pr.nombre, pr.estado + (pr.puntos.length > 1 ? ' · ' + p.nombre : '')); });
      el.addEventListener('mouseleave', function () { tip(null); });
      var q = enTierra(p.lon, p.lat), a = ancla(el, q[0], q[1], 0.15); a.pr = pr; a.pid = pid; MK.push(a);
    });
  });
  // centros de acopio (E1) y rótulos de corredores
  var ACO = [];
  B.acopios.forEach(function (c) {
    var el = document.createElement('button'); el.className = 'aco'; el.setAttribute('aria-label', 'Centro de acopio ' + c.nombre);
    el.addEventListener('click', function (ev) { ev.stopPropagation(); abrirAcopio(c.id_ca); });
    el.addEventListener('mouseenter', function () { tip(el, 'Centro de acopio ' + c.nombre, c.id_crl + ' · ' + c.id_ca); });
    el.addEventListener('mouseleave', function () { tip(null); });
    var a = ancla(el, +c.lon, +c.lat, 0.08); a.base = false; a.centrar = true; a.aco = c.id_ca; ACO.push(a);
  });
  var ROT_CRL = {};
  B.corredores.forEach(function (c) {
    var mayor = c.lineas.reduce(function (x, y) { return y.length > x.length ? y : x; }, []), m = mayor[Math.floor(mayor.length * 0.45)];
    if (!m) return;
    var el = document.createElement('button'); el.className = 'rot crl'; el.textContent = c.id; el.setAttribute('aria-label', c.nombre);
    el.addEventListener('click', function (ev) { ev.stopPropagation(); abrirCorredor(c.id); });
    el.addEventListener('mouseenter', function () { tip(el, c.nombre, c.prioridad); });
    el.addEventListener('mouseleave', function () { tip(null); });
    ROT_CRL[c.id] = ancla(el, m[0], m[1], 0.2); ROT_CRL[c.id].base = false; ROT_CRL[c.id].centrar = true;
  });
  var ROT_EJE = {};
  MAPA.ejes.forEach(function (e) {
    var m = e.rotulo, el = document.createElement('button');   // frente a la costa de su eje, para no tapar ciudades
    el.className = 'rot eje'; el.style.setProperty('--c', e.color); el.innerHTML = '<b>' + esc(e.nombre) + '</b>' + (parteEje(e.id) != null ? ' ' + fmt(parteEje(e.id)) + ' %' : '');
    el.addEventListener('click', function (ev) { ev.stopPropagation(); abrirEje(e.id); });
    el.addEventListener('mouseenter', function () { tip(el, e.nombre, 'Toque para ver su ficha'); });
    el.addEventListener('mouseleave', function () { tip(null); });
    ROT_EJE[e.id] = ancla(el, m[0], m[1], 0.3); ROT_EJE[e.id].base = false; ROT_EJE[e.id].centrar = true;
  });
  // ---------------------------------------------------------------- Maquetas 3D (modelos de la maqueta original)
  // Aparecen al acercarse (cam.dist < UMBRAL) o al tocar el proyecto; su tamaño sigue a la cámara (escala de símbolo).
  var UMBRAL = 100, ESC_MOD = 0.0085, M = window.MAQUETAS;
  escena.add(new THREE.HemisphereLight(0xFFFFFF, 0xB9B2A4, 2.1));
  var sol = new THREE.DirectionalLight(0xFFFFFF, 2.2); sol.position.set(-60, 120, -40); escena.add(sol);
  var matMod = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Vehículos: se dibujan al final (transparentes, renderOrder 12) y, justo antes, se limpia la profundidad.
  // Así quedan sobre el relieve y la cinta, pero con prueba de profundidad entre sus piezas: las llantas
  // quedan debajo de la carrocería (sin ella, las llantas se pintaban encima y el camión parecía de cabeza).
  var matVeh = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: true, depthWrite: true, transparent: true });
  function limpiarProfundidad(r) { r.clearDepth(); }
  var geoAro = new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2);
  function haciaMar(lon, lat) {   // dirección (x, z) hacia las celdas de mar más cercanas
    var sx = 0, sz = 0;
    for (var r = 1; r <= 6; r++) for (var a = 0; a < 16; a++) {
      var t = a / 16 * Math.PI * 2, dl = Math.cos(t) * r * 0.012, dt = Math.sin(t) * r * 0.012, k = celda(lon + dl, lat + dt);
      if (k >= 0 && MASK[k] === 0) { sx += Math.cos(t) / r; sz -= Math.sin(t) / r; }
    }
    return (sx || sz) ? Math.atan2(-sz, sx) : null;   // null: no hay mar cerca
  }
  function modeloDe(pr, p) { return pr.maqueta === 'puerto' && p && haciaMar(p.lon, p.lat) === null ? 'puerto fluvial' : pr.maqueta; }
  // El modelo se arma la primera vez que hace falta (así el mapa abre igual de rápido)
  MK.forEach(function (a, i) {
    if (!M || M.nombres.indexOf(a.pr.maqueta) < 0) return;
    var p = D.puntos[a.pid], q = enTierra(p.lon, p.lat), grupo = new THREE.Group(), rumbo = haciaMar(p.lon, p.lat), mar = /^(puerto|desaladora)$/.test(a.pr.maqueta) && rumbo !== null;
    grupo.position.copy(pos(q[0], q[1], 0)); grupo.visible = false; escena.add(grupo);
    a.mod = { lon: q[0], lat: q[1], mar: mar, giro: mar ? Math.round(rumbo * 8 / Math.PI) * Math.PI / 8 : [-0.35, 0, 0.3][i % 3], nombre: modeloDe(a.pr, p), grupo: grupo, cuerpo: null, alto: 1, radio: 3.4, k: 0, meta: 0, pid: a.pid };
  });
  function modeloListo(m, pr) { return M.geo(m.nombre, new THREE.Color(SECTOR_COLOR[pr.sector] || '#575756').getHex(), m.giro, { id: pr.id, pid: m.pid, dep: pr.deps[0] }); }
  function claveMod(m, pr) { return M.clave(m.nombre, new THREE.Color(SECTOR_COLOR[pr.sector] || '#575756').getHex(), m.giro, { id: pr.id, pid: m.pid, dep: pr.deps[0] }); }
  // Los modelos se arman en otro hilo (js/taller.js), de a uno: primero los que se están mirando
  var TALLER = { hilo: null, cola: [], avisa: {}, pide: null,
    listo: function (m, pr) { var k = claveMod(m, pr); return !k || M.tiene(k); },
    urgente: function (m, pr, fn) { var k = claveMod(m, pr); if (fn) TALLER.avisa[k] = fn; if (TALLER.pide === k || TALLER.cola.length && TALLER.cola[0].k === k) return; TALLER.cola = TALLER.cola.filter(function (x) { return x.k !== k; }); TALLER.cola.unshift({ k: k, m: m, pr: pr }); TALLER.sigue(); },
    sigue: function () {
      if (TALLER.pide || !TALLER.hilo) return; var x; do x = TALLER.cola.shift(); while (x && M.tiene(x.k)); if (!x) return; TALLER.pide = x.k;
      TALLER.hilo.postMessage({ clave: x.k, nombre: x.m.nombre, color: new THREE.Color(SECTOR_COLOR[x.pr.sector] || '#575756').getHex(), giro: x.m.giro, q: { id: x.pr.id, pid: x.m.pid, dep: x.pr.deps[0] } });
    },
    abrir: function () {
      if (ESTATICO || !M) return; if (!window.Worker || location.protocol === 'file:') { setTimeout(prepararModelos, 2500); return; }
      try { TALLER.hilo = new Worker('js/taller.js'); } catch (e) { setTimeout(prepararModelos, 2500); return; }
      TALLER.hilo.onerror = function (e) { if (e.preventDefault) e.preventDefault(); TALLER.hilo = null; TALLER.pide = null; Object.keys(TALLER.avisa).forEach(function (k) { TALLER.avisa[k](); }); TALLER.avisa = {}; prepararModelos(); pedir(); };
      TALLER.hilo.onmessage = function (e) { var k = e.data.clave; if (e.data.at) M.recibir(e.data); TALLER.pide = null; TALLER.sigue(); if (TALLER.avisa[k]) { var f = TALLER.avisa[k]; delete TALLER.avisa[k]; f(); } pedir(); };
      TALLER.cola = MK.filter(function (a) { return a.mod; }).map(function (a) { return { k: claveMod(a.mod, a.pr), m: a.mod, pr: a.pr }; }).filter(function (x) { return x.k; }); TALLER.sigue();
    } };
  // en los ratos libres tras abrir el mapa se preparan los modelos, para que al acercarse no se trabe
  function prepararModelos() {
    var l = MK.filter(function (a) { return a.mod; }), libre = window.requestIdleCallback || function (f) { setTimeout(f, 60); };
    (function sigue() {   // si alguien está moviendo el mapa, espera
      if (meta || punteros.size || performance.now() - ultimoToque < 700) { setTimeout(sigue, 400); return; }
      var a = l.shift(); if (!a) return; modeloListo(a.mod, a.pr); libre(sigue, { timeout: 3000 });
    })();
  }
  function armar(a) {
    var m = a.mod, g = modeloListo(m, a.pr), u = g.userData, c = Math.cos(m.giro), s = Math.sin(m.giro);
    m.cuerpo = new THREE.Mesh(g, matMod); m.cuerpo.userData.a = a; m.cuerpo.rotation.y = m.giro; m.grupo.add(m.cuerpo);
    if (!m.mar) m.cuerpo.position.set(-(u.centro[0] * c + u.centro[1] * s), 0, u.centro[0] * s - u.centro[1] * c);
    m.alto = g.boundingBox.max.y; m.radio = u.radio;
    var aro = new THREE.Mesh(geoAro, new THREE.MeshBasicMaterial({ color: ESTADO_COLOR[a.pr.estado] || '#575756', transparent: true, opacity: 0.75, depthWrite: false, depthTest: false })); aro.renderOrder = 4;
    aro.scale.setScalar(u.radio * 1.02); aro.position.y = 0.03; if (m.mar) { aro.position.x = u.centro[0] * c + u.centro[1] * s; aro.position.z = u.centro[1] * c - u.centro[0] * s; } m.grupo.add(aro);
  }
  // Varios proyectos en un mismo punto: el primero (o el elegido) ocupa el lugar exacto y, de cerca, los demás se abren tierra adentro
  var PUNTO = {}, ABANICO = [0, 0.55, -0.55, 1.6, -1.6, 2.6];
  MK.forEach(function (a) { (PUNTO[a.pid] = PUNTO[a.pid] || []).push(a); });
  Object.keys(PUNTO).forEach(function (k) { var p = D.puntos[k]; PUNTO[k].adentro = (haciaMar(p.lon, p.lat) || 0) + Math.PI; });
  function costaA(a, d, l, otro) {   // punto de la orilla a la distancia d (para los modelos de mar, que solo van sobre la costa)
    var antes = null, cx = a.p.x, cz = a.p.z, mejor = null, lados = [];
    for (var i = 0; i <= 64; i++) {
      var t = l.adentro + i / 64 * Math.PI * 2, x = Math.cos(t) * d, z = -Math.sin(t) * d, k = celda(LON(cx + x), LAT(cz + z)), mar = k >= 0 && MASK[k] === 0;
      if (antes !== null && mar !== antes) { lados.push({ x: x, z: z, i: i }); if (!mejor || i > 32 && mejor.i < 12) mejor = lados[lados.length - 1]; }
      antes = mar;
    }
    return otro ? lados.filter(function (q) { return Math.abs(q.i - mejor.i) > 10; }).pop() || null : mejor;   // «otro»: el lado opuesto de la orilla
  }
  function repartir(s) {
    var cerca = cam.dist < UMBRAL, todos = [];
    Object.keys(PUNTO).forEach(function (k) {
      var l = PUNTO[k], v = l.filter(function (a) { a.tapado = null; a.dx = a.dz = 0; return a.vis; }), n = 0, r0 = 0;
      v.sort(function (a, b) { return (estado.sel === b.pr.id) - (estado.sel === a.pr.id); });
      v.forEach(function (a) {
        if (!cerca) return;
        var m = a.mod, rad = m ? m.radio : 0.6;
        if (m) todos.push(a);
        if (!n++) { r0 = rad; return; }
        var t = l.adentro + ABANICO[Math.min(n - 1, ABANICO.length - 1)], d = (r0 + rad) * 1.05 * s, q = m && m.mar ? costaA(a, d, l, n > 2) : null;
        a.dx = q ? q.x : Math.cos(t) * d; a.dz = q ? q.z : -Math.sin(t) * d; if (m && m.mar && !q) a.tapado = v[0];
      });
    });
    // de puntos vecinos: si dos maquetas se encimarían, se dibuja una y la otra queda en su grupo hasta acercarse
    var puestas = [];
    todos.sort(function (a, b) { return (estado.sel === b.pr.id) - (estado.sel === a.pr.id); }).forEach(function (a) {
      if (a.tapado) return; var x = a.p.x + a.dx, z = a.p.z + a.dz;
      puestas.some(function (b) { if (Math.hypot(b.p.x + b.dx - x, b.p.z + b.dz - z) < (a.mod.radio + b.mod.radio) * s * 0.72) { a.tapado = b; return true; } });
      if (!a.tapado) puestas.push(a);
    });
  }
  function actualizarMaquetas(dt) {
    var s = Math.min(cam.dist, 110) * ESC_MOD, mov = false;   // a distancia no siguen creciendo
    repartir(s); var armados = 0;
    MK.forEach(function (a) {
      var m = a.mod; if (!m) return;
      m.meta = a.vis && !a.tapado && (cam.dist < UMBRAL || estado.sel === a.pr.id) ? 1 : 0;
      if (m.meta && !m.cuerpo && TALLER.hilo && !TALLER.listo(m, a.pr)) { TALLER.urgente(m, a.pr); return; }   // lo está armando el otro hilo
      if (m.meta && !m.cuerpo) { if (armados && !ESTATICO) { mov = true; return; } armados++; armar(a); }   // uno por cuadro, para que no se trabe
      if (ESTATICO) m.k = m.meta; else if (m.k !== m.meta) { m.k += (m.meta - m.k) * Math.min(1, dt * 7); if (Math.abs(m.meta - m.k) < 0.01) m.k = m.meta; mov = true; }
      m.grupo.visible = m.k > 0.01;
      if (!m.grupo.visible) return;
      var e = 1 - Math.pow(1 - m.k, 3);
      m.grupo.scale.setScalar(s * e * (estado.sel === a.pr.id ? 1.15 : 1));
      var gx = X(m.lon) + (a.dx || 0), gz = Z(m.lat) + (a.dz || 0), lo = LON(gx), la = LAT(gz); m.grupo.position.x = gx; m.grupo.position.z = gz;
      // asentar sobre el punto más alto de la huella (en laderas no se hunde)
      var rr = m.radio * s * e * 0.8 / KX, y = altura(lo, la);
      for (var q = 0; q < 8; q++) y = Math.max(y, altura(lo + Math.cos(q * 0.785) * rr, la + Math.sin(q * 0.785) * rr));
      m.grupo.position.y = m.mar ? Math.max(0.02, y * 0.5) : y;
    });
    return mov;
  }
  // vehículos en las rutas del proyecto tocado: camiones (vial) y buques (marítima)
  // Movimiento sutil: velocidad constante en distancia (no según el largo de la ruta), separación irregular,
  // tamaño de pantalla acotado, colores sobrios, giro suavizado y aparición gradual en los extremos.
  var VEH = [], geoCamion = M ? M.camion(0xFFFFFF) : null, geoBarco = M ? M.barco('cont') : null, geoRio = M ? M.barco('fluvial') : null, imRio = null;
  var geoTren = M && M.trenPiezas ? M.trenPiezas() : null, imTren = null, imVag = null, lineaTren = null, N_VAG = 5;   // locomotora y vagones van sueltos: cada pieza se apoya en la vía por sus dos bogies
  // Trenes: corren en los tramos ferroviarios que tocan la ruta del proyecto seleccionado.
  // Estaciones de referencia (solo para trazar el recorrido sobre la vía de OSM).
  var ESTACION = { matarani: [-72.106, -17.0], arequipa: [-71.53, -16.41], juliaca: [-70.13, -15.49], puno: [-70.02, -15.84], cusco: [-71.98, -13.52],
    machupicchu: [-72.525, -13.155], ilo: [-71.33, -17.64], toquepala: [-70.61, -17.24] };
  var TRAMO_TREN = [['matarani', 'arequipa'], ['arequipa', 'juliaca'], ['juliaca', 'puno'], ['juliaca', 'cusco'], ['cusco', 'machupicchu'], ['ilo', 'toquepala']], TRAZO_TREN = {};
  function trazoTren(par) {
    var k = par.join('-'); if (k in TRAZO_TREN) return TRAZO_TREN[k];
    var A = ESTACION[par[0]], B = ESTACION[par[1]], na = acercar(A[0], A[1], true), nb = acercar(B[0], B[1], true);
    return (TRAZO_TREN[k] = na >= 0 && nb >= 0 ? camino(na, nb, true) : null);
  }
  var imCam = null, imBar = null, _mx = new THREE.Matrix4(), _qx = new THREE.Quaternion(), _px = new THREE.Vector3(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _sx = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  var TONOS_CAMION = [0xE9EAEA, 0xD5D7D8, 0xB9BDC0, 0x9FA1A2, 0xC9D6DF, 0xE9EAEA, 0xD9CBB4, 0xC3261F];
  function azar(a, b) { var h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function quitarVehiculos() { [imCam, imBar, imRio, imTren, imVag].forEach(function (im) { if (im) { escena.remove(im); im.dispose(); } }); if (lineaTren) { escena.remove(lineaTren); lineaTren.geometry.dispose(); lineaTren.material.dispose(); } imCam = imBar = imRio = imTren = imVag = lineaTren = null; VEH = []; }
  function ponerVehiculos(rutas) {
    quitarVehiculos(); if (!M) return;
    var col = new THREE.Color();
    rutas.forEach(function (rid, rk) {
      var r = D.rutas[rid], rio = r.modo === 'Fluvial', mar = rio || r.modo === 'Marítima'; if (r.modo === 'Ducto') return;
      trazar(rid).forEach(function (rama, ri) {
        var P = [], L = [0];
        rama.forEach(function (q, j) { P.push(new THREE.Vector3(X(q[0]), mar && !rio ? 0.05 : altura(q[0], q[1]) + 0.08, Z(q[1]))); if (j) L.push(L[j - 1] + P[j].distanceTo(P[j - 1])); });
        var largo = L[L.length - 1]; if (largo < 2) return;
        // un vehículo cada ~25 unidades (250 km) en vías y ~45 en mar; nunca una fila continua
        var n = Math.max(1, Math.min(mar ? 3 : 7, Math.round(largo / (mar ? 45 : 25))));
        for (var v = 0; v < n; v++) {
          var semilla = rk * 97 + ri * 13 + v;
          VEH.push({ P: P, L: L, largo: largo, mar: mar, rio: rio,
            d0: (v + 0.15 + azar(semilla, 1) * 0.7) / n * largo,               // separación irregular
            vel: (mar ? 0.35 : 0.55) * (0.75 + azar(semilla, 2) * 0.5),        // unidades por segundo (1 u = 10 km)
            dir: azar(semilla, 3) < 0.5 ? 1 : -1, ang: null,
            tono: mar ? 0xFFFFFF : TONOS_CAMION[Math.floor(azar(semilla, 4) * TONOS_CAMION.length)] });
        }
      });
    });
    // trenes en los tramos férreos cercanos (≤ 25 km) a la ruta tocada
    if (geoTren && G.ferrocarril) {
      var pts = []; rutas.forEach(function (rid) { if (D.rutas[rid].modo !== 'Marítima') trazar(rid).forEach(function (rama) { for (var q = 0; q < rama.length; q += 4) pts.push(rama[q]); }); });
      var cerca = function (e) { return pts.some(function (q) { return Math.abs(q[0] - e[0]) < 0.23 && Math.abs(q[1] - e[1]) < 0.23; }); };
      TRAMO_TREN.forEach(function (par, tk) {
        if (!cerca(ESTACION[par[0]]) && !cerca(ESTACION[par[1]])) return;
        var tr = trazoTren(par); if (!tr || tr.length < 2) return;
        var P = [], L = [0];
        for (var su = 0; su < 2; su++) { var cu = [tr[0]]; for (var c1 = 1; c1 < tr.length; c1++) { var qa = tr[c1 - 1], qb = tr[c1]; cu.push([qa[0] * 0.75 + qb[0] * 0.25, qa[1] * 0.75 + qb[1] * 0.25], [qa[0] * 0.25 + qb[0] * 0.75, qa[1] * 0.25 + qb[1] * 0.75]); } cu.push(tr[tr.length - 1]); tr = cu; }   // esquinas redondeadas: el tren serpentea en vez de quebrarse
        tr.forEach(function (q, j) { P.push(new THREE.Vector3(X(q[0]), altura(q[0], q[1]) + 0.07, Z(q[1]))); if (j) L.push(L[j - 1] + P[j].distanceTo(P[j - 1])); });
        var largo = L[L.length - 1]; if (largo < 2) return;
        var nt = largo > 30 ? 2 : 1;
        for (var v = 0; v < nt; v++) { var s = 500 + tk * 11 + v;
          VEH.push({ P: P, L: L, largo: largo, mar: false, tren: true, d0: (v + 0.2 + azar(s, 1) * 0.6) / nt * largo, vel: 0.4 * (0.85 + azar(s, 2) * 0.3), dir: v % 2 ? -1 : 1, ang: null }); }
      });
    }
    var cams = VEH.filter(function (v) { return !v.mar && !v.tren; }), trenes = VEH.filter(function (v) { return v.tren; }), nr = VEH.filter(function (v) { return v.rio; }).length, nb = VEH.length - cams.length - trenes.length - nr;
    if (trenes.length) { 
      imVag = new THREE.InstancedMesh(geoTren.vagon, matVeh, trenes.length * N_VAG); imTren = new THREE.InstancedMesh(geoTren.loco, matVeh, trenes.length);
      [imVag, imTren].forEach(function (im) { im.frustumCulled = false; im.renderOrder = 12; escena.add(im); }); imVag.onBeforeRender = limpiarProfundidad;
      // la vía por la que corren, visible aunque la capa de ferrocarril esté apagada
      var tv = [], ya = []; trenes.forEach(function (v) { if (ya.indexOf(v.P) >= 0) return; ya.push(v.P); for (var q = 1; q < v.P.length; q++) tv.push(v.P[q - 1], v.P[q]); });
      lineaTren = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tv), new THREE.LineBasicMaterial({ color: 0x3D3D3C, transparent: true, opacity: 0.85, depthWrite: false })); lineaTren.renderOrder = 11; escena.add(lineaTren);
    }
    if (cams.length) {
      imCam = new THREE.InstancedMesh(geoCamion, matVeh, cams.length); imCam.frustumCulled = false; imCam.onBeforeRender = limpiarProfundidad; imCam.renderOrder = 12; escena.add(imCam);
      cams.forEach(function (v, k) { imCam.setColorAt(k, col.setHex(v.tono)); }); imCam.instanceColor.needsUpdate = true;
    }
    if (nb) { imBar = new THREE.InstancedMesh(geoBarco, matVeh, nb); imBar.frustumCulled = false; imBar.onBeforeRender = limpiarProfundidad; imBar.renderOrder = 12; escena.add(imBar); }
    if (nr) { imRio = new THREE.InstancedMesh(geoRio, matVeh, nr); imRio.frustumCulled = false; imRio.onBeforeRender = limpiarProfundidad; imRio.renderOrder = 12; escena.add(imRio); }
  }
  function enRuta(v, d, out) {
    var lo = 0, hi = v.L.length - 1;
    while (hi - lo > 1) { var md = (lo + hi) >> 1; if (v.L[md] <= d) lo = md; else hi = md; }
    var f = (d - v.L[lo]) / ((v.L[hi] - v.L[lo]) || 1);
    return out.copy(v.P[lo]).lerp(v.P[hi], f);
  }
  function suaveEscalon(a, b, x) { var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
  // Tren articulado: s es lo que avanzó la locomotora desde la estación de salida; cada vagón va detrás, a su distancia,
  // y se orienta con los dos puntos de la vía donde apoya sus bogies. Sale y entra a las estaciones vagón por vagón.
  function ponerTren(v, n, e, paso, borde) {
    var total = v.largo + e * (0.86 + N_VAG * 0.4);
    if (v.s === undefined) v.s = v.d0; else if (!ESTATICO) v.s = (v.s + v.vel * paso) % total;
    for (var k = 0; k <= N_VAG; k++) {
      var s = v.s - e * (k ? 0.43 + (k - 1) * 0.4 : 0), b = e * (k ? 0.11 : 0.16), z = suaveEscalon(0, borde, s) * suaveEscalon(0, borde, v.largo - s) * e;
      var a = Math.max(0, Math.min(v.largo, s + b)), c = Math.max(0, Math.min(v.largo, s - b)); if (v.dir < 0) { a = v.largo - a; c = v.largo - c; }
      enRuta(v, a, _pa); enRuta(v, c, _pb); _px.copy(_pa).add(_pb).multiplyScalar(0.5);
      _qx.setFromAxisAngle(_up, Math.atan2(-(_pa.z - _pb.z), _pa.x - _pb.x)); _sx.set(z, z, z); _mx.compose(_px, _qx, _sx);
      if (k) imVag.setMatrixAt(n * N_VAG + k - 1, _mx); else imTren.setMatrixAt(n, _mx);
    }
  }
  var ttVeh = 0;
  function actualizarVehiculos(tt) {
    if (!VEH.length) return false;
    var ic = 0, ib = 0, ir2 = 0, it = 0, base = cam.dist, aum = 1.4;   // siempre la misma proporción en pantalla, con cualquier zoom
    var paso = Math.max(0, Math.min(0.1, tt - ttVeh)) * Math.min(1, base / 60), mira = Math.min(0.8, base * 0.03), borde = Math.min(1.5, base * 0.05); ttVeh = tt;   // de cerca también avanzan más despacio y giran siguiendo la vía
    VEH.forEach(function (v) {
      if (v.tren) { ponerTren(v, it++, base * 0.02, paso, borde); return; }
      if (v.d === undefined) v.d = v.d0; else if (!ESTATICO) v.d = (v.d + v.dir * v.vel * paso + v.largo) % v.largo; var d = v.d;
      enRuta(v, d, _px);
      // rumbo con anticipación (hasta ±0,8 u) para que no tiemble en las curvas cerradas
      enRuta(v, Math.max(0, d - mira), _pa); enRuta(v, Math.min(v.largo, d + mira), _pb);
      var ang = Math.atan2(-(_pb.z - _pa.z), _pb.x - _pa.x) + (v.dir < 0 ? Math.PI : 0);
      if (v.ang === null || ESTATICO) v.ang = ang; else { var dA = Math.atan2(Math.sin(ang - v.ang), Math.cos(ang - v.ang)); v.ang += dA * 0.12; }
      // carril: los que van en sentidos opuestos no se superponen
      var lat = (v.mar ? 0.6 : 0.2) * v.dir * base * 0.01;
      _px.x += Math.sin(v.ang) * lat; _px.z += Math.cos(v.ang) * lat;
      if (v.mar) _px.y = (v.rio ? _px.y : 0.05) + Math.sin(tt * 1.3 + v.d0) * 0.015;
      // aparecen y desaparecen con suavidad en los extremos de la ruta
      var e = base * (v.mar ? 0.0095 : 0.0105) * aum * suaveEscalon(0, borde, d) * suaveEscalon(0, borde, v.largo - d);
      _qx.setFromAxisAngle(_up, v.ang); _sx.set(e, e, e); _mx.compose(_px, _qx, _sx);
      if (v.rio) imRio.setMatrixAt(ir2++, _mx); else if (v.mar) imBar.setMatrixAt(ib++, _mx); else imCam.setMatrixAt(ic++, _mx);
    });
    if (imCam) imCam.instanceMatrix.needsUpdate = true; if (imBar) imBar.instanceMatrix.needsUpdate = true; if (imRio) imRio.instanceMatrix.needsUpdate = true; if (imTren) imTren.instanceMatrix.needsUpdate = imVag.instanceMatrix.needsUpdate = true;
    return !ESTATICO;
  }
  // vista 3D de la maqueta en la ficha (también para proyectos sin ubicación)
  var VISTA = null;
  function vistaMaqueta(pr) {
    var en = M && MK.filter(function (b) { return b.pr === pr && b.mod; })[0], gi = en ? en.mod.giro : 0, mm = en ? en.mod : { nombre: modeloDe(pr, D.puntos[pr.puntos[0]]), giro: 0, pid: pr.puntos[0] }, hueco = $('#ficha-cuerpo').querySelector('.maq3d');
    if (M && hueco && TALLER.hilo && !TALLER.listo(mm, pr)) { hueco.classList.add('espera'); if (VISTA) { VISTA.activa = false; VISTA.pr = pr; } TALLER.urgente(mm, pr, function () { if (estado.sel === pr.id) vistaMaqueta(pr); }); return; }
    if (hueco) hueco.classList.remove('espera');
    var g = M && modeloListo(mm, pr);   // el mismo modelo del mapa, sin armarlo dos veces
    var caja = $('#ficha-cuerpo').querySelector('.maq3d'); if (!g || !caja) { if (VISTA) VISTA.activa = false; return; }
    if (!VISTA) {
      var cv = document.createElement('canvas');
      var rr = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: ESTATICO });
      rr.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      var es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xFFFFFF, 0xB9B2A4, 2.1));
      var dl = new THREE.DirectionalLight(0xFFFFFF, 2.2); dl.position.set(-60, 120, -40); es.add(dl);
      var piso = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xEDEBE6 })); es.add(piso);
      VISTA = { cv: cv, r: rr, es: es, piso: piso, cam: new THREE.PerspectiveCamera(30, 2, 0.1, 200), malla: new THREE.Mesh(g, matMod), az: 0.8, el: 0.55, zm: 1, toco: -1e9, visor: false };
      es.add(VISTA.malla); manejarVista(cv);
    }
    if (!VISTA.visor) caja.insertBefore(VISTA.cv, caja.firstChild);
    VISTA.malla.geometry = g; VISTA.radio = g.userData.radio; var cg = Math.cos(gi), sg = Math.sin(gi), uc = g.userData.centro; VISTA.malla.rotation.y = gi; VISTA.malla.position.set(-(uc[0] * cg + uc[1] * sg), 0, uc[0] * sg - uc[1] * cg); VISTA.alto = g.boundingBox.max.y;
    VISTA.piso.scale.setScalar(VISTA.radio * 1.12); VISTA.piso.position.y = g.userData.mar ? -0.02 : -0.13; VISTA.piso.material.color.setHex(g.userData.mar ? 0xBFDCE8 : 0xEDEBE6); VISTA.activa = true; VISTA.az = 0.9; VISTA.el = 0.55; VISTA.zm = 1; VISTA.toco = -1e9; VISTA.tam = 0; VISTA.pr = pr;
  }
  // El modelo se gira con el dedo o el ratón; con dos dedos se acerca. Sigue girando solo 4 s después de soltarlo
  function manejarVista(cv) {
    var P = new Map(), d0 = 0, mov = 0;
    function dist() { var p = Array.from(P.values()); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; }
    cv.addEventListener('pointerdown', function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* el dedo ya se levantó */ } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) mov = 0; if (P.size === 2) d0 = dist(); });
    cv.addEventListener('pointermove', function (e) {
      var p = P.get(e.pointerId); if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; mov += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; VISTA.toco = performance.now();
      if (P.size === 2) { var d = dist(); VISTA.zm = Math.max(0.45, Math.min(1.5, VISTA.zm * d0 / d)); d0 = d; mov = 99; return; }
      VISTA.az += dx * 0.009; if (VISTA.visor || e.pointerType === 'mouse') VISTA.el = Math.max(0.12, Math.min(1.35, VISTA.el + dy * 0.006));
    });
    function fin(e) { if (!P.delete(e.pointerId)) return; if (e.type === 'pointerup' && !P.size && mov < 14 && !VISTA.visor) abrirVisor(); }
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('wheel', function (e) { if (!VISTA.visor) return; e.preventDefault(); VISTA.zm = Math.max(0.45, Math.min(1.5, VISTA.zm * Math.pow(1.0012, e.deltaY))); VISTA.toco = performance.now(); }, { passive: false });
  }
  // Modelo en grande, para presentarlo: con el nombre, el estado y el monto, y paso al proyecto anterior o siguiente del capítulo
  function listaVisor() { var l = proyectosCapa(CAPAS[estado.capa].id).filter(function (p) { return M.nombres.indexOf(p.maqueta) >= 0; }); return VISTA && l.indexOf(VISTA.pr) >= 0 ? l : D.proyectos.filter(proyEnEje); }
  function llenarVisor() {
    var pr = VISTA.pr, l = listaVisor(), i = l.indexOf(pr), est = $('#ficha-cuerpo .estado');
    $('#visor-tit').textContent = pr.nombre; $('#visor-est').innerHTML = est ? est.innerHTML : ''; $('#visor-monto').textContent = pr.monto != null ? dinero(pr.monto, pr.moneda) : ''; $('#visor-paso').textContent = i >= 0 ? (i + 1) + ' de ' + l.length : '';
    $('#visor-ant').disabled = $('#visor-sig').disabled = l.length < 2; $('#visor-txt').textContent = pr.desc || '';
  }
  function abrirVisor() { var v = $('#visor'); VISTA.visor = true; VISTA.antes = document.activeElement; v.hidden = false; $('#visor-lienzo').appendChild(VISTA.cv); VISTA.tam = 0; llenarVisor(); $('#visor-x').focus({ preventScroll: true }); }
  function cerrarVisor() { if (!VISTA || !VISTA.visor) return; VISTA.visor = false; VISTA.zm = 1; VISTA.tam = 0; $('#visor').hidden = true; var c = $('#ficha-cuerpo .maq3d'); if (c) c.insertBefore(VISTA.cv, c.firstChild); if (VISTA.antes && VISTA.antes.focus) VISTA.antes.focus({ preventScroll: true }); pedir(); }
  function pasarVisor(d) { var l = listaVisor(), i = l.indexOf(VISTA.pr); if (l.length < 2) return; seleccionar(l[(i + d + l.length) % l.length].id); llenarVisor(); }
  function pintarVista(ahora) {
    if (!VISTA || !VISTA.activa || !VISTA.visor && (ficha.hidden || ficha.classList.contains('min'))) return false;
    var w = VISTA.cv.clientWidth, h = VISTA.cv.clientHeight; if (!w || !h) return false;
    if (VISTA.tam !== w * 10000 + h) { VISTA.r.setPixelRatio(VISTA.visor ? (piso < NIT ? 0.8 : NIT) : Math.min(window.devicePixelRatio || 1, 1.5)); VISTA.r.setSize(w, h, false); VISTA.cam.aspect = w / h; VISTA.cam.updateProjectionMatrix(); VISTA.tam = w * 10000 + h; }
    if (!ESTATICO && ahora - VISTA.toco > 4000) VISTA.az -= Math.min(100, ahora - (VISTA.ant || ahora)) / 9000; VISTA.ant = ahora;
    var a = VISTA.az, d = VISTA.radio * 3.24 * VISTA.zm * Math.max(1, 1.5 / VISTA.cam.aspect), ce = Math.cos(VISTA.el) * d;
    VISTA.cam.position.set(Math.sin(a) * ce, Math.sin(VISTA.el) * d, Math.cos(a) * ce); VISTA.cam.lookAt(0, VISTA.alto * 0.25, 0);
    VISTA.r.render(VISTA.es, VISTA.cam);
    return !ESTATICO;
  }

  var tipEl = $('#tip');
  function tip(el, t, s) {
    if (!el) { tipEl.hidden = true; return; }
    if (puntero && puntero !== 'mouse' && !largo && capaDom.contains(el)) return;   // al tocar un ícono se abre su ficha; el nombre sale al mantenerlo
    var r = el.getBoundingClientRect(); tipEl.innerHTML = esc(t) + (s ? '<small>' + esc(s) + '</small>' : ''); tipEl.hidden = false;
    var w = tipEl.offsetWidth; tipEl.style.transform = 'translate(' + Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px,' + (r.top - tipEl.offsetHeight - 8) + 'px)';
  }

  // ---------------------------------------------------------------- Cámara y controles
  var cam = { x: X(-72.55), z: Z(-14.1), dist: 150, tilt: 0.55, az: 0 }, meta = null, desp = 0, despMeta = 0;
  var GENERAL = { x: X(-72.55), z: Z(-14.15), dist: 150, tilt: 0.55, az: 0 };
  if (qs.get('vista')) { var vv = qs.get('vista').split(',').map(Number); if (vv.length >= 3) { cam.x = X(vv[0]); cam.z = Z(vv[1]); cam.dist = vv[2]; if (vv[3] != null) cam.tilt = vv[3] * Math.PI / 180; if (vv[4] != null) cam.az = vv[4] * Math.PI / 180; GENERAL = Object.assign({}, cam); } }
  var necesita = true;
  function pedir() { necesita = true; }
  function ir(obj, ms) {
    if (ESTATICO || ms === 0) { Object.assign(cam, obj); meta = null; pedir(); return; }
    var a = Object.assign({}, cam, obj); a.dist = Math.min(a.dist, distMax());
    meta = { de: Object.assign({}, cam), a: a, t0: 0, ms: ms || 1100 };   // el tiempo corre desde el primer cuadro: si la página estaba ocupada, no se pierde el inicio del movimiento
  }
  function calcularEncuadre(lista, maxDist, holgura, sinInclinacion) {
    var x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    lista.forEach(function (p) { var x = X(p[0]), z = Z(p[1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    var util = (lienzo.clientWidth - espacioOcupado()) / lienzo.clientWidth, asp = lienzo.clientWidth / lienzo.clientHeight;
    var h = Math.max((z1 - z0) * (sinInclinacion ? 1 : 1 + 0.4 * Math.sin(cam.tilt)), (x1 - x0) / (asp * Math.max(0.3, util))) * (holgura || 1.25);
    var d = Math.max(28, Math.min(maxDist || 170, h / (2 * Math.tan(camara.fov * Math.PI / 360)) * 1.08));
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 + d * (movil() ? 0.4 * Math.tan(camara.fov * Math.PI / 360) : 0.04), dist: d };
  }
  function encuadrar(lista, maxDist) { if (lista.length) ir(calcularEncuadre(lista, maxDist)); }
  function vistaGeneral() {   // todo el Perú con mar (inicio y botón Inicio)
    if (qs.get('vista')) return GENERAL;
    var v = calcularEncuadre(PERU, 720, 1.0, true);
    v.tilt = 0.42; v.az = 0; return v;
  }
  function vistaEje() {       // zona del eje elegido en el selector (o todo el Perú)
    if (qs.get('vista')) return GENERAL;
    var ev = ejeVigente(); if (ev === 'peru') return vistaGeneral();
    var q = EJES[ev].encuadre, v = calcularEncuadre([[q[0], q[1]], [q[2], q[3]]], 420, 1.02, true);
    v.tilt = 0.5; v.az = 0; return v;
  }
  function movil() { return innerWidth <= 700; }   // en celular las hojas van abajo: no se corre en horizontal, se sube el centro
  function espacioOcupado() {
    if (movil()) return 0;
    var izq = $('#panel').getBoundingClientRect(), der = $('#ficha');
    var a = izq.right + 16, b = der.hidden ? 0 : (innerWidth - der.getBoundingClientRect().left + 16);
    return a + b;
  }
  function actualizarDesplazamiento() {
    if (movil()) { desp = despMeta = 0; pedir(); return; }
    var izq = $('#panel').getBoundingClientRect(), der = $('#ficha');
    var a = izq.right + 16, b = der.hidden ? 0 : (innerWidth - der.getBoundingClientRect().left + 16);
    despMeta = (a - b) / 2; if (ESTATICO) desp = despMeta; pedir();
  }
  // De cerca la cámara mira a la altura del terreno, no al nivel del mar: así se puede acercar también en la sierra
  var miraY = 0;
  function alturaMira() {
    var k = Math.max(0, Math.min(1, (70 - cam.dist) / 45)); if (!k) return 0; var s = 0, r = cam.dist * 0.12;
    for (var q = 0; q < 9; q++) s += altura(LON(cam.x + (q % 3 - 1) * r), LAT(cam.z + (Math.floor(q / 3) - 1) * r)); return s / 9 * k;
  }
  function seguirAltura(dt) { var y = alturaMira(), d = y - miraY; if (Math.abs(d) < 0.004) { miraY = y; return false; } miraY += ESTATICO ? d : d * Math.min(1, dt * 7); return true; }
  function ajustarCamara() {
    var w = lienzo.clientWidth, h = lienzo.clientHeight;
    camara.aspect = w / h; camara.setViewOffset(w, h, -desp, 0, w, h); camara.updateProjectionMatrix();
    var st = Math.sin(cam.tilt), ct = Math.cos(cam.tilt);
    var px = cam.x + st * Math.sin(cam.az) * cam.dist, pz = cam.z + st * Math.cos(cam.az) * cam.dist, py = miraY + ct * cam.dist;
    if (cam.dist < 60) py = Math.max(py, altura(LON(px), LAT(pz)) + 1.2);   // de cerca, la cámara no entra en un cerro
    camara.position.set(px, py, pz); plano.constant = -miraY; camara.up.set(0, 1, 0); camara.lookAt(cam.x, miraY, cam.z);
  }
  function tamano() { render.setSize(lienzo.clientWidth, lienzo.clientHeight, false); ROT.tamano(lienzo.clientWidth, lienzo.clientHeight); actualizarDesplazamiento(); pedir(); }
  window.addEventListener('resize', tamano);

  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function suelo(cx, cy) {
    var r = lienzo.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ajustarCamara(); ray.setFromCamera(ndc, camara); var p = new THREE.Vector3(); return ray.ray.intersectPlane(plano, p) ? p : null;
  }
  function tocarTerreno(cx, cy) {
    var r = lienzo.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ajustarCamara(); ray.setFromCamera(ndc, camara); var o = ray.ray.origin, d = ray.ray.direction, y = 0, p = null;
    if (d.y > -0.02) return null;
    for (var q = 0; q < 8; q++) { var k = (y - o.y) / d.y; p = o.clone().addScaledVector(d, k); y = (y + altura(LON(p.x), LAT(p.z))) / 2; }   // baja por el rayo hasta la altura del relieve
    return p;

  }
  // Límites de la vista: alejar llega hasta ver todo el Perú con un margen; el centro no sale del país, y cuanto más lejos, menos se corre.
  // Pasado el límite la vista se resiste y, al soltar, vuelve sola.
  var DIST_MIN = 6, MARGEN = 1.08, ESTIRA = 0.14, PERU = [[-82.6, -0.2], [-68.6, -18.6]], volverT = null;
  function distMax() { return calcularEncuadre(PERU, 720, MARGEN, true).dist; }
  function limites(dist) {
    var a = X(PERU[0][0] + 1.2), b = X(PERU[1][0]), c = Z(PERU[0][1]), d = Z(PERU[1][1]), dm = distMax(), t = Math.max(0, Math.min(1, (dm - dist) / (dm * 0.6))), baja = dist * (movil() ? 0.4 * Math.tan(camara.fov * Math.PI / 360) : 0.04);
    var mx = (X(PERU[0][0]) + b) / 2, mz = (c + d) / 2 + baja, hx = (b - a) / 2 * t + dist * 0.02, hz = (d - c) / 2 * t + dist * 0.02;
    return { x0: mx - hx, x1: mx + hx, z0: mz - hz, z1: mz + hz, dm: dm };
  }
  function resistir(v, d, a, b, tope) {   // mueve v en d; fuera de [a, b] avanza cada vez menos, hasta «tope»
    var n = v + d, f = n > b && d > 0 ? n - b : n < a && d < 0 ? a - n : 0; if (!f || ESTATICO) return ESTATICO ? Math.max(a, Math.min(b, n)) : n;
    var antes = d > 0 ? Math.max(0, v - b) : Math.max(0, a - v), libre = Math.abs(d) - (f - antes), k = Math.max(0, 1 - antes / tope);
    return v + (d > 0 ? 1 : -1) * (Math.max(0, libre) + Math.min(f - antes, tope - Math.min(tope, antes)) * k * k * 0.55);
  }
  function volver() {   // al soltar: regreso suave al límite
    if (meta || punteros.size) return;
    var dm = distMax(), dist = Math.max(DIST_MIN, Math.min(dm, cam.dist)), l = limites(dist), o = { x: Math.max(l.x0, Math.min(l.x1, cam.x)), z: Math.max(l.z0, Math.min(l.z1, cam.z)), dist: dist };
    if (Math.abs(o.x - cam.x) + Math.abs(o.z - cam.z) + Math.abs(dist - cam.dist) > 0.05) ir(o, 420);
  }
  function volverLuego() { clearTimeout(volverT); volverT = setTimeout(volver, 160); }
  function mover(dx, dz) { var l = limites(cam.dist), tope = cam.dist * 0.07; cam.x = resistir(cam.x, dx, l.x0, l.x1, tope); cam.z = resistir(cam.z, dz, l.z0, l.z1, tope); }
  function zoom(f, cx, cy) {
    var p = (cx != null) ? suelo(cx, cy) : null, dm = distMax(), lg = Math.log, nd = Math.exp(resistir(lg(cam.dist), lg(f), lg(DIST_MIN), lg(dm), ESTIRA)), k = 1 - nd / cam.dist;
    if (p) { if (k > 0) { cam.x += (p.x - cam.x) * k; cam.z += (p.z - cam.z) * k; } else mover((p.x - cam.x) * k, (p.z - cam.z) * k); }
    cam.dist = nd; meta = null; limitar(); pedir(); volverLuego();
  }
  function limitar() {   // de lejos se inclina menos: así no aparece el horizonte
    cam.tilt = Math.max(0, Math.min(1.1 - 0.4 * Math.max(0, Math.min(1, (cam.dist - 120) / 300)), cam.tilt));
  }
  // ---- Gestos: un dedo mueve; dos dedos acercan, giran, inclinan y mueven; doble toque acerca; toque con dos dedos aleja; mantener muestra el nombre
  var arr = null, punteros = new Map(), gesto = null, inercia = null, toque = null, finArrastre = -1e9, largoT = null;
  function desplazar(dx, dy) {   // dx, dy en píxeles de pantalla
    var k = cam.dist * 2 * Math.tan(camara.fov * Math.PI / 360) / lienzo.clientHeight, ca = Math.cos(cam.az), sa = Math.sin(cam.az), v = Math.max(0.35, Math.cos(cam.tilt));
    mover(-(dx * ca + dy * sa / v) * k, -(-dx * sa + dy * ca / v) * k);
  }
  function girar(da, cx, cy) {   // gira la vista alrededor del punto del suelo que está bajo los dedos
    var p = suelo(cx, cy); cam.az += da; if (!p) return;
    var x = cam.x - p.x, z = cam.z - p.z, c = Math.cos(da), s = Math.sin(da); cam.x = p.x + x * c + z * s; cam.z = p.z - x * s + z * c;
  }
  function acercarA(f, cx, cy) {   // acercar o alejar con animación, sin perder de vista el punto tocado
    var p = cx != null ? suelo(cx, cy) : null, d = Math.max(DIST_MIN, Math.min(distMax(), cam.dist * f)), k = 1 - d / cam.dist, l = limites(d), x = p ? cam.x + (p.x - cam.x) * k : cam.x, z = p ? cam.z + (p.z - cam.z) * k : cam.z;
    detenerRecorrido(); inercia = null; ir({ dist: d, x: Math.max(l.x0, Math.min(l.x1, x)), z: Math.max(l.z0, Math.min(l.z1, z)) }, 380);
  }
  function dosDedos() { var p = Array.from(punteros.values()), a = p[0], b = p[1]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; }
  function abajo(e) {
    if (e.currentTarget === lienzo) try { lienzo.setPointerCapture(e.pointerId); } catch (x) { /* el dedo ya se levantó */ }
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, en: e.currentTarget });
    var tac = e.pointerType !== 'mouse'; meta = null; inercia = null; detenerRecorrido();
    if (punteros.size === 1) arr = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, mov: 0, t0: performance.now(), tac: tac, v: [], n: 1 };
    else if (arr) { arr.n = Math.max(arr.n, punteros.size); clearTimeout(largoT); if (punteros.size === 2) gesto = { ini: dosDedos(), modo: null, gira: false }; }
  }
  function mueve(e) {
    if (!arr || !punteros.has(e.pointerId)) return;
    var yo = punteros.get(e.pointerId), antes = punteros.size === 2 ? dosDedos() : null; yo.x = e.clientX; yo.y = e.clientY;
    if (antes) {
      if (!gesto) gesto = { ini: antes, modo: null, gira: false };
      var g = dosDedos(), i = gesto.ini, da = Math.atan2(Math.sin(g.a - i.a), Math.cos(g.a - i.a)), dd = Math.abs(g.d - i.d), cx = g.x - i.x, cy = g.y - i.y;
      if (!gesto.modo) {   // dos dedos lado a lado que suben o bajan juntos: inclinar; cualquier otro movimiento: acercar, girar y mover
        if (Math.abs(cy) > 14 && dd < 12 && Math.abs(da) < 0.12 && Math.abs(Math.sin(i.a)) < 0.6 && Math.abs(cy) > 1.5 * Math.abs(cx)) gesto.modo = 'inclinar';
        else if (dd > 12 || Math.abs(da) > 0.14 || Math.abs(cx) > 14 || Math.abs(cy) > 26) gesto.modo = 'libre'; else return;
        arr.mov = 99; soltarMarca(); gesto.a = g.a; return;
      }
      arr.mov = 99;
      if (gesto.modo === 'inclinar') cam.tilt -= (g.y - antes.y) * 0.004;
      else {
        zoom(antes.d / g.d, g.x, g.y); desplazar(g.x - antes.x, g.y - antes.y);
        if (!gesto.gira && Math.abs(da) > 0.2) gesto.gira = true;   // un giro pequeño sin querer no mueve el norte
        if (gesto.gira) girar(Math.atan2(Math.sin(g.a - antes.a), Math.cos(g.a - antes.a)), g.x, g.y);
      }
      limitar(); pedir(); return;
    }
    if (punteros.size > 2) return;
    var dx = e.clientX - arr.x, dy = e.clientY - arr.y, lejos = Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0); arr.x = e.clientX; arr.y = e.clientY;
    if (arr.mov < 99) { if (lejos <= (arr.tac ? 14 : 5)) return; arr.mov = 99; soltarMarca(); }   // un dedo nunca queda del todo quieto: hasta 14 px sigue siendo un toque
    if (arr.btn === 2 || e.shiftKey) { cam.az -= dx * 0.005; cam.tilt -= dy * 0.004; }
    else { desplazar(dx, dy); arr.v.push([performance.now(), dx, dy]); if (arr.v.length > 8) arr.v.shift(); }
    limitar(); pedir();
  }
  function soltarMarca() { clearTimeout(largoT); punteros.forEach(function (p, id) { if (p.en !== lienzo) { p.en = lienzo; try { lienzo.setPointerCapture(id); } catch (x) { /* el dedo ya se levantó */ } } }); }   // el arrastre que empezó sobre un ícono pasa al mapa
  function arriba(e) {
    var yo = punteros.get(e.pointerId); if (!yo) return; punteros.delete(e.pointerId); clearTimeout(largoT);
    var a = arr, ahora = performance.now(); if (punteros.size === 1 && a) { var q = punteros.values().next().value; a.x = q.x; a.y = q.y; a.v = []; gesto = null; a.mov = a.mov || 1; return; }
    if (punteros.size) return; arr = null; gesto = null; if (!a) return;
    if (a.mov >= 99) finArrastre = ahora;
    if (e.type === 'pointercancel') { volver(); return; }
    if (a.mov < 99 && a.n === 2 && ahora - a.t0 < 450) { finArrastre = ahora; acercarA(1.7, a.x0, a.y0); return; }
    if (a.mov < 99 && a.n === 1 && yo.en === lienzo && e.button === 0) {
      if (!a.tac) { clicMapa(e.clientX, e.clientY); return; }
      if (toque && ahora - toque.t < 330 && Math.hypot(toque.x - e.clientX, toque.y - e.clientY) < 45) { clearTimeout(toque.id); toque = null; acercarA(0.5, e.clientX, e.clientY); return; }
      var x = e.clientX, y = e.clientY; toque = { t: ahora, x: x, y: y, id: setTimeout(function () { toque = null; clicMapa(x, y); }, 240) }; return;   // espera breve por si es un doble toque
    }
    if (a.tac && a.n === 1 && !ESTATICO) {   // impulso: el mapa sigue un poco después de soltarlo
      var v = a.v.filter(function (s) { return ahora - s[0] < 90; }), T = v.length > 1 ? Math.max(16, ahora - v[0][0]) : 0;
      if (T) { var vx = v.reduce(function (n, s) { return n + s[1]; }, 0) / T, vy = v.reduce(function (n, s) { return n + s[2]; }, 0) / T, m = Math.hypot(vx, vy); if (m > 0.25) { var c = Math.min(1, 3 / m); inercia = { x: vx * c, y: vy * c }; pedir(); return; } }
    }
    volver();
  }
  function pasoInercia(dt) {
    if (!inercia) return false; desplazar(inercia.x * dt * 1000, inercia.y * dt * 1000); var f = Math.exp(-dt * 4.2); inercia.x *= f; inercia.y *= f;
    if (Math.hypot(inercia.x, inercia.y) < 0.03) { inercia = null; volver(); } return true;
  }
  lienzo.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('contextmenu', function (e) { if (puntero && puntero !== 'mouse') e.preventDefault(); });
  [lienzo, capaDom].forEach(function (z) { z.addEventListener('pointerdown', abajo); z.addEventListener('pointermove', mueve); z.addEventListener('pointerup', arriba); z.addEventListener('pointercancel', arriba); });
  // mantener el dedo sobre un ícono o rótulo muestra su nombre; al soltar no lo abre
  capaDom.addEventListener('pointerdown', function (e) {
    largo = false; clearTimeout(largoT); var el = e.target.closest('.mk,.aco,.rot'); if (!el || e.pointerType === 'mouse' || punteros.size > 1) return;
    largoT = setTimeout(function () { largo = true; el.dispatchEvent(new MouseEvent('mouseenter')); setTimeout(function () { tip(null); }, 2600); }, 420);
  });
  capaDom.addEventListener('click', function (e) { if (largo || performance.now() - finArrastre < 350) { e.stopPropagation(); e.preventDefault(); largo = false; } }, true);
  // onda en el punto tocado: quien mira la presentación ve dónde se tocó
  window.addEventListener('pointerdown', function (e) {
    puntero = e.pointerType; ultimoToque = performance.now(); if (puntero === 'mouse') return;
    if (!TACTIL) window.addEventListener('pointerup', function () { setTimeout(function () { modoTactil(); tamano(); }, 60); }, { once: true });
    if (ESTATICO) return; var o = document.createElement('i'); o.className = 'onda'; o.style.left = e.clientX + 'px'; o.style.top = e.clientY + 'px'; document.body.appendChild(o); setTimeout(function () { o.remove(); }, 520);
  }, true);
  ['pointermove', 'keydown', 'wheel'].forEach(function (n) { window.addEventListener(n, function () { ultimoToque = performance.now(); }, { capture: true, passive: true }); });
  lienzo.addEventListener('wheel', function (e) { e.preventDefault(); inercia = null; detenerRecorrido(); zoom(Math.pow(1.0015, e.deltaY), e.clientX, e.clientY); }, { passive: false });
  lienzo.addEventListener('dblclick', function (e) { if (puntero === 'mouse') acercarA(0.55, e.clientX, e.clientY); });
  var _vp = new THREE.Vector3();
  function lineaCercana(cx, cy) {   // la ruta E2 o el corredor visible más cercano al clic (menos de 12 px)
    var rc = lienzo.getBoundingClientRect(), md = puntero && puntero !== 'mouse' ? 26 : 12, mejor = null;
    function pant(q) { _vp.copy(pos(q[0], q[1], 0.09)).project(camara); return [(_vp.x + 1) / 2 * rc.width + rc.left, (1 - _vp.y) / 2 * rc.height + rc.top, _vp.z]; }
    function prueba(tipo, id, ramas) {
      ramas.forEach(function (pts) {
        var a = pant(pts[0]);
        for (var q = 1; q < pts.length; q++) {
          var b = pant(pts[q]); if (a[2] < 1 && b[2] < 1) {
            var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / L)) : 0;
            var d = Math.hypot(a[0] + u * dx - cx, a[1] + u * dy - cy); if (d < md) { md = d; mejor = { tipo: tipo, id: id }; }
          }
          a = b;
        }
      });
    }
    Object.keys(PARES_E2).forEach(function (par) { var c = CINTAS['e2:' + par]; if (c && c.mesh.visible) prueba('e2', PARES_E2[par][0], trazarE2(E2[PARES_E2[par][0]])); });
    if (mejor) return mejor;
    Object.keys(CRL).forEach(function (k) { var c = CINTAS['crl:' + k]; if (c && c.mesh.visible) prueba('crl', k, CRL[k].lineas); });
    if (mejor) return mejor;
    Object.keys(RUTAS_EJE).forEach(function (e) { RUTAS_EJE[e].forEach(function (r) { var c = CINTAS['eje:' + r]; if (c && c.mesh.visible) prueba('eje', e, trazar(r)); }); });
    return mejor;
  }
  function tocarMarca(a) { if (a.junto && a.junto.length) abrirGrupo(a, true); else seleccionar(a.pr.id); }
  function marcaCercana(cx, cy) {   // un toque que cae cerca de un ícono cuenta como si fuera sobre él
    var md = puntero && puntero !== 'mouse' ? 34 : 18, mejor = null;
    MK.forEach(function (a) { if (!a.vis || a.dentro || a.el.classList.contains('oculto')) return; var r = a.el.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < md) { md = d; mejor = a; } }); return mejor;
  }
  function clicMapa(cx, cy) {
    var mc = marcaCercana(cx, cy); if (mc) { tocarMarca(mc); return; }
    var cuerpos = MK.filter(function (a) { return a.mod && a.mod.grupo.visible; }).map(function (a) { return a.mod.cuerpo; });
    if (cuerpos.length) { tocarTerreno(cx, cy); var hm = ray.intersectObjects(cuerpos, false)[0]; if (hm) { tocarMarca(hm.object.userData.a); return; } }   // tocarTerreno deja el rayo listo
    var ln = lineaCercana(cx, cy); if (ln) { if (ln.tipo === 'e2') abrirRutaE2(ln.id); else if (ln.tipo === 'eje') abrirEje(ln.id); else abrirCorredor(ln.id); return; }
    var p = tocarTerreno(cx, cy); if (!p) { limpiar(); return; }
    var k = celda(LON(p.x), LAT(p.z)), m = k >= 0 ? MASK[k] : 0;
    if (m >= 1 && m <= COD.length) abrirDep(COD[m - 1], cam.dist < 80); else if (m === 200 || m === 201) abrirDep('Puno', cam.dist < 80); else limpiar();
  }

  // ---------------------------------------------------------------- Panel de capas
  function cifrasHTML(panel) {
    var l = (D.cifras && D.cifras[panel]) || [];
    return l.map(function (c) { return '<div class="cifra"><b>' + esc(c.v) + '</b><span>' + esc(c.l) + '</span><small>' + esc(c.d) + ' · ' + esc(c.f) + '</small></div>'; }).join('');
  }
  function cifrasPorEje(cap) {   // «capítulo:eje» en la hoja Cifras; primero el eje elegido
    var ev = ejeVigente(), orden = ev === 'peru' ? ['peru', 'norte', 'centro', 'sur'] : [ev, 'peru'], hay = orden.filter(function (e) { return cifrasHTML(cap + ':' + e); });
    return hay.map(function (e, i) { return seccion('Cifras clave · ' + esc(NOM_EJE[e]), cifrasHTML(cap + ':' + e), i === 0); }).join('');
  }
  function seccion(titulo, cuerpo, abierta) { return '<details class="sec"' + (abierta ? ' open' : '') + '><summary>' + titulo + ico('chev') + '</summary><div class="sec-cuerpo">' + cuerpo + '</div></details>'; }
  function proyectosCapa(id) {   // proyectos que muestra un capítulo; si el capítulo no tiene propios, todos
    var l = D.proyectos.filter(function (p) { return p.capas.indexOf(id) >= 0; });
    return (l.length ? l : D.proyectos).filter(proyEnEje);
  }
  function itemProyecto(p) {
    var col = SECTOR_COLOR[p.sector] || '#575756', ev = ejeVigente(), parte = p.montosEje && p.montosEje[ev], mt = parte != null ? parte : p.monto;
    var sub = (p.portafolio && p.estado === 'Cartera' ? p.portafolio.replace('Adenda ', 'Adenda, ') : p.portafolio || p.estado) + (mt != null ? ' · ' + dinero(Math.round(mt), p.moneda) + (parte != null ? ' de ' + fmt(Math.round(p.monto)) : '') : '') + (p.ubic === 'Sin ubicación' ? ' · sin ubicación' : '');
    return '<li><button data-pr="' + p.id + '"><span class="ico-s' + (esFuturo(p.estado) ? ' hueco' : '') + '" style="--c:' + col + (OSCURO[p.sector] && !esFuturo(p.estado) ? ';color:#3d3d3c' : '') + '">' + ico(p.sector) + '</span><span class="nom">' + esc(p.nombre) + '<small>' + esc(sub) + '</small></span></button></li>';
  }
  // La cartera se lee por año de adjudicación, como en las presentaciones; lo que no tiene año va al final
  var GRUPOS = [['Adjudicado 2026', 'Adjudicados en 2026'], ['2027', 'Cartera 2027'], ['Adenda 2027', 'Adendas 2027'], ['2028', 'Cartera 2028'], ['2029-2030', 'Cartera 2029-2030'], ['Potencial', 'Potenciales']];
  function listaProyectos(prs, abierta) {
    var ul = function (l) { return '<ul class="lista">' + l.map(itemProyecto).join('') + '</ul>'; }, h = '', n = 0;
    if (!prs.some(function (p) { return p.portafolio; })) return seccion('Proyectos (' + prs.length + ')', ul(prs), abierta);
    GRUPOS.forEach(function (g) { var l = prs.filter(function (p) { return p.portafolio === g[0]; }); if (l.length) h += seccion(g[1] + ' (' + l.length + ')', ul(l), abierta && !n++); });
    var o = prs.filter(function (p) { return !p.portafolio; }); if (o.length) h += seccion('Otros proyectos (' + o.length + ')', ul(o), false);
    return h;
  }
  // Cartera del eje por año y por sector (series cartera_anio_* y cartera_sector_* de la hoja Series)
  function carteraEje(id, abierta) {
    var a = D.series['cartera_anio_' + id], s = D.series['cartera_sector_' + id], col = EJES[id].color;
    function b(l) { return barras(l.map(function (x) { return { et: x.c, v: x.v, col: col, txt: fmt(x.v) }; })) + '<p class="nota">USD M, sin IGV: CAPEX más OPEX de los primeros diez años.'; }
    return (a ? seccion('Cartera por año', b(a) + ' Fuente: ' + esc(a[0].f.replace(/, lám\. \d+$/, '')) + ', láms. 7, 8, 10 y 11.</p>', abierta) : '') + (s ? seccion('Cartera por sector', b(s) + ' Incluye adendas. Fuente: ' + esc(s[0].f) + '.</p>', false) : '');
  }
  function leyendaCapa(id) {
    var sect = {}, est = { solid: 0, hueco: 0 }, rts = {}, h = '';
    if (estado.on.proyectos) proyectosCapa(id).forEach(function (p) { if (p.puntos.length) { sect[p.sector] = 1; est[esFuturo(p.estado) ? 'hueco' : 'solid'] = 1; } });
    Object.keys(rutasCapa(id)).forEach(function (r) { rts[D.rutas[r].estado + (esquematica(D.rutas[r]) ? '·g' : '')] = 1; });
    Object.keys(sect).forEach(function (s) { h += '<span><i style="--c:' + SECTOR_COLOR[s] + '"></i>' + esc(s) + '</span>'; });
    if (est.solid) h += '<span><i style="--c:#575756"></i>Adjudicado o en marcha</span>';
    if (est.hueco) h += '<span><i class="hueco" style="--c:#575756"></i>Cartera o potencial</span>';
    Object.keys(rts).forEach(function (k) { var e = k.split('·')[0]; h += '<span><i class="' + (k.indexOf('·g') > 0 ? 'guion' : 'linea') + '" style="--c:' + (ESTADO_COLOR[e] || '#575756') + '"></i>Ruta ' + esc(e.toLowerCase()) + (k.indexOf('·g') > 0 ? ' (esquemática)' : '') + '</span>'; });
    if (estado.on.ejes) h += MAPA.ejes.filter(function (e) { return ejeVigente() === 'peru' || ejeVigente() === e.id; }).map(function (e) { return '<span><i class="linea" style="--c:' + e.color + '"></i>' + esc(e.nombre) + '</span>'; }).join('') + '<span><i class="guion" style="--c:' + EJES.norte.color + '"></i>Hidrovía</span>';
    if (estado.on.corredores) h += '<span><i class="linea" style="--c:' + C_CRL + '"></i>Corredor logístico (PNSILT)</span>';
    if (estado.on.rutas_e2) h += '<span><i class="linea" style="--c:' + C_E2 + '"></i>Ruta al Puerto Seco (E2)</span>';
    if (estado.on.acopios) h += '<span><i style="--c:#3d3d3c;width:.75rem;height:.75rem"></i>Centro de acopio</span>';
    if (estado.on.ferrocarril && G.ferrocarril) h += '<span><i class="fino" style="--c:#3D3D3C"></i>Ferrocarril (OSM)</span>';
    if ((estado.on.corredores || estado.on.rutas_e2) && estado.foco) h += '<span><i class="linea" style="--c:#C3261F"></i>Seleccionado</span>';
    return h ? '<div class="leyenda">' + h + '</div>' : '';
  }

  // ---- Piezas comunes de los capítulos y fichas del estudio
  function rem() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function barras(filas) {   // [{et, v, txt, dest, id, tipo, tip}]
    var mx = Math.max.apply(null, filas.map(function (f) { return +f.v || 0; })) || 1;
    return '<div class="barras">' + filas.map(function (f) {
      return '<div class="fila"' + (f.id ? ' data-' + f.tipo + '="' + esc(f.id) + '" data-id="' + esc(f.id) + '" role="button" tabindex="0"' : '') + (f.sel ? ' aria-selected="true"' : '') + ' title="' + esc(f.tip || '') + '">' +
        '<span class="et">' + esc(f.et) + '</span><span class="pista"><span class="b' + (f.dest ? ' dest' : '') + '" style="' + (f.col ? 'background:' + f.col + ';' : '') + 'width:' + Math.max(0, (+f.v || 0) / mx * 100) + '%"></span></span><span class="v">' + esc(f.txt) + '</span></div>';
    }).join('') + '</div>';
  }
  function tablaF(cab, filas, num) {
    return '<table class="ficha-tabla"><thead><tr>' + cab.map(function (c, i) { return '<th' + (num && num.indexOf(i) >= 0 ? ' class="n"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      filas.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (num && num.indexOf(i) >= 0 ? ' class="n"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function verTabla(html) { return '<details class="tabla"><summary>Ver como tabla</summary>' + html + '</details>'; }
  function IND(u) { return B.indicadores.filter(function (x) { return x.universo === u; }); }
  function uno(u, n, a) { return IND(u).filter(function (x) { return x.indicador === n && (a == null || +x.anio === a); })[0]; }
  function fuentesDe(l) { var s = {}; l.forEach(function (x) { if (x.fuente) s[x.fuente] = 1; }); return 'Fuente: ' + Object.keys(s).join(' · ') + '.'; }
  var NODO_BASE = {}; B.nodos.forEach(function (n) { NODO_BASE[n.id_nodo] = n; });
  var PROY_BASE = {}; B.proyectos.forEach(function (p) { PROY_BASE[p.id_proyecto] = p; });
  function nombreNodo(id) { return (D.puntos[id] && D.puntos[id].nombre) || (NODO_BASE[id] && NODO_BASE[id].nombre) || id; }
  function nombreE2(r) { return nombreNodo(r.id_nodo_origen) + ' → ' + nombreNodo(r.id_nodo_destino); }
  function pasaJuliaca(c) { return !/otras rutas/.test(c.nombre); }
  function cadenasOrden() { return B.cadenas.slice().sort(function (a, b) { return b.captacion_t - a.captacion_t; }); }
  // Cruce cadena → rutas E2 → corredores y nodos → proyectos de la cartera (directos o por rutas DSI que pasan por esos nodos)
  function cruceCadena(id) {
    var rts = B.cadenaRuta.filter(function (r) { return r.id_cadena === id; });
    var nodos = B.cadenaNodo.filter(function (n) { return n.id_cadena === id && n.id_nodo.indexOf('x_') !== 0; }).map(function (n) { return n.id_nodo; });
    var crl = {}, e2 = {}, nd = {}, proy = {};
    rts.forEach(function (r) { var x = E2[r.id_ruta_e2]; if (x) { e2[parE2(x)] = 1; nd[x.id_nodo_origen] = 1; nd[x.id_nodo_destino] = 1; } B.rutaE2Corredor.forEach(function (y) { if (y.id_ruta_e2 === r.id_ruta_e2) crl[y.id_crl] = 1; }); });
    nodos.forEach(function (n) { nd[n] = 1; });
    function marca(p, motivo) { if (!PROY_BASE[p]) return; (proy[p] = proy[p] || {})[motivo] = 1; }
    B.proyectoNodo.forEach(function (x) { if (nodos.indexOf(x.id_nodo) >= 0) marca(x.id_proyecto, nombreNodo(x.id_nodo)); });
    var rd = {}; B.rutaNodo.forEach(function (x) { if (nodos.indexOf(x.id_nodo) >= 0) (rd[x.id_ruta] = rd[x.id_ruta] || {})[nombreNodo(x.id_nodo)] = 1; });
    B.proyectoRuta.forEach(function (x) { if (rd[x.id_ruta]) Object.keys(rd[x.id_ruta]).forEach(function (n) { marca(x.id_proyecto, n); }); });
    return { rutas: rts, crl: crl, e2: e2, nodos: nd, proy: proy };
  }
  function enlacesCrl(ids) { return '<div class="enlaces">' + ids.map(function (k) { var c = CRL[k]; return '<button class="enlace" data-crl="' + k + '">' + esc(k + (c ? ' · ' + c.nombre.replace(/^Corredor /, '') : '')) + '</button>'; }).join('') + '</div>'; }
  function listaProy(ids, motivo) {
    return '<ul class="lista">' + ids.map(function (k) { var p = D.proyectos.filter(function (x) { return x.id === k; })[0]; return p ? itemProyecto(p).replace('</small>', (motivo && motivo[k] ? ' · comparte: ' + esc(Object.keys(motivo[k]).join(', ')) : '') + '</small>') : ''; }).join('') + '</ul>';
  }

  // ---- Contenido propio de algunos capítulos
  function panelCorredores() {
    var h = '<ul class="lista-x">' + B.corredores.map(function (c) { var i = CRL_INFO[c.id] || {}; return '<li><button data-crl="' + c.id + '"><span class="muestra linea" style="--c:' + C_CRL + '"></span><span>' + esc(c.nombre.replace(/^Corredor /, '')) + '<small>' + esc(c.id + ' · ' + c.prioridad) + '</small></span><span class="v">' + fmt(+i.longitud_km, 0) + ' km</span></button></li>'; }).join('') + '</ul>';
    var rutas = B.rutasE2.slice().sort(function (a, b) { return a.costo_generalizado_usd_t - b.costo_generalizado_usd_t; });
    var r = '<ul class="lista-x">' + rutas.map(function (x) { return '<li><button data-e2="' + esc(x.id_ruta_e2) + '"><span class="muestra linea" style="--c:' + C_E2 + '"></span><span>' + esc(nombreE2(x)) + '<small>' + fmt(+x.km, 0) + ' km · ' + esc(x.estaciones_peaje) + ' peajes</small></span><span class="v">USD ' + fmt(+x.costo_generalizado_usd_t, 1) + '/t</span></button></li>'; }).join('') + '</ul>';
    return seccion('Corredores logísticos (' + B.corredores.length + ')', h + '<p class="nota">Fuente: Infraplan E1 (PNSILT).</p>', true) +
      seccion('Rutas al Puerto Seco (' + rutas.length + ')', r + '<p class="nota">Costo generalizado por tonelada en camión de 5 ejes y 25 t. Fuente: Infraplan E2.</p>', false) +
      seccion('Centros de acopio (' + B.acopios.length + ')', '<p>Toque un punto en el mapa para ver su ficha.</p><p class="nota">Fuente: Infraplan E1.</p>', false);
  }
  function itemRutaEje(rid) { var r = D.rutas[rid], e = r.eje.toLowerCase(); return '<li><button data-eje="' + e + '"><span class="muestra ' + (r.modo === 'Fluvial' ? 'guion' : 'linea') + '" style="--c:' + EJES[e].color + '"></span><span>' + esc(r.nombre) + '<small>' + esc((r.modo === 'Fluvial' ? 'Por río' : 'Por carretera') + ' · ' + EJES[e].nombre) + '</small></span></button></li>'; }
  function panelEjes() {
    var ev = ejeVigente(), l = MAPA.ejes.filter(function (e) { return ev === 'peru' || ev === e.id; }), sel = estado.foco && estado.foco.eje;
    var part = MAPA.ejes.map(function (e) { return { id: e.id, tipo: 'eje', sel: sel === e.id, et: e.nombre, v: parteEje(e.id), col: ev === 'peru' || ev === e.id ? e.color : '#C9CBCC', txt: fmt(parteEje(e.id)) + ' %', tip: e.descripcion }; });
    return '<h3 class="mini">Participación en el portafolio 2026-2030</h3>' + barras(part) + '<p class="nota">Fuente: ' + esc(D.series.participacion[0].f) + '.</p>' + (ev === 'peru' ? '' : carteraEje(ev, true)) +
      seccion('Rutas', '<ul class="lista-x">' + l.map(function (e) { return RUTAS_EJE[e.id].map(itemRutaEje).join(''); }).join('') + '</ul><p class="nota">Trazo referencial sobre las vías y los ríos de OpenStreetMap.</p>', true);
  }
  function panelCadenas(selId) {
    return '<div class="leyenda"><span><i style="--c:#C3261F;border-radius:.2rem"></i>Pasa hoy por Juliaca</span><span><i style="--c:#9FA1A2;border-radius:.2rem"></i>Va por otras rutas</span></div>' +
      barras(cadenasOrden().map(function (c) { return { id: c.id_cadena, tipo: 'cad', sel: c.id_cadena === selId, et: c.id_cadena + ' · ' + c.nombre, v: c.captacion_t, dest: pasaJuliaca(c), txt: fmt(+c.captacion_t) + ' t', tip: 'Mercado 2028: ' + fmt(+c.mercado_2028_t) + ' t. ' + c.familias_regimen }; })) +
      '<p class="nota">Carga captable por el Puerto Seco en 2028 (escenario central). ' + esc(B.cadenas[0].fuente) + '.</p>';
  }
  function tilesPseco() {
    var d32 = uno('E3_HORIZONTE', 'Demanda capturable', 2032), d55 = uno('E3_HORIZONTE', 'Demanda capturable', 2055), c50 = uno('E3_HORIZONTE', 'Capacidad estática P50', 2032);
    var c10 = uno('E3_HORIZONTE', 'Capacidad estática P10', 2032), c90 = uno('E3_HORIZONTE', 'Capacidad estática P90', 2032), cam = uno('E3_HORIZONTE', 'Visitas de camiones P50', 2032);
    var tot = IND('E3_AREAS_2032').filter(function (a) { return /^Total/.test(a.indicador); })[0];
    var t = [[fmt(d32.magnitud / 1000, 0) + ' kt/año', 'demanda en 2032; ' + fmt(d55.magnitud / 1000, 0) + ' kt en 2055'], [fmt(c50.magnitud / 1000, 1) + ' kt', 'capacidad estática P50 (' + fmt(c10.magnitud / 1000, 1) + '–' + fmt(c90.magnitud / 1000, 1) + ')'],
      [fmt(+cam.magnitud, 0), 'camiones al día en 2032'], [fmt(tot.magnitud / 10000, 1) + ' ha', 'área útil de referencia']];
    return '<div class="tiles">' + t.map(function (x) { return '<div class="tile"><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</div>'; }).join('') + '</div>';
  }
  function panelPseco() {
    return tilesPseco() + '<p><button class="btn lleno" data-pr="p_pseco">Ver el estudio completo</button></p>' +
      '<p class="nota">' + esc(B.fuentes.e3) + ', tablas 17, 18 y 30. Las cadenas que capta están en el capítulo «Cadenas logísticas».</p>';
  }
  function panelFuentes() {
    var conf = B.indicadores.filter(function (x) { return x.estado_validacion === 'CONFIRMAR'; });
    return '<ul class="lista-x">' + [B.fuentes.dsi, B.fuentes.e3, B.fuentes.e2].map(function (f) { return '<li style="padding:.35rem 0">' + esc(f) + '</li>'; }).join('') + '</ul>' +
      '<p class="nota">Base cartográfica: geoBoundaries (INEI), © colaboradores de OpenStreetMap y SRTM. Ubicaciones referenciales.</p>' +
      '<p><button class="btn lleno" data-ver="fuentes">Conciliación y cifras por confirmar (' + conf.length + ')</button></p>' +
      '<p class="nota">Departamentos con al menos una cifra: ' + MAPA.departamentos.filter(function (d) { return d.tiene_datos === 'Sí'; }).length + ' de ' + MAPA.departamentos.length + '. Base generada el ' + esc(B.generado) + '.</p>';
  }

  // Barra de capítulos: cada tramo es un botón que lleva a su capítulo; al pasar por encima se lee cuál es
  var MIDE = document.createElement('canvas').getContext('2d');
  function unaLinea(el, textos) {   // letra (en rem) con la que el más largo de los textos cabe en una sola línea; nunca más de 1 ni menos de 0,65
    var cs = getComputedStyle(el), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), an = el.clientWidth; if (!an) return;
    MIDE.font = cs.fontWeight + ' ' + rem + 'px ' + cs.fontFamily;
    var mx = Math.max.apply(null, textos.map(function (x) { return MIDE.measureText(x).width; }));
    el.style.fontSize = Math.max(0.65, Math.min(1, Math.floor(an / mx * 97) / 100)) + 'rem';
  }
  function textoPaso(i) {   // «Capítulo 3 de 9»; con el panel minimizado o al señalar un tramo, «3. Nombre». Manda el nombre más largo: todos del mismo tamaño
    var k = i === undefined && $('#panel').classList.contains('min') ? estado.capa : i;
    $('#paso').textContent = k === undefined ? 'Capítulo ' + (estado.capa + 1) + ' de ' + CAPAS.length : (k + 1) + '. ' + CAPAS[k].n;
    unaLinea($('#paso'), CAPAS.map(function (c, q) { return (q + 1) + '. ' + c.n; }));
  }
  if (document.fonts) document.fonts.ready.then(function () { textoPaso(); });   // se mide otra vez con Univia Pro ya cargada
  window.addEventListener('resize', function () { textoPaso(); });
  function pintarAvance() {
    var av = $('#avance'), foco = av.contains(document.activeElement);
    av.innerHTML = CAPAS.map(function (c, i) {
      var act = i === estado.capa, pd = pendiente(c);
      return '<button data-capa="' + i + '" class="' + (i < estado.capa ? 'hecho' : act ? 'actual' + (recorrido ? ' corre' : '') : '') + (pd ? ' falta' : '') + '" tabindex="' + (act ? 0 : -1) + '"' + (act ? ' aria-current="step"' : '') + ' aria-label="Capítulo ' + (i + 1) + ': ' + esc(c.n) + (pd ? ' (pendiente)' : '') + '"><i></i></button>';
    }).join('');
    if (foco) av.querySelector('.actual').focus();
    textoPaso();
  }
  function pintarPanel() {
    var ol = $('#capas'), h = '';
    CAPAS.forEach(function (c, i) {
      var act = i === estado.capa, cuerpo = '';
      if (act) {
        if (!pendiente(c)) cuerpo += '<p class="guia">' + esc(c.guia) + '</p>';
        if (pendiente(c)) cuerpo += '<div class="vacio"><b>Pendiente para el ' + esc(NOM_EJE[estado.eje]) + '</b><p>Aún no hay información de este capítulo para el eje elegido. Se mostrará aquí cuando se cargue.</p>' + (ejesCon(c).length ? '<p>Ya se puede ver en:</p><div class="chips">' + ejesCon(c).map(function (e) { return '<button class="chip" data-ver-eje="' + e + '">' + esc(NOM_EJE[e]) + '</button>'; }).join('') + '</div>' : '') + '</div>';
        else {
        if (c.ejes.length && estado.eje === 'peru') cuerpo += '<p class="aviso-dato">Con información: ' + esc(c.ejes.map(function (e) { return NOM_EJE[e]; }).join(', ')) + '. Pendientes: ' + esc(MAPA.ejes.filter(function (e) { return c.ejes.indexOf(e.id) < 0; }).map(function (e) { return e.nombre; }).join(' y ')) + '.</p>';
        if (c.aviso) cuerpo += '<p class="aviso-dato">' + esc(c.aviso) + '</p>';
        var hayPr = c.capas.indexOf('proyectos') >= 0 && proyectosCapa(c.id).length;
        if (c.metricas.length > 1 && !estado.indGlobal && (c.metricas.some(conDatos) || !hayPr)) cuerpo += '<div class="chips" role="group" aria-label="Indicador del mapa">' + c.metricas.map(function (m, k) { return '<button class="chip" data-met="' + k + '" aria-pressed="' + (metricaActual() === m) + '"' + (conDatos(m) ? '' : ' disabled title="Las fuentes no traen este indicador para el ' + esc(NOM_EJE[ejeVigente()]) + '"') + '>' + esc(m.c) + '</button>'; }).join('') + '</div>';
        var mv = valoresMetrica();
        if (mv && mv.vacio && hayPr) cuerpo += '<p class="nota sin-dato">Pendiente por departamento para el ' + esc(NOM_EJE[ejeVigente()]) + ': ' + esc(c.metricas.map(function (m) { return m.c; }).join(', ')) + '.</p>';
        else if (mv && mv.vacio) cuerpo += '<div class="vacio"><b>Pendiente para el ' + esc(NOM_EJE[ejeVigente()]) + '</b><p>Falta cargar ' + esc(c.metricas.map(function (m) { return m.c; }).join(', ')) + ' por departamento.</p></div>';
        else if (mv) cuerpo += '<div class="escala"><div class="tit">' + esc(mv.m.l) + '</div><div class="barra-esc"></div><div class="ext"><span>' + mv.m.f(mv.mn) + '</span><span>' + mv.m.f(mv.mx) + '</span></div><small class="nota">Fuente: ' + esc(mv.m.fuente) + '. Los departamentos en gris no tienen datos.</small></div>';
        cuerpo += leyendaCapa(c.id);
        if (c.id === 'ejes') cuerpo += panelEjes();
        else if (c.id === 'corredores') cuerpo += panelCorredores();
        else if (c.id === 'cadenas') cuerpo += panelCadenas(estado.foco && estado.foco.cad);
        else if (c.id === 'fuentes') cuerpo += panelFuentes();
        cuerpo += cifrasPorEje(c.id);
        if (c.id === 'oportunidades' && D.proyectos.some(function (p) { return p.id === 'p_pseco' && proyEnEje(p); })) cuerpo += seccion('Estudio disponible: Puerto Seco San Román', panelPseco(), true);   // solo si el eje elegido incluye el proyecto
        if (c.capas.indexOf('proyectos') >= 0) { var prs = proyectosCapa(c.id); if (prs.length) cuerpo += listaProyectos(prs, c.id === 'oportunidades' || c.id === 'servicios'); }
        }
      }
      h += '<li class="capa' + (act ? ' activa' : '') + '"><button class="capa-cab" data-capa="' + i + '" aria-expanded="' + act + '"><span class="capa-num">' + (i + 1) + '</span><span class="capa-nom">' + esc(c.n) + (pendiente(c) ? '<small class="pend">' + 'Pendiente' + '</small>' : '') + '</span>' + ico('chev') + '</button><div class="capa-cuerpo">' + cuerpo + '</div></li>';
    });
    ol.innerHTML = h;
    pintarAvance();
    $('#subtitulo').textContent = CAPAS[estado.capa].n;
    pintarEjes();
    $('#btn-ant').disabled = estado.capa === 0;
    $('#btn-sig').innerHTML = estado.capa === CAPAS.length - 1 ? 'Ir al primero' : 'Siguiente' + ico('sig');
  }
  // Clics en panel y ficha: proyecto, corredor, ruta E2, cadena, acopio, capítulo
  function accion(e) {
    var t = e.target.closest('[data-eje],[data-pr],[data-crl],[data-e2],[data-cad],[data-aco],[data-ir],[data-ver]'); if (!t) return false;
    if (t.dataset.eje) abrirEje(t.dataset.eje);
    else if (t.dataset.pr) seleccionar(t.dataset.pr);
    else if (t.dataset.crl) abrirCorredor(t.dataset.crl);
    else if (t.dataset.e2) abrirRutaE2(t.dataset.e2);
    else if (t.dataset.cad) abrirCadena(t.dataset.cad);
    else if (t.dataset.aco) abrirAcopio(t.dataset.aco);
    else if (t.dataset.ir) irCapa(idxCap(t.dataset.ir));
    else if (t.dataset.ver === 'fuentes') fichaFuentes();
    return true;
  }
  $('#capas').addEventListener('click', function (e) {
    var b = e.target.closest('[data-capa]'); if (b) { detenerRecorrido(); irCapa(+b.dataset.capa); return; }
    var ve = e.target.closest('[data-ver-eje]'); if (ve) { cambiarEje(ve.dataset.verEje); return; }
    var m = e.target.closest('[data-met]'); if (m && !m.disabled) { estado.metrica[estado.capa] = +m.dataset.met; colorear(); pintarPanel(); actualizarDeps(); return; }
    accion(e);
  });
  $('#capas').addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.fila[data-id]')) { e.preventDefault(); accion(e); } });
  $('#btn-ant').innerHTML = ico('ant') + 'Anterior';
  $('#btn-ant').onclick = function () { detenerRecorrido(); irCapa(estado.capa - 1); };
  $('#btn-sig').onclick = function () { detenerRecorrido(); irCapa((estado.capa + 1) % CAPAS.length); };
  (function () {
    var av = $('#avance'), tr = function (e) { return e.target.closest('[data-capa]'); };
    av.addEventListener('click', function (e) { var b = tr(e); if (b) { detenerRecorrido(); irCapa(+b.dataset.capa); } });
    av.addEventListener('pointerover', function (e) { var b = tr(e); if (b && e.pointerType !== 'touch') textoPaso(+b.dataset.capa); });
    av.addEventListener('pointerleave', function () { textoPaso(); });
    // Pantalla táctil: deslizar el panel a los lados cambia de capítulo (el mapa sigue moviéndose con su propio gesto)
    var p = $('#panel'), t0 = null;
    p.addEventListener('touchstart', function (e) { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    p.addEventListener('touchend', function (e) {
      if (!t0) return; var dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y, i = estado.capa + (dx < 0 ? 1 : -1); t0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || i < 0 || i >= CAPAS.length) return;
      detenerRecorrido(); irCapa(i);
    }, { passive: true });
  })();
  $('.hoja-ico[data-ico="capas"]').innerHTML = ico('capas');

  // ---- Panel «Capas»: encender o apagar cada capa y elegir el indicador de los departamentos
  var pop = $('#capas-pop'), btnCapas = $('#btn-capas');
  var MUESTRA = { departamentos: 'zona', vias: 'linea" style="--c:#8C7660', ferrocarril: 'linea" style="--c:#3D3D3C', proyectos: 'punto" style="--c:#00AC69', rutas_dsi: 'linea" style="--c:#C3261F', ejes: 'linea" style="--c:' + EJES.norte.color, corredores: 'linea" style="--c:' + C_CRL, acopios: 'punto" style="--c:#3d3d3c', rutas_e2: 'linea" style="--c:' + C_E2 };
  function pintarCapasPop() {
    var h = '<h2>Capas del mapa</h2>';
    MAPA.capas.forEach(function (c) {
      h += '<label class="capa-op"><input type="checkbox" data-capa-on="' + c.id + '"' + (estado.on[c.id] ? ' checked' : '') + '><span class="muestra ' + (MUESTRA[c.id] || 'linea') + '"></span><span>' + esc(c.nombre) + '<small>' + esc(c.fuente) + '</small></span></label>';
    });
    h += '<h2 style="margin-top:.8rem">Color de los departamentos</h2><select id="ind-global" aria-label="Indicador de los departamentos"><option value="">Según el capítulo</option>' +
      MAPA.indicadores.map(function (m) { return '<option value="' + m.id + '"' + (estado.indGlobal === m.id ? ' selected' : '') + '>' + esc(m.etiqueta) + '</option>'; }).join('') + '</select>' +
      '<p class="nota">Al cambiar de capítulo se encienden sus capas. Capas e indicadores se definen en datos/mapa/.</p>';
    pop.innerHTML = h;
  }
  btnCapas.innerHTML = ico('capas') + '<span>Capas</span>';
  btnCapas.onclick = function (e) { e.stopPropagation(); var abrir = pop.hidden; if (abrir) pintarCapasPop(); pop.hidden = !abrir; btnCapas.setAttribute('aria-expanded', String(abrir)); };
  document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && e.target !== btnCapas) { pop.hidden = true; btnCapas.setAttribute('aria-expanded', 'false'); } });
  pop.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.capaOn) { estado.on[t.dataset.capaOn] = t.checked; if (t.dataset.capaOn === 'departamentos') colorear(); }
    else if (t.id === 'ind-global') { estado.indGlobal = t.value; if (t.value && !estado.on.departamentos) { estado.on.departamentos = true; pintarCapasPop(); } colorear(); }
    visibilidad(); actualizarDeps(); pintarPanel();
  });

  // ---- Selector de eje: Norte · Centro · Sur · Perú (encuadra el mapa y filtra proyectos y cifras)
  var selEje = $('#ejes');
  selEje.innerHTML = ORDEN_EJES.map(function (e) { return '<button role="radio" data-eje-op="' + e + '" style="--c:' + (EJES[e] ? EJES[e].color : '#575756') + '" title="' + esc(e === 'peru' ? 'Todo el país (E)' : EJES[e].nombre + ' (E)') + '">' + esc(e === 'peru' ? 'Perú' : EJES[e].nombre.replace('Eje ', '')) + '</button>'; }).join('');
  function pintarEjes() { [].forEach.call(selEje.children, function (b) { var on = b.dataset.ejeOp === estado.eje; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); }
  selEje.addEventListener('click', function (e) { var b = e.target.closest('[data-eje-op]'); if (b) { detenerRecorrido(); cambiarEje(b.dataset.ejeOp); } });
  selEje.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    e.preventDefault(); e.stopPropagation(); var n = ORDEN_EJES[(ORDEN_EJES.indexOf(estado.eje) + d + 4) % 4]; cambiarEje(n); selEje.querySelector('[data-eje-op="' + n + '"]').focus();
  });
  function cambiarEje(e) {
    if (e !== 'peru' && !EJES[e]) return;
    var cm = estado.cmp, antes = pendiente(CAPAS[estado.capa]); estado.eje = e; if (pendiente(CAPAS[estado.capa]) !== antes) { capasPorDefecto(); if (!pop.hidden) pintarCapasPop(); } limpiar(true); pintarPanel(); colorear(); visibilidad(); actualizarDeps(); ir(vistaCap(CAPAS[estado.capa]));
    if (cm) comparar(cm.tipo, cm.ids);   // la comparación sigue abierta: así se eligen departamentos de otro eje
    var c = CAPAS[estado.capa], np = D.proyectos.filter(function (p) { return e === 'peru' || ejesDe(p).indexOf(e) >= 0; }).length, nd = D.departamentos.filter(function (d) { return e === 'peru' || AMB[d.nombre] === EJES[e].ambito; }).length;
    avisar(pendiente(c) ? NOM_EJE[e] + ': «' + c.n + '» está pendiente de información' : NOM_EJE[e] + ': ' + np + ' proyectos en el mapa y ' + (nd ? nd + ' departamentos con cifras' : 'ningún departamento con cifras'), EJES[e] ? EJES[e].color : '#575756');
  }
  var avisoT = 0;
  function avisar(txt, col) { var a = $('#aviso'); a.textContent = txt; a.style.setProperty('--c', col); a.classList.add('ver'); clearTimeout(avisoT); avisoT = setTimeout(function () { a.classList.remove('ver'); }, 3500); }

  // ---- Encuadre de cada capítulo
  function vistaCap(c) {
    if (c.encuadre === 'peru') return vistaGeneral();
    if (c.ejes.length && c.ejes.indexOf(estado.eje) < 0) return vistaEje();   // no salta a otra región
    if (c.encuadre === 'corredores') {
      var l = []; B.corredores.forEach(function (x) { x.lineas.forEach(function (p) { p.forEach(function (q) { l.push(q); }); }); });
      B.rutasE2.forEach(function (r) { [r.id_nodo_origen, r.id_nodo_destino].forEach(function (n) { var p = D.puntos[n]; if (p) l.push([p.lon, p.lat]); }); });
      var v = calcularEncuadre(l, 320, 1.02, true); v.tilt = 0.5; v.az = 0; return v;
    }
    return vistaEje();
  }
  function irCapa(i) {
    if (i < 0 || i >= CAPAS.length) return;
    var sentido = i >= estado.capa ? 'entra-der' : 'entra-izq'; cerrarGrupo(); estado.capa = i; $('#aviso').classList.remove('ver'); capasPorDefecto(); if (!pop.hidden) pintarCapasPop();
    limpiar(true); pintarPanel(); colorear(); visibilidad(); actualizarDeps();
    ir(vistaCap(CAPAS[i]));
    var act = document.querySelector('.capa.activa'); if (act && !ESTATICO) act.classList.add(sentido); var cj = $('#panel .hoja-cuerpo'); if (act) cj.scrollTop += (act.getBoundingClientRect().top - cj.getBoundingClientRect().top) / (cj.getBoundingClientRect().width / cj.offsetWidth || 1) - 6;   // el capítulo abierto queda a la vista
  }
  function rutasCapa(id) { var s = {}; if (!estado.on.rutas_dsi) return s; proyectosCapa(id).forEach(function (p) { p.rutas.forEach(function (r) { s[r] = 1; }); }); return s; }
  // Rutas y vías entran y salen de a pocos: visibilidad() decide el destino y fundirLineas() lo alcanza cuadro a cuadro
  function alistarFundido() {
    Object.keys(CINTAS).forEach(function (r) { var c = CINTAS[r], u = c.mat.uniforms.opac; c.opT = c.mesh.visible ? u.value : 0; if (ESTATICO) { c.opA = c.opT; return; } c.opA = c.opA || 0; u.value = c.opA; c.mesh.visible = c.opT > 0 || c.opA > 0.01; });
    LVIAS.concat(LFERRO || []).forEach(function (l) { var u = l.userData; if (u.max === undefined) { u.max = l.material.opacity; u.op = l.visible ? u.max : 0; } u.meta = l.visible ? u.max : 0; if (ESTATICO) return; l.material.opacity = u.op; l.visible = u.meta > 0 || u.op > 0.01; });
  }
  function fundirLineas(dt) {
    if (ESTATICO) return false; var mov = false, k = Math.min(1, dt * 7);
    Object.keys(CINTAS).forEach(function (r) { var c = CINTAS[r]; if (c.opT === undefined || c.opA === c.opT) return; c.opA += (c.opT - c.opA) * k; if (Math.abs(c.opT - c.opA) < 0.01) c.opA = c.opT; c.mat.uniforms.opac.value = c.opA; if (!c.opA) c.mesh.visible = false; mov = true; });
    LVIAS.concat(LFERRO || []).forEach(function (l) { var u = l.userData; if (u.meta === undefined || u.op === u.meta) return; u.op += (u.meta - u.op) * k; if (Math.abs(u.meta - u.op) < 0.01) u.op = u.meta; l.material.opacity = u.op; if (!u.op) l.visible = false; mov = true; });
    return mov;
  }
  function ver(el, si) { if (el.classList.contains('oculto') === si) el.classList.toggle('oculto', !si); }   // oculto = visibility: hidden, sin toque ni teclado
  function visibilidad() {
    var id = CAPAS[estado.capa].id, rs = rutasCapa(id), sel = estado.sel ? D.proyectos.filter(function (p) { return p.id === estado.sel; })[0] : null, foco = estado.foco;
    var rsSel = {}, conect = {}, hay = !!(sel || foco);
    if (sel) { sel.rutas.forEach(function (r) { rsSel[r] = 1; D.rutas[r].ramas.forEach(function (sq) { sq.forEach(function (p) { conect[p] = 1; }); }); }); sel.puntos.forEach(function (p) { conect[p] = 1; }); }
    if (foco) Object.keys(foco.nodos).forEach(function (n) { conect[n] = 1; });
    LVIAS.forEach(function (l) { l.visible = !!estado.on.vias; });
    if (LFERRO) LFERRO.visible = !!estado.on.ferrocarril;
    // rutas DSI
    Object.keys(D.rutas).forEach(function (r) {
      var vis = !!rs[r] || !!rsSel[r];
      if (!vis) { if (CINTAS[r]) CINTAS[r].mesh.visible = false; return; }
      var c = cinta(r); c.mesh.visible = true;
      var on = !!rsSel[r];
      c.mat.uniforms.brillo.value = on && !ESTATICO ? 1 : 0;
      c.mat.uniforms.opac.value = hay ? (on ? 1 : 0.18) : 0.85;
      c.mat.depthTest = !on; c.mesh.renderOrder = on ? 9 : 5; c.on = on;
    });
    // ejes logísticos nacionales
    var nodosEje = {};
    MAPA.ejes.forEach(function (e) {
      var on = !!(foco && foco.eje === e.id), vis = on || (estado.on.ejes && (ejeVigente() === 'peru' || ejeVigente() === e.id));
      RUTAS_EJE[e.id].forEach(function (r) {
        var c = CINTAS['eje:' + r]; if (!vis) { if (c) c.mesh.visible = false; return; }
        c = cintaEje(r); c.mesh.visible = true; c.on = on; c.mat.uniforms.opac.value = hay && !on ? 0.2 : 0.95;
        c.mat.uniforms.brillo.value = on && !ESTATICO ? 1 : 0; c.mat.depthTest = false; c.mesh.renderOrder = on ? 9 : 6;
      });
      if (vis && (!hay || on)) e.nodos.forEach(function (n) { nodosEje[n] = 1; });
      if (ROT_EJE[e.id]) { ROT_EJE[e.id].base = !!vis && !hay; }
    });
    // corredores CRL
    Object.keys(CRL).forEach(function (k) {
      var on = !!(foco && foco.crl[k]), vis = estado.on.corredores || on, cc = CINTAS['crl:' + k];
      if (!vis) { if (cc) cc.mesh.visible = false; } else {
        cc = cintaCrl(k); cc.mesh.visible = true; cc.on = on;
        cc.mat.uniforms.color.value.set(on ? '#C3261F' : C_CRL); cc.mat.uniforms.opac.value = hay ? (on ? 1 : 0.3) : 0.75;
        cc.mat.depthTest = !on; cc.mesh.renderOrder = on ? 8 : 4;
      }
      if (ROT_CRL[k]) { ROT_CRL[k].base = !!vis; ROT_CRL[k].el.classList.toggle('foco', on); }
    });
    // rutas E2 (una cinta por par de nodos)
    var nodosE2 = {};
    Object.keys(PARES_E2).forEach(function (par) {
      var on = !!(foco && foco.e2[par]), vis = estado.on.rutas_e2 || on, ce = CINTAS['e2:' + par];
      if (!vis) { if (ce) ce.mesh.visible = false; return; }
      par.split('|').forEach(function (n) { nodosE2[n] = 1; });
      ce = cintaE2(par); ce.mesh.visible = true; ce.on = on;
      ce.mat.uniforms.color.value.set(on ? '#C3261F' : C_E2); ce.mat.uniforms.opac.value = hay ? (on ? 1 : 0.25) : 0.85;
      ce.mat.uniforms.brillo.value = on && !ESTATICO ? 1 : 0; ce.mat.depthTest = !on; ce.mesh.renderOrder = on ? 10 : 6;
    });
    ACO.forEach(function (a) { a.base = !!estado.on.acopios || !!(foco && foco.aco && foco.aco[a.aco]); a.el.classList.toggle('sel', !!(foco && foco.aco && foco.aco[a.aco])); });
    MK.forEach(function (a) {
      var vis = (estado.on.proyectos && proyectosCapa(id).indexOf(a.pr) >= 0) || (sel && a.pr.id === sel.id) || !!(foco && foco.proy && foco.proy[a.pr.id]);
      a.vis = !!vis; if (!vis) ver(a.el, false);   // mostrarlos es tarea de cuadro()
      a.el.classList.toggle('sel', !!sel && a.pr.id === sel.id);
      a.el.classList.toggle('conectado', hay && !(sel && a.pr.id === sel.id) && (!!conect[a.pid] || !!(foco && foco.proy && foco.proy[a.pr.id])));
    });
    capaDom.classList.toggle('atenuado', hay); capaDom.classList.toggle('modo-ejes', !!estado.on.ejes);
    alistarFundido();
    if (visibilidad.ult !== estado.sel) { visibilidad.ult = estado.sel; ponerVehiculos(sel ? sel.rutas : []); }
    Object.keys(ROT_PT).forEach(function (pid) {
      var a = ROT_PT[pid], enRuta = false;
      Object.keys(rs).forEach(function (r) { D.rutas[r].ramas.forEach(function (sq) { if (sq.indexOf(pid) >= 0) enRuta = true; }); });
      a.base = !!(conect[pid] || nodosE2[pid] || nodosEje[pid] || (enRuta && !hay && a.tipo === 'externo')); a.capital = !!CAPITALES[pid];
      a.el.classList.toggle('conectado', !!conect[pid]);
    });
    pedir();
  }
  function actualizarDeps() {
    var mv = valoresMetrica(), id = CAPAS[estado.capa].id;
    D.departamentos.forEach(function (d) {
      var el = ROT_DEP[d.nombre] && ROT_DEP[d.nombre].el; if (!el) return;
      el.classList.toggle('fuera', !enEje(d.nombre));
      var b = el.querySelector('.badge'), mi = el.querySelector('.min');
      if (mv && mv.vals[d.nombre] != null) { b.hidden = false; b.textContent = mv.m.f(mv.vals[d.nombre]); } else b.hidden = true;
      if (id === 'sectores' && d.minerales.length) { mi.hidden = false; mi.innerHTML = d.minerales.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join(''); } else mi.hidden = true;
    });
    pedir();
  }

  // ---------------------------------------------------------------- Fichas
  var ficha = $('#ficha');
  $('#ficha-cerrar').innerHTML = ico('cerrar');
  $('#ficha-cerrar').onclick = function () { limpiar(); };
  document.addEventListener('click', function (e) { if (e.target.closest('.btn-min')) setTimeout(function () { textoPaso(); }, 260); });   // al minimizar cambia el ancho: se recalcula la letra
  document.querySelectorAll('.btn-min').forEach(function (b) {
    b.innerHTML = ico('chev'); b.firstChild.style.transform = 'rotate(180deg)';
    b.onclick = function () { var h = $('#' + b.dataset.min), min = !h.classList.contains('min'); h.classList.toggle('min', min); b.setAttribute('aria-expanded', String(!min)); b.title = min ? 'Expandir' : 'Minimizar'; b.firstChild.style.transform = min ? '' : 'rotate(180deg)'; setTimeout(actualizarDesplazamiento, 260); };
  });
  // Las secciones de la ficha se abren solas al ir bajando. La que alguien cierra a mano se queda cerrada
  var cuerpoF = $('#ficha-cuerpo'), bajaF = 0;
  function abrirSiguiente() {
    var d = cuerpoF.querySelector('details.sec:not([open]):not([data-cerrada])'); if (!d) return false;
    var c = cuerpoF.getBoundingClientRect(), r = d.getBoundingClientRect(), fin = cuerpoF.scrollTop + cuerpoF.clientHeight >= cuerpoF.scrollHeight - 30;
    if (r.top > c.bottom - c.height * 0.12 && !fin) return false; d.open = true; return true;
  }
  function llenarFicha() { for (var n = 0; n < 12 && !ficha.hidden && cuerpoF.scrollHeight <= cuerpoF.clientHeight + 6; n++) { var d = cuerpoF.querySelector('details.sec:not([open]):not([data-cerrada])'); if (!d) return; d.open = true; } }   // si sobra espacio, no hace falta bajar
  cuerpoF.addEventListener('scroll', function () { var y = cuerpoF.scrollTop, baja = y > bajaF; bajaF = y; if (baja) abrirSiguiente(); }, { passive: true });
  cuerpoF.addEventListener('click', function (e) { var s = e.target.closest('summary'), d = s && s.parentNode; if (d && d.classList.contains('sec')) { if (d.open) d.dataset.cerrada = '1'; else delete d.dataset.cerrada; } });
  (function () {   // en pantalla táctil, deslizar la ficha hacia la derecha la cierra
    var t0 = null; ficha.addEventListener('touchstart', function (e) { t0 = e.touches.length === 1 && !e.target.closest('canvas') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    ficha.addEventListener('touchend', function (e) { if (!t0) return; var dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y; t0 = null; if (dx > 90 && dx > 2.5 * Math.abs(dy)) $('#ficha-cerrar').click(); }, { passive: true });
  })();
  function mostrarFicha(icoN, col, tit, sub, cuerpo, oscuro, ancha) {
    ficha.hidden = false; ficha.classList.remove('min'); ficha.classList.toggle('ancha', !!ancha); ficha.classList.remove('cmp'); btnCmp.setAttribute('aria-pressed', 'false'); if (VISTA) VISTA.activa = false;
    var bm = ficha.querySelector('.btn-min'); bm.setAttribute('aria-expanded', 'true'); bm.firstChild.style.transform = 'rotate(180deg)';
    var fi = $('#ficha-ico'); fi.innerHTML = ico(icoN); fi.style.background = col; fi.style.color = oscuro ? '#3d3d3c' : '#fff';
    $('#ficha-tit').textContent = tit; $('#ficha-sub').textContent = sub || ''; setTimeout(function () { unaLinea($('#ficha-sub'), [$('#ficha-sub').textContent]); }, 260); $('#ficha-cuerpo').innerHTML = cuerpo; $('#ficha-cuerpo').scrollTop = 0; bajaF = 0; setTimeout(llenarFicha, 60);
    setTimeout(actualizarDesplazamiento, 30);
  }
  function nombrePunto(id) { var p = D.puntos[id]; return p ? p.nombre : id; }
  function seleccionar(id) {
    var pr = D.proyectos.filter(function (p) { return p.id === id; })[0]; if (!pr) return;
    detenerRecorrido();
    estado.cmp = null; estado.sel = id; estado.selDep = null; estado.foco = null; colorear();
    var col = SECTOR_COLOR[pr.sector] || '#575756', h = '';
    if (M && M.nombres.indexOf(pr.maqueta) >= 0) h += '<figure class="maq3d"><figcaption>Maqueta ilustrativa: no representa el diseño del proyecto.</figcaption><button class="icono amplia" data-visor title="Ver el modelo en grande" aria-label="Ver el modelo en grande">' + ico('ampliar') + '</button></figure>';
    h += '<div class="estado"><span class="fuerte" style="--c:' + (ESTADO_COLOR[pr.estado] || '#575756') + '">' + esc(pr.estado) + '</span>' + (pr.modalidad ? '<span>' + esc(pr.modalidad) + '</span>' : '') + (pr.portafolio && pr.portafolio !== pr.estado ? '<span>' + esc(pr.portafolio) + '</span>' : '') + '<span>' + esc(pr.sector) + '</span></div>';
    var cif = '';
    if (pr.monto != null) cif += '<div class="monto">' + dinero(pr.monto, pr.moneda) + '</div>';
    var partes = Object.keys(pr.montosEje || {});
    if (partes.length) cif += '<p class="nota">Monto total del proyecto. Por eje:</p>' + barras(partes.map(function (e) { return { et: EJES[e].nombre, v: pr.montosEje[e], col: EJES[e].color, txt: dinero(pr.montosEje[e], pr.moneda) }; }));
    cif += pr.cifras.map(function (c) { return '<div class="cifra"><b>' + esc(c.v) + '</b><span>' + esc(c.l) + '</span></div>'; }).join('');
    if (cif) h += seccion('Cifras clave', cif, true);
    // Conexiones logísticas
    var con = '';
    if (pr.rutas.length) {
      con += pr.rutas.map(function (rid) {
        var r = D.rutas[rid], g = esquematica(r);
        var sec = r.ramas.map(function (sq) { return sq.filter(function (p) { return D.puntos[p].tipo !== 'mar'; }).map(nombrePunto).join(' → '); }).join('<br>');
        return '<div class="ruta"><div class="rnom"><i class="' + (g ? 'guion' : '') + '" style="--c:' + (r.modo === 'Ducto' ? '#D9A400' : (ESTADO_COLOR[r.estado] || '#575756')) + '"></i>' + esc(r.nombre) + '</div><div class="rsec">' + sec + '</div><div class="rnota">' + esc(r.estado + ' · ' + r.modo + (r.nota ? ' · ' + r.nota : '') + ' · Fuente: ' + r.fuente) + '</div></div>';
      }).join('');
    } else if (pr.puntos.length > 1) {
      con += '<p>Puntos del proyecto: ' + pr.puntos.map(nombrePunto).map(esc).join(', ') + '.</p><p class="nota">Las fuentes no registran rutas logísticas para este proyecto.</p>';
    } else con += '<p class="nota">Las fuentes no registran rutas logísticas para este proyecto.</p>';
    if (pr.rutas.length || pr.puntos.length > 1) con += '<button class="btn texto" data-todo>Ver todo el recorrido</button>';
    h += seccion('Conexiones logísticas', con, true);
    if (pr.desc) h += seccion('Descripción', '<p>' + esc(pr.desc) + '</p>', !cif);
    var ub = pr.ubic === 'Sin ubicación' ? 'Las fuentes no indican la ubicación: no se marca en el mapa.' : pr.ubic === 'OSM' ? 'Ubicación según OpenStreetMap.' : 'Ubicación referencial (OpenStreetMap), no es el emplazamiento exacto del proyecto.';
    h += seccion('Ubicación y fuente', '<p>' + (pr.deps.length ? '<b>' + esc(pr.deps.join(', ')) + '</b><br>' : '') + esc(ub) + '</p><p class="nota">Fuente: ' + esc(pr.fuente) + '</p>', false);
    var estudio = pr.id === 'p_pseco';
    if (estudio) h += estudioPseco();
    mostrarFicha(pr.sector, col, pr.nombre, pr.deps.length > 2 ? pr.deps.length + ' departamentos' : pr.deps.join(' y '), h, OSCURO[pr.sector], estudio);
    if (estudio) setTimeout(graficoCapacidad, 0);
    vistaMaqueta(pr);
    visibilidad();
    // encuadre: rutas + puntos
    var lista = [];
    pr.rutas.forEach(function (r) { trazar(r).forEach(function (rama) { rama.forEach(function (p) { lista.push(p); }); }); });
    pr.puntos.forEach(function (p) { lista.push([D.puntos[p].lon, D.puntos[p].lat]); });
    if (!lista.length) return;
    ajustarCamara(); camara.updateMatrixWorld();
    var enc = calcularEncuadre(lista, 480), cerca = null, md = Infinity, izq = movil() ? 0 : $('#panel').getBoundingClientRect().right, w = lienzo.clientWidth, h2 = lienzo.clientHeight;
    if (cam.dist < enc.dist && cam.dist < 110) MK.forEach(function (a) {   // ya se mira de cerca y el proyecto está a la vista: se centra sin alejar
      if (a.pr !== pr) return; var v = a.p.clone().project(camara), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h2, d = Math.hypot(x - w / 2, y - h2 / 2); if (v.z < 1 && x > izq && x < w && y > 0 && y < h2 && d < md) { md = d; cerca = a; }
    });
    if (cerca) ir({ x: cerca.p.x, z: cerca.p.z + cam.dist * 0.04, dist: cam.dist }, 700); else setTimeout(function () { encuadrar(lista, 480); }, 40);
    var bt = $('#ficha-cuerpo [data-todo]'); if (bt) bt.onclick = function () { encuadrar(lista, 480); };

  }
  function abrirDep(n, quieto) {   // quieto: ya se está mirando de cerca, el mapa no se mueve
    var d = DEP[n], id = CAPAS[estado.capa].id, h = '', falta = [], eje = MAPA.ejes.filter(function (e) { return AMB[n] === e.ambito; })[0];
    if (!CENTRO[n]) return;
    if (estado.cmp && estado.cmp.tipo === 'dep' && DEP[n]) { alternarCmp(n); return; }   // comparando: tocar el mapa agrega o quita
    detenerRecorrido();
    estado.cmp = null; estado.sel = null; estado.selDep = n; estado.foco = null; colorear(); visibilidad();
    if (d) {
      if (d.cartera != null) h += seccion('Cartera 2026-2030', '<div class="cifra"><b>' + dinero(d.cartera, 'USD') + '</b><span>' + (d.cartera ? 'por adjudicar, con adendas' : 'sin proyectos en cartera') + '</span></div><p class="nota">De los proyectos que abarcan varios departamentos cuenta solo la parte que le asigna el Excel. No incluye los potenciales. Fuente: ' + esc(METRICA.cartera.fuente) + '.</p>', id !== 'infra' && id !== 'sectores');
      if (d.pbi != null || d.exp != null) h += seccion('Economía', '<div class="cifra"><b>' + fmt(d.pbi, 1) + ' %</b><span>del PBI del Perú</span></div>' +
        '<div class="cifra"><b>' + dinero(d.exp, 'USD') + '</b><span>en exportaciones (2025)</span></div>' +
        '<div class="cifra"><b>' + dinero(d.productoUSD, 'USD') + '</b><span>' + esc(d.producto) + '</span></div>' +
        '<p class="nota">Fuente: PPTX diap. 2 (INEI, MINCETUR, MINEM).</p>', id === 'terreno' || id === 'sectores');
      else falta.push('PBI', 'exportaciones');
      var ic = d.iccr, pil = [['Infraestructura', ic.infra], ['Capital humano', ic.capital], ['Eficiencia de mercados', ic.mercados], ['Institucionalidad', ic.instit], ['Innovación', ic.innov]];
      if (ic.total != null) h += seccion('Competitividad (ICCR 2025)', '<div class="cifra"><b>Puesto ' + fmt(ic.puesto) + '</b><span>Índice total ' + fmt(ic.total, 1) + '</span></div><div class="pilares">' +
        pil.map(function (p) { return '<span>' + p[0] + '</span><span class="b"><i style="width:' + (p[1] || 0) + '%"></i></span><span>' + fmt(p[1], 1) + '</span>'; }).join('') + '</div><p class="nota">Fuente: MEF (2026), PDF pág. 3.</p>', id === 'terreno');
      else falta.push('competitividad (ICCR)');
      var ade = d.app.adendas ? ' y ' + fmt(d.app.adendas) + ' adenda' + (d.app.adendas > 1 ? 's' : '') : '', multi = '<p class="nota">Los proyectos multirregionales se cuentan en cada departamento: no se suman entre departamentos. Fuente: ';
      if (d.appPa != null) h += seccion('APP y PA adjudicados', '<div class="cifra"><b>' + dinero(d.appPa, 'USD') + '</b><span>' + fmt(d.app.n) + ' APP' + ade + ' y ' + fmt(d.pa.n) + ' Proyectos en Activos</span></div>' + multi + 'PPT Corredor Norte (preliminar), diap. 7, que solo da el monto conjunto.</p>', true);
      else if (d.app.usd != null) h += seccion('APP y PA adjudicados', '<div class="cifra"><b>' + dinero(d.app.usd, 'USD') + '</b><span>' + fmt(d.app.n) + ' APP' + ade + '</span></div>' +
        '<div class="cifra"><b>' + dinero(d.pa.usd, 'USD') + '</b><span>' + fmt(d.pa.n) + ' Proyectos en Activos</span></div>' + multi + 'PDF pág. 4.</p>', id === 'infra');
      if (d.oxiAdj.soles != null) h += seccion('Obras por Impuestos adjudicadas', '<div class="cifra"><b>' + dinero(d.oxiAdj.soles, 'S/') + '</b><span>' + (d.oxiAdj.n != null ? fmt(d.oxiAdj.n) + ' intervenciones' : 'intervenciones (número no indicado)') + '</span></div>' +
        (d.oxiAdj.destacadas.length ? '<p>Destacadas: ' + d.oxiAdj.destacadas.map(esc).join('; ') + '.</p>' : '') + '<p class="nota">2009-2026, al 14 de setiembre de 2026. Fuente: PDF pág. 9.</p>', id === 'infra');
      else falta.push('Obras por Impuestos');
      if (d.oxiCart.soles != null) h += seccion('Oportunidades OxI', '<div class="cifra"><b>' + dinero(d.oxiCart.soles, 'S/') + '</b><span>' + (d.oxiCart.n != null ? fmt(d.oxiCart.n) + ' intervenciones en cartera 2026' : 'en cartera 2026 (número no indicado)') + '</span></div>' +
        (d.oxiCart.destacadas.length ? '<p>Destacada: ' + d.oxiCart.destacadas.map(esc).join('; ') + '.</p>' : '') +
        '<div class="cifra"><b>' + dinero(d.tope.total, 'S/') + '</b><span>tope máximo OxI</span><small>Gob. regional ' + dinero(d.tope.gr, 'S/') + ' · gob. locales ' + dinero(d.tope.gl, 'S/') + ' · universidades ' + dinero(d.tope.univ, 'S/') + '</small></div>' +
        '<p class="nota">Fuente: PDF págs. 10 y 11 (DS N.º 121-2026).</p>', id === 'oportunidades');
      if (D.cifras['dep:' + n]) h += seccion('Más sobre ' + esc(n), cifrasHTML('dep:' + n), false);
    }
    var prs = D.proyectos.filter(function (p) { return p.deps.indexOf(n) >= 0; });
    if (!d) h += '<div class="vacio"><b>Sin cifras de ' + esc(n) + '</b><p>Las fuentes no traen indicadores de este departamento' + (prs.length ? ', pero sí estos proyectos.' : '.') + '</p></div>';
    if (prs.length) h += '<h3 class="mini">Proyectos en el mapa (' + prs.length + ')</h3>' + listaProyectos(prs, id === 'oportunidades' || id === 'servicios' || d.pbi == null);
    if (falta.length) h += '<p class="nota sin-dato">Sin datos en las fuentes: ' + esc(falta.join(', ')) + '.</p>';
    h += '<p>' + (d ? '<button class="btn texto" data-cmp-con="dep">' + ico('comparar') + 'Comparar</button>' : '') + (eje ? '<button class="btn texto" data-eje="' + eje.id + '">Ver el ' + esc(eje.nombre) + '</button>' : '') + '</p>';
    mostrarFicha('terreno', eje ? eje.color : '#575756', n, 'Departamento' + (eje ? ' · ' + eje.nombre : ''), h);
    var c = CENTRO[n]; if (!quieto) ir({ x: X(c.lon), z: Z(c.lat) + 6, dist: n === 'Loreto' ? 190 : 95 });
  }
  // ---- Ficha de un eje logístico: participación, rutas, exportaciones, cifras por capítulo y proyectos
  function abrirEje(id) {
    var e = EJES[id]; if (!e) return;
    var f = focoVacio(); f.eje = id; e.nodos.forEach(function (n) { f.nodos[n] = 1; });
    var prs = D.proyectos.filter(function (p) { return ejesDe(p).indexOf(id) >= 0; }), adj = prs.filter(function (p) { return !esFuturo(p.estado); }), fut = prs.filter(function (p) { return esFuturo(p.estado); });
    var h = '<p>' + esc(e.descripcion) + '</p>' + (cifrasHTML('ejes:' + id) || '') + carteraEje(id, true);
    h += seccion('Rutas (' + RUTAS_EJE[id].length + ')', '<ul class="lista-x">' + RUTAS_EJE[id].map(function (r) { var x = D.rutas[r]; return '<li><div class="ruta-eje"><span class="muestra ' + (x.modo === 'Fluvial' ? 'guion' : 'linea') + '" style="--c:' + e.color + '"></span><span>' + esc(x.nombre) + '<small>' + esc(x.nota) + '</small></span></div></li>'; }).join('') + '</ul>', true);
    var ser = D.series['exp_' + id], sec = D.series['exp_sector_' + id];
    if (ser) {
      var an = ser.filter(function (x) { return /^\d{4}$/.test(x.c); }), par = ser.filter(function (x) { return !/^\d{4}$/.test(x.c); });
      h += seccion('Exportaciones por año', '<svg class="graf" id="g-exp" data-serie="exp_' + id + '" role="img" aria-label="Exportaciones por año, en millones de dólares FOB; los valores están en la tabla"></svg>' +
        '<div class="leyenda"><span><i style="--c:' + e.color + ';border-radius:.2rem"></i>Valor de la fuente</span>' + (ser.some(function (x) { return x.n; }) ? '<span><i class="trama" style="--c:' + e.color + '"></i>Por confirmar</span>' : '') + '</div>' +
        par.map(function (x) { return '<div class="cifra"><b>' + dinero(x.v, 'USD') + '</b><span>' + esc(x.c.replace('ene-set', 'enero a setiembre')) + '</span></div>'; }).join('') +
        verTabla(tablaF(['Periodo', 'USD M FOB', ''], ser.map(function (x) { return [x.c, fmt(x.v), x.n ? 'CONFIRMAR' : '']; }), [1])) + '<p class="nota">La fuente no detalla qué departamentos suma. Fuente: ' + esc(ser[0].f) + '.</p>', true);
    }
    if (sec) { var ts = sec.reduce(function (s, x) { return s + x.v; }, 0); h += seccion('Exportaciones por sector', barras(sec.map(function (x) { return { et: x.c, v: x.v, col: e.color, txt: fmt(x.v) + ' (' + fmt(x.v / ts * 100, 0) + ' %)' }; })) + '<p class="nota">USD M, enero a setiembre de 2026. Fuente: ' + esc(sec[0].f) + '.</p>', true); }
    CAPAS.forEach(function (c) { if (c.id === 'ejes') return; var x = cifrasHTML(c.id + ':' + id); if (x && !(sec && c.id === 'sectores')) h += seccion(esc(c.n), x, false); });
    if (adj.length) h += '<h3 class="mini">Proyectos adjudicados (' + adj.length + ')</h3>' + listaProyectos(adj, false);
    if (fut.length) h += '<h3 class="mini">Cartera y proyectos potenciales (' + fut.length + ')</h3>' + listaProyectos(fut, false);
    if (id === 'centro') h += '<p class="nota sin-dato">Pendiente en este eje: PBI, competitividad (ICCR), exportaciones y Obras por Impuestos por departamento.</p>';
    h += '<p class="nota">Fuente: ' + esc(e.fuente) + '.</p><p><button class="btn texto" data-cmp-con="eje">' + ico('comparar') + 'Comparar los ejes</button></p>';
    mostrarFicha('Transporte', e.color, e.nombre, 'Eje logístico', h);
    if (ser) setTimeout(graficoExp, 0);
    enfocar(f, null); if (CAPAS[estado.capa].id === 'ejes') pintarPanel();
    var q = e.encuadre; setTimeout(function () { var v = calcularEncuadre([[q[0], q[1]], [q[2], q[3]]], 720, 1.02, true); v.tilt = 0.45; v.az = 0; ir(v); }, 60);
  }
  function graficoExp() {   // columnas por año; trama = valor por confirmar
    var svg = document.getElementById('g-exp'); if (!svg || !svg.clientWidth) return;
    var W = svg.clientWidth, r = rem(), H = Math.round(r * 11), col = EJES[svg.dataset.serie.replace('exp_', '')].color, l = D.series[svg.dataset.serie].filter(function (x) { return /^\d{4}$/.test(x.c); });
    var ml = r * 2.4, mt = r * 1.5, mb = r * 1.5, mx = Math.ceil(Math.max.apply(null, l.map(function (x) { return x.v; })) / 5000) * 5000, paso = (W - ml) / l.length, an = Math.max(3, paso - 2);
    function Ys(v) { return mt + (1 - v / mx) * (H - mt - mb); }
    var g = '<defs><pattern id="trama-exp" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + col + '" opacity=".25"/><rect width="2" height="5" fill="' + col + '"/></pattern></defs>';
    for (var t = 0; t <= mx; t += mx > 20000 ? 10000 : 5000) g += '<line x1="' + ml + '" x2="' + W + '" y1="' + Ys(t) + '" y2="' + Ys(t) + '" stroke="#E3E5E4"/><text x="' + (ml - 5) + '" y="' + (Ys(t) + r * .35) + '" font-size="' + r + '" text-anchor="end" fill="#575756">' + fmt(t / 1000) + '</text>';
    var tope = l.reduce(function (a, b) { return b.v > a.v ? b : a; });
    l.forEach(function (x, i) {
      var px = ml + i * paso + 1, y = Ys(x.v);
      g += '<path d="M' + px + ' ' + Ys(0) + 'V' + (y + 3) + 'q0 -3 3 -3h' + Math.max(0, an - 6) + 'q3 0 3 3V' + Ys(0) + 'z" fill="' + (x.n ? 'url(#trama-exp)' : col) + '"/><rect class="zona" data-tip="' + esc(x.c + ': ' + dinero(x.v, 'USD')) + '" data-tip2="' + (x.n ? 'Por confirmar: rótulo tapado en la lámina' : '') + '" x="' + (px - 1) + '" y="' + mt + '" width="' + paso + '" height="' + (H - mt - mb) + '" fill="transparent"/>';
      if (x === tope) g += '<text x="' + (px + an) + '" y="' + (y - r * .35) + '" font-size="' + r + '" text-anchor="end" fill="#3d3d3c" font-weight="700">' + fmt(x.v) + '</text>';
      if (+x.c % 10 === 5) g += '<text x="' + Math.min(W - r * 1.2, px + an / 2) + '" y="' + (H - r * .3) + '" font-size="' + r + '" text-anchor="middle" fill="#575756">' + x.c + '</text>';
    });
    g += '<text x="0" y="' + r * .9 + '" font-size="' + r + '" fill="#575756">USD miles de millones</text>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = g;
  }
  // ---- Fichas de la logística (corredor, ruta E2, cadena, acopio) y del estudio del Puerto Seco
  function enfocar(foco, lista) {
    detenerRecorrido();
    estado.cmp = null; estado.sel = null; estado.selDep = null; estado.foco = foco; colorear(); visibilidad();
    if (lista && lista.length) setTimeout(function () { encuadrar(lista, 320); }, 40);
  }
  function focoVacio() { return { crl: {}, e2: {}, nodos: {}, aco: {}, proy: {} }; }
  function puntosE2(pares, l) { Object.keys(pares).forEach(function (par) { var r = E2[PARES_E2[par][0]]; trazarE2(r).forEach(function (t) { t.forEach(function (q) { l.push(q); }); }); }); return l; }
  function abrirCorredor(id) {
    var c = CRL[id], i = CRL_INFO[id] || {}; if (!c) return;
    var f = focoVacio(); f.crl[id] = 1;
    var e2 = B.rutaE2Corredor.filter(function (x) { return x.id_crl === id; }).map(function (x) { return E2[x.id_ruta_e2]; }).filter(Boolean);
    var aco = B.acopios.filter(function (a) { return a.id_crl === id; }); aco.forEach(function (a) { f.aco[a.id_ca] = 1; });
    var rdsi = B.rutaCorredor.filter(function (x) { return x.id_crl === id; });
    var cads = {}; B.cadenaRuta.forEach(function (x) { if (e2.some(function (r) { return r.id_ruta_e2 === x.id_ruta_e2; })) cads[x.id_cadena] = 1; });
    var h = '<div class="estado"><span class="fuerte" style="--c:' + C_CRL + '">' + esc(c.prioridad) + '</span><span>' + fmt(+i.longitud_km, 1) + ' km</span><span>Tipo ' + esc(i.tipo_crl) + '</span></div>';
    if (e2.length) h += seccion('Rutas al Puerto Seco que lo usan (' + e2.length + ')', '<ul class="lista-x">' + e2.map(function (r) { return '<li><button data-e2="' + esc(r.id_ruta_e2) + '"><span class="muestra linea" style="--c:' + C_E2 + '"></span><span>' + esc(nombreE2(r)) + '<small>' + fmt(+r.km, 0) + ' km</small></span><span class="v">USD ' + fmt(+r.costo_generalizado_usd_t, 1) + '/t</span></button></li>'; }).join('') + '</ul>', true);
    if (Object.keys(cads).length) h += seccion('Cadenas logísticas', '<div class="enlaces">' + Object.keys(cads).sort().map(function (k) { var x = B.cadenas.filter(function (y) { return y.id_cadena === k; })[0]; return '<button class="enlace" data-cad="' + k + '">' + esc(k + ' · ' + x.nombre) + '</button>'; }).join('') + '</div><p class="nota">Asignación cadena–ruta por lectura de la DSI: <span class="conf">CONFIRMAR</span>.</p>', true);
    if (rdsi.length) h += seccion('Rutas de la cartera DSI en el corredor', '<p>' + rdsi.map(function (x) { return esc((D.rutas[x.id_ruta] || {}).nombre || x.id_ruta); }).join('<br>') + '</p><p class="nota">Vínculo por los extremos de cada ruta; revisar.</p>', false);
    h += seccion('Centros de acopio (' + aco.length + ')', aco.length ? '<div class="enlaces">' + aco.map(function (a) { return '<button class="enlace" data-aco="' + a.id_ca + '">' + esc(a.nombre) + '</button>'; }).join('') + '</div>' : '<p class="nota">Infraplan no registra centros de acopio en este corredor.</p>', false);
    h += '<p class="nota">Fuente: ' + esc(i.fuente || 'Infraplan E1') + '.</p>';
    mostrarFicha('Transporte', C_CRL, c.nombre.replace(/^Corredor /, 'Corredor '), id + ' · corredor logístico', h);
    var l = []; c.lineas.forEach(function (p) { p.forEach(function (q) { l.push(q); }); });
    enfocar(f, l);
  }
  function abrirRutaE2(id) {
    var r = E2[id]; if (!r) return;
    var f = focoVacio(), par = parE2(r); f.e2[par] = 1; f.nodos[r.id_nodo_origen] = 1; f.nodos[r.id_nodo_destino] = 1;
    var crl = B.rutaE2Corredor.filter(function (x) { return x.id_ruta_e2 === id; }).map(function (x) { return x.id_crl; });
    var cads = B.cadenaRuta.filter(function (x) { return x.id_ruta_e2 === id; });
    var h = '<div class="tiles"><div class="tile"><b>' + fmt(+r.km, 0) + ' km</b>por carretera</div><div class="tile"><b>USD ' + fmt(+r.costo_generalizado_usd_t, 1) + '</b>costo generalizado por tonelada</div><div class="tile"><b>' + esc(r.estaciones_peaje) + '</b>estaciones de peaje</div><div class="tile"><b>USD ' + fmt(+r.peaje_usd_t, 2) + '</b>de peaje por tonelada</div></div>';
    if (crl.length) h += seccion('Corredores que recorre', enlacesCrl(crl), true);
    h += seccion('Cadenas que la usan', cads.length ? '<div class="enlaces">' + cads.map(function (x) { var c = B.cadenas.filter(function (y) { return y.id_cadena === x.id_cadena; })[0]; return '<button class="enlace" data-cad="' + x.id_cadena + '">' + esc(x.id_cadena + ' · ' + c.nombre) + '</button>'; }).join('') + '</div><p class="nota">Asignación por lectura de la DSI: <span class="conf">CONFIRMAR</span>.</p>' : '<p class="nota">Ninguna cadena tiene asignada esta ruta.</p>', true);
    h += '<p class="nota">Camión de 5 ejes, 25 t; red: ' + esc(r.origen_red) + '. Trazo en el mapa: camino más corto sobre la red vial de OpenStreetMap (referencial). ' + esc(r.fuente) + '.</p>';
    mostrarFicha('Transporte', C_E2, nombreE2(r), 'Ruta al Puerto Seco (E2)', h);
    enfocar(f, puntosE2(f.e2, []));
  }
  function abrirCadena(id) {
    var c = B.cadenas.filter(function (x) { return x.id_cadena === id; })[0]; if (!c) return;
    var x = cruceCadena(id), f = focoVacio(); f.crl = x.crl; f.e2 = x.e2; f.nodos = x.nodos; f.cad = id; Object.keys(x.proy).forEach(function (k) { f.proy[k] = 1; });
    var h = '<div class="tiles"><div class="tile"><b>' + fmt(+c.captacion_t) + ' t</b>captables por el Puerto Seco (2028)</div><div class="tile"><b>' + fmt(+c.mercado_2028_t) + ' t</b>mercado total (2028)</div></div><p>' + esc(c.familias_regimen) + '.</p>';
    if (x.rutas.length) {
      h += seccion('Ruta hacia o desde el Puerto Seco', tablaF(['Ruta', 'km', 'USD/t'], x.rutas.map(function (r) { var e = E2[r.id_ruta_e2]; return [e ? nombreE2(e) : r.id_ruta_e2, fmt(+r.km, 0), fmt(+r.costo_generalizado_usd_t, 1)]; }), [1, 2]) +
        (pasaJuliaca(c) ? '' : '<p class="nota">Hoy esta carga va por otras rutas: el trayecto indica el desvío para pasar por el Puerto Seco.</p>') + '<p class="nota">Asignación por lectura de la DSI: <span class="conf">CONFIRMAR</span>.</p>', true);
    } else h += '<p class="nota">Sin captación en el escenario central: no tiene ruta asignada.</p>';
    var crls = Object.keys(x.crl); if (crls.length) h += seccion('Corredores logísticos', enlacesCrl(crls), true);
    var ps = Object.keys(x.proy); h += seccion('Cartera DSI vinculada (' + ps.length + ')', ps.length ? listaProy(ps, x.proy) : '<p class="nota">Ningún proyecto comparte nodos con esta cadena.</p>', true);
    h += '<p class="nota">' + esc(c.fuente) + '.</p>';
    mostrarFicha('Transporte', pasaJuliaca(c) ? '#C3261F' : '#575756', id + ' · ' + c.nombre, 'Cadena logística', h);
    var l = puntosE2(x.e2, []); Object.keys(x.nodos).forEach(function (n) { var p = D.puntos[n]; if (p) l.push([p.lon, p.lat]); });
    enfocar(f, l);
    if (CAPAS[estado.capa].id === 'cadenas') pintarPanel();
  }
  function abrirAcopio(id) {
    var a = B.acopios.filter(function (x) { return x.id_ca === id; })[0]; if (!a) return;
    var f = focoVacio(); f.aco[id] = 1; if (CRL[a.id_crl]) f.crl[a.id_crl] = 1;
    var dep = MAPA.departamentos.filter(function (d) { return d.ubigeo_dpto === (B.acopios.filter(function (x) { return x.id_ca === id; })[0].ubigeo_dpto || ''); })[0];
    var h = '<p><b>' + esc(a.nombre) + '</b> es un centro de acopio de carga del ' + (CRL[a.id_crl] ? 'corredor ' : '') + esc(a.id_crl) + '.</p>';
    if (CRL[a.id_crl]) h += enlacesCrl([a.id_crl]); else h += '<p class="nota">Su corredor (' + esc(a.id_crl) + ') no está entre los seis que analizó Infraplan para el Puerto Seco.</p>';
    if (dep) h += '<p>Departamento: <b>' + esc(dep.departamento) + '</b></p>';
    h += '<p class="nota">Ubicación referencial. Fuente: Infraplan E1, capas/acopios.geojson.</p>';
    mostrarFicha('Logística portuaria', '#3d3d3c', a.nombre, 'Centro de acopio · ' + id, h);
    enfocar(f, null);
    var c = CENTRO_ACO(a); ir({ x: X(c[0]), z: Z(c[1]) + 4, dist: Math.min(cam.dist, 90) });
  }
  function CENTRO_ACO(a) { return [+a.lon, +a.lat]; }
  function fichaFuentes() {
    var conf = B.indicadores.filter(function (x) { return x.estado_validacion === 'CONFIRMAR'; });
    var h = seccion('Conciliación entre fuentes', tablaF(['Tema', 'Diferencia', 'Tratamiento'], B.conciliacion.map(function (c) { return [c.tema, c.diferencia, c.tratamiento]; })), true);
    h += seccion('Cifras por confirmar (' + conf.length + ')', tablaF(['Ámbito', 'Indicador', 'Valor'], conf.map(function (c) { return [c.ambito_id, c.indicador, c.valor_texto || fmt(+c.magnitud)]; })), true);
    h += seccion('Vínculos por confirmar', '<p>' + B.cadenaRuta.length + ' asignaciones de cadena a ruta y ' + B.cadenaNodo.length + ' de cadena a nodo se dedujeron del nombre de cada cadena. Están marcadas <span class="conf">CONFIRMAR</span> en base-unificada/03_cruces/.</p>', false);
    h += seccion('Inventario de la base', tablaF(['Archivo', 'Registros'], B.inventario.map(function (i) { return [i.archivo, i.n_registros]; }), [1]), false);
    mostrarFicha('capas', '#575756', 'Fuentes y trazabilidad', 'Base generada el ' + B.generado, h, false, true);
  }
  // Estudio del Puerto Seco (Infraplan E3) dentro de la ficha del proyecto
  function estudioPseco() {
    var h = '';
    var fam = IND('E3_DEMANDA_FAMILIA').slice().sort(function (a, b) { return b.magnitud - a.magnitud; }), tf = fam.reduce(function (s, x) { return s + (+x.magnitud || 0); }, 0);
    var hor = IND('E3_HORIZONTE').filter(function (x) { return x.indicador === 'Demanda capturable'; });
    h += seccion('Estudio Infraplan: resumen', tilesPseco() + '<p class="nota">' + esc(B.fuentes.e3) + '.</p>', true);
    h += seccion('Demanda de diseño', '<p>Captación por familia de carga (t/año, plena operación):</p>' +
      barras(fam.map(function (x, i) { return { et: x.ambito_id, v: x.magnitud, dest: i === 0, txt: fmt(+x.magnitud) + ' t (' + fmt(x.magnitud / tf * 100, 1) + ' %)' }; })) +
      '<p>Demanda capturable en el horizonte (2032 es el año de diseño):</p>' +
      barras(hor.map(function (x) { return { et: x.anio, v: x.magnitud, dest: +x.anio === 2032, txt: fmt(x.magnitud / 1000, 0) + ' kt' }; })) + '<p class="nota">' + esc(fuentesDe(fam.concat(hor))) + '</p>', false);
    var cap = IND('E3_CAPACIDADES_2032'), serv = [];
    cap.forEach(function (x) { var s = x.indicador.replace(/ P(10|50|90)$/, ''); if (serv.indexOf(s) < 0) serv.push(s); });
    function g(s, p) { return cap.filter(function (x) { return x.indicador === s + ' ' + p; })[0] || {}; }
    var anios = IND('E3_HORIZONTE').filter(function (x) { return x.indicador === 'Capacidad estática P50'; }).map(function (x) { return +x.anio; });
    h += seccion('Capacidad estática', '<p>Toneladas que el recinto debe poder guardar a la vez. La línea es el valor central (P50) y la franja, el rango P10–P90 de 2 048 simulaciones.</p>' +
      '<div class="leyenda"><span><i class="linea" style="--c:#C3261F"></i>P50</span><span><i style="--c:rgba(195,38,31,.25);border-radius:.2rem"></i>Rango P10–P90</span></div><svg class="graf" id="g-capacidad" role="img" aria-label="Capacidad estática P10, P50 y P90 por año"></svg>' +
      verTabla(tablaF(['Año', 'P10 (t)', 'P50 (t)', 'P90 (t)'], anios.map(function (a) { return [a, fmt(+uno('E3_HORIZONTE', 'Capacidad estática P10', a).magnitud), fmt(+uno('E3_HORIZONTE', 'Capacidad estática P50', a).magnitud), fmt(+uno('E3_HORIZONTE', 'Capacidad estática P90', a).magnitud)]; }), [1, 2, 3])) +
      '<p>Servicios principales en 2032:</p>' + tablaF(['Servicio', 'P10', 'P50', 'P90'], serv.map(function (s) { return [s + ' (' + (g(s, 'P50').unidad || '') + ')', fmt(+g(s, 'P10').magnitud), fmt(+g(s, 'P50').magnitud), fmt(+g(s, 'P90').magnitud)]; }), [1, 2, 3]) +
      '<p class="nota">' + esc(fuentesDe(cap)) + '</p>', false);
    var ar = IND('E3_AREAS_2032'), tot = ar.filter(function (a) { return /^Total/.test(a.indicador); })[0], comp = ar.filter(function (a) { return !/^(Total|Subtotal)/.test(a.indicador); }).sort(function (a, b) { return b.magnitud - a.magnitud; });
    var ratio = ((tot.observacion || '').match(/(\d+)\s*m²/) || [])[1];
    h += seccion('Áreas del recinto (2032)', '<p>Área útil total: <b>' + fmt(+tot.magnitud) + ' m²</b>' + (ratio ? ' (' + ratio + ' m² por kt/año)' : '') + '. Los almacenes, en rojo.</p>' +
      barras(comp.map(function (a) { return { et: a.indicador, v: a.magnitud, dest: /^Almacén/.test(a.indicador), txt: fmt(+a.magnitud) + ' m²' }; })) + '<p class="nota">' + esc(fuentesDe(ar)) + '</p>', false);
    var ben = IND('E3_BENCHMARK'), rat = ben.filter(function (b) { return /m² por kt/.test(b.indicador); });
    var fb = rat.map(function (b) { return { et: b.observacion, v: +b.magnitud, txt: fmt(+b.magnitud) + ' m²/kt' }; }); if (ratio) fb.push({ et: 'San Román', v: +ratio, dest: true, txt: ratio + ' m²/kt' });
    h += seccion('Comparación con otros puertos secos', '<p>Metros cuadrados de recinto por cada mil toneladas al año. Un puerto seco que almacena necesita más área por tonelada que uno de frontera.</p>' +
      barras(fb.sort(function (a, b) { return b.v - a.v; })) + '<p class="nota">' + esc(fuentesDe(ben)) + ' Valores de diseño de los EVTE de la Receita Federal (Brasil).</p>', false);
    h += seccion('Estrategia por fases', '<div class="fases">' + B.fases.map(function (x, i) { var p = x.fase.split(':'); return '<div class="fase' + (i === 1 ? ' act' : '') + '"><h4>' + esc(p[0]) + ' · ' + esc((p[1] || '').trim()) + '</h4><div class="area">' + esc(x.area_util) + '</div><p>' + esc(x.alcance) + '</p><p class="nota">Para avanzar: ' + esc(x.condicion_para_avanzar) + '</p></div>'; }).join('') + '</div><p class="nota">Fuente: ' + esc(B.fases[0].fuente) + '.</p>', false);
    h += seccion('Cadenas que capta', '<p>Las 14 cadenas, con su ruta, corredores y la cartera vinculada:</p><p><button class="btn lleno" data-ir="cadenas">Ir a «Cadenas logísticas»</button></p>', false);
    return h;
  }
  function graficoCapacidad() {   // P50 con franja P10–P90 en una sola escala
    var svg = document.getElementById('g-capacidad'); if (!svg) return;
    var W = svg.clientWidth || 360, r = rem(), H = Math.round(r * 10);
    var an = IND('E3_HORIZONTE').filter(function (x) { return x.indicador === 'Capacidad estática P50'; }).map(function (x) { return +x.anio; });
    function v(n, a) { return +uno('E3_HORIZONTE', 'Capacidad estática ' + n, a).magnitud; }
    var ml = r * 2.9, mr = r * 1.4, mt = r * .6, mb = r * 1.6, a0 = Math.min.apply(null, an), a1 = Math.max.apply(null, an);
    var ymax = Math.ceil(Math.max.apply(null, an.map(function (a) { return v('P90', a); })) / 5000) * 5000;
    function Xs(a) { return ml + (a - a0) / (a1 - a0) * (W - ml - mr); } function Ys(t) { return mt + (1 - t / ymax) * (H - mt - mb); }
    var g = '';
    for (var t = 0; t <= ymax; t += 5000) g += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Ys(t) + '" y2="' + Ys(t) + '" stroke="#E3E5E4"/><text x="' + (ml - 6) + '" y="' + (Ys(t) + r * .35) + '" font-size="' + r + '" text-anchor="end" fill="#575756">' + fmt(t / 1000, 0) + ' kt</text>';
    var ult = -1e9; an.forEach(function (a) { if (Xs(a) - ult < r * 2.6) return; ult = Xs(a); g += '<text x="' + Xs(a) + '" y="' + (H - r * .3) + '" font-size="' + r + '" text-anchor="middle" fill="#575756">' + a + '</text>'; });
    g += '<polygon points="' + an.map(function (a) { return Xs(a) + ',' + Ys(v('P90', a)); }).concat(an.slice().reverse().map(function (a) { return Xs(a) + ',' + Ys(v('P10', a)); })).join(' ') + '" fill="rgba(195,38,31,.18)"/>';
    g += '<polyline points="' + an.map(function (a) { return Xs(a) + ',' + Ys(v('P50', a)); }).join(' ') + '" fill="none" stroke="#C3261F" stroke-width="2"/>';
    an.forEach(function (a) {
      g += '<circle cx="' + Xs(a) + '" cy="' + Ys(v('P50', a)) + '" r="4" fill="#C3261F" stroke="#fff" stroke-width="2"><title>' + a + ': P50 ' + fmt(v('P50', a)) + ' t · P10 ' + fmt(v('P10', a)) + ' t · P90 ' + fmt(v('P90', a)) + ' t</title></circle>';
      if (a === 2032 || a === a1) g += '<text x="' + (Xs(a) - (a === a1 ? 6 : r * .6)) + '" y="' + (Ys(v('P50', a)) - r * .5) + '" font-size="' + r + '" text-anchor="' + (a === a1 ? 'end' : 'start') + '" fill="#3d3d3c" font-weight="700">' + fmt(v('P50', a) / 1000, 1) + ' kt</text>';
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = g;
  }
  $('#ficha-cuerpo').addEventListener('click', function (e) { if (e.target.closest('[data-visor]')) { abrirVisor(); return; } accion(e); });
  $('#visor-x').innerHTML = ico('cerrar'); $('#visor-x').onclick = cerrarVisor; $('#visor-ant').onclick = function () { pasarVisor(-1); }; $('#visor-sig').onclick = function () { pasarVisor(1); };
  $('#ficha-cuerpo').addEventListener('toggle', function (e) { if (e.target.querySelector && e.target.querySelector('#g-capacidad')) graficoCapacidad(); if (e.target.querySelector && e.target.querySelector('#g-exp')) graficoExp(); }, true);
  $('#ficha-cuerpo').addEventListener('mouseover', function (e) { var z = e.target.closest('[data-tip]'); if (z) tip(z, z.dataset.tip, z.dataset.tip2); else tip(null); });
  $('#ficha-cuerpo').addEventListener('mouseleave', function () { tip(null); });
  function limpiar(sinCamara) {
    var habia = estado.sel || estado.selDep || estado.foco || estado.cmp;
    estado.cmp = null; estado.sel = null; estado.selDep = null; estado.foco = null; ficha.hidden = true; btnCmp.setAttribute('aria-pressed', 'false'); tip(null);
    if (/^(cadenas|ejes)$/.test(CAPAS[estado.capa].id) && habia) pintarPanel();
    if (habia) colorear();
    visibilidad(); setTimeout(actualizarDesplazamiento, 30);
  }

  // ---------------------------------------------------------------- Barra, mandos, teclado, recorrido
  $('#btn-pantalla').innerHTML = ico('pantalla');
  $('#btn-pantalla').onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); };
  document.querySelector('[data-nav="in"]').innerHTML = ico('mas');
  document.querySelector('[data-nav="out"]').innerHTML = ico('menos');
  document.querySelector('[data-nav="home"]').innerHTML = ico('casa');
  var btnNorte = document.querySelector('[data-nav="norte"]'); btnNorte.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 16 12H8z" fill="#C3261F" stroke="none"/><path d="M12 21.5 8 12h8z" fill="#9FA1A2" stroke="none"/></svg>';
  var gestos = $('#gestos'), btnGestos = $('#btn-gestos'); btnGestos.innerHTML = ico('mano');
  function verGestos(si) { gestos.hidden = !si; btnGestos.setAttribute('aria-expanded', si ? 'true' : 'false'); }
  btnGestos.onclick = function () { verGestos(gestos.hidden); };
  window.addEventListener('pointerdown', function (e) { if (!gestos.hidden && !e.target.closest('#gestos,#btn-gestos')) verGestos(false); });
  $('#mandos').addEventListener('click', function (e) {
    var b = e.target.closest('[data-nav]'); if (!b) return; detenerRecorrido();
    var n = b.dataset.nav; if (n === 'in') acercarA(0.62); else if (n === 'out') acercarA(1.6); else if (n === 'norte') ir({ az: 0, tilt: Math.min(cam.tilt, 0.55) }, 500); else { limpiar(); ir(Object.assign({ az: 0 }, vistaEje())); }
  });
  // ---- Comparador: hasta 3 departamentos (se eligen en el mapa o en la lista) o los ejes logísticos, con las mismas cifras de sus fichas
  var MAX_CMP = 3, ULT_CMP = null;
  function comparar(tipo, ids) {
    var orden = tipo === 'eje' ? ['norte', 'centro', 'sur'] : null;
    ids = ids.filter(function (x, i) { return ids.indexOf(x) === i && (tipo === 'eje' ? EJES[x] : DEP[x]); }).slice(0, MAX_CMP);
    if (orden) ids.sort(function (a, b) { return orden.indexOf(a) - orden.indexOf(b); });
    detenerRecorrido(); estado.sel = null; estado.selDep = null; estado.foco = null; estado.cmp = ULT_CMP = { tipo: tipo, ids: ids };
    colorear(); visibilidad(); pintarCmp();
  }
  function abrirCmp() {   // parte de lo que esté abierto; si no hay nada, de la última comparación
    if (estado.cmp) { limpiar(); return; }
    var f = estado.foco && estado.foco.eje;
    if (estado.selDep) comparar('dep', [estado.selDep]);
    else if (f || !ULT_CMP) comparar('eje', ['norte', 'centro', 'sur']);
    else comparar(ULT_CMP.tipo, ULT_CMP.ids);
    encuadrarCmp();
  }
  function encuadrarCmp() {
    var c = estado.cmp; if (!c || !c.ids.length) return;
    if (c.tipo === 'eje') { setTimeout(function () { ir(vistaGeneral()); }, 280); return; }
    var l = []; c.ids.forEach(function (n) { var p = CENTRO[n]; if (p) l.push([p.lon - 1.6, p.lat - 1.6], [p.lon + 1.6, p.lat + 1.6]); });
    setTimeout(function () { var v = calcularEncuadre(l, 600, 1.4, true); v.tilt = 0.4; v.az = 0; ir(v); }, 280);   // espera a que la ficha tome su ancho
  }
  function alternarCmp(id) {
    var c = estado.cmp, l = c.ids.slice(), i = l.indexOf(id), nom = c.tipo === 'eje' ? NOM_EJE[id] : id;
    if (i >= 0) l.splice(i, 1);
    else if (l.length >= MAX_CMP) { avisar('Se comparan hasta ' + MAX_CMP + ' a la vez. Quite uno para agregar ' + nom + '.', '#575756'); return; }
    else l.push(id);
    comparar(c.tipo, l); avisar(nom + (i >= 0 ? ' salió de la comparación' : ' entró a la comparación') + ' (' + l.length + ' de ' + MAX_CMP + ')', '#C3261F');
  }
  // Una fila por indicador. tipo: barra (la más larga es el mayor valor), indice (barra sobre 100), puesto (1 es el mejor), texto
  function filaCmp(f, ids) {
    var vs = ids.map(f.v), con = vs.filter(function (v) { return v != null && v !== ''; }), num = f.tipo !== 'texto';
    if (!con.length) return '';
    var mx = num ? Math.max.apply(null, con) : 0, mejor = f.tipo === 'puesto' ? Math.min.apply(null, con) : mx, tope = f.tipo === 'indice' ? 100 : mx || 1;
    return '<div class="cmp-fila" role="row"><span class="cmp-et" role="rowheader">' + esc(f.l) + (f.s ? '<small>' + esc(f.s) + '</small>' : '') + '</span>' + vs.map(function (v) {
      if (v == null || v === '') return '<span class="cmp-c sin" role="cell">Sin datos</span>';
      var d = num && con.length > 1 && v === mejor && mejor !== (f.tipo === 'puesto' ? mx : Math.min.apply(null, con));
      return '<span class="cmp-c' + (d ? ' dest' : '') + (num ? '' : ' txt') + '" role="cell"><b>' + esc(num ? f.f(v) : v) + '</b>' + (f.tipo === 'barra' || f.tipo === 'indice' ? '<i><u style="width:' + Math.max(0, v / tope * 100) + '%"></u></i>' : '') + '</span>';
    }).join('') + '</div>';
  }
  function seccionCmp(tit, filas, ids, nota, abierta) {
    var falta = [], h = filas.map(function (f) { var x = filaCmp(f, ids); if (!x) falta.push(f.l); return x; }).join('');
    if (!h) return { h: '', falta: falta };
    return { h: seccion(tit, '<div class="cmp-tabla" role="table" aria-label="' + tit + '" style="--n:' + ids.length + '">' + h + '</div>' + (nota ? '<p class="nota">' + nota + '</p>' : ''), abierta), falta: falta };
  }
  function contar(ids, por, grupos) { return ids && function (id) { return D.proyectos.filter(function (p) { return grupos.indexOf(p.portafolio) >= 0 && por(p).indexOf(id) >= 0; }).length; }; }
  function depsDe(p) { return p.deps; }
  function seccionesCmp(c) {
    var ids = c.ids, usd = METRICA.cartera.f, pct = function (v) { return fmt(v, 1) + ' %'; }, un = function (v) { return fmt(v, 1); }, sol = function (v) { return dinero(v, 'S/'); };
    var mv = function (k) { return function (n) { return METRICA[k].v(DEP[n]); }; }, de = function (g) { return function (n) { return g(DEP[n]); }; };
    var por = c.tipo === 'eje' ? ejesDe : depsDe, CARTERA = ['2027', '2028', '2029-2030'];
    var cuenta = [{ l: 'Proyectos de la cartera', v: contar(ids, por, CARTERA), f: fmt, tipo: 'barra' }, { l: 'Adendas de la cartera', v: contar(ids, por, ['Adenda 2027']), f: fmt, tipo: 'barra' }, { l: 'Proyectos potenciales', v: contar(ids, por, ['Potencial']), f: fmt, tipo: 'barra' }, { l: 'Adjudicados en 2026', v: contar(ids, por, ['Adjudicado 2026']), f: fmt, tipo: 'barra' }];
    var nc = 'Conteo de proyectos distintos en el mapa. Un proyecto que abarca varios se cuenta en cada uno. Las láminas cuentan aparte cada enlace de transmisión y los dos proyectos de la Red de Loreto.';
    if (c.tipo === 'dep') {
      var pil = [['Infraestructura', 'infra'], ['Capital humano', 'capital'], ['Eficiencia de mercados', 'mercados'], ['Institucionalidad', 'instit'], ['Innovación', 'innov']];
      return [
        seccionCmp('Cartera 2026-2030', [{ l: 'Monto por adjudicar', s: 'con adendas', v: mv('cartera'), f: usd, tipo: 'barra' }].concat(cuenta), ids, 'Del monto de los proyectos que abarcan varios departamentos cuenta solo la parte de cada uno. ' + nc + ' Fuente: ' + esc(METRICA.cartera.fuente) + '.', true),
        seccionCmp('APP y PA adjudicados', [{ l: 'Monto adjudicado', v: mv('app_pa'), f: usd, tipo: 'barra' }, { l: 'APP', v: de(function (d) { return d.app.n; }), f: fmt, tipo: 'barra' }, { l: 'Proyectos en Activos', v: de(function (d) { return d.pa.n; }), f: fmt, tipo: 'barra' }], ids, 'Los multirregionales se cuentan completos en cada departamento: no se suman. Fuente: ' + esc(METRICA.app_pa.fuente) + '.', true),
        seccionCmp('Economía', [{ l: 'Participación en el PBI', v: de(function (d) { return d.pbi; }), f: pct, tipo: 'barra' }, { l: 'Exportaciones 2025', v: de(function (d) { return d.exp; }), f: usd, tipo: 'barra' }, { l: 'Principal producto', v: de(function (d) { return d.producto; }), tipo: 'texto' }], ids, 'Fuente: PPTX diap. 2 (INEI, MINCETUR, MINEM).', true),
        seccionCmp('Competitividad (ICCR 2025)', [{ l: 'Puesto', s: '1 es el mejor', v: de(function (d) { return d.iccr.puesto; }), f: fmt, tipo: 'puesto' }, { l: 'Índice total', v: de(function (d) { return d.iccr.total; }), f: un, tipo: 'indice' }].concat(pil.map(function (p) { return { l: p[0], v: de(function (d) { return d.iccr[p[1]]; }), f: un, tipo: 'indice' }; })), ids, 'Índices de 0 a 100. Fuente: MEF (2026), PDF pág. 3.', false),
        seccionCmp('Obras por Impuestos', [{ l: 'Adjudicado', s: '2009-2026', v: de(function (d) { return d.oxiAdj.soles; }), f: sol, tipo: 'barra' }, { l: 'Cartera 2026', v: de(function (d) { return d.oxiCart.soles; }), f: sol, tipo: 'barra' }, { l: 'Tope máximo OxI', v: de(function (d) { return d.tope.total; }), f: sol, tipo: 'barra' }], ids, 'Adjudicado al 14 de setiembre de 2026. Fuente: PDF págs. 9, 10 y 11.', false)
      ];
    }
    var cif = function (id) { return (D.cifras['ejes:' + id] || [])[0] || (D.cifras['ejes:' + id] && D.cifras['ejes:' + id].v ? D.cifras['ejes:' + id] : null); };
    var ser = function (pre, k) { return function (id) { var x = (D.series[pre + id] || []).filter(function (s) { return k.test(s.c); })[0]; return x ? x.v : null; }; };
    var secs = []; ids.forEach(function (id) { (D.series['cartera_sector_' + id] || []).forEach(function (s) { if (secs.indexOf(s.c) < 0) secs.push(s.c); }); });
    var tot = function (s) { return ids.reduce(function (a, id) { return a + ((D.series['cartera_sector_' + id] || []).filter(function (x) { return x.c === s; })[0] || { v: 0 }).v; }, 0); };
    secs.sort(function (a, b) { return tot(b) - tot(a); });
    var dudas = ids.map(function (id) { var x = cif(id); return x && /CONFIRMAR/.test(x.d) ? NOM_EJE[id] + ': ' + x.d.replace(/^[^.]*\. /, '') : ''; }).filter(Boolean);
    return [
      seccionCmp('Portafolio 2026-2030', [{ l: 'Cartera total', v: function (id) { var x = cif(id); return x ? +x.v.replace(/\D/g, '') : null; }, f: usd, tipo: 'barra' }, { l: 'Parte del portafolio nacional', v: parteEje, f: function (v) { return fmt(v) + ' %'; }, tipo: 'barra' }, { l: 'Qué incluye', s: 'según las láminas', v: function (id) { var x = cif(id); return x ? x.l : null; }, tipo: 'texto' }].concat(cuenta), ids, nc + (dudas.length ? ' ' + esc(dudas.join(' ')) + '.' : '') + ' Fuente: portafolios de los ejes (dic. 2026), láms. 4 y 5.', true),
      seccionCmp('Cartera por año', [['2027', /^2027$/], ['Adendas 2027', /^Adendas/], ['2028', /^2028$/], ['2029 y 2030', /^2029/]].map(function (a) { return { l: a[0], v: ser('cartera_anio_', a[1]), f: usd, tipo: 'barra' }; }), ids, 'CAPEX más OPEX de los primeros diez años, sin IGV. En Centro y Sur las láminas solo traen 2029. Fuente: portafolios de los ejes, lám. 7.', true),
      seccionCmp('Cartera por sector', secs.map(function (s) { return { l: s, v: function (id) { var x = (D.series['cartera_sector_' + id] || []).filter(function (y) { return y.c === s; })[0]; return x ? x.v : 0; }, f: usd, tipo: 'barra' }; }), ids, 'Incluye adendas; «USD 0 M» es un sector que no figura en la lámina de ese eje. Fuente: portafolios de los ejes, láms. 6 y 9.', false)
    ];
  }
  function pintarCmp() {
    var c = estado.cmp, eje = c.tipo === 'eje', ids = c.ids, act = document.activeElement, clave = act && ficha.contains(act) && (act.id || act.dataset.cmpQuita || act.dataset.cmpTipo) ? (act.id ? '#' + act.id : act.dataset.cmpTipo ? '[data-cmp-tipo="' + act.dataset.cmpTipo + '"]' : '#cmp-mas,[data-cmp-pon]') : '';
    var abiertas = {}, previa = ficha.classList.contains('cmp') && !ficha.hidden, mini = previa && ficha.classList.contains('min'), sc = $('#ficha-cuerpo').scrollTop;
    if (previa) [].forEach.call(document.querySelectorAll('#ficha-cuerpo details.sec'), function (d) { abiertas[d.querySelector('summary').textContent] = d.open; });
    var nom = function (id) { return eje ? EJES[id].nombre : id; }, col = function (id) { if (eje) return EJES[id].color; var e = MAPA.ejes.filter(function (x) { return x.ambito === AMB[id]; })[0]; return e ? e.color : '#575756'; };
    var h = '<div class="chips" role="group" aria-label="Qué comparar"><button class="chip" data-cmp-tipo="dep" aria-pressed="' + !eje + '">Departamentos</button><button class="chip" data-cmp-tipo="eje" aria-pressed="' + eje + '">Ejes</button></div>';
    if (eje) h += MAPA.ejes.filter(function (e) { return ids.indexOf(e.id) < 0; }).map(function (e) { return '<button class="chip" data-cmp-pon="' + e.id + '">' + ico('mas') + esc(e.nombre) + '</button> '; }).join('');
    else if (ids.length < MAX_CMP) h += '<select id="cmp-mas" aria-label="Agregar un departamento a la comparación"><option value="">Agregar departamento…</option>' + MAPA.ejes.map(function (e) {
      return '<optgroup label="' + esc(e.nombre) + '">' + Object.keys(DEP).filter(function (n) { return AMB[n] === e.ambito && ids.indexOf(n) < 0; }).sort(function (a, b) { return a.localeCompare(b, 'es'); }).map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select>';
    if (ids.length) h += '<div class="cmp-cab" style="--n:' + ids.length + '">' + ids.map(function (id) { return '<span style="--c:' + col(id) + '"><b>' + esc(nom(id)) + '</b><button data-cmp-quita="' + esc(id) + '" title="Quitar" aria-label="Quitar ' + esc(nom(id)) + ' de la comparación">' + ico('cerrar') + '</button></span>'; }).join('') + '</div>';
    if (ids.length < 2) h += '<div class="vacio"><b>' + (ids.length ? 'Falta uno más para comparar' : 'Elija qué comparar') + '</b><p>' + (eje ? 'Agregue otro eje con los botones de arriba.' : 'Toque los departamentos en el mapa o búsquelos en la lista. Se comparan hasta ' + MAX_CMP + '.') + '</p></div>';
    if (ids.length) {
      var falta = []; seccionesCmp(c).forEach(function (s) { h += s.h; falta = falta.concat(s.falta); });
      if (ids.length > 1) {
        var por = eje ? ejesDe : depsDe, com = D.proyectos.filter(function (p) { return ids.every(function (id) { return por(p).indexOf(id) >= 0; }); });
        h += seccion('Proyectos en común (' + com.length + ')', com.length ? '<ul class="lista">' + com.map(itemProyecto).join('') + '</ul>' : '<p>Ningún proyecto del mapa los abarca a todos.</p>', false);
      }
      if (falta.length) h += '<p class="nota sin-dato">Sin datos en las fuentes para lo elegido: ' + esc(falta.join(', ')) + '.</p>';
      if (eje) h += '<p class="nota">Las exportaciones por eje no se comparan: la fuente solo las trae para el Eje Norte.</p>';
    }
    
    mostrarFicha('comparar', '#C3261F', 'Comparar', ids.length ? ids.map(nom).join(' · ') : 'Departamentos o ejes', h, false, true); ficha.classList.add('cmp'); setTimeout(actualizarDesplazamiento, 260);
    if (mini) ficha.querySelector('.btn-min').click();   // minimizada, deja libre el mapa para seguir eligiendo
    if (previa) { [].forEach.call(document.querySelectorAll('#ficha-cuerpo details.sec'), function (d) { var k = d.querySelector('summary').textContent; if (k in abiertas) d.open = abiertas[k]; }); $('#ficha-cuerpo').scrollTop = sc; }
    if (clave) { var el = $('#ficha-cuerpo').querySelector(clave) || $('#ficha-cuerpo').querySelector('button'); if (el) el.focus(); }
    btnCmp.setAttribute('aria-pressed', 'true');
  }
  var btnCmp = $('#btn-comparar'); btnCmp.innerHTML = ico('comparar') + '<span>Comparar</span>'; btnCmp.onclick = abrirCmp;
  $('#ficha-cuerpo').addEventListener('click', function (e) {
    var t = e.target.closest('[data-cmp-tipo],[data-cmp-quita],[data-cmp-pon],[data-cmp-con]'); if (!t) return;
    if (t.dataset.cmpTipo) { if (estado.cmp.tipo !== t.dataset.cmpTipo) { comparar(t.dataset.cmpTipo, t.dataset.cmpTipo === 'eje' ? ['norte', 'centro', 'sur'] : []); $('#ficha-cuerpo').scrollTop = 0; encuadrarCmp(); } }
    else if (t.dataset.cmpCon) { comparar(t.dataset.cmpCon, t.dataset.cmpCon === 'eje' ? ['norte', 'centro', 'sur'] : [estado.selDep]); encuadrarCmp(); }
    else alternarCmp(t.dataset.cmpQuita || t.dataset.cmpPon);
  });
  $('#ficha-cuerpo').addEventListener('change', function (e) { if (e.target.id === 'cmp-mas' && e.target.value) { alternarCmp(e.target.value); encuadrarCmp(); } });

  var recorrido = null, btnRec = $('#btn-recorrido');
  btnRec.innerHTML = ico('play');
  function detenerRecorrido() { if (!recorrido) return; clearInterval(recorrido); recorrido = null; btnRec.setAttribute('aria-pressed', 'false'); btnRec.innerHTML = ico('play'); var av = document.querySelector('#avance .corre'); if (av) av.classList.remove('corre'); }
  btnRec.onclick = function () {
    if (recorrido) { detenerRecorrido(); return; }
    btnRec.setAttribute('aria-pressed', 'true'); btnRec.innerHTML = ico('pausa');
    function sig(i) { while (pendiente(CAPAS[i % CAPAS.length])) i++; return i % CAPAS.length; }   // el recorrido salta los capítulos pendientes
    irCapa(sig(0));
    recorrido = setInterval(function () { irCapa(sig(estado.capa + 1)); }, 12000);
    var av = document.querySelector('#avance .actual'); if (av) av.classList.add('corre');
  };
  window.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input,textarea,select')) return;
    var k = e.key;
    if (k === 'Escape' && !cajaGrupo.hidden) { cerrarGrupo(); return; }
    if (VISTA && VISTA.visor) {   // con el modelo en grande, el teclado maneja el visor
      if (k === 'Escape') cerrarVisor(); else if (k === 'ArrowRight' || k === 'PageDown') pasarVisor(1); else if (k === 'ArrowLeft' || k === 'PageUp') pasarVisor(-1); else if (k === 'f' || k === 'F') $('#btn-pantalla').click(); else if (k !== 'Tab' && k !== 'Enter' && k !== ' ') return; if (k !== 'Tab' && k !== 'Enter' && k !== ' ') e.preventDefault(); return;
    }
    if (k === ' ' && e.target.closest && e.target.closest('button,summary,[role="button"],.fila[data-id]')) return;   // espacio activa el control enfocado; no cambia de capítulo
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { e.preventDefault(); detenerRecorrido(); irCapa(estado.capa + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); detenerRecorrido(); irCapa(estado.capa - 1); }
    else if (k >= '1' && k <= '9') { detenerRecorrido(); irCapa(+k - 1); }
    else if (k === '0' || k === 'Home') { limpiar(); ir(vistaEje()); }
    else if (k === 'Escape') limpiar();
    else if (k === '+' || k === '=') acercarA(0.7);
    else if (k === '-') acercarA(1.4);
    else if (k === 'f' || k === 'F') $('#btn-pantalla').click();
    else if ((k === 'c' || k === 'C') && !e.ctrlKey && !e.metaKey) abrirCmp();
    else if (k === 't' || k === 'T') btnRec.click();
    else if (k === 'e' || k === 'E') { detenerRecorrido(); cambiarEje(ORDEN_EJES[(ORDEN_EJES.indexOf(estado.eje) + 1) % 4]); }
  });

  // Reposo (?reposo=5, en minutos): sin uso, vuelve al inicio y arranca el recorrido. Apagado por defecto, para no interrumpir una exposición
  var REPOSO = parseFloat(qs.get('reposo')) || 0;
  if (REPOSO > 0) setInterval(function () { if (recorrido || performance.now() - ultimoToque < REPOSO * 60000) return; cerrarVisor(); verGestos(false); limpiar(); btnRec.click(); }, 5000);
  if (TACTIL && !ESTATICO) setTimeout(function () { if (performance.now() - ultimoToque > 3000) avisar('Un dedo mueve el mapa; dos dedos lo acercan, giran o inclinan', '#575756'); }, 4200);

  // ---------------------------------------------------------------- Bucle
  var v3 = new THREE.Vector3(), t0 = performance.now(), tPrev = t0;
  // Nitidez según el equipo: si el mapa se mueve a menos de unos 30 cuadros por segundo, baja mientras dura el movimiento y vuelve al detenerse
  var NIT = Math.min(window.devicePixelRatio || 1, 1.25), nit = NIT, piso = NIT, par = false, ritmo = 20, camAnt = '', tMov = -1e9, tCua = 0;
  function ajustarNitidez(ahora) {
    if (ESTATICO) return;
    var c = cam.x.toFixed(3) + cam.z.toFixed(3) + cam.dist.toFixed(2) + cam.az.toFixed(4) + cam.tilt.toFixed(4) + desp.toFixed(0), mueve = c !== camAnt; camAnt = c;
    var dt = ahora - tCua; tCua = ahora; if (mueve) { if (ahora - tMov < 200 && dt < 250) ritmo += (dt - ritmo) * 0.12; tMov = ahora; }
    if (mueve && ritmo > 30 && piso > 0.55 * NIT) { piso = Math.max(0.55 * NIT, piso * 0.8); ritmo = 24; }
    var reposo = piso < NIT ? NIT * 0.85 : NIT, quiere = ahora - tMov < 260 ? piso : reposo; if (quiere !== nit) { nit = quiere; render.setPixelRatio(nit); }
    if (nit !== reposo) necesita = true;   // un cuadro más, para volver a la nitidez completa
  }
  function suave(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  var camRot = '', vuelta = 0, SIN_MOV = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    var anim = false;
    if (meta) {
      if (!meta.t0) meta.t0 = ahora; var f = Math.min(1, (ahora - meta.t0) / meta.ms), e = suave(f);
      ['x', 'z', 'dist', 'tilt', 'az'].forEach(function (k) { cam[k] = meta.de[k] + (meta.a[k] - meta.de[k]) * e; });
      if (f >= 1) meta = null; anim = true;
    }
    if (Math.abs(despMeta - desp) > 0.5) { desp += (despMeta - desp) * 0.18; anim = true; } else desp = despMeta;
    var brilla = false;
    Object.keys(CINTAS).forEach(function (r) { var c = CINTAS[r]; if (!c.mesh.visible) return; c.mat.uniforms.ancho.value = cam.dist * (c.on ? 0.0042 : 0.0022) * (c.on ? 1 : (c.k || 1)); c.mat.uniforms.t.value = (ahora - t0) / 1000; if (c.on && !ESTATICO) brilla = true; });
    var dt = Math.min(0.1, (ahora - tPrev) / 1000); tPrev = ahora;
    if (pasoInercia(dt)) anim = true;
    if (seguirAltura(dt)) anim = true; if (fundirPaleta(dt)) anim = true; if (fundirLineas(dt)) anim = true;
    if (pintarVista(ahora)) brilla = true;
    if (VISTA && VISTA.visor) return;   // con el modelo ampliado, el mapa de atrás no se dibuja
    var gir = Math.abs(Math.sin(cam.az / 2)) > 0.02; if (gir === btnNorte.hidden) btnNorte.hidden = !gir; if (gir) btnNorte.firstChild.style.transform = 'rotate(' + (cam.az * 180 / Math.PI).toFixed(1) + 'deg)';
    if (!(necesita || anim || brilla || VEH.length && !ESTATICO || MK.some(function (a) { return a.mod && a.mod.k !== a.mod.meta; }))) return;
    if (!necesita && !anim && piso < NIT && (par = !par)) return;   // en equipos lentos, con el mapa quieto, los vehículos se dibujan un cuadro sí y otro no
    necesita = false;
    if (actualizarMaquetas(dt)) anim = true; actualizarVehiculos((ahora - t0) / 1000);
    var lejosT = cam.dist > 190; TERRENO[0].visible = !lejosT; TERRENO[1].visible = lejosT;
    ajustarNitidez(ahora); ajustarCamara(); render.render(escena, camara);
    // anclas
    var w = lienzo.clientWidth, h = lienzo.clientHeight, cerca = cam.dist < 150;
    var lj = cam.dist > 300; if (capaDom.classList.contains('lejos') !== lj) capaDom.classList.toggle('lejos', lj);   // vista nacional: rótulos sin cifras
    // tamaño de los nombres según la escala del mapa en pantalla: cinco pasos (e0 = todo el país, e4 = de cerca)
    var ea = h / cam.dist / REM * 18, paso = ea < 1.4 ? 0 : ea < 2.2 ? 1 : ea < 3.6 ? 2 : ea < 6 ? 3 : 4; if (!capaDom.classList.contains('e' + paso)) { for (var ep = 0; ep < 5; ep++) capaDom.classList.toggle('e' + ep, ep === paso); }
    agrupar(w, h);
    var c = [cam.x, cam.z, cam.dist, cam.az, cam.tilt, desp, miraY].join(), quieto = c === camRot, mide = quieto || ESTATICO || !(vuelta = (vuelta + 1) % 6); camRot = c;   // los botones transparentes se recolocan al detenerse
    for (var q = 0; q < anclas.length; q++) {
      var a = anclas[q], el = a.el;
      a.ve = a.pr ? a.vis && !a.dentro : (a.base !== undefined ? !!(a.base || (a.capital && cerca && !estado.sel)) : true);
      if (!a.ve && !a.al) { ver(el, false); continue; }
      v3.copy(a.p); if (a.pr) { sitio(a, v3); var so = !!(a.mod && a.mod.grupo.visible); if (el.classList.contains('sobre') !== so) el.classList.toggle('sobre', so); }
      v3.project(camara);
      if (v3.z > 1 || v3.x < -1.1 || v3.x > 1.1 || v3.y < -1.1 || v3.y > 1.1) { a.ve = false; a.al = 0; ver(el, false); continue; }
      ver(el, a.ve); a.sx = (v3.x + 1) / 2 * w; a.sy = (1 - v3.y) / 2 * h;
      if (mide && a.ve) el.style.transform = a.centrar ? 'translate(' + a.sx.toFixed(1) + 'px,' + a.sy.toFixed(1) + 'px) translate(-50%,-50%)' : 'translate(' + (a.sx - (a.pr ? 0 : 6)).toFixed(1) + 'px,' + (a.sy - (a.pr ? 0 : 9)).toFixed(1) + 'px)';
    }
    if (ROT.pintar(anclas, dt, quieto, ESTATICO || SIN_MOV) || !quieto) necesita = true;
  }
  // Marcadores: cada uno se queda en su ubicación real. Si varios se tapan, se agrupan en uno con el número de proyectos;
  // al tocarlo, el mapa se acerca hasta que se separan.
  var REM = parseFloat(getComputedStyle(document.documentElement).fontSize);
  function sitio(a, v) { v.x += a.dx || 0; v.z += a.dz || 0; if (a.mod && a.mod.grupo.visible) v.y += a.mod.alto * a.mod.grupo.scale.y + 0.05; return v; }
  function agrupar(w, h) {
    var guia = [], tope = (cam.dist > 300 ? 1.25 : 1.7) * REM, l = MK.filter(function (a) { a.dentro = false; a.nuevos = []; return a.vis; });
    function peso(a) { return estado.sel === a.pr.id ? 3 : a.mod && a.mod.grupo.visible ? 2 : a.el.classList.contains('conectado') ? 1 : 0; }
    l.map(function (a, i) { return { a: a, i: i, p: peso(a) }; }).sort(function (x, y) { return !!x.a.tapado - !!y.a.tapado || y.p - x.p || x.i - y.i; }).forEach(function (o) {
      var a = o.a; sitio(a, v3.copy(a.p)).project(camara); var x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h, md = tope, g = null;
      if (a.tapado && o.p < 3) g = a.tapado; else if (o.p < 2) guia.forEach(function (q) { var d = Math.hypot(q.x - x, q.y - y); if (d < md) { md = d; g = q.a; } });
      if (g) { a.dentro = true; g.nuevos.push(a); } else guia.push({ a: a, x: x, y: y });
    });
    MK.forEach(function (a) {
      var n = a.nuevos.length, antes = a.junto ? a.junto.length : 0; a.junto = a.nuevos; if (n === antes) return;
      if (n) a.el.dataset.n = n + 1; else delete a.el.dataset.n;
      a.el.setAttribute('aria-label', n ? (n + 1) + ' proyectos en esta zona: ' + textoGrupo(a) : a.pr.nombre);
    });
  }
  function textoGrupo(a) { var l = [a].concat(a.junto).map(function (b) { return b.pr.nombre; }).filter(function (x, i, t) { return t.indexOf(x) === i; }); return l.slice(0, 5).join(' · ') + (l.length > 5 ? ' y ' + (l.length - 5) + ' más' : '') + '. Toque para elegir uno.'; }
  function mismoPunto(a) { return a.junto.every(function (b) { return b.pid === a.pid; }); }
  // Varios proyectos juntos: se muestra la lista para elegir uno, sin tener que acertar al ícono. «Acercar» los separa en el mapa
  var cajaGrupo = $('#grupo');
  function cerrarGrupo() { cajaGrupo.hidden = true; }
  function abrirGrupo(a) {
    var l = [a].concat(a.junto), ya = {}; tip(null); detenerRecorrido();
    var ps = l.map(function (b) { return b.pr; }).filter(function (p) { return ya[p.id] ? false : (ya[p.id] = 1); }), un = mismoPunto(a), r = a.el.getBoundingClientRect();
    cajaGrupo.innerHTML = '<div class="grupo-cab"><strong>' + ps.length + ' proyectos en esta zona</strong><button class="icono" data-cierra aria-label="Cerrar la lista">' + ico('cerrar') + '</button></div><ul class="lista">' + ps.map(itemProyecto).join('') + '</ul>' + (un && cam.dist <= 40 || cam.dist <= 14 ? '' : '<button class="btn lleno" data-acerca>Acercar para separarlos</button>');
    cajaGrupo.hidden = false; var w = cajaGrupo.offsetWidth, h = cajaGrupo.offsetHeight, x = r.right + 14; if (x + w > innerWidth - 10) x = r.left - w - 14;
    cajaGrupo.style.left = Math.max(10, Math.min(innerWidth - w - 10, x)) + 'px'; cajaGrupo.style.top = Math.max(10, Math.min(innerHeight - h - 10, r.top - 20)) + 'px';
    cajaGrupo.onclick = function (e) {
      var t = e.target.closest('[data-pr]'); if (t) { cerrarGrupo(); seleccionar(t.dataset.pr); return; } if (e.target.closest('[data-cierra]')) { cerrarGrupo(); return; }
      if (e.target.closest('[data-acerca]')) { cerrarGrupo(); var x = 0, z = 0; l.forEach(function (b) { x += b.p.x; z += b.p.z; }); ir({ x: x / l.length, z: z / l.length, dist: Math.max(8, Math.min(un ? 40 : 170, cam.dist * 0.42)) }, 900); }
    };
  }
  window.addEventListener('pointerdown', function (e) { if (!cajaGrupo.hidden && !e.target.closest('#grupo')) cerrarGrupo(); }, true);
  lienzo.addEventListener('wheel', cerrarGrupo, { passive: true });

  // ---------------------------------------------------------------- Inicio
  tamano(); pintarPanel(); colorear(); visibilidad(); actualizarDeps();
  ir(qs.get('capa') || qs.get('cap') || qs.get('eje') ? vistaCap(CAPAS[estado.capa]) : vistaGeneral(), 0);
  requestAnimationFrame(cuadro);
  function alistarRutas() {   // tras abrir, en los ratos libres, se preparan las rutas de todos los capítulos: el primer cambio ya no espera
    var l = anclas.map(function (a) { return function () { ROT.preparar(a); }; }).concat(Object.keys(D.rutas).map(function (r) { return function () { cinta(r); }; }));
    MAPA.ejes.forEach(function (e) { RUTAS_EJE[e.id].forEach(function (r) { l.push(function () { cintaEje(r); }); }); });
    Object.keys(PARES_E2).forEach(function (p) { l.push(function () { cintaE2(p); }); }); Object.keys(CRL).forEach(function (k) { l.push(function () { cintaCrl(k); }); });
    var libre = window.requestIdleCallback || function (f) { setTimeout(f, 30); };
    (function sigue() { if (meta || punteros.size) { setTimeout(sigue, 300); return; } var f = l.shift(); if (!f) return; f(); libre(sigue, { timeout: 1500 }); })();
  }
  setTimeout(function () {
    if (!ESTATICO) grafo(); if (window.cargado) cargado(100, 'Listo');
    setTimeout(function () { $('#cargando').classList.add('fuera'); setTimeout(function () { $('#cargando').hidden = true; }, 700); }, ESTATICO ? 0 : 260);
    TALLER.abrir(); if (!ESTATICO) setTimeout(alistarRutas, 900);
    if (qs.get('cap') === 'pseco' && !qs.get('proyecto')) seleccionar('p_pseco');
    else if (qs.get('proyecto')) { seleccionar(qs.get('proyecto')); if (qs.get('vista')) setTimeout(function () { ir(GENERAL, 0); }, 80); }   // ?vista manda sobre el encuadre (revisión)
    else if (qs.get('comparar')) { var cq = qs.get('comparar').split(','), ce = cq.every(function (x) { return EJES[x]; }); comparar(ce ? 'eje' : 'dep', cq); encuadrarCmp(); }   // ?comparar=Piura,Lima o ?comparar=norte,sur
    else if (qs.get('dep')) abrirDep(qs.get('dep'));
    else if (qs.get('ficha-eje')) abrirEje(qs.get('ficha-eje'));
    else if (qs.get('cadena')) abrirCadena(qs.get('cadena'));
    else if (qs.get('corredor')) abrirCorredor(qs.get('corredor'));
    else if (qs.get('ruta')) abrirRutaE2(qs.get('ruta'));
    else if (qs.has('fuentes')) fichaFuentes();
    if (qs.has('capas')) setTimeout(function () { btnCapas.click(); }, 60);   // revisión: abre el panel de capas
    if (qs.get('sec')) setTimeout(function () {   // revisión: abre y muestra una sección de la ficha
      [].forEach.call(document.querySelectorAll('#ficha-cuerpo details.sec'), function (d) { if (d.querySelector('summary').textContent.indexOf(qs.get('sec')) === 0) { d.open = true; d.scrollIntoView(); } });
    }, 120);
  }, 60);
  if (qs.has('diag')) {   // diagnóstico para revisión sin navegador interactivo (Edge headless --dump-dom)
    var t1 = performance.now(), info = [];
    Object.keys(D.rutas).forEach(function (r) {
      var ramas = trazar(r), km = 0;
      ramas.forEach(function (p) { for (var q = 1; q < p.length; q++) km += Math.hypot((p[q][0] - p[q - 1][0]) * 108, (p[q][1] - p[q - 1][1]) * 110.6); });
      info.push(r + ': ' + ramas.length + ' ramas, ' + ramas.map(function (p) { return p.length; }).join('/') + ' puntos, ' + Math.round(km) + ' km');
    });
    var pre = document.createElement('pre'); pre.id = 'diag'; pre.style.display = 'none';
    setTimeout(function () { pre.textContent += '\nVEH: ' + VEH.map(function (v) { var p = enRuta(v, v.d0, new THREE.Vector3()); return (v.tren ? 'tren' : v.mar ? 'buque' : 'camion') + ' ' + p.x.toFixed(1) + ',' + p.z.toFixed(1); }).join(' | '); }, 4000);
    pre.textContent = 'nodos ' + grafo().n + ' · ' + Math.round(performance.now() - t1) + ' ms\n' + info.join('\n') + '\nAVISOS: ' + (window.__avisos || []).join(' | ') + '\nTRENES: ' + TRAMO_TREN.map(function (par) { var tr = trazoTren(par), km = 0; if (tr) for (var q = 1; q < tr.length; q++) km += Math.hypot((tr[q][0] - tr[q - 1][0]) * 108, (tr[q][1] - tr[q - 1][1]) * 110.6); return par.join('-') + ' ' + (tr ? Math.round(km) + ' km' : 'SIN CAMINO'); }).join(' | ');
    document.body.appendChild(pre);
  }
  window.__mapa = { vehiculos: function () { return VEH; }, pedir: pedir, render: render, estado: estado, MK: MK, enMar: function (x, z) { var k = celda(LON(x), LAT(z)); return k >= 0 && MASK[k] === 0; }, limites: limites, cambiarEje: cambiarEje, abrirEje: abrirEje, COD: COD, seleccionar: seleccionar, abrirDep: abrirDep, comparar: comparar, irCapa: irCapa, trazar: trazar, cam: cam, abrirCadena: abrirCadena, abrirCorredor: abrirCorredor, abrirRutaE2: abrirRutaE2, abrirAcopio: abrirAcopio, trazarE2: trazarE2 };
})();
