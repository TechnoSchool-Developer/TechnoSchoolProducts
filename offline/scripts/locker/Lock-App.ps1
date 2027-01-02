param(
    [string]$TargetFolder = "",
    [switch]$SkipPrompt,
    [switch]$HideFolder
)

$ErrorActionPreference = "Stop"
$EXPECTED_HASH = "78ca6e47b8303a9c858da157a0802b7c128e2c697f2b2a252560160a21c65c36"

function Get-Sha256Hex([string]$Text) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
        $hash = $sha.ComputeHash($bytes)
        return ([System.BitConverter]::ToString($hash)).Replace("-", "").ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function Ensure-Admin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Host "Requesting Administrator permission to lock folder..." -ForegroundColor Yellow
        $argsList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
        if ($TargetFolder) { $argsList += " -TargetFolder `"$TargetFolder`"" }
        if ($SkipPrompt) { $argsList += " -SkipPrompt" }
        if ($HideFolder) { $argsList += " -HideFolder" }
        Start-Process -FilePath "powershell.exe" -ArgumentList $argsList -Verb RunAs -Wait
        exit $LASTEXITCODE
    }
}

if (-not $TargetFolder) {
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $candidates = @(
        (Join-Path $scriptDir "_App"),
        (Join-Path $scriptDir "win-unpacked"),
        (Join-Path (Split-Path -Parent $scriptDir) "_App"),
        (Join-Path (Split-Path -Parent $scriptDir) "win-unpacked")
    )
    foreach ($c in $candidates) {
        if (Test-Path -LiteralPath $c) {
            $TargetFolder = $c
            break
        }
    }
}

if (-not $TargetFolder) {
    $TargetFolder = Read-Host "Enter full path to _App or win-unpacked folder"
}

$TargetFolder = $TargetFolder.Trim().Trim('"')
if (-not (Test-Path -LiteralPath $TargetFolder)) {
    Write-Host "ERROR: Folder not found: $TargetFolder" -ForegroundColor Red
    if (-not $SkipPrompt) { Read-Host "Press Enter to exit" }
    exit 1
}

Ensure-Admin

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  TechnoSchool TrustedInstaller Folder Lock (LOCK)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Target: $TargetFolder"
Write-Host ""

$secureKey = Read-Host "Enter Admin Lock Key to LOCK this folder" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
    $plainKey = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ((Get-Sha256Hex $plainKey) -ne $EXPECTED_HASH) {
    Write-Host ""
    Write-Host "ACCESS DENIED: Invalid Admin Lock Key." -ForegroundColor Red
    if (-not $SkipPrompt) { Read-Host "Press Enter to exit" }
    exit 1
}

Write-Host ""
Write-Host "Applying Program Files / TrustedInstaller protection..." -ForegroundColor Yellow

# Clear any previous deny rules cleanly
& icacls "$TargetFolder" /remove:d "*S-1-5-32-545" /C /Q | Out-Null
& icacls "$TargetFolder" /remove:d "*S-1-5-11" /C /Q | Out-Null

# Disable inherited permissions (exact behavior of C:\Program Files)
& icacls "$TargetFolder" /inheritance:r /C /Q | Out-Null

# Grant Full Control ONLY to TrustedInstaller, SYSTEM, and Administrators
& icacls "$TargetFolder" /grant "NT SERVICE\TrustedInstaller:(OI)(CI)F" /C /Q | Out-Null
& icacls "$TargetFolder" /grant "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" /C /Q | Out-Null

# Allow Users / Authenticated Users Read & Execute ONLY (needed so Launch <School>.bat runs TechnoSchool.exe)
& icacls "$TargetFolder" /grant "*S-1-5-32-545:(OI)(CI)(RX)" "*S-1-5-11:(OI)(CI)(RX)" /C /Q | Out-Null

# Deny Delete, Move, Rename, Write, Permission Changes, Take Ownership on folder and children
& icacls "$TargetFolder" /deny "*S-1-5-32-545:(OI)(CI)(D,DC,W,AD,WA,WEA,WDAC,WO)" /C /Q | Out-Null
& icacls "$TargetFolder" /deny "*S-1-5-11:(OI)(CI)(D,DC,W,AD,WA,WEA,WDAC,WO)" /C /Q | Out-Null

# Deny ListDirectory / Open on the root folder in Explorer (exact-path EXE launch still works)
& icacls "$TargetFolder" /deny "*S-1-5-32-545:(RD)" /C /Q | Out-Null
& icacls "$TargetFolder" /deny "*S-1-5-11:(RD)" /C /Q | Out-Null

# Transfer ownership to NT SERVICE\TrustedInstaller (same owner as C:\Program Files)
& icacls "$TargetFolder" /setowner "NT SERVICE\TrustedInstaller" /C /Q | Out-Null

if ($HideFolder) {
    & attrib +h +s +r "$TargetFolder"
} else {
    & attrib -h -s +r "$TargetFolder"
}

Write-Host ""
Write-Host "SUCCESS: Folder is now LOCKED like C:\Program Files!" -ForegroundColor Green
Write-Host "- Owner:                     NT SERVICE\TrustedInstaller"
Write-Host "- Inheritance:               Disabled (Protected)"
Write-Host "- Delete / Move / Rename:    Triggers native Windows Shield / Access Denied"
Write-Host "- Open / Browse in Explorer: BLOCKED (Access Denied)"
Write-Host "- School launcher (.bat):    Still works normally"
Write-Host ""
Write-Host "To unlock later, run Unlock-App.bat with your Admin Lock Key." -ForegroundColor Yellow
if (-not $SkipPrompt) { Read-Host "Press Enter to exit" }
