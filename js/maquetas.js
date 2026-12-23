/* Maquetas 3D de proyectos y vehículos: modelos hechos en código (sin archivos externos, funcionan sin internet).
   Segunda generación (22-dic-2026); desde el 23-dic, una variante por proyecto (js/modelos-proyecto.js). Son ilustrativas: no representan el diseño de ningún proyecto.
   Cada modelo mide unas 5 a 7 unidades locales; app.js los escala según la distancia de la cámara.
   Convención: en puerto y desaladora la orilla pasa por x = 0 y el mar queda hacia +x; los demás van centrados en el origen.
   Las sombras se calculan una vez, al crear el modelo, y quedan en el color de los vértices: no cuestan nada al dibujar. */
(function () {
  'use strict';
  const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  const COL = { blanco: 0xF7F6F3, crema: 0xECE7DD, hormigon: 0xD3D0C9, losa: 0xC4C1BA, gris: 0xA9ABAC, grisOsc: 0x5E6062, oscuro: 0x33383D, asfalto: 0x63686D, rojo: 0xE1261D, azul: 0x0070B7,
    amarillo: 0xF1CB00, naranja: 0xE8762A, verde: 0x6FA85C, cesped: 0xA6C98B, cobre: 0xB8733D, agua: 0x4FA3C7, vidrio: 0x4F7F9C, panel: 0x1F3F66,
    techo: 0xDEDCD6, roca: 0xB3AA9C, tierra: 0xCDBFA6, zocalo: 0xB9AF9E, acero: 0x8D979F };
  const CONT = [0xC3261F, 0x0070B7, 0xE6B800, 0x2A9D5A, 0xF1EFEA, 0x8E9294, 0xE07B2E, 0x1F5E8C, 0x7A2F2A];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
  function parte(g, col, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s)); return { g, col }; }
  const caja = (w, h, d, col, x, y, z, ry, rx, rz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return parte(g, col, x, y, z, ry, rx, rz); };
  const cil = (rt, rb, h, col, x, y, z, seg = 14) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, h / 2, 0); return parte(g, col, x, y, z); };
  const torno = (perfil, col, x, y, z, seg = 20) => parte(new THREE.LatheGeometry(perfil.map(p => new THREE.Vector2(p[0], p[1])), seg), col, x, y, z);
  const roca = (r, col, x, y, z) => parte(new THREE.IcosahedronGeometry(r, 0), col, x, y, z, hash(x * 97 | 0, z * 89 | 0) * 6);
  function malla(pos) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
  // barra recta entre dos puntos (celosías, tirantes, barandas); con seg, es un tubo
  function barra(a, b, w, col, seg) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); const L = _a.distanceTo(_b), g = seg ? new THREE.CylinderGeometry(w / 2, w / 2, L, seg) : new THREE.BoxGeometry(w, L, w);
    _q.setFromUnitVectors(_y, _b.clone().sub(_a).normalize()); g.applyMatrix4(_m.compose(_a.add(_b).multiplyScalar(0.5), _q, _s)); return { g, col };
  }
  // perfil (x, y) extruido a lo largo de z
  function perfil(puntos, d, col, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return parte(g, col, x, y, z, ry); }

  /* Suelos: mallas finas que reciben la sombra */
  const PASO = 0.075;
  // ambiente del modelo que se está armando: cambia suelo, vegetación, casas y cerros
  const AMB = {
    costa: { suelo: 0xDDC9A0, suelo2: 0xD3BC90, roca: 0xBBA27C, cesped: 0xBFC98F, alto: 0.24, techo: 0, nieve: false, casas: [0xEFE6D6, 0xE3B27A, 0xD98E6A, 0xBFD3DC, 0xF3F0E8], arbol: [0x7DA35E, 0x95B06C, 0x6C9355, 0xA6B874] },
    sierra: { suelo: 0xB9B679, suelo2: 0xA8A86C, roca: 0x9A8A73, cesped: 0xB4BD80, alto: 0.6, techo: 0xB25B3C, nieve: true, casas: [0xE2C9A2, 0xC99F72, 0xF1E8D8, 0xD8B48A], arbol: [0x5E8A58, 0x6F9A5F, 0x4F7A4E, 0x86A567] },
    selva: { suelo: 0x86B565, suelo2: 0x75A657, roca: 0xA98A5E, cesped: 0x8FC074, alto: 0.38, techo: 0x8C7048, nieve: false, casas: [0xE9DCC0, 0xC9A06B, 0xB98B58, 0xDFE6DA], arbol: [0x3F8A45, 0x55A052, 0x347A3E, 0x6BB15C] }
  };
  let ambNom = null; const amb = () => AMB[ambNom || 'costa'];
  // ruido suave de 0 a 1 para los relieves
  function ruido(x, z) { const f = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = sstep(0, 1, a - i), v = sstep(0, 1, b - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }; return f(x + 11.3, z + 7.7) * 0.7 + f(x * 2.1 + 3.1, z * 2.1 + 5.9) * 0.3; }
  function campo(w, d, x, z, alturaDe, col, paso = PASO) {   // superficie w × d con altura y color por punto
    const nx = Math.max(1, Math.round(w / paso)), nz = Math.max(1, Math.round(d / paso)), pos = [], f = typeof alturaDe === 'function' ? alturaDe : () => alturaDe;
    const px = i => x - w / 2 + i * w / nx, pz = j => z - d / 2 + j * d / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x0 = px(i), x1 = px(i + 1), z0 = pz(j), z1 = pz(j + 1), a = [x0, f(x0, z0), z0], b = [x0, f(x0, z1), z1], c = [x1, f(x1, z1), z1], e = [x1, f(x1, z0), z0];
      pos.push(...a, ...b, ...c, ...a, ...c, ...e);
    }
    return { g: malla(pos), col, suelo: true };
  }
  function losa(P, w, h, d, col, x, z, y = 0) { P.push(caja(w, h - 0.004, d, col, x, y, z), campo(w, d, x, z, y + h, col)); }
  function base(P, w, d, col, x = 0, z = 0, h = 0.04) { if (col === COL.cesped && ambNom) col = amb().cesped; P.push(caja(w, 0.6, d, COL.zocalo, x, -0.602, z)); losa(P, w, h, d, col, x, z); }
  // cinta (calzada, canal) que sigue una lista de puntos [x, y, z]
  function cinta(pts, ancho, col, echa) {
    const pos = [], iz = [], de = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / L * ancho / 2, nz = (b[0] - a[0]) / L * ancho / 2; iz.push([p[0] - nx, p[1], p[2] - nz]); de.push([p[0] + nx, p[1], p[2] + nz]); });
    for (let i = 0; i < pts.length - 1; i++) pos.push(...iz[i], ...de[i], ...de[i + 1], ...iz[i], ...de[i + 1], ...iz[i + 1]);
    return { g: malla(pos), col, suelo: true, echa };
  }
  const tramo = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), lerp(a[2], b[2], i / n)]);
  function marca(P, w, d, col, x, y, z) { const g = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2); const p = parte(g, col, x, y, z); p.suelo = true; P.push(p); }

  /* Fusión y sombras */
  function mapaLuz(tris, dx, dy, dz, res) {   // profundidad vista desde la luz (como un mapa de sombras, pero calculado una sola vez)
    const L = Math.hypot(dx, dy, dz); dx /= L; dy /= L; dz /= L;
    let ux = dz, uy = 0, uz = -dx, l = Math.hypot(ux, uz); if (l < 1e-4) { ux = 1; uz = 0; l = 1; } ux /= l; uz /= l;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const U = (x, y, z) => x * ux + y * uy + z * uz, V = (x, y, z) => x * vx + y * vy + z * vz, T = (x, y, z) => x * dx + y * dy + z * dz;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    tris.forEach(p => { for (let i = 0; i < p.length; i += 3) { const u = U(p[i], p[i + 1], p[i + 2]), v = V(p[i], p[i + 1], p[i + 2]); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } });
    if (u1 < u0) return () => 0;
    const nu = Math.ceil((u1 - u0) / res) + 3, nv = Math.ceil((v1 - v0) / res) + 3, M = new Float32Array(nu * nv).fill(-1e9);
    const pon = (a, b, t) => { const k = Math.round(b) * nu + Math.round(a); if (t > M[k]) M[k] = t; };
    tris.forEach(p => {
      for (let i = 0; i < p.length; i += 9) {
        const q = []; for (let k = 0; k < 9; k += 3) q.push([(U(p[i + k], p[i + k + 1], p[i + k + 2]) - u0) / res + 1, (V(p[i + k], p[i + k + 1], p[i + k + 2]) - v0) / res + 1, T(p[i + k], p[i + k + 1], p[i + k + 2])]);
        const [a, b, c] = q;
        for (const [m, n] of [[a, b], [b, c], [c, a]]) { const pasos = Math.ceil(Math.max(Math.abs(n[0] - m[0]), Math.abs(n[1] - m[1]))) || 1; for (let k = 0; k <= pasos; k++) pon(lerp(m[0], n[0], k / pasos), lerp(m[1], n[1], k / pasos), lerp(m[2], n[2], k / pasos)); }
        const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(den) < 1e-6) continue;
        for (let y = Math.ceil(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.ceil(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
          const s = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, t = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
          if (s >= 0 && t >= 0 && s + t <= 1) pon(x, y, s * a[2] + t * b[2] + (1 - s - t) * c[2]);
        }
      }
    });
    return (x, y, z, radio, sesgo) => {   // fracción en sombra (0 a 1)
      const a = (U(x, y, z) - u0) / res + 1, b = (V(x, y, z) - v0) / res + 1, t = T(x, y, z) + sesgo; let n = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const uu = Math.round(a + i * radio), vv = Math.round(b + j * radio); if (uu >= 0 && vv >= 0 && uu < nu && vv < nv && M[vv * nu + uu] > t) n++; }
      return n / 9;
    };
  }
  function voltear(g, e) {   // disposición invertida en el eje e (0: x, 2: z), con las caras del lado correcto
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 9) for (const A of [P, N]) { A[i + e] = -A[i + e]; for (let k = 3; k < 6; k++) { const s = k === 3 + e ? -1 : 1, t = A[i + k]; A[i + k] = s * A[i + k + 3]; A[i + k + 3] = s * t; } }
    return g;
  }
  function fusionar(partes, giro, espejo) {
    let n = 0; const gs = partes.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; return espejo ? voltear(g, espejo === 'x' ? 0 : 2) : g; });
    let sol = null, cielo = null;
    if (giro !== undefined) {   // el sol del mapa, llevado a los ejes del modelo
      const c = Math.cos(giro), s = Math.sin(giro), sx = -60, sz = -40, echan = gs.filter((g, i) => !partes[i].suelo || partes[i].echa).map(g => g.attributes.position.array);
      sol = mapaLuz(echan, sx * c - sz * s, 105, sx * s + sz * c, 0.03); cielo = mapaLuz(echan, 0, 1, 0, 0.05);
    }
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint16Array(n * 3), H = v => v <= 0 ? 0 : v >= 1 ? 65535 : v * 65535, c = new THREE.Color(); let o = 0;
    gs.forEach((g, i) => {
      const P = g.attributes.position.array, N = g.attributes.normal.array, cnt = g.attributes.position.count, suelo = partes[i].suelo; c.set(partes[i].col); pos.set(P, o * 3); for (let k = 0; k < N.length; k++) nor[o * 3 + k] = N[k] * 127;
      for (let k = 0; k < cnt; k++) {
        const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], ny = N[k * 3 + 1]; let f = 1, fr = 0;
        if (suelo && sol) { const a = sol(x, y, z, 1, 0.03), b = cielo(x, y, z, 2, 0.02); f = 1 - 0.46 * a - 0.2 * b * (1 - a * 0.5); fr = a * 0.03; }
        else if (ny < -0.6) f = 0.6; else if (Math.abs(ny) < 0.6) f = 0.8 + 0.2 * sstep(0, 0.32, y);
        const q = (o + k) * 3; col[q] = H(c.r * (f - fr)); col[q + 1] = H(c.g * f); col[q + 2] = H(c.b * (f + fr));
      }
      o += cnt; g.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
  }

  /* Piezas reutilizables */
  // vanos en las cuatro caras de un volumen (rectángulos apenas separados del muro)
  function vanos(P, w, h, d, x, y, z, filas, ancho = 0.13, col = COL.vidrio, alto = 0.5, llenado = 0.68) {
    const pos = [], e = 0.008;
    const cara = (largo, fuera, lado, eje) => {
      const n = Math.max(1, Math.round(largo / ancho)), u = largo / n;
      for (let i = 0; i < n; i++) for (let k = 0; k < filas; k++) {
        const a = -largo / 2 + (i + 0.5 - llenado / 2) * u, b = a + u * llenado, y0 = y + (k + (1 - alto) * 0.55) * h / filas, y1 = y0 + h / filas * alto, f = lado * (fuera / 2 + e);
        const p = eje === 'x' ? (t, yy) => [x + t * lado, yy, z + f] : (t, yy) => [x + f, yy, z - t * lado];
        pos.push(...p(a, y0), ...p(b, y0), ...p(b, y1), ...p(a, y0), ...p(b, y1), ...p(a, y1));
      }
    };
    cara(w, d, 1, 'x'); cara(w, d, -1, 'x'); cara(d, w, 1, 'z'); cara(d, w, -1, 'z');
    P.push({ g: malla(pos), col });
  }
  function edificio(P, w, h, d, x, y, z, pisos, acento) {
    P.push(caja(w, h, d, COL.blanco, x, y, z), caja(w + 0.03, 0.03, d + 0.03, COL.gris, x, y, z)); vanos(P, w, h, d, x, y, z, pisos);
    P.push(caja(w + 0.03, 0.035, d + 0.03, acento || COL.techo, x, y + h, z), caja(w - 0.03, 0.006, d - 0.03, COL.techo, x, y + h + 0.032, z));
    P.push(caja(w * 0.22, 0.07, d * 0.3, COL.gris, x - w * 0.2, y + h + 0.03, z), caja(w * 0.16, 0.05, d * 0.2, COL.crema, x + w * 0.2, y + h + 0.03, z + d * 0.12));
  }
  // nave industrial a dos aguas: cumbrera a lo largo de x, franja de color, lucernarios, portones hacia +z
  function nave(P, w, h, d, x, y, z, acento, puertas = 5) {
    const s = h * 0.24, m = d / 2;
    P.push(caja(w, h, d, COL.blanco, x, y, z), perfil([[-m, 0], [m, 0], [0, s]], w, COL.crema, x, y + h, z, PI / 2));
    const incl = Math.atan2(s, m), L = Math.hypot(m, s) + 0.05;
    for (const l of [-1, 1]) {
      P.push(caja(w + 0.06, 0.022, L, COL.techo, x, y + h + s / 2 - 0.004, z + l * m / 2, 0, l * incl));
      const n = Math.max(2, Math.round(w / 0.42)); for (let k = 0; k < n; k++) P.push(caja(0.07, 0.008, L * 0.72, 0xAFCBDA, x - w / 2 + (k + 0.5) * w / n, y + h + s / 2 + 0.019, z + l * m / 2, 0, l * incl));
      P.push(caja(w + 0.012, h * 0.2, 0.012, acento, x, y + h * 0.76, z + l * (m + 0.002)));
    }
    P.push(caja(w * 0.86, 0.035, 0.08, COL.gris, x, y + h + s + 0.004, z));
    for (let k = 0; k < puertas; k++) { const xx = x - w / 2 + (k + 0.5) * w / puertas, a = Math.min(0.2, w / puertas * 0.62); P.push(caja(a, h * 0.52, 0.014, COL.grisOsc, xx, y, z + m + 0.004), caja(a + 0.05, 0.016, 0.09, acento, xx, y + h * 0.58, z + m + 0.045)); }
  }
  function contenedores(P, x0, z0, nx, nz, y = 0, sx = 0.31, sz = 0.13, maxPila = 4, sem = 0) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const st = 1 + Math.floor(hash(i + sem * 5, j * 3 + sem) * maxPila);
      for (let s = 0; s < st; s++) P.push(caja(sx * 0.95, 0.098, sz * 0.88, CONT[Math.floor(hash(i * 7 + s + sem, j * 11 + 3) * CONT.length)], x0 + i * sx, y + s * 0.1, z0 + j * sz));
    }
  }
  // grúa pórtico de muelle (barco a contenedor): alcance hacia +x
  function gruaMuelle(P, x, z, c, y = 0.16, h = 1.05, al = 1.15) {
    const a = 0.24, b = 0.17, B = COL.blanco, t = y + h;
    for (const l of [-1, 1]) {
      P.push(barra([x - a, y, z + l * b], [x - a, t, z + l * b * 0.8], 0.05, c), barra([x + a, y, z + l * b], [x + a, t, z + l * b * 0.8], 0.05, c));
      P.push(barra([x - a, y + h * 0.42, z + l * b * 0.92], [x + a, y + h * 0.42, z + l * b * 0.92], 0.04, c), barra([x - a, y + h * 0.42, z + l * b * 0.9], [x + a, t, z + l * b * 0.8], 0.026, c));
      P.push(caja(0.1, 0.06, 0.09, COL.oscuro, x - a, y, z + l * b), caja(0.1, 0.06, 0.09, COL.oscuro, x + a, y, z + l * b));
      P.push(barra([x - a - 0.42, t, z + l * 0.055], [x + a + al, t, z + l * 0.055], 0.045, c), barra([x + a, t, z + l * b * 0.8], [x + 0.04, t + 0.42, z + l * 0.04], 0.035, c), barra([x - a, t, z + l * b * 0.8], [x + 0.04, t + 0.42, z + l * 0.04], 0.026, c));
      P.push(barra([x + 0.04, t + 0.42, z + l * 0.04], [x + a + al * 0.55, t + 0.02, z + l * 0.055], 0.014, COL.grisOsc), barra([x + 0.04, t + 0.42, z + l * 0.04], [x + a + al * 0.95, t + 0.02, z + l * 0.055], 0.014, COL.grisOsc), barra([x + 0.04, t + 0.42, z + l * 0.04], [x - a - 0.36, t + 0.02, z + l * 0.055], 0.014, COL.grisOsc));
    }
    for (const xx of [x - a, x + a]) P.push(barra([xx, y + h * 0.42, z - b * 0.92], [xx, y + h * 0.42, z + b * 0.92], 0.04, c), barra([xx, y + 0.1, z - b], [xx, y + 0.1, z + b], 0.04, c));
    for (let k = 0; k <= 7; k++) { const xx = lerp(x - a - 0.42, x + a + al, k / 7); P.push(barra([xx, t, z - 0.055], [xx, t, z + 0.055], 0.025, c)); }
    P.push(caja(0.3, 0.13, 0.2, B, x - a - 0.12, t + 0.03, z), caja(0.31, 0.02, 0.21, COL.gris, x - a - 0.12, t + 0.16, z));
    const xt = x + a + al * 0.5; P.push(caja(0.12, 0.05, 0.13, COL.oscuro, xt, t - 0.05, z), caja(0.07, 0.09, 0.08, B, xt - 0.12, t - 0.12, z), barra([xt - 0.05, t - 0.05, z], [xt - 0.05, t - 0.34, z], 0.008, COL.oscuro), barra([xt + 0.05, t - 0.05, z], [xt + 0.05, t - 0.34, z], 0.008, COL.oscuro), caja(0.29, 0.1, 0.11, CONT[Math.floor(hash(z * 100 | 0, 5) * 4)], xt, t - 0.45, z));
  }
  // grúa de patio sobre una pila de contenedores (luz a lo largo de z)
  function gruaPatio(P, x, z, luz, c, y = 0.16, h = 0.62) {
    for (const l of [-1, 1]) { for (const e of [-0.13, 0.13]) P.push(barra([x + e, y, z + l * luz / 2], [x + e * 0.6, y + h, z + l * luz / 2], 0.035, c)); P.push(caja(0.36, 0.05, 0.06, COL.oscuro, x, y, z + l * luz / 2)); }
    for (const e of [-0.07, 0.07]) P.push(barra([x + e, y + h, z - luz / 2 - 0.04], [x + e, y + h, z + luz / 2 + 0.04], 0.05, c)); P.push(caja(0.2, 0.07, 0.14, COL.blanco, x, y + h + 0.02, z + luz * 0.15));
  }
  function arbol(P, x, z, y = 0.04, r = 0.075) {
    const k = hash(x * 131 | 0, z * 173 | 0), v = (ambNom ? amb().arbol : [0x5E9A4E, 0x7DB36A, 0x4F8A46, 0x8DBB6B])[Math.floor(k * 4)], f = r * (0.8 + k * 0.5);
    P.push(cil(0.01, 0.014, 0.08, 0x80634A, x, y, z, 5), roca(f, v, x, y + 0.07 + f * 0.7, z), roca(f * 0.68, v, x + f * 0.55, y + 0.05 + f * 0.6, z + f * 0.3));
  }
  function arboleda(P, x0, z0, x1, z1, n, y) { for (let i = 0; i <= n; i++) arbol(P, lerp(x0, x1, i / n) + (hash(i, 3) - 0.5) * 0.06, lerp(z0, z1, i / n) + (hash(i, 9) - 0.5) * 0.06, y); }
  function rueda(P, x, y, z, r, a) { P.push(parte(new THREE.CylinderGeometry(r, r, a, 12).rotateX(PI / 2), COL.oscuro, x, y, z), parte(new THREE.CylinderGeometry(r * 0.5, r * 0.5, a * 1.06, 8).rotateX(PI / 2), COL.gris, x, y, z)); }
  const pegar = (P, piezas, x, y, z, ry = 0) => piezas.forEach(p => P.push(Object.assign(parte(p.g, p.col, x, y, z, ry), { suelo: p.suelo, echa: p.echa })));
  function auto(P, x, y, z, ry, col) { pegar(P, [caja(0.17, 0.035, 0.075, col, 0, 0.014, 0), perfil([[-0.055, 0], [0.045, 0], [0.02, 0.03], [-0.04, 0.03]], 0.066, COL.oscuro, -0.005, 0.049, 0), caja(0.05, 0.006, 0.062, col, -0.012, 0.077, 0), caja(0.15, 0.016, 0.08, COL.oscuro, 0, 0, 0)], x, y, z, ry); }
  function camionChico(P, x, y, z, ry, col, cab = COL.blanco) { pegar(P, [caja(0.3, 0.1, 0.1, col, -0.06, 0.045, 0), caja(0.085, 0.1, 0.1, cab, 0.15, 0.03, 0), caja(0.012, 0.04, 0.085, COL.vidrio, 0.19, 0.08, 0), caja(0.38, 0.022, 0.08, COL.oscuro, -0.01, 0.022, 0), caja(0.07, 0.04, 0.108, COL.oscuro, -0.15, 0, 0), caja(0.05, 0.04, 0.108, COL.oscuro, 0.13, 0, 0)], x, y, z, ry); }
  function autos(P, x, z, nx, nz, y, sx = 0.12, sz = 0.26) { const t = [0xF1EFEA, 0x8E9294, 0x33383D, 0xC3261F, 0x3A6A94, 0xD5D7D8]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (hash(i * 3 + 1, j * 7 + nx) > 0.22) auto(P, x + i * sx, y, z + j * sz, PI / 2, t[Math.floor(hash(i, j + 4) * 6)]); }
  function tanque(P, x, z, r, h, c, y = 0.04) {   // techo en domo, anillo de color y escalera
    P.push(cil(r, r, h, COL.blanco, x, y, z, 22), torno([[r * 1.02, 0], [r * 0.8, r * 0.13], [r * 0.45, r * 0.22], [0.001, r * 0.25]], COL.techo, x, y + h, z, 22), cil(r * 1.012, r * 1.012, h * 0.12, c, x, y + h * 0.78, z, 22), cil(r * 1.06, r * 1.06, 0.02, COL.gris, x, y, z, 22));
    for (let k = 0; k < 7; k++) { const a = -0.3 + k * 0.2; P.push(caja(0.03, 0.01, 0.05, COL.grisOsc, x + Math.cos(a) * (r + 0.02), y + 0.03 + k * h / 7.4, z + Math.sin(a) * (r + 0.02), -a)); }
  }
  function poste(P, x, z, h, y = 0.04) { P.push(barra([x, y, z], [x, y + h, z], 0.018, COL.gris), caja(0.14, 0.012, 0.03, COL.gris, x, y + h, z)); }
  function cerco(P, w, d, x, z, y = 0.04, h = 0.09) { for (const l of [-1, 1]) for (const e of [0.5, 1]) P.push(caja(w, 0.008, 0.008, COL.gris, x, y + h * e, z + l * d / 2), caja(0.008, 0.008, d, COL.gris, x + l * w / 2, y + h * e, z)); }
  // torre de alta tensión en celosía; los cables corren a lo largo de x
  function torre(P, x, z, h = 1.75, y = 0, c = COL.acero) {
    const an = k => lerp(0.17, 0.035, Math.pow(k, 0.75)), N = 6, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < N; k++) { const a = an(k / N), b = an((k + 1) / N), y0 = y + h * k / N, y1 = y + h * (k + 1) / N; E.forEach((e, i) => { const f = E[(i + 1) % 4]; P.push(barra([x + e[0] * a, y0, z + e[1] * a], [x + e[0] * b, y1, z + e[1] * b], 0.02, c), barra([x + e[0] * a, y0, z + e[1] * a], [x + f[0] * b, y1, z + f[1] * b], 0.011, c)); }); }
    for (const [f, l] of [[0.66, 0.42], [0.8, 0.5], [0.94, 0.36]]) for (const s of [-1, 1]) { const yy = y + h * f; P.push(barra([x - 0.04, yy, z], [x, yy + 0.03, z + s * l], 0.018, c), barra([x + 0.04, yy, z], [x, yy + 0.03, z + s * l], 0.018, c), barra([x, yy + 0.12, z], [x, yy + 0.03, z + s * l], 0.013, c), barra([x, yy + 0.03, z + s * l], [x, yy - 0.07, z + s * l], 0.022, 0x6B4A3A)); }
    return [[0.66, 0.42], [0.8, 0.5], [0.94, 0.36]].flatMap(([f, l]) => [-1, 1].map(s => [x, y + h * f - 0.07, z + s * l]));
  }
  function cables(P, A, B, flecha = 0.16) { A.forEach((a, i) => { const b = B[i], n = 6; let p = a; for (let k = 1; k <= n; k++) { const t = k / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - flecha * 4 * t * (1 - t), lerp(a[2], b[2], t)]; P.push(barra(p, q, 0.009, COL.oscuro)); p = q; } }); }
  function transformador(P, x, z, y, c) {
    P.push(caja(0.24, 0.2, 0.17, COL.acero, x, y + 0.02, z), caja(0.3, 0.025, 0.24, COL.losa, x, y, z), parte(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10).rotateZ(PI / 2), COL.gris, x, y + 0.3, z - 0.06));
    for (let k = 0; k < 5; k++) for (const l of [-1, 1]) P.push(caja(0.012, 0.15, 0.05, c, x - 0.09 + k * 0.045, y + 0.04, z + l * 0.112)); for (let k = 0; k < 3; k++) P.push(cil(0.01, 0.018, 0.12, 0x7A4A38, x - 0.07 + k * 0.07, y + 0.22, z + 0.04, 6));
  }
  function patioElectrico(P, x, z, y, c, n = 3) {   // pórticos, barras y transformadores
    for (let i = 0; i <= n; i++) for (const l of [-1, 1]) { const xx = x + (i - n / 2) * 0.4; P.push(barra([xx, y, z + l * 0.34 - 0.03], [xx, y + 0.62, z + l * 0.34], 0.02, COL.acero), barra([xx, y, z + l * 0.34 + 0.03], [xx, y + 0.62, z + l * 0.34], 0.02, COL.acero)); }
    for (const l of [-1, 1]) P.push(caja(n * 0.4 + 0.06, 0.03, 0.03, COL.acero, x, y + 0.61, z + l * 0.34)); for (let i = 0; i < n; i++) { transformador(P, x + (i - (n - 1) / 2) * 0.4, z, y, c); for (const e of [-0.1, 0, 0.1]) P.push(barra([x + (i - (n - 1) / 2) * 0.4 + e, y + 0.61, z - 0.34], [x + (i - (n - 1) / 2) * 0.4 + e, y + 0.61, z + 0.34], 0.007, COL.oscuro)); }
  }
  function tuberia(P, pts, r, c, seg = 10) { for (let i = 1; i < pts.length; i++) { P.push(barra(pts[i - 1], pts[i], r * 2, c, seg)); if (i < pts.length - 1) P.push(parte(new THREE.SphereGeometry(r * 1.04, 10, 6), c, ...pts[i])); } }

  /* Buques */
  function loft(anillos, cols) {
    const n = anillos[0].length, P = [];
    for (let e = 0; e < n; e++) {
      if (cols[e] == null) continue;
      const pos = [];
      for (let k = 0; k < anillos.length - 1; k++) { const a = anillos[k][e], b = anillos[k][(e + 1) % n], c = anillos[k + 1][(e + 1) % n], d = anillos[k + 1][e]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
      P.push({ g: malla(pos), col: cols[e] });
    }
    return P;
  }
  function tapa(an, col, inv) { const pos = []; for (let i = 1; i < an.length - 1; i++) pos.push(...an[0], ...(inv ? an[i + 1] : an[i]), ...(inv ? an[i] : an[i + 1])); return { g: malla(pos), col }; }
  function manga(t, B) { let hw = B / 2; if (t < 0.1) hw *= 0.84 + 1.6 * t; if (t > 0.68) hw *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.68) / 0.32, 1.9))); return Math.max(hw, 0.004); }
  function casco(L, B, D, colCasco, colCub, N = 30) {   // proa lanzada, francobordo con línea de flotación roja
    const A = [], I = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, u = sstep(0.8, 1, t), x = -L / 2 + t * L, hw = manga(t, B), hb = hw * (t > 0.68 ? 0.62 : 0.94), yc = D * (1 + 0.34 * sstep(0.74, 1, t) + 0.1 * sstep(0.14, 0, t)), xb = x - u * L * 0.035;
      A.push([[x, yc, -hw], [x, yc, hw], [xb, 0.022 * B / 0.4, hb], [xb, 0.022 * B / 0.4, -hb]]); I.push([[xb, 0.022 * B / 0.4, -hb], [xb, 0.022 * B / 0.4, hb], [xb, -0.05, hb * 0.86], [xb, -0.05, -hb * 0.86]]);
    }
    return [...loft(A, [colCub, colCasco, null, colCasco]), ...loft(I, [null, 0x9E2B22, null, 0x9E2B22]), tapa(A[0], colCasco, true), tapa(I[0], 0x9E2B22, true)];
  }
  function castillo(P, x, D, s, B, acento) {   // superestructura con puente, alerones, chimenea, mástil y botes salvavidas
    let y = D; [[0.21, 0.06], [0.19, 0.055], [0.175, 0.055], [0.16, 0.055]].forEach(([w, h], i) => { const d = B * (0.88 - i * 0.03); P.push(caja(w * s, h * s, d, COL.blanco, x, y, 0)); vanos(P, w * s, h * s, d, x, y, 0, 1, 0.045 * s, COL.vidrio, 0.36, 0.5); P.push(caja((w + 0.03) * s, 0.006 * s, d + 0.02 * s, COL.techo, x, y + h * s, 0)); y += h * s; });
    P.push(caja(0.12 * s, 0.05 * s, B * 0.6, COL.blanco, x + 0.01 * s, y, 0), caja(0.125 * s, 0.024 * s, B * 0.61, 0x24384A, x + 0.012 * s, y + 0.016 * s, 0), caja(0.07 * s, 0.02 * s, B * 1.06, COL.blanco, x + 0.03 * s, y - 0.002, 0), caja(0.14 * s, 0.008 * s, B * 0.64, COL.techo, x, y + 0.05 * s, 0));
    P.push(barra([x, y + 0.05 * s, 0], [x, y + 0.16 * s, 0], 0.012 * s, COL.blanco), barra([x, y + 0.12 * s, -0.04 * s], [x, y + 0.12 * s, 0.04 * s], 0.008 * s, COL.blanco));
    const xf = x - 0.17 * s; P.push(caja(0.1 * s, 0.22 * s, 0.13 * s, COL.blanco, xf, D, 0), caja(0.102 * s, 0.06 * s, 0.132 * s, acento, xf, D + 0.13 * s, 0), caja(0.05 * s, 0.03 * s, 0.06 * s, COL.oscuro, xf, D + 0.22 * s, 0));
    for (const l of [-1, 1]) P.push(caja(0.09 * s, 0.026 * s, 0.03 * s, COL.naranja, x - 0.02 * s, D + 0.11 * s, l * B * 0.47));
  }
  function buqueLocal(tipo = 'cont', s = 1, acento = COL.rojo, estela) {
    const gr = tipo === 'granel', L = 2.0 * s, B = 0.36 * s, D = 0.15 * s, P = casco(L, B, D, gr ? 0x7A2F2A : 0x1D4468, gr ? 0x9A6A5C : 0x8A9196), xs = -L * 0.35;
    P.push(caja(L * 0.6, 0.01 * s, B * 1.006, COL.blanco, -L * 0.07, D * 0.82, 0)); castillo(P, xs, D, s, B, acento);
    const x0 = xs + 0.16 * s, x1 = L * 0.36;
    if (!gr) {
      const paso = 0.142 * s;
      for (let b = 0; x0 + (b + 1) * paso < x1; b++) {
        const xb = x0 + (b + 0.5) * paso, hw = manga((xb + paso / 2 + L / 2) / L, B) * 0.97, f = Math.max(2, Math.min(6, Math.floor(hw * 2 / (0.058 * s))));
        for (let i = 0; i < f; i++) { const n = 3 + Math.floor(hash(b * 7 + i, 31) * 2.4) - (xb > L * 0.22 ? 1 : 0); for (let k = 0; k < n; k++) P.push(caja(paso * 0.93, 0.046 * s, 0.054 * s, CONT[Math.floor(hash(b * 3 + k, i * 5 + k) * CONT.length)], xb, D + k * 0.047 * s, (i - (f - 1) / 2) * 0.058 * s)); }
        P.push(caja(0.008 * s, 0.16 * s, hw * 1.96, COL.grisOsc, xb + paso / 2, D, 0));
      }
    } else {
      const n = 5, paso = (x1 - x0) / n;
      for (let b = 0; b < n; b++) { const xb = x0 + paso * (b + 0.5); P.push(caja(paso * 0.72, 0.03 * s, B * 0.6, 0x6C7A70, xb, D, 0), caja(paso * 0.7, 0.008 * s, B * 0.29, 0x86938A, xb, D + 0.03 * s, -B * 0.15), caja(paso * 0.7, 0.008 * s, B * 0.29, 0x86938A, xb, D + 0.03 * s, B * 0.15)); if (b < n - 1) { const g = xb + paso / 2; P.push(cil(0.016 * s, 0.02 * s, 0.17 * s, COL.amarillo, g, D, 0, 8), barra([g, D + 0.15 * s, 0], [g + paso * 0.62, D + 0.22 * s, 0.03 * s], 0.015 * s, COL.amarillo), barra([g, D + 0.17 * s, 0], [g + paso * 0.6, D + 0.225 * s, 0.03 * s], 0.005 * s, COL.oscuro)); } }
    }
    P.push(barra([L * 0.45, D * 1.3, 0], [L * 0.45, D * 1.3 + 0.12 * s, 0], 0.012 * s, COL.blanco), caja(0.06 * s, 0.025 * s, 0.05 * s, COL.grisOsc, L * 0.42, D * 1.26, 0));
    if (estela) espuma(P, L, B);
    return P;
  }
  function espuma(P, L, B) {   // estela y bigote de proa
    const y = 0.004, T = (a, b, c) => { P.push({ g: malla([...a, ...c, ...b]), col: 0xF4FAFD, suelo: true }); };
    for (const l of [-1, 1]) { const o = l > 0 ? (a, b, c) => T(a, b, c) : (a, b, c) => T(a, c, b); o([L * 0.47, y, l * 0.01], [-L * 0.22, y, l * B * 0.82], [-L * 0.1, y, l * B * 0.5]); o([-L * 0.5, y, l * B * 0.42], [-L * 1.2, y, l * B * 1.0], [-L * 1.02, y, l * B * 0.62]); }
    T([-L * 0.5, y, -B * 0.34], [-L * 0.5, y, B * 0.34], [-L * 0.95, y, 0]);
  }
  function convoy(estela) {   // empujador fluvial con dos barcazas en línea
    const P = [];
    for (const [x, k] of [[0.62, 0], [-0.1, 1]]) {
      P.push(perfil([[-0.35, 0.09], [-0.33, -0.03], [0.28, -0.03], [0.35, 0.09]], 0.3, 0x3F5B4A, x, 0, 0), caja(0.7, 0.012, 0.31, 0x6C7A70, x, 0.085, 0));
      if (k) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) P.push(caja(0.145, 0.06, 0.12, CONT[(i * 3 + j * 2) % 9], x - 0.23 + i * 0.152, 0.097, -0.064 + j * 0.128)); else P.push(caja(0.6, 0.05, 0.25, 0x7D8A80, x, 0.095, 0), perfil([[-0.115, 0], [0.115, 0], [0, 0.07]], 0.54, 0xC9A25E, x, 0.145, 0, PI / 2));
    }
    P.push(...casco(0.52, 0.24, 0.1, 0x24506E, 0x9AA1A5, 14).map(p => parte(p.g, p.col, -0.72, 0, 0)), caja(0.26, 0.08, 0.17, COL.blanco, -0.74, 0.1, 0), caja(0.15, 0.075, 0.13, COL.blanco, -0.7, 0.18, 0), caja(0.155, 0.035, 0.135, 0x24384A, -0.698, 0.205, 0), caja(0.19, 0.012, 0.16, COL.rojo, -0.7, 0.255, 0), cil(0.015, 0.018, 0.12, COL.oscuro, -0.84, 0.18, 0.04, 8), cil(0.015, 0.018, 0.12, COL.oscuro, -0.84, 0.18, -0.04, 8));
    vanos(P, 0.26, 0.08, 0.17, -0.74, 0.1, 0, 1, 0.05); if (estela) pegar(P, (() => { const Q = []; espuma(Q, 1.5, 0.26); return Q; })(), -0.1, 0, 0);
    return P;
  }
  function remolcador(P, x, z, ry) { const Q = [...casco(0.42, 0.17, 0.08, 0x23282D, 0xA5563F, 14), caja(0.13, 0.07, 0.1, COL.blanco, 0.02, 0.085, 0), caja(0.1, 0.05, 0.08, COL.blanco, 0.03, 0.155, 0), caja(0.104, 0.024, 0.084, 0x24384A, 0.032, 0.172, 0), cil(0.018, 0.02, 0.1, COL.rojo, -0.07, 0.08, 0, 8)]; pegar(P, Q, x, 0, z, ry); }

  /* Aviones */
  function ala(p, g, s) { return new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a * s, b * s))), { depth: g * s, bevelEnabled: false }); }
  function avion(P, x, z, ry, s = 1, cola = COL.rojo, y = 0.04) {
    const Q = [], yc = 0.085 * s, W = 0xFBFBFA, f = [[0.001, -0.37], [0.012, -0.36], [0.028, -0.32], [0.042, -0.26], [0.05, -0.18], [0.052, 0], [0.052, 0.2], [0.047, 0.27], [0.036, 0.31], [0.02, 0.335], [0.001, 0.345]];
    Q.push(parte(new THREE.LatheGeometry(f.map(p => new THREE.Vector2(p[0] * s, p[1] * s)), 16).rotateZ(-PI / 2), W, 0, yc, 0));
    for (const l of [-1, 1]) {
      const e = l > 0 ? p => p : p => p.map(q => [q[0], -q[1]]);
      Q.push(parte(ala(e([[0.1, 0.04], [-0.12, 0.4], [-0.165, 0.4], [-0.085, 0.16], [-0.1, 0.04]]), 0.009, s).rotateX(PI / 2), 0xDDE1E4, 0, yc - 0.018 * s, 0, 0, -l * 0.06), caja(0.05 * s, 0.05 * s, 0.006 * s, cola, -0.145 * s, yc + 0.004 * s, l * 0.4 * s));
      Q.push(parte(new THREE.CylinderGeometry(0.027 * s, 0.02 * s, 0.12 * s, 12).rotateZ(-PI / 2), W, 0.07 * s, yc - 0.05 * s, l * 0.145 * s), parte(new THREE.CylinderGeometry(0.022 * s, 0.022 * s, 0.004 * s, 12).rotateZ(-PI / 2), COL.oscuro, 0.131 * s, yc - 0.05 * s, l * 0.145 * s));
      Q.push(parte(ala(e([[-0.26, 0.02], [-0.345, 0.15], [-0.375, 0.15], [-0.345, 0.02]]), 0.007, s).rotateX(PI / 2), 0xDDE1E4, 0, yc + 0.014 * s, 0), caja(0.42 * s, 0.01 * s, 0.002, COL.oscuro, 0.02 * s, yc + 0.008 * s, l * 0.0515 * s), caja(0.02 * s, 0.045 * s, 0.012 * s, COL.oscuro, -0.03 * s, 0, l * 0.06 * s));
    }
    Q.push(parte(ala([[-0.21, 0.035], [-0.335, 0.19], [-0.385, 0.19], [-0.36, 0.03]], 0.01, s), cola, 0, yc, -0.005 * s), caja(0.03 * s, 0.016 * s, 0.07 * s, COL.oscuro, 0.295 * s, yc + 0.014 * s, 0), caja(0.015 * s, 0.045 * s, 0.01 * s, COL.oscuro, 0.27 * s, 0, 0));
    pegar(P, Q, x, y, z, ry);
  }

  /* Trenes */
  function via(P, a, b, y) { P.push(caja(b - a, 0.012, 0.2, 0xA79D8C, (a + b) / 2, y, 0)); for (const l of [-1, 1]) P.push(caja(b - a, 0.014, 0.012, COL.grisOsc, (a + b) / 2, y + 0.018, l * 0.055)); const n = Math.round((b - a) / 0.09); for (let i = 0; i < n; i++) P.push(caja(0.03, 0.01, 0.17, 0x6E5B4A, a + (i + 0.5) * (b - a) / n, y + 0.011, 0)); }
  function bogie(P, x) { P.push(caja(0.13, 0.022, 0.12, COL.oscuro, x, 0.03, 0)); for (const e of [-0.04, 0.04]) P.push(parte(new THREE.CylinderGeometry(0.025, 0.025, 0.13, 10).rotateX(PI / 2), 0x23282D, x + e, 0.025, 0)); }
  function trenLocal(vagones = 4, c = 0xC3261F) {   // locomotora diésel y vagones tolva cargados, frente hacia +x
    const P = [], g = 0x4F5355;
    P.push(caja(0.5, 0.022, 0.16, COL.oscuro, 0.64, 0.05, 0), caja(0.3, 0.115, 0.115, g, 0.56, 0.072, 0), caja(0.302, 0.03, 0.117, c, 0.56, 0.115, 0));
    P.push(perfil([[-0.05, 0], [0.05, 0], [0.05, 0.1], [0.035, 0.145], [-0.05, 0.145]], 0.15, c, 0.755, 0.072, 0), caja(0.008, 0.045, 0.12, COL.vidrio, 0.8, 0.15, 0), caja(0.06, 0.04, 0.153, COL.vidrio, 0.75, 0.155, 0), perfil([[0, 0], [0.07, 0], [0.06, 0.07], [0, 0.085]], 0.11, c, 0.805, 0.072, 0), caja(0.006, 0.02, 0.08, COL.amarillo, 0.875, 0.09, 0), caja(0.012, 0.045, 0.15, COL.amarillo, 0.885, 0.035, 0));
    for (let k = 0; k < 3; k++) P.push(cil(0.032, 0.032, 0.012, COL.oscuro, 0.46 + k * 0.08, 0.187, 0, 10)); bogie(P, 0.47); bogie(P, 0.79);
    for (const l of [-1, 1]) P.push(barra([0.41, 0.12, l * 0.075], [0.7, 0.12, l * 0.075], 0.006, COL.blanco));
    for (let k = 0; k < vagones; k++) {
      const x = 0.2 - k * 0.4; P.push(caja(0.36, 0.018, 0.12, COL.oscuro, x, 0.05, 0), perfil([[-0.045, 0], [0.045, 0], [0.08, 0.06], [0.08, 0.14], [-0.08, 0.14], [-0.08, 0.06]], 0.34, k % 2 ? 0x8E9294 : 0x9FA6AA, x, 0.066, 0, PI / 2), perfil([[-0.07, 0], [0.07, 0], [0.02, 0.03], [-0.02, 0.03]], 0.31, 0x8A5A38, x, 0.206, 0, PI / 2));
      for (let i = 0; i < 5; i++) for (const l of [-1, 1]) P.push(caja(0.01, 0.08, 0.008, 0x6e6f6f, x - 0.15 + i * 0.075, 0.126, l * 0.083)); bogie(P, x - 0.11); bogie(P, x + 0.11);
    }
    return P;
  }

  /* Modelos de proyecto (los puertos marítimos, las carreteras y los tipos nuevos están en js/modelos-proyecto.js) */
  const C = {
    fluvial(c, o) {   // embarcadero de río: pontón flotante, puente de acceso, almacén y barcazas
      const P = []; P.push(campo(1.9, 4.2, 1.35, 0, 0.02, 0x5FA8C4), caja(1.9, 0.6, 4.2, 0x5FA8C4, 1.35, -0.6, 0)); P.push(caja(2.7, 0.6, 4.2, COL.zocalo, -0.95, -0.5, 0)); losa(P, 2.7, 0.12, 4.2, COL.cesped, -0.95, 0); P.push(campo(1.8, 2.7, -0.85, 0.1, 0.13, COL.hormigon), campo(0.34, 4.2, -2.0, 0, 0.128, COL.asfalto));
      for (let k = 0; k < 24; k++) P.push(roca(0.07 + hash(k, 2) * 0.05, k % 2 ? COL.roca : 0x9C9486, 0.43, 0.05, -2.05 + k * 0.178));
      losa(P, 0.42, 0.1, 1.9, COL.acero, 1.1, 0.1, 0.02); for (let k = 0; k < 8; k++) P.push(caja(0.03, 0.09, 0.09, COL.oscuro, 1.325, 0.03, -0.75 + k * 0.243)); P.push(cinta(tramo([0.3, 0.14, 0.1], [0.95, 0.14, 0.1], 10), 0.26, COL.losa, true)); for (const l of [-1, 1]) { P.push(barra([0.3, 0.25, 0.1 + l * 0.13], [0.95, 0.25, 0.1 + l * 0.13], 0.02, c)); for (let k = 0; k < 6; k++) P.push(barra([0.3 + k * 0.13, 0.14, 0.1 + l * 0.13], [0.3 + (k + (k % 2 ? 0 : 1)) * 0.13, 0.25, 0.1 + l * 0.13], 0.014, c)); }
      P.push(cil(0.09, 0.12, 0.14, COL.grisOsc, 1.05, 0.12, -0.55, 12), caja(0.16, 0.14, 0.14, c, 1.05, 0.26, -0.55), barra([1.05, 0.34, -0.55], [1.75, 0.82, -0.4], 0.045, c), barra([1.75, 0.82, -0.4], [1.75, 0.4, -0.4], 0.008, COL.oscuro), caja(0.12, 0.08, 0.28, CONT[0], 1.75, 0.32, -0.4));
      pegar(P, convoy(), 1.62, 0.06, 0.25, PI / 2); nave(P, 1.1, 0.34, 0.66, -0.95, 0.13, -0.75, c, 4); if (!o.patio || o.patio > 2) contenedores(P, -1.4, 0.35, o.patio || 4, 4, 0.13, 0.31, 0.13, 3, o.s || 0); else for (let k = 0; k < 6; k++) P.push(caja(0.2, 0.09 + (k % 3) * 0.05, 0.2, k % 2 ? 0xC9A25E : 0x8A6A4A, -1.45 + (k % 3) * 0.3, 0.13, 0.35 + Math.floor(k / 3) * 0.3));
      if (o.doble) { losa(P, 0.4, 0.1, 0.9, COL.acero, 1.1, -1.5, 0.02); P.push(cinta(tramo([0.3, 0.14, -1.5], [0.95, 0.14, -1.5], 10), 0.22, COL.losa, true), cil(0.08, 0.1, 0.12, COL.grisOsc, 1.05, 0.12, -1.75, 12), caja(0.14, 0.13, 0.13, c, 1.05, 0.24, -1.75), barra([1.05, 0.3, -1.75], [1.65, 0.75, -1.6], 0.04, c)); tanque(P, -1.45, -1.62, 0.2, 0.3, c, 0.13); tanque(P, -0.9, -1.62, 0.2, 0.3, c, 0.13); }
      if (o.pasajeros) { P.push(caja(0.8, 0.03, 0.42, c, -0.15, 0.45, 0.75)); for (const a of [-0.35, 0.35]) for (const b of [-0.16, 0.16]) P.push(barra([-0.15 + a, 0.13, 0.75 + b], [-0.15 + a, 0.45, 0.75 + b], 0.025, COL.gris)); for (const z of [-1.55, 1.75]) pegar(P, [perfil([[-0.34, 0.08], [-0.31, 0], [0.27, 0], [0.37, 0.09]], 0.17, COL.blanco, 0, 0, 0), caja(0.45, 0.09, 0.15, COL.blanco, -0.06, 0.08, 0), caja(0.4, 0.035, 0.155, 0x35586E, -0.06, 0.11, 0), caja(0.5, 0.015, 0.18, c, -0.06, 0.17, 0)], 1.55, 0.03, z, PI / 2); }
      edificio(P, 0.4, 0.26, 0.34, -0.3, 0.13, 1.1, 2, c);
      camionChico(P, -2.0, 0.13, 0.9, PI / 2, CONT[3]); camionChico(P, -0.1, 0.13, -0.1, 0, CONT[1]); autos(P, -1.4, 1.15, 5, 1, 0.13);
      for (let k = 0; k < 26; k++) arbol(P, k % 2 ? -2.23 : lerp(-1.7, 0.2, hash(k, 1)), k % 2 ? -2 + k * 0.155 : (k % 4 ? 1.75 : -1.75) + hash(k, 5) * 0.25, 0.12, 0.1); return P;
    },
    logistica(c) {   // puerto seco: naves con muelles de carga, patio de contenedores con grúa y desvío ferroviario
      const P = [], y = 0.04; base(P, 5.6, 4.0, COL.hormigon); P.push(campo(5.4, 0.42, 0, 0.3, y + 0.006, COL.asfalto)); for (let k = 0; k < 16; k++) marca(P, 0.16, 0.016, COL.blanco, -2.5 + k * 0.33, y + 0.014, 0.3);
      for (const x of [-1.72, 0.06]) { nave(P, 1.6, 0.42, 0.95, x, y, -0.85, c, 7); for (let k = 0; k < 4; k++) camionChico(P, x - 0.6 + k * 0.4, y, -0.17, -PI / 2, CONT[(k * 2 + (x > 0 ? 1 : 0)) % 9]); }
      edificio(P, 0.8, 0.62, 0.42, 1.85, y, -1.1, 5, c); autos(P, 1.45, -0.6, 8, 2, y); arboleda(P, -2.65, -1.75, 2.65, -1.75, 20, y);
      contenedores(P, -2.4, 0.78, 9, 5, y, 0.31, 0.13, 4, 4); gruaPatio(P, -1.5, 1.04, 0.86, c, y, 0.7); gruaPatio(P, -0.2, 1.04, 0.86, c, y, 0.7); contenedores(P, 0.95, 0.78, 5, 5, y, 0.31, 0.13, 3, 9);
      const T = []; via(T, -2.75, 2.75, 0); T.push(...trenLocal(5).map(p => parte(p.g, p.col, 0.7, 0.034, 0))); pegar(P, T, 0, y, 1.72); camionChico(P, -1.2, y, 0.38, 0, CONT[1]); camionChico(P, 1.3, y, 0.22, PI, CONT[2]);
      for (const x of [2.45, 2.45]) P.push(caja(0.5, 0.045, 0.62, c, x, y + 0.34, 0.3)); for (const [a, b] of [[-0.2, -0.27], [0.2, -0.27], [-0.2, 0.27], [0.2, 0.27]]) P.push(barra([2.45 + a, y, 0.3 + b], [2.45 + a, y + 0.34, 0.3 + b], 0.03, COL.gris)); for (const x of [-2.6, -0.85, 0.95]) poste(P, x, 0.02, 0.55); return P;
    },
    aeropuerto(c, o) {   // pista, calles de rodaje, terminal con techo curvo y mangas, torre, hangar y estacionamiento
      const P = [], y = 0.04; const nm = o.mangas || 4, L = 3.2 * (o.largo || 1); base(P, 7.0, 4.2, COL.cesped, 0, 0.35);
      if (o.amb === 'sierra') { base(P, 7.0, 1.1, COL.cesped, 0, -2.29); for (let k = 0; k < 9; k++) if (!o.volcan || Math.abs(k - 5.5) > 1.6) P.push(cil(0.02, 0.5 + hash(k, 3) * 0.15, 0.35 + hash(k, 5) * 0.45, k % 2 ? amb().roca : amb().suelo2, -3.0 + k * 0.75, 0.04, -2.3, 6)); if (o.volcan) P.push(cil(0.2, 1.0, 1.0, 0x9A8A78, 1.1, 0.04, -2.5, 18), cil(0.07, 0.36, 0.42, 0xF2F4F5, 1.1, 0.85, -2.5, 18)); }
      if (o.amb === 'selva') { base(P, 7.0, 0.9, COL.cesped, 0, -2.19); for (let k = 0; k < 60; k++) arbol(P, -3.35 + hash(k, 21) * 6.7, -2.55 + hash(k, 23) * 0.75, 0.04, 0.12); }
      if (o.amb === 'costa') { P.push(caja(7.0, 0.6, 0.9, 0x3B7F9E, 0, -0.6, -2.2), campo(7.0, 0.9, 0, -2.2, 0.004, 0x4795B8), campo(7.0, 0.16, 0, -1.84, 0.02, 0xE9DDBE)); for (let k = 0; k < 7; k++) marca(P, 0.35, 0.012, 0xCFE8F1, -3 + k * 0.95, 0.012, -2.05 - hash(k, 2) * 0.45); }
      P.push(campo(6.7, 0.52, 0, -1.2, y + 0.006, 0x575C61)); for (const l of [-1, 1]) marca(P, 6.6, 0.016, COL.blanco, 0, y + 0.014, -1.2 + l * 0.23);
      for (let k = 0; k < 17; k++) marca(P, 0.2, 0.024, COL.blanco, -2.56 + k * 0.32, y + 0.014, -1.2); for (const l of [-1, 1]) { for (let k = 0; k < 6; k++) marca(P, 0.24, 0.026, COL.blanco, l * 3.12, y + 0.014, -1.37 + k * 0.068); for (const e of [-0.1, 0.1]) marca(P, 0.2, 0.05, COL.blanco, l * 2.5, y + 0.0145, -1.2 + e); }
      P.push(campo(5.6, 0.2, 0, -0.55, y + 0.006, COL.asfalto)); marca(P, 5.4, 0.012, COL.amarillo, 0, y + 0.014, -0.55); for (const x of [-2.7, -0.9, 0.9, 2.7]) P.push(campo(0.22, 0.5, x, -0.8, y + 0.005, COL.asfalto)); P.push(campo(4.6, 1.0, 0, 0.02, y + 0.008, COL.hormigon));
      // terminal: cuerpo de vidrio y cubierta en arco
      P.push(caja(L, 0.3, 0.5, 0x5C8AA6, 0, y, 0.92), caja(L + 0.1, 0.03, 0.62, COL.blanco, 0, y + 0.13, 0.92)); for (let k = 0; k <= 20; k++) for (const l of [-1, 1]) P.push(caja(0.018, 0.3, 0.012, COL.blanco, -L / 2 + k * L / 20, y, 0.92 + l * 0.253));
      const arco = []; for (let k = 0; k <= 14; k++) { const a = PI - k / 14 * PI; arco.push([Math.cos(a) * 0.4, 0.1 + Math.sin(a) * 0.17]); } for (let k = 14; k >= 0; k--) { const a = PI - k / 14 * PI; arco.push([Math.cos(a) * 0.36, 0.08 + Math.sin(a) * 0.15]); } P.push(perfil(arco, L + 0.3, COL.blanco, 0, y + 0.22, 0.92, PI / 2)); for (let k = 0; k < 6; k++) P.push(caja(0.34, 0.02, 0.2, c, (-1.4 + k * 0.56) * L / 3.2, y + 0.475, 0.92));
      for (let k = 0; k < nm; k++) { const x = (k - (nm - 1) / 2) * 1.0; P.push(barra([x + 0.24, y + 0.16, 0.66], [x + 0.24, y + 0.16, 0.22], 0.07, COL.blanco), barra([x + 0.24, y + 0.16, 0.22], [x + 0.09, y + 0.15, 0.12], 0.065, COL.gris), barra([x + 0.24, y, 0.3], [x + 0.24, y + 0.14, 0.3], 0.03, COL.grisOsc)); if (k !== 1 || nm < 4) avion(P, x, 0.05, -PI / 2, 1.12, [c, 0x0070B7, COL.rojo, COL.rojo][k]); }
      avion(P, -2.6, -1.2, 0, 1.15, COL.rojo); if (nm > 1) avion(P, 1.6, -0.55, PI, 1.0, 0x1F5E8C);
      P.push(cil(0.06, 0.1, 0.98, COL.blanco, 2.35, y, 0.95, 14), cil(0.16, 0.09, 0.09, COL.blanco, 2.35, y + 0.98, 0.95, 14), cil(0.17, 0.14, 0.12, 0x35586E, 2.35, y + 1.07, 0.95, 14), cil(0.18, 0.18, 0.03, c, 2.35, y + 1.19, 0.95, 14), barra([2.35, y + 1.2, 0.95], [2.35, y + 1.42, 0.95], 0.014, COL.gris), caja(0.42, 0.14, 0.34, COL.blanco, 2.35, y, 1.0));
      nave(P, 0.95, 0.34, 0.7, -2.75, y, 0.75, c, 2); P.push(campo(4.4, 0.24, 0, 1.42, y + 0.006, COL.asfalto), campo(2.9, 0.62, 0.2, 1.95, y + 0.006, COL.asfalto)); autos(P, -1.1, 1.8, 22, 2, y + 0.008, 0.12, 0.3); auto(P, -1.6, y + 0.01, 1.38, 0, COL.amarillo); auto(P, 0.7, y + 0.01, 1.46, PI, COL.blanco);
      for (let k = 0; k < 14; k++) arbol(P, k < 7 ? -3.2 + k * 0.3 : 1.9 + (k - 7) * 0.22, 2.2 + hash(k, 1) * 0.15, y); return P;
    },
    peaje(c, o) {   // autopista de doble calzada con plaza de peaje y paso a desnivel
      const P = [], y = 0.04, yp = 0.4; base(P, 4.6, 5.2, COL.cesped); for (const l of [-1, 1]) { P.push(cinta(tramo([l * 0.36, y + 0.006, -2.6], [l * 0.36, y + 0.006, 2.6], 70), 0.54, COL.asfalto)); marca(P, 0.014, 5.2, COL.blanco, l * 0.6, y + 0.014, 0); marca(P, 0.014, 5.2, COL.amarillo, l * 0.12, y + 0.014, 0); for (let k = 0; k < 17; k++) marca(P, 0.016, 0.15, COL.blanco, l * 0.36, y + 0.014, -2.45 + k * 0.306); }
      P.push(campo(2.0, 1.15, 0, 1.15, y + 0.01, 0x7A7F83)); P.push(caja(0.09, 0.05, 2.7, COL.hormigon, 0, y, -1.15)); for (let k = 0; k < 7; k++) arbol(P, 0, -2.5 + k * 0.19, y + 0.03, 0.05);
      for (let k = 0; k < 7; k++) { const x = -0.84 + k * 0.28; P.push(caja(0.07, 0.03, 0.72, COL.hormigon, x, y + 0.01, 1.15), caja(0.075, 0.15, 0.16, COL.blanco, x, y + 0.03, 1.15), caja(0.079, 0.06, 0.12, COL.vidrio, x, y + 0.1, 1.15), caja(0.07, 0.05, 0.03, COL.amarillo, x, y + 0.03, 0.8)); if (k < 6) P.push(caja(0.2, 0.012, 0.012, k % 2 ? COL.rojo : COL.blanco, x + 0.14, y + 0.1, 1.02)); P.push(barra([x, y, 1.15], [x, y + 0.42, 1.15], 0.025, COL.grisOsc)); }
      const m = []; for (let k = 0; k <= 12; k++) m.push([-1.12 + k * 2.24 / 12, 0.09 * Math.sin(k / 12 * PI)]); for (let k = 12; k >= 0; k--) m.push([-1.12 + k * 2.24 / 12, 0.09 * Math.sin(k / 12 * PI) - 0.035]); P.push(perfil(m, 0.62, COL.blanco, 0, y + 0.44, 1.15), perfil(m.map(p => [p[0], p[1] + 0.002]), 0.05, c, 0, y + 0.442, 0.83), perfil(m.map(p => [p[0], p[1] + 0.002]), 0.05, c, 0, y + 0.442, 1.47));
      // paso a desnivel: rampas de tierra, tablero, barandas y pilares
      const h = x => yp * sstep(2.3, 0.95, Math.abs(x)), pp = []; for (let k = 0; k <= 60; k++) { const x = -2.3 + k * 4.6 / 60; pp.push([x, y + 0.012 + h(x), -1.15]); } P.push(cinta(pp, 0.5, COL.asfalto, true)); for (let k = 0; k < 15; k++) { const x = -2.1 + k * 0.3; P.push(parte(new THREE.PlaneGeometry(0.15, 0.016).rotateX(-PI / 2), COL.blanco, x, y + 0.022 + h(x), -1.15, 0, 0, Math.atan2(h(x + 0.05) - h(x - 0.05), 0.1))); }
      for (const l of [-1, 1]) { const t = []; for (let k = 0; k <= 16; k++) { const x = 0.86 + k * 1.44 / 16; t.push([l * x, h(x)]); } t.push([l * 2.3, 0], [l * 0.86, 0]); P.push(perfil(l > 0 ? t.reverse() : t, 0.5, COL.losa, 0, y, -1.15)); for (let k = 0; k < 30; k++) { const a = pp[k * 2], b = pp[k * 2 + 2]; P.push(barra([a[0], a[1] + 0.05, -1.15 + l * 0.25], [b[0], b[1] + 0.05, -1.15 + l * 0.25], 0.03, COL.blanco)); } for (const x of [0, l * 0.74]) P.push(caja(0.09, yp - 0.03, 0.36, COL.hormigon, x, y, -1.15)); }
      P.push(caja(1.76, 0.05, 0.52, COL.hormigon, 0, y + yp - 0.045, -1.15), caja(1.76, 0.03, 0.012, c, 0, y + yp - 0.035, -0.885), caja(1.76, 0.03, 0.012, c, 0, y + yp - 0.035, -1.415));
      // ramas de enlace
      for (const [sx, sz] of [[1, 1], [-1, -1]]) { const r = []; for (let k = 0; k <= 34; k++) { const t = k / 34, a = lerp(-PI / 2, PI, t); r.push([sx * (1.28 + Math.cos(a) * 0.76), y + 0.008 + (1 - sstep(0, 0.85, t)) * h(1.28) * 0.98, -1.15 + sz * (0.72 + Math.sin(a) * 0.52)]); } P.push(cinta(r, 0.2, COL.asfalto, true)); }
      camionChico(P, 0.48, y + 0.012, -2.1, PI / 2, CONT[1]); camionChico(P, -0.5, y + 0.012, 0.2, -PI / 2, CONT[0]); camionChico(P, 0.5, y + 0.012, 2.15, PI / 2, CONT[3]); auto(P, 0.24, y + 0.012, -0.4, PI / 2, COL.rojo); auto(P, -0.24, y + 0.012, -2.2, -PI / 2, COL.blanco); auto(P, -0.24, y + 0.012, 2.2, -PI / 2, 0x3A6A94); auto(P, 0.28, y + 0.012, 1.7, PI / 2, COL.blanco); auto(P, 0.35, y + yp + 0.014, -1.05, 0, COL.amarillo); camionChico(P, -0.35, y + yp + 0.014, -1.26, PI, CONT[7]);
      P.push(barra([-0.72, y, 0.25], [-0.72, y + 0.44, 0.25], 0.03, COL.gris), barra([0.72, y, 0.25], [0.72, y + 0.44, 0.25], 0.03, COL.gris), barra([-0.72, y + 0.44, 0.25], [0.72, y + 0.44, 0.25], 0.03, COL.gris), caja(0.42, 0.14, 0.02, 0x1E7A4C, 0.36, y + 0.4, 0.27), caja(0.42, 0.14, 0.02, 0x1E7A4C, -0.36, y + 0.4, 0.27));
      if (o.peatonal) { const z = -2.35; P.push(caja(2.3, 0.045, 0.17, COL.hormigon, 0, y + 0.44, z)); for (const l of [-1, 1]) { P.push(caja(2.3, 0.09, 0.014, c, 0, y + 0.485, z + l * 0.085), caja(0.08, 0.44, 0.1, COL.hormigon, l * 0.95, y, z), barra([l * 1.15, y + 0.46, z], [l * 1.85, y, z], 0.1, COL.gris)); } P.push(caja(0.06, 0.44, 0.1, COL.hormigon, 0, y, z)); }
      edificio(P, 0.42, 0.24, 0.6, 1.5, y, 1.35, 2, c); autos(P, 1.32, 1.95, 4, 1, y); for (let k = 0; k < 26; k++) { const l = k % 2 ? 1 : -1, z = -2.4 + (k >> 1) * 0.4, x = l * (1.95 + hash(k, 3) * 0.2); if (Math.abs(z + 1.15) > 0.42 && !(l > 0 && z > -1 && z < 0.2)) arbol(P, x, z, y, 0.09); } return P;
    },
    termica(c) {   // ciclo combinado: sala de turbinas, dos calderas con chimenea, aerocondensador, tanques y patio eléctrico
      const P = [], y = 0.04; base(P, 4.6, 3.4, COL.hormigon); P.push(campo(4.4, 0.26, 0, 0.42, y + 0.006, COL.asfalto)); nave(P, 1.5, 0.55, 0.8, -1.2, y, -0.85, c, 3);
      for (const z of [-1.1, -0.45]) { P.push(caja(0.62, 0.5, 0.34, COL.acero, 0.05, y, z), caja(0.4, 0.68, 0.32, COL.gris, 0.52, y, z)); vanos(P, 0.4, 0.68, 0.32, 0.52, y, z, 4, 0.08, COL.acero, 0.7, 0.75); P.push(cil(0.075, 0.09, 1.75, COL.blanco, 0.86, y, z, 16)); for (const f of [0.72, 0.84, 0.96]) P.push(cil(0.082, 0.084, 0.1, COL.rojo, 0.86, y + 1.75 * f - 0.04, z, 16)); P.push(parte(new THREE.TorusGeometry(0.1, 0.012, 6, 18).rotateX(PI / 2), COL.grisOsc, 0.86, y + 0.95, z)); tuberia(P, [[-0.44, y + 0.42, z], [-0.25, y + 0.42, z]], 0.05, c); }
      for (let i = 0; i < 4; i++) { P.push(perfil([[-0.15, 0], [0.15, 0], [0, 0.22]], 1.05, i % 2 ? 0xBFC5C9 : 0xAEB6BB, 1.4 + i * 0.24, y + 0.42, -0.8, 0)); for (const z of [-1.28, -0.8, -0.32]) P.push(barra([1.4 + i * 0.24, y, z], [1.4 + i * 0.24, y + 0.42, z], 0.03, COL.grisOsc)); } P.push(caja(1.02, 0.04, 1.1, COL.grisOsc, 1.76, y + 0.39, -0.8));
      tanque(P, -1.85, 1.08, 0.26, 0.36, c); tanque(P, -1.2, 1.08, 0.26, 0.36, c); tuberia(P, [[-1.85, y + 0.12, 0.8], [-1.85, y + 0.12, 0.68], [0.05, y + 0.12, 0.68], [0.05, y + 0.3, 0.68], [0.05, y + 0.3, -0.24]], 0.025, COL.amarillo, 8);
      patioElectrico(P, 0.35, 1.18, y, c, 3); const A = torre(P, 1.75, 1.15, 1.6, y); P.push(...[]); edificio(P, 0.5, 0.3, 0.36, -0.55, y, 1.25, 2, c); camionChico(P, -0.7, y, 0.42, 0, CONT[4]); arboleda(P, -2.15, 1.58, 2.15, 1.58, 16, y); cerco(P, 4.5, 3.3, 0, 0); return P;
    },
    solar(c) {   // filas de paneles con seguidor, inversores y subestación
      const P = []; base(P, 5.6, 3.8, 0xDCCBA8); for (const x of [-0.95, 0.95]) P.push(campo(0.16, 3.6, x, 0, 0.046, 0xC9B892));
      for (let b = 0; b < 3; b++) for (let j = 0; j < 9; j++) {
        if (b === 2 && j > 6) continue; const x = -1.88 + b * 1.88, z = -1.62 + j * 0.39, w = 1.62, rx = 0.42;
        P.push(caja(w, 0.014, 0.27, 0xC8CED2, x, 0.2, z, 0, rx), caja(w - 0.02, 0.004, 0.25, COL.panel, x, 0.2145, z, 0, rx)); for (let k = 1; k < 9; k++) P.push(caja(0.007, 0.003, 0.25, 0x6E93B8, x - w / 2 + k * w / 9, 0.219, z, 0, rx)); P.push(caja(w - 0.02, 0.003, 0.006, 0x6E93B8, x, 0.219, z, 0, rx)); for (const e of [-0.6, 0, 0.6]) P.push(caja(0.022, 0.17, 0.022, COL.gris, x + e, 0.04, z));
      }
      for (const [x, z] of [[-0.95, -0.8], [-0.95, 0.7], [0.95, -0.8]]) P.push(caja(0.12, 0.13, 0.3, COL.blanco, x, 0.05, z), caja(0.124, 0.03, 0.304, COL.amarillo, x, 0.13, z)); patioElectrico(P, 2.0, 1.45, 0.04, c || COL.amarillo, 2); cerco(P, 5.45, 3.65, 0, 0); return P;
    },
    transmision(c) {   // subestación con línea de alta tensión que sale por ambos lados
      const P = [], y = 0.04; base(P, 2.5, 2.2, 0xC9C3B6); P.push(campo(0.26, 2.1, 1.08, 0, y + 0.006, COL.asfalto)); patioElectrico(P, -0.1, -0.42, y, c, 4); patioElectrico(P, -0.3, 0.45, y, c, 3); edificio(P, 0.44, 0.26, 0.34, 0.62, y, 0.6, 1, c); cerco(P, 2.4, 2.1, 0, 0); camionChico(P, 1.08, y, 0.35, PI / 2, COL.amarillo);
      const A = torre(P, -2.9, 0, 1.9), B = torre(P, -1.55, 0, 1.9), D = torre(P, 1.75, 0, 1.9), E = torre(P, 3.1, 0, 1.9); cables(P, A, B); cables(P, B, D, 0.3); cables(P, D, E); for (const x of [-2.9, -1.55, 1.75, 3.1]) P.push(caja(0.46, 0.03, 0.46, COL.losa, x, -0.012, 0)); return P;
    },
    ducto(c) {   // estación de gas: ductos con válvulas, tanques esféricos, compresores y antorcha
      const P = [], y = 0.04; base(P, 4.8, 3.0, COL.hormigon); for (const z of [-1.0, -0.72]) { tuberia(P, [[-2.9, y + 0.2, z], [2.9, y + 0.2, z]], 0.075, c, 14); for (let k = 0; k < 9; k++) P.push(caja(0.05, 0.13, 0.2, COL.losa, -2.4 + k * 0.6, y, z), parte(new THREE.TorusGeometry(0.08, 0.014, 6, 14).rotateY(PI / 2), COL.gris, -2.1 + k * 0.6, y + 0.2, z)); for (const x of [-1.1, 0.9]) P.push(cil(0.05, 0.05, 0.12, COL.grisOsc, x, y + 0.24, z, 10), parte(new THREE.TorusGeometry(0.075, 0.012, 6, 16).rotateX(PI / 2), COL.rojo, x, y + 0.38, z)); }
      for (const x of [-1.75, -0.85]) { P.push(parte(new THREE.SphereGeometry(0.36, 24, 16), COL.blanco, x, y + 0.52, 0.55), parte(new THREE.TorusGeometry(0.362, 0.012, 6, 28).rotateX(PI / 2), c, x, y + 0.52, 0.55)); for (let k = 0; k < 8; k++) { const a = k * PI / 4; P.push(barra([x + Math.cos(a) * 0.33, y, 0.55 + Math.sin(a) * 0.33], [x + Math.cos(a) * 0.34, y + 0.5, 0.55 + Math.sin(a) * 0.34], 0.026, COL.gris)); } tuberia(P, [[x, y + 0.18, 0.55], [x, y + 0.12, 0.0], [x, y + 0.2, -0.72]], 0.03, c, 8); }
      nave(P, 1.15, 0.36, 0.6, 0.45, y, 0.45, c, 3); for (let k = 0; k < 3; k++) { P.push(caja(0.24, 0.2, 0.42, COL.acero, 0.1 + k * 0.36, y, -0.2), cil(0.08, 0.08, 0.05, COL.oscuro, 0.1 + k * 0.36, y + 0.2, -0.2, 12)); tuberia(P, [[0.1 + k * 0.36, y + 0.1, -0.38], [0.1 + k * 0.36, y + 0.2, -0.68]], 0.025, c, 8); }
      edificio(P, 0.44, 0.26, 0.4, 1.75, y, 0.7, 1, c); P.push(barra([2.05, y, -0.1], [2.05, y + 1.3, -0.1], 0.04, COL.gris, 8), torno([[0.001, 0.2], [0.035, 0.1], [0.045, 0.04], [0.02, 0]].reverse(), COL.naranja, 2.05, y + 1.3, -0.1, 10)); for (const a of [0, 2.1, 4.2]) P.push(barra([2.05, y + 1.0, -0.1], [2.05 + Math.cos(a) * 0.3, y, -0.1 + Math.sin(a) * 0.3], 0.008, COL.grisOsc)); arboleda(P, -2.2, 1.35, 2.2, 1.35, 15, y); cerco(P, 4.7, 2.9, 0, 0); return P;
    },
    agua(c, o) {   // planta de tratamiento: sedimentadores circulares, tanques de aireación, digestores y edificio
      const P = [], y = 0.04, A = 0x4C9DBD; base(P, 4.4, 3.4, COL.cesped); P.push(campo(4.2, 0.24, 0, 0.3, y + 0.006, COL.losa), campo(0.24, 1.5, 0.45, -0.75, y + 0.005, COL.losa));
      for (const [x, z, r] of o.sed === 3 ? [[-1.75, -1.05, 0.35], [-0.98, -0.72, 0.35], [-0.2, -1.05, 0.35]] : [[-1.5, -0.85, 0.46], [-0.4, -0.85, 0.46]]) { P.push(cil(r, r, 0.12, COL.blanco, x, y, z, 32), parte(new THREE.CircleGeometry(r - 0.04, 32).rotateX(-PI / 2), A, x, y + 0.124, z), parte(new THREE.RingGeometry(r - 0.11, r - 0.085, 32).rotateX(-PI / 2), 0xBFE0EC, x, y + 0.128, z), cil(0.05, 0.05, 0.1, COL.gris, x, y + 0.11, z, 12)); const a = x * 2; P.push(barra([x - Math.cos(a) * r, y + 0.19, z - Math.sin(a) * r], [x + Math.cos(a) * r, y + 0.19, z + Math.sin(a) * r], 0.04, COL.acero), barra([x - Math.cos(a) * r, y + 0.24, z - Math.sin(a) * r], [x + Math.cos(a) * r, y + 0.24, z + Math.sin(a) * r], 0.01, COL.grisOsc)); }
      P.push(caja(1.2, 0.13, 1.36, COL.blanco, 1.35, y, -0.88)); for (let k = 0; k < 4; k++) { const z = -1.36 + k * 0.32; P.push(caja(1.1, 0.004, 0.26, k % 2 ? 0x6FB7CE : A, 1.35, y + 0.13, z)); for (let i = 0; i < 7; i++) P.push(cil(0.028 + hash(i, k) * 0.02, 0.02, 0.006, 0xD8EEF5, 0.9 + i * 0.15, y + 0.133, z + (hash(k, i) - 0.5) * 0.1, 8)); } P.push(caja(1.2, 0.02, 0.05, COL.grisOsc, 1.35, y + 0.15, -0.88));
      for (const x of [-1.6, -1.05]) P.push(torno([[0.12, 0], [0.14, 0.06], [0.22, 0.24], [0.23, 0.42], [0.17, 0.6], [0.07, 0.74], [0.001, 0.78]], COL.blanco, x, y, 1.0, 24), cil(0.06, 0.06, 0.06, c, x, y + 0.75, 1.0, 12)); P.push(barra([-1.6, y + 0.8, 1.0], [-1.05, y + 0.8, 1.0], 0.035, c));
      edificio(P, 1.0, 0.36, 0.46, 0.1, y, 0.95, 2, c); tanque(P, 1.25, 1.0, 0.26, 0.4, c); tuberia(P, [[-1.5, y + 0.06, -0.4], [-1.5, y + 0.06, 0.1], [1.25, y + 0.06, 0.1], [1.25, y + 0.06, 0.76]], 0.03, c, 8); auto(P, -0.3, y + 0.01, 0.34, 0, COL.blanco); autos(P, -0.35, 1.4, 6, 1, y);
      arboleda(P, -2.05, -1.55, 2.05, -1.55, 15, y); for (let k = 0; k < 7; k++) { arbol(P, -2.05, -1.2 + k * 0.42, y); arbol(P, 1.9 + hash(k, 2) * 0.15, 0.6 + k * 0.13, y); } return P;
    },
    desaladora(c, o) {   // toma submarina, naves de ósmosis inversa, tanques y descarga al mar
      const P = [], y = 0.08; P.push(caja(3.6, 0.6, 3.2, COL.zocalo, -1.8, -0.6, 0)); losa(P, 3.6, y, 3.2, COL.hormigon, -1.8, 0); P.push(campo(0.26, 3.0, -2.0, 0, y + 0.006, COL.asfalto)); nave(P, 1.35, 0.42, 0.82, -1.05, y, -0.95, c, 4); nave(P, 1.0, 0.36, 0.7, -2.85, y, -1.0, c, 3);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) P.push(parte(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10).rotateZ(PI / 2), j % 2 ? COL.blanco : 0xBFD9E6, -0.75, y + 0.07 + j * 0.085, -0.22 + k * 0.1)); for (const x of [-1.08, -0.75, -0.42]) for (const z of [-0.28, 0.14]) P.push(barra([x, y, z], [x, y + 0.4, z], 0.02, c));
      for (let k = 0; k < 3; k++) P.push(caja(0.4, 0.08, 0.55, COL.blanco, -1.52 + k * 0.46, y, 0.62), caja(0.34, 0.004, 0.49, k % 2 ? 0x6FB7CE : 0x4C9DBD, -1.52 + k * 0.46, y + 0.08, 0.62)); for (let k = 0; k < (o.tq || 2); k++) tanque(P, -2.95, o.tq === 1 ? 0.6 : o.tq === 3 ? 0.0 + k * 0.62 : 0.2 + k * 0.85, o.tq === 1 ? 0.45 : o.tq === 3 ? 0.27 : 0.33, 0.42, c, y); if (o.tq === 3) nave(P, 1.35, 0.42, 0.42, -1.05, y, -1.4 + 0.02, c, 4); edificio(P, 0.5, 0.32, 0.34, -1.35, y, 1.2, 2, c);
      for (const [z, l, col] of [[-0.35, 1.9, c], [-0.2, 1.9, c], [1.1, 1.2, 0x3E8E7E]]) { tuberia(P, [[-0.6, y + 0.07, z], [0.15, y + 0.07, z], [0.55, 0.02, z], [l, 0.02, z]], 0.045, col, 10); for (let k = 0; k < 4; k++) P.push(caja(0.08, 0.06, 0.13, COL.losa, 0.6 + k * (l - 0.6) / 4, -0.02, z)); }
      P.push(cil(0.14, 0.17, 0.12, COL.blanco, 1.95, 0, -0.275, 16), cil(0.05, 0.17, 0.08, c, 1.95, 0.12, -0.275, 16)); for (let k = 0; k < 24; k++) if (Math.abs(-1.5 + k * 0.13 + 0.27) > 0.2 && Math.abs(-1.5 + k * 0.13 - 1.1) > 0.12) P.push(roca(0.08 + hash(k, 1) * 0.05, k % 2 ? COL.roca : 0x9C9486, 0.05 + hash(k, 4) * 0.08, 0, -1.5 + k * 0.13)); camionChico(P, -2.0, y, 0.6, PI / 2, CONT[4]); arboleda(P, -3.5, 1.45, -0.3, 1.45, 11, y); return P;
    },
    embalse(c) {   // presa entre cerros, embalse, aliviadero, canal y campos de cultivo
      const P = [], W = 5.8, Dp = 3.8, cer = (x, z) => { const l = sstep(0.55, 1.75, Math.abs(z)), k = sstep(1.3, -0.3, x) * (0.82 + 0.3 * hash(Math.round(x * 5), Math.round(z * 5))); return 0.03 + 1.0 * l * k; };
      P.push(caja(W, 0.6, Dp, COL.zocalo, 0, -0.6, 0)); const t = campo(W, Dp, 0, 0, cer, 0xB9AE8A, 0.1); P.push(t); const y = 0.04;
      P.push(caja(2.8, 0.36, 3.3, 0xA79A7C, -1.495, 0, 0), caja(2.8, 0.199, 3.3, 0x3B7F9E, -1.495, 0.36, 0), campo(2.8, 3.3, -1.495, 0, 0.56, 0x4795B8)); for (const [x, z] of [[-1.7, 0.3], [-2.2, -0.4], [-1.0, -0.5]]) marca(P, 0.5, 0.012, 0xA9D6E6, x, 0.568, z);
      P.push(perfil([[-0.1, 0], [0.42, 0], [0.07, 0.66], [-0.1, 0.66]], 2.7, COL.hormigon, 0, 0, 0), caja(0.22, 0.03, 2.72, COL.losa, -0.01, 0.66, 0)); for (const l of [-0.11, 0.09]) P.push(caja(0.012, 0.05, 2.7, c, l, 0.69, 0)); for (let k = 0; k < 4; k++) { const z = -0.36 + k * 0.24; P.push(caja(0.2, 0.16, 0.05, COL.blanco, 0.0, 0.66, z - 0.12), barra([0.1, 0.62, z], [0.45, 0.04, z], 0.15, 0xCFE8F1)); if (k === 3) P.push(caja(0.2, 0.16, 0.05, COL.blanco, 0, 0.66, z + 0.12)); } P.push(caja(0.24, 0.03, 1.05, c, 0, 0.82, 0));
      P.push(cinta(tramo([0.5, 0.05, 0], [2.88, 0.05, 0], 30), 0.3, COL.losa), cinta(tramo([0.45, 0.058, 0], [2.88, 0.058, 0], 30), 0.2, 0x4C9DBD)); edificio(P, 0.36, 0.22, 0.3, 0.72, y, 0.5, 1, c);
      for (let i = 0; i < 3; i++) for (const l of [-1, 1]) for (let j = 0; j < 2; j++) { const x = 1.42 + i * 0.6, z = l * (0.52 + j * 0.74), v = [0x7FB35F, 0x9CC56E, 0xC9C46A, 0x6BA355][(i + j * 2 + (l > 0 ? 1 : 0)) % 4]; P.push(campo(0.54, 0.66, x, z, 0.05, v)); for (let k = 0; k < 6; k++) P.push(caja(0.5, 0.025, 0.035, new THREE.Color(v).multiplyScalar(0.82).getHex(), x, 0.05, z - 0.27 + k * 0.108)); } for (const l of [-1, 1]) { P.push(cinta(tramo([1.1, 0.056, l * 0.14], [1.1, 0.056, l * 1.7], 12), 0.07, 0x4C9DBD)); arboleda(P, 1.2, l * 1.8, 2.8, l * 1.8, 8, y); }
      for (let k = 0; k < 22; k++) { const x = -2.7 + hash(k, 1) * 2.6, z = (k % 2 ? 1 : -1) * (1.58 + hash(k, 2) * 0.25); arbol(P, x, z, cer(x, z) - 0.03, 0.09); } return P;
    },
    mina(c, o) {   // tajo abierto escalonado con rampa, camiones, pala, chancadora, faja y planta
      const P = [], N = 56, TON = o.ton || [0xC08A5A, 0xA9713F, 0xCF9F6E, 0x9A653B]; P.push(caja(7.0, 0.5, 4.8, COL.zocalo, 0.7, -0.5, 0)); P.push(campo(2.9, 4.8, 2.75, 0, 0.03, COL.tierra));
      const rr = (k, a) => (0.36 + k * 0.265) * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 5 + k * 0.4)), hh = k => 0.03 + k * 0.1, K = o.bancos || 6, cx = -0.75, pt = (k, a, h) => [cx + Math.cos(a) * rr(k, a) * 1.02, h, Math.sin(a) * rr(k, a)];
      const pis = []; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI; pis.push(cx, 0.03, 0, ...pt(0, b, 0.03), ...pt(0, a, 0.03)); } P.push({ g: malla(pis), col: 0x5F9A94, suelo: true });
      for (let k = 0; k < K; k++) { const mu = [], be = [], h0 = hh(k), h1 = hh(k + 1), m = 0.62; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI, A = pt(k, a, h0), B = pt(k, b, h0), CC = pt(k + 1 - m, b, h1), D = pt(k + 1 - m, a, h1), E = pt(k + 1, a, h1), F = pt(k + 1, b, h1); mu.push(...A, ...B, ...CC, ...A, ...CC, ...D); be.push(...D, ...CC, ...F, ...D, ...F, ...E); } P.push({ g: malla(mu), col: TON[(k + 1) % 4], suelo: true, echa: true }, { g: malla(be), col: TON[k % 4], suelo: true }); }
      const ta = [], ht = hh(K); for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI, A = pt(K, a, ht), B = pt(K, b, ht), q = t => [cx + Math.cos(t) * 2.42, 0.02, Math.sin(t) * 2.32]; ta.push(...A, ...B, ...q(b), ...A, ...q(b), ...q(a)); } P.push({ g: malla(ta), col: 0xBFA884, suelo: true });
      const ra = []; for (let k = 0; k <= 80; k++) { const t = k / 80, a = 0.4 + t * 4.4, n = t * K; ra.push([...pt(n + 0.1, a, hh(n) + 0.06)]); } P.push(cinta(ra, 0.15, 0xE0C9A4)); const volq = (x, y, z, ry) => pegar(P, [perfil([[-0.12, 0.03], [0.06, 0.03], [0.1, 0.11], [0.14, 0.12], [0.14, 0.135], [-0.13, 0.11]], 0.13, COL.amarillo, 0, 0.03, 0), caja(0.05, 0.06, 0.1, COL.amarillo, 0.13, 0.05, 0), caja(0.01, 0.03, 0.08, COL.oscuro, 0.158, 0.075, 0), roca(0.055, 0x8A5A38, -0.02, 0.145, 0), ...[-0.07, 0.1].flatMap(x => [-0.06, 0.06].map(z => parte(new THREE.CylinderGeometry(0.036, 0.036, 0.035, 10).rotateX(PI / 2), COL.oscuro, x, 0.036, z)))], x, y, z, ry);
      if (o.verde) for (let k = 0; k < 46; k++) { const a = hash(k, 61) * 6.28, r = 2.12 + hash(k, 67) * 0.22; if (Math.cos(a) < 0.8) arbol(P, cx + Math.cos(a) * r * 1.02, Math.sin(a) * r, 0.14, 0.1); }
      for (const k of [10, 27, 44, 62]) { const p = ra[k], q = ra[k + 1]; volq(p[0], p[1] + 0.004, p[2], Math.atan2(-(q[2] - p[2]), q[0] - p[0])); }
      pegar(P, [caja(0.2, 0.05, 0.16, COL.oscuro, 0, 0, 0), caja(0.17, 0.11, 0.14, COL.amarillo, -0.01, 0.05, 0), caja(0.05, 0.05, 0.05, COL.vidrio, 0.06, 0.14, 0.03), barra([0.05, 0.1, 0], [0.22, 0.27, 0], 0.028, COL.amarillo), barra([0.22, 0.27, 0], [0.31, 0.1, 0], 0.024, COL.amarillo), caja(0.07, 0.06, 0.08, COL.grisOsc, 0.3, 0.05, 0)], cx - 0.05, 0.035, 0.05, 0.7);
      P.push(caja(0.34, 0.34, 0.34, COL.acero, 1.75, 0.03, -1.1), caja(0.36, 0.04, 0.36, COL.cobre, 1.75, 0.37, -1.1), barra([1.85, 0.2, -1.1], [2.75, 0.78, -1.1], 0.08, COL.grisOsc), barra([2.3, 0.03, -1.1], [2.3, 0.47, -1.1], 0.04, COL.gris), parte(new THREE.ConeGeometry(0.5, 0.55, 20).translate(0, 0.275, 0), 0xA9713F, 2.95, 0.03, -1.1), barra([3.1, 0.1, -0.85], [3.1, 0.42, 0.1], 0.07, COL.grisOsc)); nave(P, 1.3, 0.5, 0.75, 2.9, 0.03, 0.45, COL.cobre, 4);
      if (o.lix) for (let k = 0; k < 3; k++) P.push(caja(1.5 - k * 0.22, 0.09, 0.85 - k * 0.2, k % 2 ? 0xB99A68 : 0xCDB181, 2.25, 0.03 + k * 0.09, 1.55)); else for (const [x, z] of [[1.95, 1.5], [2.55, 1.5]]) P.push(cil(0.27, 0.27, 0.12, COL.gris, x, 0.03, z, 24), parte(new THREE.CircleGeometry(0.245, 24).rotateX(-PI / 2), 0x7C9A96, x, 0.155, z), barra([x - 0.26, 0.2, z], [x + 0.26, 0.2, z], 0.025, COL.amarillo)); tanque(P, 3.25, 1.55, 0.2, 0.34, COL.cobre, 0.03); edificio(P, 0.5, 0.26, 0.34, 3.7, 0.03, 1.5, 2, COL.cobre); camionChico(P, 2.3, 0.03, -0.35, 0.3, 0xC9A25E); for (const [x, z] of [[3.7, -1.9], [2.6, -2.0], [1.9, -1.95]]) P.push(parte(new THREE.CylinderGeometry(0.28, 0.5, 0.26, 12).translate(0, 0.13, 0), 0xA5927A, x, 0.03, z)); return P;
    }
  };
  // nombre en el Excel → modelo
  const POR_NOMBRE = { 'puerto': 'puerto', 'puerto fluvial': 'fluvial', 'puerto seco': 'logistica', 'aeropuerto': 'aeropuerto', 'peaje': 'peaje', 'central térmica': 'termica',
    'central solar': 'solar', 'transmisión': 'transmision', 'gasoducto': 'ducto', 'planta de tratamiento': 'agua', 'desaladora': 'desaladora',
    'irrigación': 'embalse', 'mina': 'mina' };
  const cache = {}; let rasgosDe = null;
  // giro: hacia dónde se orienta el modelo en el mapa (radianes), para que la sombra caiga siempre del mismo lado
  // q: { id, pid, dep } del proyecto; con él, js/modelos-proyecto.js decide la variante (ambiente, tamaño, componentes)
  function claveDe(nombre, colorHex, giro, q) { const k = POR_NOMBRE[String(nombre || '').toLowerCase()]; return k && C[k] ? [k, colorHex, (giro || 0).toFixed(2), q ? q.id : '', k === 'aeropuerto' && q ? q.pid : ''].join('_') : null; }
  function recibir(d) {   // modelo armado por js/taller.js
    const g = new THREE.BufferGeometry(); Object.keys(d.at).forEach(n => g.setAttribute(n, new THREE.BufferAttribute(d.at[n].v, d.at[n].t, d.at[n].n)));
    g.boundingBox = new THREE.Box3(new THREE.Vector3().fromArray(d.min), new THREE.Vector3().fromArray(d.max)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); g.userData = d.datos; cache[d.clave] = g;
  }
  function geo(nombre, colorHex, giro, q) {
    const k = POR_NOMBRE[String(nombre || '').toLowerCase()]; if (!k || !C[k]) return null; giro = giro || 0;
    const o = q && rasgosDe ? rasgosDe(q) : {}, clave = claveDe(nombre, colorHex, giro, q); if (cache[clave]) return cache[clave];
    ambNom = o.amb || null; AMB.sierra.nieve = !!o.nieve; let g; try { g = fusionar(C[k](colorHex, o), giro, o.espejo && (/^(puerto|fluvial|desaladora)$/.test(k) ? 'z' : 'x')); } finally { ambNom = null; } const b = g.boundingBox;
    g.userData = { mar: k === 'puerto' || k === 'desaladora', centro: [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2], radio: Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 };
    return (cache[clave] = g);
  }
  function camion() {   // tractocamión con contenedor, frente hacia +x; el tono lo pone app.js
    const P = [], W = 0xFFFFFF, y = 0.1;
    P.push(caja(0.66, 0.2, 0.185, W, -0.17, y + 0.03, 0)); for (let k = 0; k < 11; k++) for (const l of [-1, 1]) P.push(caja(0.016, 0.17, 0.008, 0xD0D2D3, -0.46 + k * 0.058, y + 0.045, l * 0.094)); P.push(caja(0.006, 0.17, 0.16, 0xC6C9CB, -0.502, y + 0.045, 0), caja(0.68, 0.026, 0.12, COL.oscuro, -0.16, y, 0));
    P.push(perfil([[0, 0], [0.2, 0], [0.2, 0.09], [0.175, 0.2], [0.06, 0.225], [0, 0.225]], 0.175, W, 0.2, 0.06, 0), perfil([[0, 0], [0.012, 0], [-0.012, 0.09], [-0.022, 0.09]], 0.15, 0x24384A, 0.394, 0.155, 0), caja(0.07, 0.07, 0.18, 0x24384A, 0.325, 0.165, 0), caja(0.012, 0.055, 0.12, 0x5E6062, 0.4, 0.075, 0), caja(0.02, 0.03, 0.18, 0x8E9294, 0.402, 0.045, 0), caja(0.42, 0.022, 0.13, COL.oscuro, 0.2, 0.05, 0));
    for (const l of [-1, 1]) P.push(caja(0.01, 0.018, 0.03, 0xFFF3C0, 0.408, 0.08, l * 0.07), parte(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 10).rotateZ(PI / 2), 0xB9BDC0, 0.18, 0.062, l * 0.075), cil(0.008, 0.008, 0.24, 0xB9BDC0, 0.19, 0.07, l * 0.075, 6), caja(0.012, 0.04, 0.016, COL.oscuro, 0.385, 0.18, l * 0.1));
    for (const x of [-0.42, -0.32, -0.22, 0.08, 0.17, 0.34]) for (const l of [-1, 1]) rueda(P, x, 0.045, l * 0.076, 0.045, 0.036);
    return fusionar(P);
  }
  function barco(tipo) { return fusionar(tipo === 'fluvial' ? convoy(true) : buqueLocal(tipo || 'cont', 1, COL.rojo, true)); }
  function tren() { return fusionar(trenLocal(4)); }
  // el tren por piezas, cada una centrada en su origen, para que en el mapa cada vagón siga la vía por su cuenta
  function trenPiezas() { const n = trenLocal(0).length, en = (L, x) => fusionar(L.map(p => parte(p.g, p.col, x, 0, 0))); return { loco: en(trenLocal(0), -0.63), vagon: en(trenLocal(1).slice(n), -0.2) }; }
  // piezas que usa js/modelos-proyecto.js para los tipos nuevos y las variantes
  const util = { PI, clamp, lerp, sstep, hash, ruido, COL, CONT, parte, caja, cil, torno, roca, malla, barra, perfil, campo, losa, base, cinta, tramo, marca, vanos, edificio, nave, contenedores, gruaMuelle, gruaPatio, arbol, arboleda, pegar, auto, camionChico,
    autos, tanque, poste, cerco, torre, cables, patioElectrico, tuberia, buqueLocal, convoy, remolcador, avion, via, bogie, trenLocal, C, amb, autopista: C.peaje,
    registrar(nombres, f) { Object.assign(POR_NOMBRE, nombres); rasgosDe = f; window.MAQUETAS.nombres = Object.keys(POR_NOMBRE); } };
  window.MAQUETAS = { geo: geo, clave: claveDe, tiene: k => !!cache[k], recibir: recibir, olvidar: k => { delete cache[k]; }, camion: camion, barco: barco, tren: tren, trenPiezas: trenPiezas, nombres: Object.keys(POR_NOMBRE), util: util };
})();
