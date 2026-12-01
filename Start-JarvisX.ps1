$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectRoot
$Host.UI.RawUI.WindowTitle = 'JarvisX - Setup and Run'

function Write-Step([string]$Message) {
    Write-Host "`n[JARVISX] $Message" -ForegroundColor Cyan
}

function Refresh-ToolPath {
    $candidates = @(
        (Join-Path $env:USERPROFILE '.cargo\bin'),
        (Join-Path $env:ProgramFiles 'nodejs'),
        (Join-Path $env:ProgramFiles 'Git\bin'),
        (Join-Path $env:LOCALAPPDATA 'Programs\Git\bin')
    )
    if (${env:ProgramFiles(x86)}) {
        $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Git\bin')
    }
    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path $candidate) -and (($env:PATH -split ';') -notcontains $candidate)) {
            $env:PATH = "$candidate;$env:PATH"
        }
    }
}

function Install-WingetPackage([string]$PackageId, [string]$DisplayName, [string]$Override = '') {
    $winget = Get-Command winget.exe -ErrorAction SilentlyContinue
    if (-not $winget) {
        throw "$DisplayName is required, but winget is unavailable. Install it manually, then double-click Run-JarvisX.bat again."
    }

    Write-Host "$DisplayName is required." -ForegroundColor Yellow
    $answer = Read-Host "Install $DisplayName automatically now? [Y/n]"
    if ($answer -and $answer.Trim().ToLowerInvariant() -notin @('y', 'yes')) {
        throw "Install $DisplayName, then double-click Run-JarvisX.bat again."
    }

    $wingetArguments = @('install', '--id', $PackageId, '--exact', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements')
    if ($Override) { $wingetArguments += @('--override', $Override) }
    & $winget.Source @wingetArguments
    if ($LASTEXITCODE -ne 0) {
        throw "winget could not install $DisplayName (exit code $LASTEXITCODE). Install it manually and rerun."
    }
    Refresh-ToolPath
}

function Get-GitBash {
    $candidates = @(
        (Join-Path $env:ProgramFiles 'Git\bin\bash.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\Git\bin\bash.exe')
    )
    if (${env:ProgramFiles(x86)}) {
        $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Git\bin\bash.exe')
    }
    $git = Get-Command git.exe -ErrorAction SilentlyContinue
    if ($git) {
        $gitRoot = Split-Path -Parent (Split-Path -Parent $git.Source)
        $candidates += (Join-Path $gitRoot 'bin\bash.exe')
    }
    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path $candidate)) { return $candidate }
    }
    return $null
}

function Import-MsvcEnvironment {
    $programFilesX86 = ${env:ProgramFiles(x86)}
    if (-not $programFilesX86) { return }
    $vswhere = Join-Path $programFilesX86 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (-not (Test-Path $vswhere)) { return }

    $installPath = (& $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null | Select-Object -First 1)
    if (-not $installPath) { return }
    $vcvars = Join-Path $installPath 'VC\Auxiliary\Build\vcvars64.bat'
    if (-not (Test-Path $vcvars)) { return }

    Write-Step 'Loading the Visual C++ compiler environment...'
    $command = 'call "' + $vcvars + '" >nul && set'
    $lines = & $env:ComSpec /d /c $command
    foreach ($line in $lines) {
        $separator = $line.IndexOf('=')
        if ($separator -le 0) { continue }
        $name = $line.Substring(0, $separator)
        $value = $line.Substring($separator + 1)
        if ($name -in @('PATH', 'INCLUDE', 'LIB', 'LIBPATH', 'VCINSTALLDIR', 'VCToolsInstallDir', 'WindowsSdkDir', 'WindowsSDKVersion')) {
            Set-Item -Path "Env:$name" -Value $value
        }
    }
}


