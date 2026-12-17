# Valida una base armada con la plantilla y, con -Exportar, arma los paquetes por nivel de acceso.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\validar-base.ps1 -Base plantilla [-Exportar]
# Lee el esquema de ..\esquema (diccionario.csv y vocabularios.csv). No modifica los datos.
param([Parameter(Mandatory = $true)][string]$Base, [switch]$Exportar)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
if (-not [IO.Path]::IsPathRooted($Base)) { $Base = Join-Path $raiz $Base }
$Base = (Resolve-Path $Base).Path
$dic = Import-Csv (Join-Path $raiz 'esquema\diccionario.csv') -Encoding UTF8
$vocFilas = Import-Csv (Join-Path $raiz 'esquema\vocabularios.csv') -Encoding UTF8

$errores = New-Object System.Collections.Generic.List[string]
$avisos = New-Object System.Collections.Generic.List[string]
function Err($m) { $errores.Add($m) }
function Avi($m) { $avisos.Add($m) }

$VOC = @{}; $PREFIJO = @{}
foreach ($v in $vocFilas) { if (-not $VOC[$v.vocabulario]) { $VOC[$v.vocabulario] = @{} }; $VOC[$v.vocabulario][$v.valor] = 1; if ($v.vocabulario -eq 'tipo_entidad') { $PREFIJO[$v.valor] = $v.prefijo } }
$NIVEL = @{ 'Público' = 0; 'Interno' = 1; 'Reservado' = 2 }
$TABLAS = [ordered]@{}
foreach ($d in $dic) { if (-not $TABLAS.Contains($d.tabla)) { $TABLAS[$d.tabla] = @{ archivo = $d.archivo; campos = New-Object System.Collections.Generic.List[object] } }; $TABLAS[$d.tabla].campos.Add($d) }

