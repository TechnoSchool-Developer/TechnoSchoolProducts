param(
    [Parameter(Mandatory = $true)]
    [string]$NewKey
)

$ErrorActionPreference = "Stop"
$sha = [System.Security.Cryptography.SHA256]::Create()
try {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($NewKey)
    $hash = ([System.BitConverter]::ToString($sha.ComputeHash($bytes))).Replace("-", "").ToLowerInvariant()
} finally {
    $sha.Dispose()
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$targets = @(
    (Join-Path $scriptDir "Lock-App.ps1"),
    (Join-Path $scriptDir "Unlock-App.ps1")
)

foreach ($file in $targets) {
    if (Test-Path -LiteralPath $file) {
        $content = Get-Content -LiteralPath $file -Raw
        $updated = [regex]::Replace($content, '\$EXPECTED_HASH = "[a-fA-F0-9]{64}"', "`$EXPECTED_HASH = `"$hash`"")
        Set-Content -LiteralPath $file -Value $updated -NoNewline
        Write-Host "Updated hash in $file" -ForegroundColor Green
    }
}

Write-Host "New SHA-256 hash: $hash" -ForegroundColor Cyan
Write-Host "Also update MASTER_LOCK_KEY_HASH in electron\main.cjs to keep the EXE lock key in sync." -ForegroundColor Yellow
