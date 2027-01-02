param(
    [string]$TargetFolder = ""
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
        Write-Host "Requesting Administrator permission to unlock folder..." -ForegroundColor Yellow
        $argsList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
        if ($TargetFolder) { $argsList += " -TargetFolder `"$TargetFolder`"" }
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
    Read-Host "Press Enter to exit"
    exit 1
}

Ensure-Admin

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  TechnoSchool TrustedInstaller Folder Lock (UNLOCK)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Target: $TargetFolder"
Write-Host ""

$secureKey = Read-Host "Enter Admin Lock Key to UNLOCK this folder" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
    $plainKey = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ((Get-Sha256Hex $plainKey) -ne $EXPECTED_HASH) {
    Write-Host ""
    Write-Host "ACCESS DENIED: Invalid Admin Lock Key." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""
Write-Host "Unlocking TrustedInstaller protection on: $TargetFolder" -ForegroundColor Yellow

# Clear hidden/system/read-only flags
& attrib -h -s -r "$TargetFolder"

# Reclaim ownership from TrustedInstaller back to Administrators
& takeown /F "$TargetFolder" /A | Out-Null
& icacls "$TargetFolder" /setowner "*S-1-5-32-544" /C /Q | Out-Null

# Remove DENY rules for Users and Authenticated Users
& icacls "$TargetFolder" /remove:d "*S-1-5-32-545" /C /Q | Out-Null
& icacls "$TargetFolder" /remove:d "*S-1-5-11" /C /Q | Out-Null

# Re-enable standard parent inheritance so folder can be opened, moved, updated, or deleted freely
& icacls "$TargetFolder" /inheritance:e /C /Q | Out-Null

Write-Host ""
Write-Host "SUCCESS: Folder is now UNLOCKED!" -ForegroundColor Green
Write-Host "You can now open, move, update, or delete: $TargetFolder"
Write-Host "Remember to run Lock-App.bat again when finished." -ForegroundColor Cyan
Read-Host "Press Enter to exit"
