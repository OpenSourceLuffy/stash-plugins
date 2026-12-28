<#
.SYNOPSIS
  Installs the isolated RapidOCR service used by Text Semantics.
.PARAMETER Python
  Python executable or launcher arguments, such as "py -3.12".
.PARAMETER Dest
  Install directory. Defaults to %LOCALAPPDATA%\text-semantics-ocr.
.PARAMETER Port
  Service port. Defaults to 11536.
.PARAMETER ListenAll
  Listen on all interfaces for Stash running in Docker or on another computer.
.PARAMETER NoStartup
  Do not add a Startup shortcut; still start the service now.
#>
[CmdletBinding()]
param([string]$Python = "", [string]$Dest = "", [int]$Port = 11536,
      [switch]$ListenAll, [switch]$NoStartup)
$ErrorActionPreference = "Stop"
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Dest) { $Dest = Join-Path $env:LOCALAPPDATA "text-semantics-ocr" }
if (-not $Python) {
  if (Get-Command py -ErrorAction SilentlyContinue) { $Python = "py -3.12" } else { $Python = "python" }
}
if (Test-Path $Python) { $PyExe = $Python; $PyArgs = @() }
else {
  $PyBits = $Python -split "\s+"
  $PyExe = $PyBits[0]
  $PyArgs = @(); if ($PyBits.Count -gt 1) { $PyArgs = $PyBits[1..($PyBits.Count - 1)] }
}
$Venv = Join-Path $Dest "venv"
$VenvPy = Join-Path $Venv "Scripts\python.exe"
$VenvPyw = Join-Path $Venv "Scripts\pythonw.exe"
New-Item -ItemType Directory -Force -Path $Dest | Out-Null
if (-not (Test-Path $VenvPy)) { & $PyExe @PyArgs -m venv $Venv; if ($LASTEXITCODE) { throw "Could not create the OCR virtual environment." } }
Write-Host "Installing RapidOCR and its ONNX Runtime in $Venv ..."
& $VenvPy -m pip install -q --disable-pip-version-check --upgrade pip
& $VenvPy -m pip install -q --disable-pip-version-check -r (Join-Path $Here "requirements.txt")
if ($LASTEXITCODE) { throw "RapidOCR installation failed. Try Python 3.12 with: .\setup.ps1 -Python 'py -3.12'" }
Copy-Item -Force (Join-Path $Here "text_ocr_helper.py") (Join-Path $Dest "text_ocr_helper.py")
$HostName = "127.0.0.1"; if ($ListenAll) { $HostName = "0.0.0.0" }
$HelperArgs = "`"$(Join-Path $Dest 'text_ocr_helper.py')`" --host $HostName --port $Port"
if (-not $NoStartup) {
  $Startup = [Environment]::GetFolderPath("Startup")
  $Shortcut = Join-Path $Startup "Text Semantics OCR.lnk"
  $Shell = New-Object -ComObject WScript.Shell
  $Link = $Shell.CreateShortcut($Shortcut)
  $Link.TargetPath = $VenvPyw; $Link.Arguments = $HelperArgs
  $Link.WorkingDirectory = $Dest; $Link.Description = "RapidOCR for Better Organizing AI Text Semantics"; $Link.Save()
}
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine -like "*text_ocr_helper.py*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Process -FilePath $VenvPyw -ArgumentList $HelperArgs -WorkingDirectory $Dest -WindowStyle Hidden
$Health = $null
for ($i = 0; $i -lt 40 -and -not $Health; $i++) { Start-Sleep -Seconds 1; try { $Health = Invoke-RestMethod "http://127.0.0.1:$Port/health" -TimeoutSec 2 } catch {} }
if (-not $Health -or -not $Health.rapidocr) { throw "RapidOCR service did not start. Check the install in $Dest and run .\venv\Scripts\python.exe .\text_ocr_helper.py from that folder." }
Write-Host "RapidOCR is installed in its own environment and running at http://127.0.0.1:$Port (version $($Health.version))."
if ($ListenAll) { Write-Host "Listening on all interfaces for remote/Docker Stash." }
