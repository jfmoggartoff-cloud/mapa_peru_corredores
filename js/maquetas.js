/* Maquetas 3D de proyectos: modelos hechos en código (sin archivos externos, funcionan sin internet).
   Copiados de la maqueta original (mapa-desarrollo-regional/js/app.js) y adaptados a este mapa.
   Cada modelo mide unas 4 a 6 unidades locales; app.js los escala según la distancia de la cámara.
   Convención: el mar queda hacia +x en puerto y desaladora. */
(function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  const COL = { blanco: 0xF7F6F3, hormigon: 0xDAD8D3, gris: 0xA9ABAC, grisOsc: 0x5E6062, oscuro: 0x3A3F45, asfalto: 0x7C8084, rojo: 0xE1261D, azul: 0x0070B7,
    amarillo: 0xF1CB00, verde: 0x7DB36A, cesped: 0xA9D08A, morado: 0x755C83, cobre: 0xB8733D, agua: 0x6FB7D3, vidrio: 0x7FA9C0, panel: 0x2E4A66,
    techo: 0xE4E2DC, roca: 0xBDB5A9 };
  const CONT = [0xE1261D, 0x0070B7, 0xF1CB00, 0x2EAD62, 0xF7F6F3, 0x9FA1A2, 0xE8833A, 0x1F5E8C];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  function parte(g, col, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s)); return { g, col }; }
  const caja = (w, h, d, col, x, y, z, ry, rx, rz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return parte(g, col, x, y, z, ry, rx, rz); };
  const cil = (rt, rb, h, col, x, y, z, seg = 10) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, h / 2, 0); return parte(g, col, x, y, z); };
  function fusionar(partes) {
    let n = 0; const gs = partes.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; return [g, p.col]; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color(); let o = 0;
    for (const [g, cc] of gs) {
      c.set(cc); const cnt = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += cnt; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
  }

  /* Piezas reutilizables */
  function ventanas(P, w, h, d, x, y, z, pisos, ry = 0) { for (let i = 0; i < pisos; i++) P.push(caja(w + 0.014, h / pisos * 0.36, d + 0.014, COL.vidrio, x, y + (i + 0.34) * h / pisos, z, ry)); }
  function edificio(P, w, h, d, x, y, z, pisos, col = COL.blanco, ry = 0, acento) { P.push(caja(w, h, d, col, x, y, z, ry)); ventanas(P, w, h, d, x, y, z, pisos, ry); P.push(caja(w + 0.02, 0.03, d + 0.02, acento || COL.techo, x, y + h, z, ry)); }
  function nave(P, w, h, d, x, y, z, acento, dientes = 4) {
    P.push(caja(w, h, d, COL.blanco, x, y, z), caja(w + 0.01, 0.05, d + 0.01, acento, x, y + h * 0.55, z));
    const paso = w / dientes;
    for (let k = 0; k < dientes; k++) { const xx = x - w / 2 + paso * (k + 0.5); P.push(caja(paso * 1.02, 0.025, d, COL.techo, xx - 0.01, y + h + 0.03, z, 0, 0, 0.32), caja(0.02, 0.075, d * 0.98, COL.vidrio, xx + paso * 0.47, y + h, z)); }
  }
  function contenedores(P, x0, z0, nx, nz, y = 0, sx = 0.32, sz = 0.15) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const st = 1 + ((i * 7 + j * 3) % 3); for (let s = 0; s < st; s++) P.push(caja(sx * 0.92, 0.1, sz * 0.85, CONT[(i * 3 + j * 5 + s) % CONT.length], x0 + i * sx, y + s * 0.1, z0 + j * sz)); }
  }
  function grua(P, x, z, c, h = 1.0, alcance = 0.9, y = 0.2) {
    for (const dz of [-0.13, 0.13]) P.push(caja(0.045, h, 0.045, COL.blanco, x - 0.2, y, z + dz), caja(0.045, h, 0.045, COL.blanco, x + 0.2, y, z + dz), caja(0.42, 0.04, 0.04, COL.blanco, x, y + 0.08, z + dz));
    P.push(caja(0.46, 0.05, 0.3, COL.blanco, x, y + h * 0.5, z), caja(0.5 + alcance + 0.4, 0.07, 0.12, c, x + alcance / 2 - 0.12, y + h, z),
      caja(0.24, 0.15, 0.22, COL.blanco, x - 0.2, y + h + 0.07, z), caja(0.04, 0.4, 0.04, c, x - 0.12, y + h, z), caja(0.08, 0.06, 0.1, COL.grisOsc, x + alcance * 0.55, y + h - 0.06, z));
  }
  function postes(P, x0, z0, x1, z1, n, h, col = COL.gris) { for (let i = 0; i <= n; i++) P.push(caja(0.035, h, 0.035, col, lerp(x0, x1, i / n), 0, lerp(z0, z1, i / n))); }
  function arboleda(P, x0, z0, x1, z1, n) { for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); P.push(cil(0.012, 0.016, 0.06, 0x8A6A4A, x, 0, z, 5), parte(new THREE.IcosahedronGeometry(0.07, 0), i % 2 ? COL.verde : 0x8FC174, x, 0.11, z)); } }

  /* Buques y aviones */
  function malla(pos) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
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
  function mangaCasco(t, B) { let hw = B / 2; if (t < 0.1) hw *= 0.86 + 1.4 * t; if (t > 0.64) hw *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.64) / 0.36, 1.7))); return Math.max(hw, 0.004); }
  function casco(L, B, D, colCasco, colCubierta, colFondo, N = 18) {
    const sup = [], inf = [], yw = 0.012, yb = -0.05;
    for (let k = 0; k <= N; k++) {
      const t = k / N, x = -L / 2 + t * L, hw = mangaCasco(t, B), hb = hw * (t > 0.64 ? 0.5 : 0.8);
      const yc = D * (1 + 0.32 * sstep(0.76, 1, t) + 0.08 * sstep(0.12, 0, t));
      sup.push([[x, yc, -hw], [x, yc, hw], [x, yw, hw], [x, yw, -hw]]);
      inf.push([[x, yw, -hw], [x, yw, hw], [x, yb, hb], [x, yb, -hb]]);
    }
    return [...loft(sup, [colCubierta, colCasco, null, colCasco]), ...loft(inf, [null, colFondo, colFondo, colFondo]),
      tapa(sup[0], colCasco, true), tapa(inf[0], colFondo, true), tapa(sup[N], colCasco, false), tapa(inf[N], colFondo, false)];
  }
  const BUQUE_COL = { cont: 0x1F4E79, granel: 0x8E3B2E, tanque: 0x34414F };
  function buqueLocal(tipo = 'cont', s = 1, acento = COL.rojo) {
    const L = 1.9 * s, B = 0.4 * s, D = 0.15 * s, P = [];
    P.push(...casco(L, B, D, BUQUE_COL[tipo] || BUQUE_COL.cont, tipo === 'tanque' ? 0x8E4A3E : 0xA3A8AB, COL.rojo));
    P.push(caja(L * 0.62, 0.012 * s, B * 1.004, COL.blanco, -L * 0.07, D * 0.8, 0));
    const xs = -L * 0.36, sw = B * 0.86; let y = D;
    [[0.22, 0.07], [0.19, 0.06], [0.17, 0.06], [0.15, 0.055]].forEach(([w, h], i) => {
      const d = sw - i * 0.012 * s;
      P.push(caja(w * s, h * s, d, COL.blanco, xs, y, 0), caja(w * s + 0.004, h * s * 0.3, d + 0.004, 0x2E4A66, xs, y + h * s * 0.42, 0));
      y += h * s;
    });
    P.push(caja(0.07 * s, 0.035 * s, B * 1.05, COL.blanco, xs + 0.04 * s, y - 0.05 * s, 0), caja(0.16 * s, 0.01 * s, sw * 0.9, COL.techo, xs, y, 0));
    const xf = xs - 0.15 * s;
    P.push(caja(0.085 * s, 0.17 * s, 0.1 * s, COL.blanco, xf, D, 0), caja(0.087 * s, 0.04 * s, 0.102 * s, acento, xf, D + 0.11 * s, 0));
    const x0 = xs + 0.15 * s, x1 = L * 0.33;
    if (tipo === 'cont') {
      const paso = 0.135 * s;
      for (let b = 0; x0 + b * paso + paso / 2 < x1; b++) {
        const xb = x0 + b * paso + paso / 2, hw = mangaCasco((xb + L / 2) / L, B) * 0.9, filas = Math.max(2, Math.min(5, Math.floor(hw * 2 / (0.075 * s))));
        for (let f = 0; f < filas; f++) {
          const zf = (f - (filas - 1) / 2) * 0.075 * s, pisos = 2 + Math.floor(hash(b * 7 + f, 31) * 2.6) - (xb > L * 0.22 ? 1 : 0);
          for (let k = 0; k < pisos; k++) P.push(caja(paso * 0.9, 0.05 * s, 0.07 * s, CONT[Math.floor(hash(b, f * 5 + k) * CONT.length)], xb, D + k * 0.05 * s, zf));
        }
      }
    } else {
      const paso = (x1 - x0) / 5;
      for (let b = 0; b < 5; b++) {
        const xb = x0 + paso * (b + 0.5);
        P.push(caja(paso * 0.72, 0.035 * s, B * 0.62, 0x6E7B72, xb, D, 0));
        if (b < 4) P.push(caja(0.03 * s, 0.13 * s, 0.03 * s, 0xE8B33A, xb + paso / 2, D, 0));
      }
    }
    return P;
  }
  function buque(P, x, z, ry, c, tipo = 'cont', s = 1) { buqueLocal(tipo, s, c).forEach(p => P.push(parte(p.g, p.col, x, 0, z, ry))); }
  function alaGeo(puntos, grosor, s) { const sh = new THREE.Shape(puntos.map(([a, b]) => new THREE.Vector2(a * s, b * s))); return new THREE.ExtrudeGeometry(sh, { depth: grosor * s, bevelEnabled: false }); }
  function avionLocal(s = 1, cola = COL.rojo) {
    const P = [], yc = 0.07 * s;
    const perfil = [[0.004, -0.36], [0.014, -0.35], [0.03, -0.315], [0.044, -0.26], [0.052, -0.17], [0.054, 0.0], [0.053, 0.18], [0.047, 0.255], [0.036, 0.3], [0.02, 0.328], [0.004, 0.34]];
    P.push(parte(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r * s, y * s)), 12).rotateZ(-Math.PI / 2), COL.blanco, 0, yc, 0));
    P.push(caja(0.5 * s, 0.006 * s, 0.111 * s, cola, -0.04 * s, yc - 0.012 * s, 0));
    P.push(parte(alaGeo([[0.11, 0.05], [-0.1, 0.38], [-0.15, 0.38], [-0.07, 0.05], [-0.07, -0.05], [-0.15, -0.38], [-0.1, -0.38], [0.11, -0.05]], 0.01, s).rotateX(Math.PI / 2), COL.blanco, 0, yc - 0.018 * s, 0));
    for (const zz of [-1, 1]) P.push(parte(new THREE.CylinderGeometry(0.026 * s, 0.021 * s, 0.12 * s, 12).rotateZ(-Math.PI / 2), 0xE9EBEC, 0.075 * s, yc - 0.052 * s, zz * 0.145 * s));
    P.push(parte(alaGeo([[-0.26, 0.03], [-0.335, 0.145], [-0.37, 0.145], [-0.34, 0.03], [-0.34, -0.03], [-0.37, -0.145], [-0.335, -0.145], [-0.26, -0.03]], 0.008, s).rotateX(Math.PI / 2), COL.blanco, 0, yc + 0.012 * s, 0));
    P.push(parte(alaGeo([[-0.225, 0.03], [-0.34, 0.175], [-0.38, 0.175], [-0.365, 0.03]], 0.01, s), cola, 0, yc, -0.005 * s));
    return P;
  }
  function avion(P, x, z, ry, s = 1, y = 0.02, cola = COL.rojo) { avionLocal(s, cola).forEach(p => P.push(parte(p.g, p.col, x, y, z, ry))); }
  function torre(P, x, z, c) {
    for (const [dx, dz] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]]) P.push(caja(0.025, 1.6, 0.025, COL.gris, x + dx, 0, z + dz));
    for (let k = 0; k < 5; k++) P.push(caja(0.26 - k * 0.04, 0.02, 0.26 - k * 0.04, COL.gris, x, k * 0.36, z));
    P.push(caja(0.04, 0.04, 1.2, c, x, 1.55, z), caja(0.04, 0.04, 0.9, c, x, 1.25, z));
  }

  /* Modelos de proyecto (de la maqueta original) */
  const C = {
    puerto(c) {
      const P = [caja(3.3, 0.2, 2.8, COL.hormigon, -0.35, 0, 0), caja(0.55, 0.22, 3.5, COL.blanco, 1.55, 0, 0), caja(0.03, 0.006, 3.5, COL.amarillo, 1.79, 0.22, 0),
        caja(2.1, 0.18, 0.42, COL.blanco, 2.85, 0, -1.3), caja(1.5, 0.18, 0.36, COL.blanco, 2.55, 0, 1.35)];
      for (let k = 0; k < 11; k++) { const a = -1.0 + k * 0.2; P.push(caja(0.42, 0.15, 0.26, k % 2 ? COL.roca : 0xCCC6BC, 4.05 + Math.cos(a) * 0.5, -0.03, Math.sin(a) * 2.3, -a * 0.9)); }
      for (let k = 0; k < 3; k++) grua(P, 1.55, -1.05 + k * 0.85, c, 1.05, 0.95);
      contenedores(P, -1.55, -1.25, 7, 5, 0.2);
      nave(P, 1.25, 0.32, 0.62, -1.15, 0.2, 0.8, c, 5);
      for (let k = 0; k < 3; k++) P.push(cil(0.16, 0.16, 0.72, COL.blanco, 0.2 + k * 0.36, 0.2, 0.62, 14), cil(0.165, 0.11, 0.08, COL.techo, 0.2 + k * 0.36, 0.92, 0.62, 14));
      P.push(caja(2.2, 0.05, 0.08, COL.gris, 1.55, 0.72, 1.12)); postes(P, 0.6, 1.12, 2.6, 1.12, 5, 0.72);
      edificio(P, 0.5, 0.5, 0.36, -1.7, 0.2, 1.05, 4, COL.blanco, 0, c);
      buque(P, 2.9, -1.83, 0, c, 'cont'); buque(P, 2.6, 1.85, 0, c, 'granel', 0.85);
      return P;
    },
    logistica(c) {
      const P = [caja(4.0, 0.03, 3.0, COL.hormigon, 0, 0, 0)];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const x = -1.0 + i * 2.0, z = -0.75 + j * 1.35; nave(P, 1.6, 0.34, 0.75, x, 0.03, z, c, 5);
        for (let k = 0; k < 6; k++) P.push(caja(0.14, 0.12, 0.03, COL.grisOsc, x - 0.65 + k * 0.26, 0.03, z + 0.39));
        for (let k = 0; k < 3; k++) P.push(caja(0.28, 0.1, 0.1, k % 2 ? COL.blanco : c, x - 0.55 + k * 0.5, 0.03, z + 0.52), caja(0.09, 0.1, 0.1, COL.blanco, x - 0.55 + k * 0.5, 0.03, z + 0.65));
      }
      edificio(P, 0.55, 0.62, 0.45, 1.55, 0.03, 1.2, 5, COL.blanco, 0, c);
      contenedores(P, -1.9, 1.15, 6, 2, 0.03, 0.3, 0.16);
      arboleda(P, -1.95, -1.45, 1.95, -1.45, 16);
      return P;
    },
    aeropuerto(c) {
      const P = [caja(6.2, 0.04, 0.55, COL.asfalto, 0, 0, 0), caja(6.2, 0.03, 0.62, COL.hormigon, 0, 0, 0)];
      for (let k = 0; k < 14; k++) P.push(caja(0.22, 0.045, 0.03, COL.blanco, -2.7 + k * 0.42, 0, 0));
      P.push(caja(4.2, 0.035, 0.18, COL.asfalto, 0, 0, 0.62), caja(0.18, 0.035, 0.45, COL.asfalto, -1.6, 0, 0.4), caja(0.18, 0.035, 0.45, COL.asfalto, 1.4, 0, 0.4), caja(3.0, 0.03, 0.75, COL.hormigon, 0.1, 0, 1.15));
      P.push(caja(2.5, 0.32, 0.6, COL.blanco, 0.1, 0, 1.78)); ventanas(P, 2.5, 0.32, 0.6, 0.1, 0, 1.78, 2);
      P.push(parte(new THREE.CylinderGeometry(0.42, 0.42, 2.6, 24, 1, false, -Math.PI / 2.6, Math.PI / 1.3).rotateZ(Math.PI / 2).scale(1, 0.38, 1), c, 0.1, 0.24, 1.78));
      P.push(cil(0.07, 0.1, 1.25, COL.blanco, 1.85, 0, 1.55, 10), cil(0.16, 0.12, 0.16, COL.vidrio, 1.85, 1.25, 1.55, 10), cil(0.18, 0.18, 0.04, COL.blanco, 1.85, 1.41, 1.55, 10));
      nave(P, 0.9, 0.26, 0.45, 2.55, 0, 1.25, c, 3);
      avion(P, -0.75, 1.2, Math.PI / 2, 1.1); avion(P, 0.35, 1.2, Math.PI / 2, 1.1); avion(P, -2.25, 0.7, 0.2, 0.9);
      arboleda(P, -1.6, 2.4, 1.6, 2.4, 12);
      return P;
    },
    peaje(c) {
      const P = [caja(1.3, 0.04, 3.4, COL.asfalto, 0, 0, 0), caja(0.06, 0.05, 3.4, COL.blanco, 0, 0, 0)];
      for (const xx of [-0.33, 0.33]) for (let k = 0; k < 8; k++) P.push(caja(0.025, 0.045, 0.16, COL.blanco, xx, 0, -1.6 + k * 0.42));
      P.push(caja(2.2, 0.04, 0.9, COL.asfalto, 0, 0, 0)); for (let k = 0; k < 6; k++) P.push(caja(0.14, 0.18, 0.22, COL.blanco, -0.9 + k * 0.36, 0.04, 0), caja(0.15, 0.02, 0.23, c, -0.9 + k * 0.36, 0.22, 0));
      P.push(caja(2.4, 0.07, 0.62, COL.blanco, 0, 0.5, 0), caja(2.42, 0.06, 0.64, c, 0, 0.57, 0)); for (let k = 0; k < 4; k++) P.push(caja(0.06, 0.5, 0.06, COL.gris, -1.05 + k * 0.7, 0.04, 0));
      P.push(parte(new THREE.TorusGeometry(0.85, 0.09, 4, 40, Math.PI * 1.5).rotateX(Math.PI / 2).scale(1, 1, 0.8), COL.asfalto, 1.1, 0.06, -1.2));
      P.push(caja(2.2, 0.1, 0.36, COL.blanco, 1.0, 0.32, -1.2), caja(0.1, 0.32, 0.3, COL.gris, 0.35, 0, -1.2), caja(0.1, 0.32, 0.3, COL.gris, 1.65, 0, -1.2));
      edificio(P, 0.55, 0.28, 0.32, -0.95, 0, 0.95, 2, COL.blanco, 0, c);
      postes(P, -0.7, -1.6, -0.7, 1.6, 6, 0.42); postes(P, 0.7, -1.6, 0.7, 1.6, 6, 0.42);
      return P;
    },
    termica(c) { // central térmica (de la planta industrial original)
      const P = [caja(3.0, 0.02, 2.0, COL.hormigon, 0, 0, 0)]; nave(P, 1.5, 0.48, 0.85, -0.3, 0.02, -0.2, c, 4);
      edificio(P, 0.8, 0.36, 0.5, 1.05, 0.02, 0.45, 3, COL.blanco);
      for (const [x, z, h] of [[-0.5, 0.6, 1.6], [0.1, 0.6, 1.25]]) { P.push(cil(0.07, 0.11, h, COL.blanco, x, 0.02, z, 10)); for (let k = 1; k <= 2; k++) P.push(cil(0.085, 0.085, 0.1, COL.rojo, x, 0.02 + h * (0.55 + k * 0.17), z, 10)); }
      for (let k = 0; k < 3; k++) P.push(cil(0.2, 0.2, 0.32, COL.blanco, -1.1 + k * 0.45, 0.02, 0.62, 14), cil(0.205, 0.205, 0.03, c, -1.1 + k * 0.45, 0.34, 0.62, 14));
      P.push(caja(1.6, 0.04, 0.04, COL.gris, -0.2, 0.42, 0.45)); torre(P, 1.3, -0.6, c);
      return P;
    },
    solar() {
      const P = [caja(5.0, 0.012, 3.0, 0xE3D9C4, 0, 0, 0)];
      for (let i = 0; i < 11; i++) for (let j = 0; j < 8; j++) { if (i === 5 && j > 5) continue; P.push(caja(0.4, 0.02, 0.24, COL.panel, -2.2 + i * 0.44, 0.13, -1.25 + j * 0.33, 0, -0.35, 0), caja(0.02, 0.12, 0.02, COL.gris, -2.2 + i * 0.44, 0.01, -1.25 + j * 0.33)); }
      for (let k = 0; k < 3; k++) P.push(caja(0.16, 0.12, 0.12, COL.blanco, -1.3 + k * 1.3, 0.01, 1.4));
      P.push(caja(0.5, 0.02, 0.4, COL.grisOsc, 0.2, 0.01, 1.2), caja(0.3, 0.12, 0.2, COL.amarillo, -0.35, 0.01, 1.2));
      return P;
    },
    transmision(c) { // subestación y torres de alta tensión
      const P = [caja(1.8, 0.025, 1.4, 0xCFC8BA, 0, 0, 0)];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -0.55 + i * 0.55, z = -0.28 + j * 0.56; P.push(caja(0.26, 0.24, 0.2, COL.gris, x, 0.025, z), caja(0.3, 0.04, 0.24, COL.grisOsc, x, 0.12, z)); }
      for (let i = 0; i < 4; i++) for (const zz of [-0.62, 0.62]) P.push(caja(0.045, 0.75, 0.045, COL.blanco, -0.82 + i * 0.55, 0.025, zz));
      P.push(caja(1.75, 0.05, 0.05, c, 0, 0.76, -0.62), caja(1.75, 0.05, 0.05, c, 0, 0.76, 0.62)); edificio(P, 0.36, 0.22, 0.22, 0.7, 0.025, 0, 1, COL.blanco, 0, c);
      for (let k = 0; k < 3; k++) torre(P, -1.6 - k * 1.1, 0, c);
      return P;
    },
    ducto(c) {
      const P = [];
      for (const zz of [-0.3, 0.3]) { P.push(parte(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 10).rotateZ(Math.PI / 2), c, 0, 0.2, zz)); for (let k = 0; k < 8; k++) P.push(caja(0.05, 0.12, 0.22, COL.gris, -1.4 + k * 0.4, 0, zz)); }
      P.push(caja(2.0, 0.02, 1.0, COL.hormigon, 0.2, 0, 1.1)); for (let k = 0; k < 3; k++) P.push(cil(0.24, 0.24, 0.42, COL.blanco, -0.4 + k * 0.6, 0.02, 1.15, 16), cil(0.245, 0.245, 0.04, c, -0.4 + k * 0.6, 0.44, 1.15, 16));
      edificio(P, 0.5, 0.25, 0.3, 1.0, 0.02, 1.2, 1, COL.blanco, 0, c); return P;
    },
    agua(c) {
      const P = [caja(2.4, 0.02, 1.7, COL.hormigon, 0, 0, 0)];
      for (const [x, z] of [[-0.6, -0.4], [0.2, -0.4]]) P.push(cil(0.34, 0.34, 0.14, COL.blanco, x, 0.02, z, 24), cil(0.3, 0.3, 0.145, COL.agua, x, 0.02, z, 24), caja(0.62, 0.03, 0.03, COL.gris, x, 0.17, z));
      for (let k = 0; k < 3; k++) P.push(caja(0.32, 0.1, 0.55, COL.blanco, 0.75, 0.02, -0.55 + k * 0.4), caja(0.28, 0.105, 0.5, 0x5FAAC9, 0.75, 0.02, -0.55 + k * 0.4));
      edificio(P, 0.8, 0.32, 0.42, -0.4, 0.02, 0.5, 2, COL.blanco, 0, c); P.push(cil(0.2, 0.2, 0.5, COL.blanco, 0.55, 0.02, 0.55, 14), cil(0.21, 0.21, 0.05, c, 0.55, 0.52, 0.55, 14));
      arboleda(P, -1.1, 0.85, 1.1, 0.85, 9); return P;
    },
    desaladora(c) {
      const P = [caja(2.6, 0.02, 1.8, COL.hormigon, -0.4, 0, 0)]; nave(P, 1.2, 0.36, 0.7, -0.75, 0.02, -0.25, c, 4);
      for (let k = 0; k < 4; k++) P.push(cil(0.18, 0.18, 0.42, COL.blanco, -1.2 + k * 0.42, 0.02, 0.55, 14), cil(0.185, 0.185, 0.04, c, -1.2 + k * 0.42, 0.44, 0.55, 14));
      for (let k = 0; k < 3; k++) P.push(caja(0.6, 0.06, 0.25, 0x5FAAC9, 0.5, 0.02, -0.5 + k * 0.33));
      P.push(caja(2.6, 0.06, 0.06, COL.azul, 1.9, 0.03, -0.05), caja(2.6, 0.06, 0.06, COL.azul, 1.9, 0.03, 0.08), cil(0.1, 0.1, 0.12, COL.blanco, 3.2, -0.05, 0.0, 10));
      return P;
    },
    embalse(c) { // presa, embalse y canal de irrigación
      const P = [caja(0.22, 0.05, 2.7, c, 0.3, 0.72, 0), caja(0.32, 0.72, 2.6, COL.hormigon, 0.3, 0, 0)];
      for (let k = 0; k < 4; k++) P.push(caja(0.36, 0.2, 0.18, COL.blanco, 0.48, 0.0, -0.45 + k * 0.3));
      P.push(parte(new THREE.CircleGeometry(1.7, 36).rotateX(-Math.PI / 2).scale(1.1, 1, 0.85), 0x5FAAC9, -1.3, 0.5, 0));
      P.push(caja(1.4, 0.05, 0.22, 0x7CC0DA, 1.1, 0, 0.0)); edificio(P, 0.4, 0.22, 0.3, 0.95, 0, 0.75, 1, COL.blanco, 0, c);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) P.push(caja(0.7, 0.02, 0.55, j % 2 ? 0x8FC174 : COL.verde, 2.2 + i * 0.75, 0, -0.35 + j * 0.65));
      return P;
    },
    mina() {
      const P = [], cols = [COL.cobre, 0xC48D5E]; let rPrev = 0.45;
      P.push(parte(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2), 0x6E9A9A, 0, 0.02, 0));
      for (let k = 1; k <= 6; k++) {
        const r = 0.45 + k * 0.34, h = 0.03 + k * 0.07;
        P.push(parte(new THREE.CylinderGeometry(rPrev, rPrev, h, 32, 1, true).translate(0, h / 2, 0), cols[k % 2], 0, 0, 0));
        P.push(parte(new THREE.RingGeometry(rPrev, r, 32).rotateX(-Math.PI / 2), cols[(k + 1) % 2], 0, h, 0));
        rPrev = r;
      }
      for (let k = 0; k < 6; k++) { const a = k * 1.05; P.push(caja(0.1, 0.06, 0.07, COL.amarillo, Math.cos(a) * (0.7 + k * 0.2), 0.08 + k * 0.06, Math.sin(a) * (0.7 + k * 0.2), -a)); }
      nave(P, 0.9, 0.42, 0.55, 3.0, 0, 0.4, COL.cobre, 3); P.push(cil(0.14, 0.14, 0.5, COL.blanco, 3.6, 0, 0.0, 12), cil(0.14, 0.14, 0.5, COL.blanco, 3.6, 0, 0.4, 12));
      P.push(parte(new THREE.ConeGeometry(0.5, 0.42, 12).translate(0, 0.21, 0), COL.cobre, 2.6, 0, -0.75), caja(1.3, 0.05, 0.08, COL.grisOsc, 2.25, 0.3, -0.1, 0, 0, 0.22));
      P.push(parte(new THREE.CircleGeometry(1.0, 24).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8), 0xB9CFCF, 3.6, 0.03, 1.6));
      for (let k = 0; k < 3; k++) P.push(parte(new THREE.CylinderGeometry(0.4, 0.7, 0.35, 7).translate(0, 0.17, 0), 0xA89584, -2.5 + k * 0.7, 0, 1.6 - k * 0.3));
      edificio(P, 0.45, 0.25, 0.3, 3.4, 0, -0.75, 2, COL.blanco);
      return P;
    }
  };
  // nombre en el Excel → modelo
  const POR_NOMBRE = { 'puerto': 'puerto', 'puerto seco': 'logistica', 'aeropuerto': 'aeropuerto', 'peaje': 'peaje', 'central térmica': 'termica',
    'central solar': 'solar', 'transmisión': 'transmision', 'gasoducto': 'ducto', 'planta de tratamiento': 'agua', 'desaladora': 'desaladora',
    'irrigación': 'embalse', 'mina': 'mina' };
  const cache = {};
  function geo(nombre, colorHex) {
    const k = POR_NOMBRE[String(nombre || '').toLowerCase()]; if (!k) return null;
    const clave = k + '_' + colorHex; if (cache[clave]) return cache[clave];
    const g = fusionar(C[k](colorHex)), b = g.boundingBox, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    g.translate(-cx, -Math.min(0, b.min.y), -cz); g.computeBoundingBox(); g.computeBoundingSphere();
    g.userData = { mar: k === 'puerto' || k === 'desaladora', desp: [-cx, -cz] };
    return (cache[clave] = g);
  }
  function camion(c) {   // tractocamión con contenedor, frente hacia +x
    const P = [caja(0.55, 0.2, 0.18, c, -0.1, 0.06, 0), caja(0.18, 0.2, 0.18, COL.blanco, 0.3, 0.06, 0), caja(0.05, 0.08, 0.16, COL.panel, 0.38, 0.15, 0)];
    for (const x of [-0.28, 0.05, 0.3]) for (const z of [-0.08, 0.08]) P.push(parte(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateX(Math.PI / 2), COL.oscuro, x, 0.05, z));
    return fusionar(P);
  }
  function barco(tipo) { return fusionar(buqueLocal(tipo || 'cont', 1)); }
  function tren() {   // locomotora y cuatro vagones tolva, frente hacia +x
    const P = [caja(0.42, 0.2, 0.17, 0x575756, 0.62, 0.04, 0), caja(0.04, 0.1, 0.175, 0xC3261F, 0.84, 0.1, 0), caja(0.12, 0.06, 0.12, 0x3d3d3c, 0.55, 0.24, 0)];
    for (let k = 0; k < 4; k++) { const x = 0.22 - k * 0.36; P.push(caja(0.32, 0.15, 0.17, 0x9FA1A2, x, 0.04, 0), caja(0.28, 0.03, 0.13, 0x6e6f6f, x, 0.19, 0)); }
    P.push(caja(1.86, 0.03, 0.12, COL.oscuro, -0.18, 0.01, 0));
    return fusionar(P);
  }
  window.MAQUETAS = { geo: geo, camion: camion, barco: barco, tren: tren, nombres: Object.keys(POR_NOMBRE) };
})();
