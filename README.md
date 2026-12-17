# Plantilla de base de conocimiento DSI para IA generativa

Formato común para convertir los documentos de la DSI (presentaciones, informes, estudios, bases) en una base de datos que una IA generativa pueda consultar y citar. Un agente de conversión (en otra cuenta) llena la plantilla; la DSI la valida y arma los paquetes que se cargan en el agente de consultas.

Sigue el modelo de la base unificada del mapa (`mapa-eje-sur/base-unificada/`, inspirado en Infraplan) y le agrega una capa de texto para la búsqueda.

## Estructura

| Bloque | Archivo | Qué guarda | Para qué sirve en las consultas |
|---|---|---|---|
| `00_fuentes` | `fuentes.csv` | Un documento por fila: título, autor institucional, fecha, versión y **nivel de acceso** | Citar y respetar el acceso |
| `01_entidades` | `entidades.csv`, `proyectos.csv` | Territorios (ubigeo), proyectos, nodos, rutas, corredores, cadenas e instituciones, con id estable y sinónimos | Unir datos de documentos distintos y reconocer nombres |
| `02_hechos` | `hechos.csv` | Tabla larga: entidad, indicador, magnitud, unidad, año, naturaleza, fuente y página | Cifras exactas sin mezclar lo proyectado con lo real |
| `03_relaciones` | `relaciones.csv` | Sujeto → relación → objeto, con fuente y si fue declarado o deducido | Responder «qué se relaciona con X» |
| `04_geo` | `*.geojson` | Geometrías en WGS84 con `id_entidad` | Mapas y cercanía |
| `05_fragmentos` | `fragmentos.csv` | Texto de los documentos en trozos de 300 a 800 palabras, con sección, páginas y las entidades y cifras que menciona | El material que la IA busca y cita |
| `06_glosario` | `glosario.csv` | Términos, siglas, sinónimos y equivalente en inglés | Entender preguntas formuladas de distintas formas |
| `99_control` | `conciliacion.csv`, `bitacora.csv` | Diferencias entre fuentes y registro de cargas | Auditoría |

El significado de cada campo y sus reglas están en `esquema/diccionario.csv`; las listas cerradas (nivel de acceso, naturaleza del dato, sectores, tipos de relación...) en `esquema/vocabularios.csv`. Las herramientas leen esos dos archivos: para cambiar el formato, se editan ahí.

**Niveles de acceso.** Cada fila es `Público`, `Interno` o `Reservado`, y nunca más abierta que su fuente. El validador lo controla y arma un paquete por nivel. `Reservado` no sale nunca.

## Contenido de la carpeta

- `plantilla/`: la base vacía, con filas de muestra marcadas «Ejemplo» (datos ficticios).
- `plantilla-base-ia.xlsx`: la misma plantilla en Excel. Una hoja por tabla, con listas desplegables, una nota en cada encabezado, más las hojas Léame, Diccionario y Vocabularios.
- `INSTRUCCIONES-AGENTE.md`: instrucciones para el agente de conversión (proceso, reglas, prefijos, casos difíciles, lista de verificación).
- `INSTRUCCIONES-CONSULTA.md`: instrucciones para el agente que responde preguntas (citar, distinguir proyecciones, avisar CONFIRMAR, límites).
- `ejemplo-eje-sur/`: **ejemplo trabajado.** Es la base del mapa del Eje Sur convertida a este formato: 10 fuentes, 244 entidades, 34 proyectos, 607 hechos, 433 relaciones, 79 fragmentos («fichas generadas» con los datos) y 12 términos de glosario. También está en Excel (`ejemplo-eje-sur.xlsx`) y trae sus paquetes en `_salida/publico` y `_salida/interno`.
- `herramientas/` (PowerShell 5.1, sin instalar nada):
  - `validar-base.ps1 -Base <carpeta> [-Exportar]`: revisa columnas, tipos, identificadores y prefijos, referencias entre tablas, vocabularios, niveles de acceso, hechos repetidos, filas «Ejemplo» y GeoJSON. Escribe `_salida/reporte-validacion.txt`. Con `-Exportar`, y solo si no hay errores, arma `_salida/publico/` y `_salida/interno/` con los CSV filtrados, `fragmentos.jsonl` (un fragmento por línea, con su cita lista) y el GeoJSON.
  - `crear-excel.ps1 [-Base <carpeta>] [-Salida <archivo.xlsx>]`: arma el Excel de trabajo a partir de los CSV.
  - `excel-a-csv.ps1 -Archivo <archivo.xlsx> -Destino <carpeta>`: devuelve el Excel a CSV para validarlo.
  - `convertir-eje-sur.ps1`: rehace `ejemplo-eje-sur/` desde `mapa-eje-sur/base-unificada/`. No agrega cifras.

