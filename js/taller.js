/* Taller de modelos 3D: arma las maquetas en un hilo aparte, para que el mapa no se trabe mientras tanto.
   app.js le pide un modelo a la vez. Si el navegador no permite hilos (por ejemplo, al abrir index.html sin servidor), app.js los arma en los ratos libres. */
self.window = self;
importScripts('three.min.js', 'maquetas.js', 'modelos-proyecto.js');
self.onmessage = function (e) {
  var p = e.data, g = self.MAQUETAS.geo(p.nombre, p.color, p.giro, p.q); if (!g) { self.postMessage({ clave: p.clave }); return; }
  var at = {}, pasa = [];
  Object.keys(g.attributes).forEach(function (n) { var a = g.attributes[n]; at[n] = { v: a.array, t: a.itemSize, n: a.normalized }; pasa.push(a.array.buffer); });
  self.postMessage({ clave: p.clave, at: at, min: g.boundingBox.min.toArray(), max: g.boundingBox.max.toArray(), datos: g.userData }, pasa);
  self.MAQUETAS.olvidar(p.clave);
};
