param(
    [string]$ContentSource = "",
    [string]$Selection = "",
    [string]$InstallDir = "C:\Program Files\TechnoSchool"
)

$ErrorActionPreference = "Stop"

function Ensure-Admin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Host "Requesting Administrator permission..." -ForegroundColor Yellow
        $argsList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
        if ($ContentSource) { $argsList += " -ContentSource `"$ContentSource`"" }
        if ($Selection) { $argsList += " -Selection `"$Selection`"" }
        if ($InstallDir) { $argsList += " -InstallDir `"$InstallDir`"" }
        Start-Process -FilePath "powershell.exe" -ArgumentList $argsList -Verb RunAs -Wait
        exit $LASTEXITCODE
    }
}

function Parse-GradeList([string]$Spec) {
    $grades = New-Object 'System.Collections.Generic.SortedSet[int]'
    foreach ($part in ($Spec -split ',')) {
        $p = $part.Trim()
        if ($p -match '^(\d+)\s*-\s*(\d+)$') {
            $start = [int]$Matches[1]
            $end = [int]$Matches[2]
            if ($start -gt $end) { $tmp = $start; $start = $end; $end = $tmp }
            for ($g = $start; $g -le $end; $g++) {
                [void]$grades.Add($g)
            }
        } elseif ($p -match '^\d+$') {
            [void]$grades.Add([int]$p)
        }
    }
    return @($grades)
}

function Parse-OrderSelection([string]$InputText) {
    $regGrades = New-Object 'System.Collections.Generic.SortedSet[int]'
    $pearlGrades = New-Object 'System.Collections.Generic.SortedSet[int]'

    $trimmed = $InputText.Trim().ToLowerInvariant()
    if ($trimmed -eq 'all') {
        1..9 | ForEach-Object { [void]$regGrades.Add($_) }
        1..8 | ForEach-Object { [void]$pearlGrades.Add($_) }
        return @{ regular = @($regGrades); pearl = @($pearlGrades) }
    }

    foreach ($chunk in ($trimmed -split ';')) {
        $c = $chunk.Trim()
        if (-not $c) { continue }
        if ($c -match '^(regular|reg)\s*:\s*(.+)$') {
            foreach ($g in (Parse-GradeList $Matches[2])) {
                if ($g -ge 1 -and $g -le 9) { [void]$regGrades.Add($g) }
            }
        } elseif ($c -match '^pearl\s*:\s*(.+)$') {
            foreach ($g in (Parse-GradeList $Matches[1])) {
                if ($g -ge 1 -and $g -le 8) { [void]$pearlGrades.Add($g) }
            }
        }
    }

    return @{ regular = @($regGrades); pearl = @($pearlGrades) }
}

Ensure-Admin

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ContentSource) {
    $ContentSource = Join-Path $scriptDir "content"
}
$ContentSource = $ContentSource.Trim().Trim('"')
$destContent = Join-Path $InstallDir "resources\content"
$exePath = Join-Path $InstallDir "TechnoSchool.exe"

Write-Host ""
Write-Host "=============================================================" -ForegroundColor Cyan
Write-Host "  TechnoSchool - Smart Offline Content Loader (Paid Only)" -ForegroundColor Cyan
Write-Host "=============================================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path -LiteralPath $ContentSource)) {
    Write-Host "ERROR: 'content' folder not found at: $ContentSource" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

if (-not (Test-Path -LiteralPath $exePath)) {
    Write-Host "ERROR: TechnoSchool is not installed at: $InstallDir" -ForegroundColor Red
    Write-Host "Please run TechnoSchool-Setup.exe FIRST." -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

if (-not $Selection) {
    Write-Host "Enter the school's Activation Code (e.g., TS-BLUE-55A0)" -ForegroundColor Yellow
    Write-Host "to AUTO-FETCH the exact paid classes from product.technoschool.in!" -ForegroundColor Cyan
    Write-Host "(Offline fallback: you can also type regular:1-5, pearl:1-3, or all)"
    Write-Host ""
    $Selection = Read-Host "Activation Code (or manual order)"
}

$Selection = $Selection.Trim()
$schoolLabel = ""
$regList = @()
$pearlList = @()

if ($Selection -match '^(?i)TS-[A-Z0-9]+-[A-Z0-9]+$') {
    $code = $Selection.ToUpperInvariant()
    Write-Host ""
    Write-Host "Fetching school order for $code..." -ForegroundColor Cyan
    try {
        $resp = Invoke-RestMethod -Uri "https://product.technoschool.in/api/license/order-info?code=$code" -Method GET -TimeoutSec 20
        if (-not $resp.ok) {
            throw ($resp.error | Out-String).Trim()
        }
        $schoolLabel = "$($resp.schoolName) ($($resp.city))"
        $regSet = New-Object 'System.Collections.Generic.SortedSet[int]'
        $pearlSet = New-Object 'System.Collections.Generic.SortedSet[int]'
        foreach ($sel in $resp.selections) {
            $sid = [string]$sel.seriesId
            if ($sid.ToLowerInvariant() -eq 'regular') {
                foreach ($g in $sel.grades) { [void]$regSet.Add([int]$g) }
            } elseif ($sid.ToLowerInvariant() -eq 'pearl') {
                foreach ($g in $sel.grades) { [void]$pearlSet.Add([int]$g) }
            }
        }
        $regList = @($regSet)
        $pearlList = @($pearlSet)
        Write-Host "Found School: $schoolLabel" -ForegroundColor Green
        if ($resp.orderedSeriesSummary) {
            Write-Host "Order:        $($resp.orderedSeriesSummary)" -ForegroundColor Green
        }
    } catch {
        Write-Host ""
        Write-Host "Could not fetch order online: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "You can enter it manually (example: regular:1-5  OR  regular:1-5; pearl:1-3  OR  all):" -ForegroundColor Yellow
        $manual = Read-Host "Manual Order"
        $parsed = Parse-OrderSelection $manual
        $regList = @($parsed.regular)
        $pearlList = @($parsed.pearl)
    }
} else {
    $parsed = Parse-OrderSelection $Selection
    $regList = @($parsed.regular)
    $pearlList = @($parsed.pearl)
}

if ($regList.Count -eq 0 -and $pearlList.Count -eq 0) {
    Write-Host ""
    Write-Host "ERROR: No supported REGULAR/PEARL classes found for '$Selection'." -ForegroundColor Red
    Write-Host "Use a valid Activation Code (TS-XXXX-XXXX) or format like: regular:1-5" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""
Write-Host "Will copy ONLY:" -ForegroundColor Green
if ($regList.Count -gt 0) {
    Write-Host "  - REGULAR Classes: $($regList -join ', ')"
}
if ($pearlList.Count -gt 0) {
    Write-Host "  - PEARL Classes:   $($pearlList -join ', ')"
}
Write-Host "Unpaid classes will NOT be copied (and will be removed if already present)." -ForegroundColor Cyan
Write-Host ""

# Unlock existing content folder if it was previously locked
if (Test-Path -LiteralPath $destContent) {
    Write-Host "Preparing destination folder..." -ForegroundColor Yellow
    & attrib -h -s -r "$destContent" | Out-Null
    & takeown /F "$destContent" /A | Out-Null
    & icacls "$destContent" /setowner "*S-1-5-32-544" /C /Q | Out-Null
    & icacls "$destContent" /remove:d "*S-1-5-32-545" /C /Q | Out-Null
    & icacls "$destContent" /remove:d "*S-1-5-11" /C /Q | Out-Null
    & icacls "$destContent" /inheritance:e /C /Q | Out-Null
} else {
    New-Item -ItemType Directory -Force -Path $destContent | Out-Null
}

# Remove any previously copied unpaid REGULAR classes
foreach ($g in 1..9) {
    $folderName = "class-{0:D2}" -f $g
    $targetClass = Join-Path $destContent $folderName
    if (($regList -notcontains $g) -and (Test-Path -LiteralPath $targetClass)) {
        Write-Host "Removing unpaid folder: $folderName" -ForegroundColor DarkYellow
        Remove-Item -LiteralPath $targetClass -Recurse -Force
    }
}

# Remove any previously copied unpaid PEARL classes (or whole pearl folder if none ordered)
$destPearlRoot = Join-Path $destContent "pearl"
if ($pearlList.Count -eq 0) {
    if (Test-Path -LiteralPath $destPearlRoot) {
        Write-Host "Removing unpaid series: pearl" -ForegroundColor DarkYellow
        Remove-Item -LiteralPath $destPearlRoot -Recurse -Force
    }
    $destPearlManifest = Join-Path $destContent "pearl-manifest.json"
    if (Test-Path -LiteralPath $destPearlManifest) {
        Remove-Item -LiteralPath $destPearlManifest -Force
    }
} elseif (Test-Path -LiteralPath $destPearlRoot) {
    foreach ($g in 1..8) {
        $folderName = "class-{0:D2}" -f $g
        $targetClass = Join-Path $destPearlRoot $folderName
        if (($pearlList -notcontains $g) -and (Test-Path -LiteralPath $targetClass)) {
            Write-Host "Removing unpaid folder: pearl\$folderName" -ForegroundColor DarkYellow
            Remove-Item -LiteralPath $targetClass -Recurse -Force
        }
    }
}

# Copy selected REGULAR classes
foreach ($g in $regList) {
    $folderName = "class-{0:D2}" -f $g
    $srcClass = Join-Path $ContentSource $folderName
    $dstClass = Join-Path $destContent $folderName
    if (Test-Path -LiteralPath $srcClass) {
        Write-Host "Copying REGULAR Class $g..." -ForegroundColor Cyan
        & robocopy "$srcClass" "$dstClass" /E /MT:8 /R:2 /W:2 /NJH /NJS /NP | Out-Null
    }
}

# Copy selected PEARL classes
if ($pearlList.Count -gt 0) {
    New-Item -ItemType Directory -Force -Path $destPearlRoot | Out-Null
    foreach ($g in $pearlList) {
        $folderName = "class-{0:D2}" -f $g
        $srcClass = Join-Path $ContentSource "pearl\$folderName"
        $dstClass = Join-Path $destPearlRoot $folderName
        if (Test-Path -LiteralPath $srcClass) {
            Write-Host "Copying PEARL Class $g..." -ForegroundColor Cyan
            & robocopy "$srcClass" "$dstClass" /E /MT:8 /R:2 /W:2 /NJH /NJS /NP | Out-Null
        }
    }
}

# Copy shared exam folders and ONLY needed manifests
foreach ($shared in @("exams", "exam-images")) {
    $srcShared = Join-Path $ContentSource $shared
    $dstShared = Join-Path $destContent $shared
    if (Test-Path -LiteralPath $srcShared) {
        Write-Host "Copying shared folder: $shared..." -ForegroundColor Cyan
        & robocopy "$srcShared" "$dstShared" /E /MT:8 /R:2 /W:2 /NJH /NJS /NP | Out-Null
    }
}

if ($regList.Count -gt 0) {
    $regMan = Join-Path $ContentSource "manifest.json"
    if (Test-Path -LiteralPath $regMan) {
        Copy-Item -LiteralPath $regMan -Destination (Join-Path $destContent "manifest.json") -Force
    }
}

if ($pearlList.Count -gt 0) {
    $pearlMan = Join-Path $ContentSource "pearl-manifest.json"
    if (Test-Path -LiteralPath $pearlMan) {
        Copy-Item -LiteralPath $pearlMan -Destination (Join-Path $destContent "pearl-manifest.json") -Force
    }
}

# Solution 2: Strictly LOCK resources\content so school users cannot open, browse, copy, or delete it
Write-Host ""
Write-Host "Locking resources\content with TrustedInstaller protection..." -ForegroundColor Yellow
& icacls "$destContent" /remove:d "*S-1-5-32-545" /C /Q | Out-Null
& icacls "$destContent" /remove:d "*S-1-5-11" /C /Q | Out-Null
& icacls "$destContent" /inheritance:r /C /Q | Out-Null
& icacls "$destContent" /grant "NT SERVICE\TrustedInstaller:(OI)(CI)F" /C /Q | Out-Null
& icacls "$destContent" /grant "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" /C /Q | Out-Null
& icacls "$destContent" /grant "*S-1-5-32-545:(OI)(CI)(RX)" "*S-1-5-11:(OI)(CI)(RX)" /C /Q | Out-Null
& icacls "$destContent" /deny "*S-1-5-32-545:(OI)(CI)(D,DC,W,AD,WA,WEA,WDAC,WO)" /C /Q | Out-Null
& icacls "$destContent" /deny "*S-1-5-11:(OI)(CI)(D,DC,W,AD,WA,WEA,WDAC,WO)" /C /Q | Out-Null
& icacls "$destContent" /deny "*S-1-5-32-545:(RD)" /C /Q | Out-Null
& icacls "$destContent" /deny "*S-1-5-11:(RD)" /C /Q | Out-Null
& icacls "$destContent" /setowner "NT SERVICE\TrustedInstaller" /C /Q | Out-Null
& attrib +h +s +r "$destContent"

Write-Host ""
Write-Host "=============================================================" -ForegroundColor Green
Write-Host "  SUCCESS! PAID CLASSES LOADED & CONTENT FOLDER LOCKED!" -ForegroundColor Green
Write-Host "=============================================================" -ForegroundColor Green
Write-Host "- Only ordered classes were placed on this PC (zero unpaid series)."
Write-Host "- resources\content is now HIDDEN, SYSTEM-protected, and Access Denied."
Write-Host "- You can safely unplug your USB drive now!"
Write-Host ""
Read-Host "Press Enter to exit"