## Cómo se usa

1. **Configurar el agente de conversión:** pegar `INSTRUCCIONES-AGENTE.md` como instrucciones y subir `esquema/` y la base acumulada como conocimiento.
2. **Convertir:** entregarle los documentos. Devuelve CSV por tabla (o el Excel llenado).
3. **Validar:** guardar los CSV en una carpeta con la estructura de `plantilla/` (o pasar el Excel con `excel-a-csv.ps1`) y correr:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\validar-base.ps1 -Base <carpeta> -Exportar
   ```
   Corregir hasta que diga «0 errores». Los avisos se revisan, pero no bloquean.
4. **Cargar el agente de consultas** con el paquete del nivel que corresponde (`_salida/publico` o `_salida/interno`) y las instrucciones de `INSTRUCCIONES-CONSULTA.md`.

## Cómo se prueba

- `validar-base.ps1 -Base plantilla`: 0 errores; avisa que la plantilla tiene 15 filas «Ejemplo» y un fragmento de muestra corto.
- `validar-base.ps1 -Base ejemplo-eje-sur -Exportar`: 0 errores y 12 avisos esperados (5 coordenadas de puertos secos de Brasil fuera del Perú y 7 hechos que la base original repite).
- Ida y vuelta: `crear-excel.ps1` → `excel-a-csv.ps1` → `validar-base.ps1` da 0 errores. Solo cambian espacios sobrantes al inicio o al final de 18 textos.

## Estado (15/12/2026)

- Construido y probado con las pruebas anteriores. Los scripts abren su propia instancia de Excel sin ventana y la cierran; no tocan otros libros.
- En el ejemplo, las 73 relaciones deducidas (cadena → ruta y cadena → nodo) van en CONFIRMAR, y las fichas generadas lo muestran junto a cada vínculo. Las cifras de referencia pública aproximada quedaron como `Interno`, porque no alimentan el mapa.
- Al convertir, el validador encontró en la base original años escritos como periodos («2024–2025», «Actual»); el conversor los pasa a `periodo`.

## Pendientes (decisiones de la DSI)

- **Dónde vivirá el agente** (un Proyecto de Claude en la otra cuenta, Claude Code u otra plataforma). Las instrucciones sirven para un Proyecto de Claude. Si será un script, hay que adaptar el formato de entrega.
- **Alcance:** solo el Eje Sur, toda la cartera DSI o cualquier documento. El formato ya admite todo el país (ubigeo y tipos de entidad genéricos).
- **Información interna:** si se mezclará con la pública. El nivel de acceso ya es obligatorio en cada fila.
- **Glosario:** las definiciones del ejemplo las redactó Claude. Las de ICCR, PNSILT y costo generalizado están en CONFIRMAR.
- Autoría de las fuentes PPTX y PDF del Eje Sur: figura «PROINVERSIÓN (CONFIRMAR)».

## Cómo se publica

No se publica en la web: es material de trabajo. Lo que se entrega a otra cuenta son las instrucciones, `esquema/` y los paquetes de `_salida/`. El paquete `interno` no debe subirse a un agente ni a un repositorio públicos. Las carpetas `_salida/` se regeneran con el validador.
