# Mapa de inversión del Perú

PROINVERSIÓN · Dirección de Servicios al Inversionista.

Un solo mapa 3D del territorio nacional, organizado en capítulos (panel izquierdo) y capas que se encienden o apagan (botón «Capas»): departamentos con indicadores, red vial, ferrocarril, cartera de proyectos y sus rutas logísticas, corredores logísticos del PNSILT, centros de acopio y rutas al Puerto Seco San Román (Infraplan, Entregables 1 a 3).

Hoy solo tienen datos los nueve departamentos del Eje Sur; el resto del país está cargado como estructura y se llenará cuando haya información.

- `index.html`: el mapa.
- `territorio.html` y `puerto-seco.html`: redirigen al mapa (enlaces de la versión anterior).

Sitio estático (HTML, CSS y JS; Three.js r159 incluido). Funciona sin internet. Cada cifra indica su fuente; las que faltan confirmar van marcadas «CONFIRMAR». Las ubicaciones son referenciales.

Parámetros: `?cap=terreno|infra|servicios|corredores|cadenas|pseco|sectores|oportunidades|fuentes`, `?proyecto=p_pseco`, `?dep=Puno`, `?cadena=C03`, `?corredor=CRL30`, `?ruta=Ilo_Juliaca`, `?fuentes`, `?estatico` (sin animaciones).

No se indexa en buscadores (`noindex` y `robots.txt`).