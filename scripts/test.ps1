# Ejecuta todas las pruebas (servidor y cliente) en Docker.
#   powershell -ExecutionPolicy Bypass -File scripts/test.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

docker compose run --rm --build backend-test
if ($LASTEXITCODE -ne 0) { Write-Error 'Fallaron las pruebas del servidor.'; exit $LASTEXITCODE }

docker compose run --rm --build frontend-test
if ($LASTEXITCODE -ne 0) { Write-Error 'Fallaron las pruebas del cliente.'; exit $LASTEXITCODE }

Write-Host 'Todas las pruebas pasaron.' -ForegroundColor Green
