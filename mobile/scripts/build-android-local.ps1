param(
  [ValidateSet('aab', 'apk')]
  [string]$Format = 'aab',
  [switch]$Prebuild,
  [switch]$AllowDebugSigning,
  [switch]$Clean
)

$ErrorActionPreference = 'Stop'

$MobileDir = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $MobileDir

if (-not $env:JAVA_HOME -or -not (Test-Path $env:JAVA_HOME)) {
  if (Test-Path 'C:\Program Files\Java\jdk-21') {
    $env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
  }
}
if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
  $defaultSdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
  if (Test-Path $defaultSdk) {
    $env:ANDROID_HOME = $defaultSdk
  }
}
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:USERPROFILE\AppData\AndroidCLI;$env:PATH"

$signingFile = Join-Path $MobileDir 'android-signing.properties'
if ($Format -eq 'aab' -and -not (Test-Path $signingFile) -and -not $AllowDebugSigning) {
  Write-Host ''
  Write-Host 'ATENCION: Falta mobile\android-signing.properties con el keystore oficial de Play Store.' -ForegroundColor Yellow
  Write-Host 'Para generarlo gratis sin gastar cuota de EAS:' -ForegroundColor Cyan
  Write-Host '  1. En una terminal interactiva ejecuta: npx eas-cli credentials -p android'
  Write-Host '  2. Elige: production -> Keystore -> Download existing keystore'
  Write-Host '  3. Copia mobile\android-signing.properties.example a mobile\android-signing.properties con esos valores.'
  Write-Host '  (Si solo quieres probar el .aab con firma debug, pasa -AllowDebugSigning).'
  Write-Host ''
  exit 1
}

if (Test-Path 'eas.json') {
  $eas = Get-Content 'eas.json' -Raw | ConvertFrom-Json
  if ($eas.build.production.env) {
    $eas.build.production.env.PSObject.Properties | ForEach-Object {
      [Environment]::SetEnvironmentVariable($_.Name, $_.Value, 'Process')
    }
  }
}

$androidDir = Join-Path $MobileDir 'android'
if ($Prebuild -or -not (Test-Path $androidDir)) {
  Write-Host 'Ejecutando expo prebuild --platform android...' -ForegroundColor Cyan
  $prebuildArgs = @('expo', 'prebuild', '--platform', 'android', '--no-install')
  if ($Clean) {
    $prebuildArgs += '--clean'
  }
  npx @prebuildArgs
  node -e "const fs=require('fs'),p='package.json',j=JSON.parse(fs.readFileSync(p,'utf8'));if(j.scripts){j.scripts.android='expo start --android';j.scripts.ios='expo start --ios';fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n');}"
}

$gradleTask = if ($Format -eq 'aab') { 'bundleRelease' } else { 'assembleRelease' }
Write-Host "Compilando $gradleTask localmente (sin gastar EAS)..." -ForegroundColor Cyan

Push-Location $androidDir
try {
  & .\gradlew.bat $gradleTask --no-daemon
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}

$sourceArtifact = if ($Format -eq 'aab') {
  Join-Path $androidDir 'app\build\outputs\bundle\release\app-release.aab'
} else {
  Join-Path $androidDir 'app\build\outputs\apk\release\app-release.apk'
}

if (-not (Test-Path $sourceArtifact)) {
  throw "No se encontró el artefacto esperado: $sourceArtifact"
}

$appConfig = (Get-Content (Join-Path $MobileDir 'app.json') -Raw | ConvertFrom-Json).expo
$ver = $appConfig.version
$vc = $appConfig.android.versionCode
$distDir = Join-Path $MobileDir 'dist'
New-Item -ItemType Directory -Force -Path $distDir | Out-Null
$destName = "ProFitnessGlass-$ver-vc$vc.$Format"
$destPath = Join-Path $distDir $destName
Copy-Item -Force $sourceArtifact $destPath

$sizeMb = [math]::Round((Get-Item $destPath).Length / 1MB, 2)
Write-Host ''
Write-Host "LISTO ($sizeMb MB): $destPath" -ForegroundColor Green