function Configure-RustMsvcLinker([string]$RustTarget, [string]$VisualStudioInstall) {
    $targetArch = switch ($RustTarget) {
        'x86_64-pc-windows-msvc' { 'x64' }
        'aarch64-pc-windows-msvc' { 'arm64' }
        default { throw "Unsupported Windows MSVC Rust target for JarvisX: $RustTarget" }
    }

    $vcToolsRoot = $env:VCToolsInstallDir
    if (-not $vcToolsRoot -and $VisualStudioInstall) {
        $vcToolsParent = Join-Path $VisualStudioInstall 'VC\Tools\MSVC'
        if (Test-Path -LiteralPath $vcToolsParent) {
            $latestTools = Get-ChildItem -LiteralPath $vcToolsParent -Directory |
                Sort-Object Name -Descending | Select-Object -First 1
            if ($latestTools) { $vcToolsRoot = $latestTools.FullName }
        }
    }
    if (-not $vcToolsRoot) {
        throw 'Could not locate VCToolsInstallDir. Open the Visual Studio Installer and repair the Desktop development with C++ workload.'
    }

    $linkerHost = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'Hostarm64' } else { 'Hostx64' }
    $linkerBin = Join-Path $vcToolsRoot "bin\$linkerHost\$targetArch"
    $linkerPath = Join-Path $linkerBin 'link.exe'
    if (-not (Test-Path -LiteralPath $linkerPath)) {
        # Some Visual Studio installations expose only the x64-hosted cross linker.
        $fallbackBin = Join-Path $vcToolsRoot "bin\Hostx64\$targetArch"
        $fallbackLinker = Join-Path $fallbackBin 'link.exe'
        if (Test-Path -LiteralPath $fallbackLinker) {
            $linkerBin = $fallbackBin
            $linkerPath = $fallbackLinker
        }
    }
    if (-not (Test-Path -LiteralPath $linkerPath)) {
        throw "Microsoft's linker was not found at '$linkerPath'. Repair Visual Studio Build Tools and include the MSVC x64/x64 or ARM64 toolset."
    }

    $targetKey = $RustTarget.ToUpperInvariant().Replace('-', '_')
    $environmentName = "CARGO_TARGET_${targetKey}_LINKER"
    Set-Item -Path "Env:$environmentName" -Value $linkerPath
    # Prefer the MSVC bin folder for build tools invoked by Cargo build scripts too.
    $env:PATH = "$linkerBin;$env:PATH"

    Write-Step 'Pinning Rust to the Microsoft Visual C++ linker...'
    Write-Host "  $linkerPath" -ForegroundColor DarkGray
}

