# Arma un Excel de trabajo a partir de una base en CSV (por defecto, la plantilla con sus filas «Ejemplo»).
# Una hoja por tabla, con listas desplegables tomadas de los vocabularios, más Léame, Diccionario y Vocabularios.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\crear-excel.ps1 [-Base plantilla] [-Salida plantilla-base-ia.xlsx]
# Abre su propia instancia de Excel, sin ventana, y la cierra al terminar: no toca otros libros abiertos.
param([string]$Base = 'plantilla', [string]$Salida = 'plantilla-base-ia.xlsx')
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
if (-not [IO.Path]::IsPathRooted($Base)) { $Base = Join-Path $raiz $Base }
if (-not [IO.Path]::IsPathRooted($Salida)) { $Salida = Join-Path $raiz $Salida }
$dic = @(Import-Csv (Join-Path $raiz 'esquema\diccionario.csv') -Encoding UTF8)
$vocFilas = @(Import-Csv (Join-Path $raiz 'esquema\vocabularios.csv') -Encoding UTF8)
$tablas = @($dic | ForEach-Object { $_.tabla } | Select-Object -Unique)
# Se escribe celda por celda y siempre con texto: PowerShell 5.1 fija el tipo del primer valor que recibe Value2 y rechaza
# después otros tipos. Los números van por .Formula, en formato invariante (punto decimal).
function Volcar($hoja, $m) { for ($i = 0; $i -lt $m.GetLength(0); $i++) { for ($j = 0; $j -lt $m.GetLength(1); $j++) { $v = $m[$i, $j]; if ($v -ne $null -and "$v" -ne '') { $cel = $hoja.Cells.Item($i + 1, $j + 1); if ($v -is [double]) { $cel.Formula = $v.ToString('R', [Globalization.CultureInfo]::InvariantCulture) } else { $cel.Value2 = [string]$v } } } } }
$ROJO = 0x1F26C3   # #C3261F en formato BGR de Excel
$GRIS = 0x565757

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false; $xl.ScreenUpdating = $false
try {
  $wb = $xl.Workbooks.Add()
  while ($wb.Worksheets.Count -lt ($tablas.Count + 3)) { [void]$wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)) }
  function Cab($ws, $n) { $r = $ws.Range($ws.Cells.Item(1, 1), $ws.Cells.Item(1, $n)); $r.Font.Bold = $true; $r.Font.Color = 0xFFFFFF; $r.Interior.Color = $ROJO; $ws.Activate(); $xl.ActiveWindow.SplitRow = 1; $xl.ActiveWindow.FreezePanes = $true }
  function Celda($v) { $s = [string]$v; if ($s -match '^[\d\-\.,/ %]+$' -and $s -match '\d') { return "'" + $s }; return $s }

  # Léame
  $ws = $wb.Worksheets.Item(1); $ws.Name = 'Léame'
  $lineas = @(
    'Plantilla de base de conocimiento DSI para IA generativa', '',
    'Cada hoja es una tabla. La primera fila trae los nombres de los campos: no los cambie.',
    'Las celdas con lista desplegable solo aceptan los valores de la hoja Vocabularios.',
    'Los números van con punto decimal y sin separador de miles (350.5). Las fechas, como AAAA-MM-DD.',
    'Los identificadores van en minúsculas, sin tildes ni espacios, con el prefijo de su tipo (fue_, pry_, ter_, hec_...).',
    'Toda fila lleva fuente y nivel de acceso: Público, Interno o Reservado. Nunca más abierto que su fuente.',
    'Las filas con estado «Ejemplo» son de muestra: bórrelas antes de cargar datos reales.',
    'Si una cifra no está clara, márquela CONFIRMAR y explique por qué en observacion. No invente datos.',
    'No registre datos de personas naturales (nombres, correos, teléfonos): solo instituciones.', '',
    'Para pasar este Excel a CSV y validarlo:',
    '  herramientas\excel-a-csv.ps1 -Archivo <este archivo> -Destino <carpeta>',
    '  herramientas\validar-base.ps1 -Base <carpeta> -Exportar', '',
    'El significado de cada campo está en la hoja Diccionario.')
  for ($i = 0; $i -lt $lineas.Count; $i++) { if ($lineas[$i]) { $ws.Cells.Item($i + 1, 1).Value2 = $lineas[$i] } }
  $ws.Cells.Item(1, 1).Font.Size = 16; $ws.Cells.Item(1, 1).Font.Bold = $true; $ws.Cells.Item(1, 1).Font.Color = $ROJO
  $ws.Columns.Item(1).ColumnWidth = 110

  # Vocabularios: una columna por vocabulario, con nombre definido v_<vocabulario>
  $wsV = $wb.Worksheets.Item($tablas.Count + 3); $wsV.Name = 'Vocabularios'
  $vocs = @($vocFilas | ForEach-Object { $_.vocabulario } | Select-Object -Unique)
  for ($j = 0; $j -lt $vocs.Count; $j++) {
    $vals = @($vocFilas | Where-Object { $_.vocabulario -eq $vocs[$j] } | ForEach-Object { $_.valor })
    $wsV.Cells.Item(1, $j + 1).Value2 = $vocs[$j]
    for ($i = 0; $i -lt $vals.Count; $i++) { $wsV.Cells.Item($i + 2, $j + 1).Value2 = (Celda $vals[$i]) }
    [void]$wb.Names.Add('v_' + $vocs[$j], $wsV.Range($wsV.Cells.Item(2, $j + 1), $wsV.Cells.Item($vals.Count + 1, $j + 1)))
  }
  Cab $wsV $vocs.Count; [void]$wsV.Columns.AutoFit()

  # Diccionario
  $wsD = $wb.Worksheets.Item($tablas.Count + 2); $wsD.Name = 'Diccionario'
  $colsD = 'tabla', 'campo', 'tipo', 'obligatorio', 'regla', 'definicion', 'ejemplo'
  $m = [Array]::CreateInstance([object], ($dic.Count + 1), $colsD.Count)
  for ($j = 0; $j -lt $colsD.Count; $j++) { $m[0, $j] = $colsD[$j]; for ($i = 0; $i -lt $dic.Count; $i++) { $m[($i + 1), $j] = (Celda $dic[$i].($colsD[$j])) } }
  Volcar $wsD $m
  Cab $wsD $colsD.Count; [void]$wsD.Columns.AutoFit(); $wsD.Columns.Item(6).ColumnWidth = 80; $wsD.Columns.Item(6).WrapText = $true

  # Una hoja por tabla
  $FILAS_VALID = 2000
  for ($k = 0; $k -lt $tablas.Count; $k++) {
    $t = $tablas[$k]; $campos = @($dic | Where-Object { $_.tabla -eq $t })
    $ws = $wb.Worksheets.Item($k + 2); $ws.Name = $t
    $ruta = Join-Path $Base ($campos[0].archivo.Replace('/', '\'))
    $datos = if (Test-Path $ruta) { @(Import-Csv $ruta -Encoding UTF8) } else { @() }
    for ($j = 0; $j -lt $campos.Count; $j++) {
      $c = $campos[$j]; $col = $ws.Columns.Item($j + 1)
      if ($c.tipo -notin 'entero', 'decimal') { $col.NumberFormat = '@' }
      if ($c.tipo -eq 'lista') {
        $rg = $ws.Range($ws.Cells.Item(2, $j + 1), $ws.Cells.Item($FILAS_VALID, $j + 1))
        $rg.Validation.Delete(); [void]$rg.Validation.Add(3, 1, 1, '=v_' + $c.regla)
        $rg.Validation.ErrorMessage = "Elija un valor de la lista $($c.regla) (hoja Vocabularios)."
      }
    }
    $m = [Array]::CreateInstance([object], ($datos.Count + 1), $campos.Count)
    for ($j = 0; $j -lt $campos.Count; $j++) {
      $m[0, $j] = $campos[$j].campo
      for ($i = 0; $i -lt $datos.Count; $i++) {
        $v = [string]$datos[$i].($campos[$j].campo)
        $m[($i + 1), $j] = if ($v -and $campos[$j].tipo -in 'entero', 'decimal') { [double]::Parse($v, [Globalization.CultureInfo]::InvariantCulture) } elseif ($campos[$j].tipo -in 'entero', 'decimal') { $null } else { $v }
      }
    }
    Volcar $ws $m
    for ($j = 0; $j -lt $campos.Count; $j++) { $cc = $ws.Cells.Item(1, $j + 1); [void]$cc.AddComment(($campos[$j].definicion + $(if ($campos[$j].obligatorio -eq 'Sí') { ' (obligatorio)' } else { '' }))); $cc.Comment.Shape.Width = 220; $cc.Comment.Shape.Height = 70 }
    Cab $ws $campos.Count
    [void]$ws.Range($ws.Cells.Item(1, 1), $ws.Cells.Item(1, $campos.Count)).AutoFilter()
    [void]$ws.Columns.AutoFit()
    for ($j = 1; $j -le $campos.Count; $j++) { if ($ws.Columns.Item($j).ColumnWidth -gt 60) { $ws.Columns.Item($j).ColumnWidth = 60 } }
    $ws.Tab.Color = $(if ($t -in 'conciliacion', 'bitacora') { $GRIS } else { $ROJO })
  }
  $wb.Worksheets.Item(1).Activate()
  if (Test-Path $Salida) { Remove-Item $Salida }
  $wb.SaveAs($Salida, 51)
  $wb.Close($false)
  Write-Output "Listo: $Salida"
} finally {
  $xl.Quit()
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
