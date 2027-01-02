param(
    [string]$BaseFolder = ""
)

$ErrorActionPreference = "Stop"

function Ensure-Admin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Host "Requesting Administrator permission for school PC setup..." -ForegroundColor Yellow
        $argsList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
        if ($BaseFolder) { $argsList += " -BaseFolder `"$BaseFolder`"" }
        Start-Process -FilePath "powershell.exe" -ArgumentList $argsList -Verb RunAs -Wait
        exit $LASTEXITCODE
    }
}

Ensure-Admin

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $BaseFolder) { $BaseFolder = $scriptDir }
$BaseFolder = $BaseFolder.Trim().Trim('"')

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   TechnoSchool — One-Time School PC Setup" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "Folder: $BaseFolder"
Write-Host ""

$appFolder = Join-Path $BaseFolder "_App"
if (-not (Test-Path -LiteralPath $appFolder)) {
    Write-Host "ERROR: _App folder not found inside $BaseFolder" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Find all school folders containing school-key.json
$schoolDirs = Get-ChildItem -LiteralPath $BaseFolder -Directory | Where-Object {
    Test-Path -LiteralPath (Join-Path $_.FullName "school-key.json")
}

$selectedSchool = $null
if ($schoolDirs.Count -eq 1) {
    $selectedSchool = $schoolDirs[0]
} elseif ($schoolDirs.Count -gt 1) {
    Write-Host "Multiple school folders found:" -ForegroundColor Yellow
    for ($i = 0; $i -lt $schoolDirs.Count; $i++) {
        Write-Host "  [$($i + 1)] $($schoolDirs[$i].Name)"
    }
    $choice = Read-Host "Enter school number for this PC (1-$($schoolDirs.Count))"
    $idx = [int]$choice - 1
    if ($idx -ge 0 -and $idx -lt $schoolDirs.Count) {
        $selectedSchool = $schoolDirs[$idx]
    } else {
        Write-Host "Invalid choice. Exiting." -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
}

# Step 1: Lock _App using strict SYSTEM-owned mode
$lockScript = Join-Path $scriptDir "Lock-App.ps1"
if (-not (Test-Path -LiteralPath $lockScript)) {
    Write-Host "ERROR: Lock-App.ps1 missing next to Setup-School-PC.ps1" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
& $lockScript -TargetFolder $appFolder -SkipPrompt
if ($LASTEXITCODE -ne 0) {
    Read-Host "Press Enter to exit"
    exit $LASTEXITCODE
}

# Step 2: Create clean Desktop shortcut pointing to Launch <School>.bat
if ($selectedSchool) {
    $batFile = Get-ChildItem -LiteralPath $selectedSchool.FullName -Filter "Launch *.bat" | Select-Object -First 1
    if ($batFile) {
        $desktop = [Environment]::GetFolderPath("Desktop")
        $lnkPath = Join-Path $desktop "TechnoSchool.lnk"
        $iconExe = Join-Path $appFolder "TechnoSchool.exe"
        $ws = New-Object -ComObject WScript.Shell
        $sc = $ws.CreateShortcut($lnkPath)
        $sc.TargetPath = $batFile.FullName
        $sc.WorkingDirectory = $selectedSchool.FullName
        if (Test-Path -LiteralPath $iconExe) {
            $sc.IconLocation = "$iconExe,0"
        }
        $sc.Save()
        Write-Host ""
        Write-Host "Desktop shortcut created: TechnoSchool -> $($selectedSchool.Name)" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Green
Write-Host "   SETUP COMPLETE!" -ForegroundColor Green
Write-Host "=====================================================" -ForegroundColor Green
Write-Host "1. _App is strictly locked (SYSTEM-owned, hidden, Access Denied in Explorer)."
Write-Host "2. Teachers/students can launch TechnoSchool from the Desktop shortcut."
Write-Host "3. SECURITY: Remove Unlock-App.bat and your USB drive from this PC!" -ForegroundColor Yellow
Write-Host ""
Read-Host "Press Enter to finish"