try {
    Write-Step 'Checking Node.js (22.12 or newer)...'
    Refresh-ToolPath
    $nodeVersionText = $null
    if (Get-Command node.exe -ErrorAction SilentlyContinue) {
        $nodeVersionText = (& node.exe -p 'process.versions.node' 2>$null | Select-Object -First 1)
    }
    $nodeVersion = $null
    if ($nodeVersionText) { try { $nodeVersion = [version]$nodeVersionText.Trim() } catch {} }
    if (-not $nodeVersion -or $nodeVersion -lt [version]'22.12.0') {
        Install-WingetPackage 'OpenJS.NodeJS.LTS' 'Node.js LTS (22.12 or newer)'
        Refresh-ToolPath
        $nodeVersionText = (& node.exe -p 'process.versions.node' 2>$null | Select-Object -First 1)
        $nodeVersion = [version]$nodeVersionText.Trim()
        if ($nodeVersion -lt [version]'22.12.0') { throw "Node.js $nodeVersionText is too old. Version 22.12 or newer is required." }
    }

    Write-Step 'Checking Git Bash...'
    $GitBash = Get-GitBash
    if (-not $GitBash) {
        Install-WingetPackage 'Git.Git' 'Git for Windows (Git Bash)'
        $GitBash = Get-GitBash
    }
    if (-not $GitBash) { throw 'Git Bash was not found after installation. Restart Windows, then retry.' }

    Write-Step 'Checking Rust stable and Cargo...'
    Refresh-ToolPath
    $rustup = Join-Path $env:USERPROFILE '.cargo\bin\rustup.exe'
    if (-not (Get-Command cargo.exe -ErrorAction SilentlyContinue) -or -not (Test-Path $rustup)) {
        Install-WingetPackage 'Rustlang.Rustup' 'Rustup (Rust stable toolchain)'
        Refresh-ToolPath
    }
    if (-not (Get-Command rustup.exe -ErrorAction SilentlyContinue)) {
        throw 'Rustup was installed but is not available yet. Close this window, reopen it, and double-click Run-JarvisX.bat again.'
    }
    & rustup.exe toolchain install stable --profile minimal
    if ($LASTEXITCODE -ne 0) { throw 'Rust stable toolchain installation failed.' }
    & rustup.exe default stable
    if ($LASTEXITCODE -ne 0) { throw 'Could not set Rust stable as the default toolchain.' }
    Refresh-ToolPath

    $hostInfo = (& rustc.exe -vV | Select-String '^host:').ToString()
    if ($hostInfo -notmatch 'x86_64-pc-windows-msvc|aarch64-pc-windows-msvc') {
        throw "JarvisX on Windows requires the MSVC Rust target. Detected: $hostInfo. Install the MSVC stable toolchain with rustup and retry."
    }

    Write-Step 'Checking Visual Studio C++ Build Tools...'
    $programFilesX86 = ${env:ProgramFiles(x86)}
    $vswhere = if ($programFilesX86) { Join-Path $programFilesX86 'Microsoft Visual Studio\Installer\vswhere.exe' } else { '' }
    $vsInstall = $null
    if ($vswhere -and (Test-Path $vswhere)) {
        $vsInstall = (& $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null | Select-Object -First 1)
    }
    if (-not $vsInstall) {
        Install-WingetPackage 'Microsoft.VisualStudio.2022.BuildTools' 'Visual Studio 2022 C++ Build Tools' '--wait --quiet --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended'
        $vsInstall = (& $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null | Select-Object -First 1)
    }
    if (-not $vsInstall) { throw 'Visual Studio C++ Build Tools were not detected. Install the Desktop development with C++ workload and retry.' }
    Import-MsvcEnvironment
    $rustTargetTriple = ($hostInfo -replace '^host:\s*', '').Trim()
    Configure-RustMsvcLinker $rustTargetTriple $vsInstall

    Write-Step 'Checking Microsoft Edge WebView2 Runtime...'
    $webViewPaths = @()
    if (${env:ProgramFiles(x86)}) { $webViewPaths += (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\EdgeWebView\Application') }
    $webViewPaths += (Join-Path $env:ProgramFiles 'Microsoft\EdgeWebView\Application')
    if (-not ($webViewPaths | Where-Object { Test-Path $_ })) {
        Install-WingetPackage 'Microsoft.EdgeWebView2Runtime' 'Microsoft Edge WebView2 Runtime'
    }

    Write-Step 'Checking the Tauri CLI...'
    Refresh-ToolPath
    & cargo.exe tauri --version *> $null
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Installing Tauri CLI v2 with Cargo. This can take several minutes...' -ForegroundColor Yellow
        & cargo.exe install tauri-cli --version '^2' --locked
        if ($LASTEXITCODE -ne 0) { throw 'Tauri CLI installation failed.' }
    }

    Write-Step 'Installing React, shadcn/ui and AI sidecar packages, then launching JarvisX...'
    Write-Host 'The first run can take a while because Rust helpers and frontend packages are compiled.' -ForegroundColor Yellow
    Write-Host 'No release installer is created. Tauri launches the native development app.' -ForegroundColor Yellow
    & $GitBash -c './showcase/tauri/build.sh run'
    if ($LASTEXITCODE -ne 0) { throw "JarvisX build/startup failed with exit code $LASTEXITCODE." }

    Write-Host "`n[JarvisX] The app has closed." -ForegroundColor Green
}
catch {
    Write-Host "`n[JARVISX ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Check internet access and the Windows prerequisites, then run Run-JarvisX.bat again.' -ForegroundColor Yellow
    $null = Read-Host 'Press Enter to close this window'
    exit 1
}

$null = Read-Host 'Press Enter to close this window'
exit 0