# 1. Leer tablas
$DATOS = @{}
foreach ($t in $TABLAS.Keys) {
  $ruta = Join-Path $Base ($TABLAS[$t].archivo.Replace('/', '\'))
  if (-not (Test-Path $ruta)) { Err "[$t] falta el archivo $($TABLAS[$t].archivo)"; $DATOS[$t] = @(); continue }
  $filas = @(Import-Csv $ruta -Encoding UTF8)
  $cab = (Get-Content $ruta -TotalCount 1 -Encoding UTF8) -split ',' | ForEach-Object { $_.Trim('"').TrimStart([char]0xFEFF) }
  foreach ($c in $TABLAS[$t].campos) { if ($cab -notcontains $c.campo) { Err "[$t] falta la columna $($c.campo)" } }
  foreach ($c in $cab) { if (-not ($TABLAS[$t].campos | Where-Object { $_.campo -eq $c })) { Avi "[$t] columna no prevista en el diccionario: $c" } }
  $DATOS[$t] = $filas
}

# 2. Índices de identificadores
$IDX = @{}
foreach ($t in $TABLAS.Keys) {
  $cid = $TABLAS[$t].campos | Where-Object { $_.tipo -eq 'id' } | Select-Object -First 1
  if (-not $cid) { continue }
  $IDX[$t] = @{}
  $n = 1
  foreach ($f in $DATOS[$t]) {
    $n++; $v = $f.($cid.campo)
    if (-not $v) { continue }
    if ($IDX[$t].ContainsKey($v)) { Err "[$t] fila $n`: identificador repetido $v" } else { $IDX[$t][$v] = $f }
  }
}
$TIPO_ENT = @{}; foreach ($e in $DATOS['entidades']) { $TIPO_ENT[$e.id_entidad] = $e.tipo_entidad }

# 3. Reglas por campo
function Palabras($s) { if (-not $s) { return 0 }; return @($s -split '\s+' | Where-Object { $_ }).Count }
foreach ($t in $TABLAS.Keys) {
  $n = 1
  foreach ($f in $DATOS[$t]) {
    $n++; $donde = "[$t] fila $n"
    foreach ($c in $TABLAS[$t].campos) {
      $v = [string]$f.($c.campo); $v = $v.Trim()
      if (-not $v) { if ($c.obligatorio -eq 'Sí' -and $c.regla -ne 'magnitud_o_texto') { Err "$donde`: falta $($c.campo)" }; continue }
      switch ($c.tipo) {
        'entero' { if ($v -notmatch '^-?\d+$') { Err "$donde`: $($c.campo) debe ser un entero sin separadores («$v»)" } }
        'decimal' { if ($v -notmatch '^-?\d+(\.\d+)?$') { Err "$donde`: $($c.campo) debe ser un número con punto decimal y sin separador de miles («$v»)" } }
        'fecha' { if ($v -notmatch '^\d{4}(-\d{2}(-\d{2})?)?$') { Err "$donde`: $($c.campo) debe ser AAAA-MM-DD, AAAA-MM o AAAA («$v»)" } }
        'lista' { if (-not $VOC[$c.regla] -or -not $VOC[$c.regla].ContainsKey($v)) { Err "$donde`: $($c.campo) «$v» no está en el vocabulario $($c.regla)" } }
        'ref' { if (-not $IDX[$c.regla] -or -not $IDX[$c.regla].ContainsKey($v)) { Err "$donde`: $($c.campo) «$v» no existe en $($c.regla)" } }
        'lista_ids' { foreach ($x in ($v -split '\|')) { $x = $x.Trim(); if ($x -and -not $IDX[$c.regla].ContainsKey($x)) { Err "$donde`: $($c.campo) menciona «$x», que no existe en $($c.regla)" } } }
        'id' {
          if ($c.regla -eq 'tipo_entidad') { $p = $PREFIJO[$f.tipo_entidad]; if ($p -and -not $v.StartsWith($p)) { Err "$donde`: $v debe empezar con $p por ser $($f.tipo_entidad)" } }
          elseif ($c.regla -and -not $v.StartsWith($c.regla)) { Err "$donde`: $v debe empezar con $($c.regla)" }
          if ($c.regla -and $v -notmatch '^[a-z0-9_]+$') { Err "$donde`: $v solo puede tener minúsculas sin tildes, números y _" }
        }
      }
      if ($c.regla -eq 'ubigeo' -and $v -notmatch '^\d{2}(\d{2}(\d{2})?)?$') { Err "$donde`: ubigeo «$v» debe tener 2, 4 o 6 dígitos" }
      if ($c.regla -match '^max_palabras:(\d+)$' -and (Palabras $v) -gt [int]$Matches[1]) { Avi "$donde`: $($c.campo) supera $($Matches[1]) palabras" }
      if ($c.regla -match '^palabras:(\d+)-(\d+)$' -and $f.tipo_fragmento -eq 'Texto de la fuente') {
        $np = Palabras $v; if ($np -lt [int]$Matches[1] -or $np -gt [int]$Matches[2]) { Avi "$donde`: el texto tiene $np palabras (se recomiendan $($Matches[1]) a $($Matches[2]))" }
      }
      if ($c.campo -eq 'lat' -and $v -match '^-?\d' -and ([double]$v -lt -19 -or [double]$v -gt 0.5)) { Avi "$donde`: latitud $v fuera del Perú" }
      if ($c.campo -eq 'lon' -and $v -match '^-?\d' -and ([double]$v -lt -82 -or [double]$v -gt -68)) { Avi "$donde`: longitud $v fuera del Perú" }
    }
    if ($t -eq 'hechos' -and -not $f.magnitud -and -not $f.valor_texto) { Err "$donde`: debe tener magnitud o valor_texto" }
    if ($t -eq 'proyectos' -and $TIPO_ENT[$f.id_entidad] -and $TIPO_ENT[$f.id_entidad] -ne 'proyecto') { Err "$donde`: $($f.id_entidad) no es de tipo proyecto" }
    if ($t -eq 'relaciones' -and $f.naturaleza_vinculo -eq 'Deducido' -and $f.estado_validacion -notin 'CONFIRMAR', 'Validado', 'Ejemplo') { Avi "$donde`: un vínculo deducido debería ir con estado CONFIRMAR" }
    # Nivel de acceso: un registro nunca puede ser más abierto que su fuente
    if ($f.PSObject.Properties['nivel_acceso'] -and $f.PSObject.Properties['id_fuente'] -and $IDX['fuentes'].ContainsKey([string]$f.id_fuente)) {
      $nf = $NIVEL[$IDX['fuentes'][$f.id_fuente].nivel_acceso]; $nr = $NIVEL[$f.nivel_acceso]
      if ($t -ne 'fuentes' -and $nf -ne $null -and $nr -ne $null -and $nr -lt $nf) { Err "$donde`: es $($f.nivel_acceso) pero su fuente $($f.id_fuente) es $($IDX['fuentes'][$f.id_fuente].nivel_acceso)" }
    }
    if ($t -eq 'fragmentos' -and $f.hechos) {
      foreach ($x in ($f.hechos -split '\|')) { $h = $IDX['hechos'][$x.Trim()]; if ($h -and $NIVEL[$f.nivel_acceso] -lt $NIVEL[$h.nivel_acceso]) { Err "$donde`: es $($f.nivel_acceso) pero contiene el hecho $x, que es $($h.nivel_acceso)" } }
    }
  }
}

# 4. Hechos repetidos y filas de ejemplo
$vistos = @{}
foreach ($h in $DATOS['hechos']) {
  $k = ($h.id_entidad, $h.indicador, $h.unidad, $h.anio, $h.periodo, $h.escenario, $h.id_fuente) -join '|'
  if ($vistos[$k]) { Avi "[hechos] $($h.id_hecho) repite a $($vistos[$k]) (misma entidad, indicador, unidad, año, escenario y fuente)" } else { $vistos[$k] = $h.id_hecho }
}
$nej = 0; foreach ($t in $TABLAS.Keys) { $nej += @($DATOS[$t] | Where-Object { $_.estado_validacion -eq 'Ejemplo' }).Count }
if ($nej) { Avi "Quedan $nej filas con estado «Ejemplo»: bórrelas antes de cargar datos reales." }

# 5. GeoJSON: cada elemento apunta a una entidad
Get-ChildItem (Join-Path $Base '04_geo') -Filter *.geojson -ErrorAction SilentlyContinue | ForEach-Object {
  $g = [IO.File]::ReadAllText($_.FullName) | ConvertFrom-Json
  $i = 0
  foreach ($ft in $g.features) { $i++; $id = $ft.properties.id_entidad; if (-not $id) { Err "[geo] $($_.Name) elemento $i sin id_entidad" } elseif (-not $IDX['entidades'].ContainsKey($id)) { Err "[geo] $($_.Name) elemento $i`: $id no existe en entidades" } }
}

# 6. Reporte
$salida = Join-Path $Base '_salida'
New-Item -ItemType Directory -Force $salida | Out-Null
$res = foreach ($t in $TABLAS.Keys) { '  {0,-13} {1,6} filas' -f $t, @($DATOS[$t]).Count }
$rep = @("Validación de $Base", "Fecha: $(Get-Date -Format 'yyyy-MM-dd HH:mm')", '', 'Registros:') + $res + @('', "Errores: $($errores.Count)") + ($errores | ForEach-Object { '  - ' + $_ }) + @('', "Avisos: $($avisos.Count)") + ($avisos | ForEach-Object { '  - ' + $_ })
[IO.File]::WriteAllLines((Join-Path $salida 'reporte-validacion.txt'), [string[]]$rep, (New-Object Text.UTF8Encoding $true))

# 7. Paquetes por nivel de acceso (solo si no hay errores). Reservado nunca se exporta.
if ($Exportar) {
  if ($errores.Count) { Write-Output 'No se exporta: hay errores. Corríjalos y vuelva a validar.' }
  else {
    foreach ($paq in @(@{ n = 'publico'; max = 0 }, @{ n = 'interno'; max = 1 })) {
      $dest = Join-Path $salida $paq.n
      if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
      foreach ($t in $TABLAS.Keys) {
        if ($t -eq 'bitacora' -or ($t -eq 'conciliacion' -and $paq.max -eq 0)) { continue }
        $filas = @($DATOS[$t] | Where-Object { $_.estado_validacion -ne 'Ejemplo' -and (-not $_.PSObject.Properties['nivel_acceso'] -or $NIVEL[$_.nivel_acceso] -le $paq.max) })
        $ruta = Join-Path $dest ($TABLAS[$t].archivo.Replace('/', '\'))
        New-Item -ItemType Directory -Force (Split-Path $ruta) | Out-Null
        if ($filas.Count) { $filas | Export-Csv $ruta -NoTypeInformation -Encoding UTF8 } else { [IO.File]::WriteAllText($ruta, ((($TABLAS[$t].campos | ForEach-Object { '"' + $_.campo + '"' }) -join ',') + "`r`n"), (New-Object Text.UTF8Encoding $true)) }
        if ($t -eq 'fragmentos') {
          # Un fragmento por línea, con sus metadatos y la cita lista para mostrar
          $lineas = foreach ($f in $filas) {
            $fu = $IDX['fuentes'][$f.id_fuente]
            $pag = if ($f.pagina_inicio) { if ($f.pagina_fin -and $f.pagina_fin -ne $f.pagina_inicio) { "págs. $($f.pagina_inicio)-$($f.pagina_fin)" } else { "pág. $($f.pagina_inicio)" } } else { '' }
            [ordered]@{ id = $f.id_fragmento; texto = $f.texto; resumen = $f.resumen; seccion = $f.seccion; tipo = $f.tipo_fragmento
              cita = (@($fu.titulo, $fu.entidad_autora, $fu.fecha_documento, $pag) | Where-Object { $_ }) -join ', '
              id_fuente = $f.id_fuente; nivel_acceso = $f.nivel_acceso; estado_validacion = $f.estado_validacion; idioma = $f.idioma
              entidades = @($f.entidades -split '\|' | Where-Object { $_ }); hechos = @($f.hechos -split '\|' | Where-Object { $_ }); palabras_clave = @($f.palabras_clave -split '\|' | Where-Object { $_ }) } | ConvertTo-Json -Compress -Depth 3
          }
          [IO.File]::WriteAllLines((Join-Path $dest 'fragmentos.jsonl'), [string[]]@($lineas), (New-Object Text.UTF8Encoding $false))
        }
      }
      Get-ChildItem (Join-Path $Base '04_geo') -Filter *.geojson -ErrorAction SilentlyContinue | ForEach-Object {
        $g = [IO.File]::ReadAllText($_.FullName) | ConvertFrom-Json
        $ok = @($g.features | Where-Object { $e = $IDX['entidades'][$_.properties.id_entidad]; $e -and $e.estado_validacion -ne 'Ejemplo' -and $NIVEL[$e.nivel_acceso] -le $paq.max })
        if ($ok.Count) { $g.features = $ok; New-Item -ItemType Directory -Force (Join-Path $dest '04_geo') | Out-Null; [IO.File]::WriteAllText((Join-Path $dest "04_geo\$($_.Name)"), ($g | ConvertTo-Json -Compress -Depth 20), (New-Object Text.UTF8Encoding $false)) }
      }
    }
    Write-Output "Paquetes listos en $salida\publico y $salida\interno (sin filas Ejemplo ni Reservado)."
  }
}
Write-Output ('{0} errores y {1} avisos. Reporte: {2}' -f $errores.Count, $avisos.Count, (Join-Path $salida 'reporte-validacion.txt'))
if ($errores.Count) { $errores | Select-Object -First 15 | ForEach-Object { Write-Output ('  ERROR ' + $_) } }
