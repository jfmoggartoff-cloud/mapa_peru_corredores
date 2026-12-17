# Pasa un Excel armado con crear-excel.ps1 a la carpeta de CSV que lee validar-base.ps1.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\excel-a-csv.ps1 -Archivo base.xlsx -Destino mi-base
# Abre su propia instancia de Excel, sin ventana, en solo lectura, y la cierra al terminar.
param([Parameter(Mandatory = $true)][string]$Archivo, [Parameter(Mandatory = $true)][string]$Destino)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
if (-not [IO.Path]::IsPathRooted($Archivo)) { $Archivo = Join-Path $raiz $Archivo }
if (-not [IO.Path]::IsPathRooted($Destino)) { $Destino = Join-Path $raiz $Destino }
$dic = @(Import-Csv (Join-Path $raiz 'esquema\diccionario.csv') -Encoding UTF8)
$tablas = @($dic | ForEach-Object { $_.tabla } | Select-Object -Unique)
$inv = [Globalization.CultureInfo]::InvariantCulture
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
try {
  $wb = $xl.Workbooks.Open($Archivo, 0, $true)
  foreach ($t in $tablas) {
    $campos = @($dic | Where-Object { $_.tabla -eq $t })
    $ws = $null; foreach ($h in $wb.Worksheets) { if ($h.Name -eq $t) { $ws = $h } }
    if (-not $ws) { Write-Output "Aviso: el Excel no tiene la hoja $t"; continue }
    $ur = $ws.UsedRange; $nf = $ur.Row + $ur.Rows.Count - 1
    $cab = @{}; for ($j = 1; $j -le ($ur.Column + $ur.Columns.Count - 1); $j++) { $n = [string]$ws.Cells.Item(1, $j).Value2; if ($n) { $cab[$n] = $j } }
    $filas = New-Object System.Collections.ArrayList
    for ($i = 2; $i -le $nf; $i++) {
      $o = [ordered]@{}; $vacia = $true
      foreach ($c in $campos) {
        $v = if ($cab.ContainsKey($c.campo)) { $ws.Cells.Item($i, $cab[$c.campo]).Value2 } else { $null }
        if ($v -is [double]) { $v = if ($c.tipo -eq 'entero') { ([long][math]::Round($v)).ToString($inv) } else { $v.ToString('R', $inv) } }
        $v = ([string]$v).Trim(); if ($v) { $vacia = $false }
        $o[$c.campo] = $v
      }
      if (-not $vacia) { [void]$filas.Add([pscustomobject]$o) }
    }
    $ruta = Join-Path $Destino ($campos[0].archivo.Replace('/', '\'))
    New-Item -ItemType Directory -Force (Split-Path $ruta) | Out-Null
    if ($filas.Count) { $filas | Export-Csv $ruta -NoTypeInformation -Encoding UTF8 } else { [IO.File]::WriteAllText($ruta, ((($campos | ForEach-Object { '"' + $_.campo + '"' }) -join ',') + "`r`n"), (New-Object Text.UTF8Encoding $true)) }
    Write-Output ('{0,-13} {1,6} filas' -f $t, $filas.Count)
  }
  $wb.Close($false)
} finally {
  $xl.Quit()
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
Write-Output "CSV en $Destino. Los GeoJSON (04_geo) se copian aparte."
