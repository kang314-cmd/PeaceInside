# PeaceInside GitHub Push Script
param(
    [string]$RepoUrl = "https://github.com/kang314-cmd/PeaceInside.git",
    [string]$Branch = "main",
    [string]$CommitMessage = ""
)

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

function Wait-Enter {
    Write-Host ""
    Read-Host "Enter 키를 누르면 창이 닫힙니다"
}

function Find-Git {
    if (Get-Command git -ErrorAction SilentlyContinue) { return "git" }
    $paths = @(
        "$env:ProgramFiles\Git\cmd\git.exe",
        "$env:ProgramFiles\Git\bin\git.exe",
        "${env:ProgramFiles(x86)}\Git\cmd\git.exe"
    )
    foreach ($p in $paths) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

function Invoke-Git {
    param([string[]]$Args)
    & $script:GitExe @Args
    if ($LASTEXITCODE -ne 0) {
        throw "git 명령 실패: git $($Args -join ' ') (코드 $LASTEXITCODE)"
    }
}

function Read-TokenFromPrompt {
    Write-Host ""
    Write-Host "GitHub Personal Access Token을 붙여넣으세요." -ForegroundColor Cyan
    Write-Host "(ghp_ 로 시작하는 토큰, 붙여넣기 후 Enter)" -ForegroundColor DarkGray
    $token = Read-Host "Access Token"
    return $token.Trim()
}

function Get-AccessToken {
    $tokenFile = Join-Path $ProjectRoot ".github-token"
    if (Test-Path $tokenFile) {
        Write-Host ""
        Write-Host ".github-token 파일을 찾았습니다." -ForegroundColor Yellow
        $useFile = Read-Host "파일의 토큰을 사용할까요? (Y/n)"
        if ($useFile -eq "" -or $useFile -match "^[Yy]") {
            $token = (Get-Content $tokenFile -Raw -ErrorAction SilentlyContinue).Trim()
            if ($token -and $token -notmatch "your_token") { return $token }
        }
    }

    $token = Read-TokenFromPrompt
    if (-not $token) { throw "토큰이 입력되지 않았습니다." }

    Write-Host ""
    $save = Read-Host "토큰을 .github-token 파일에 저장할까요? (y/N)"
    if ($save -match "^[Yy]") {
        Set-Content -Path $tokenFile -Value $token -Encoding UTF8 -NoNewline
        Write-Host ".github-token 저장 완료 (gitignore 처리됨)" -ForegroundColor Green
    }
    return $token
}

try {
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " PeaceInside - GitHub Push" -ForegroundColor Cyan
    Write-Host " $RepoUrl" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "작업 폴더: $ProjectRoot" -ForegroundColor DarkGray

    $script:GitExe = Find-Git
    if (-not $script:GitExe) {
        Write-Host ""
        Write-Host "[오류] Git이 설치되어 있지 않습니다." -ForegroundColor Red
        Write-Host "https://git-scm.com/download/win 에서 설치 후 다시 실행해 주세요." -ForegroundColor Yellow
        exit 1
    }

    if (-not (Test-Path ".git")) {
        Write-Host ""
        Write-Host "Git 저장소 초기화..." -ForegroundColor Cyan
        Invoke-Git @("init")
        Invoke-Git @("branch", "-M", $Branch)
    }

    if (-not $CommitMessage) {
        Write-Host ""
        $defaultMsg = "PeaceInside community site"
        Write-Host "커밋 메시지 (Enter = 기본값)" -ForegroundColor Cyan
        $inputMsg = Read-Host "메시지"
        if ($inputMsg) { $CommitMessage = $inputMsg } else { $CommitMessage = $defaultMsg }
    }

    Write-Host ""
    Write-Host "파일 추가 중..." -ForegroundColor Cyan
    Invoke-Git @("add", "-A")

    $status = & $script:GitExe status --porcelain
    if ($status) {
        Invoke-Git @("commit", "-m", $CommitMessage)
        Write-Host "커밋 완료." -ForegroundColor Green
    } else {
        Write-Host "커밋할 변경 사항 없음 (이미 최신)" -ForegroundColor Yellow
    }

    $token = Get-AccessToken
    $pushUrl = "https://${token}@github.com/kang314-cmd/PeaceInside.git"

    Write-Host ""
    Write-Host "GitHub에 푸시 중..." -ForegroundColor Cyan
    & $script:GitExe push -u $pushUrl $Branch
    if ($LASTEXITCODE -ne 0) {
        throw "푸시 실패. 토큰 권한(repo)과 저장소 존재 여부를 확인해 주세요."
    }

    Write-Host ""
    Write-Host "푸시 성공!" -ForegroundColor Green
    Write-Host "https://github.com/kang314-cmd/PeaceInside" -ForegroundColor Cyan

    # origin 설정 (토큰 없는 URL)
    $remotes = & $script:GitExe remote 2>$null
    if ($remotes -contains "origin") {
        & $script:GitExe remote set-url origin $RepoUrl | Out-Null
    } else {
        & $script:GitExe remote add origin $RepoUrl | Out-Null
    }

    exit 0
}
catch {
    Write-Host ""
    Write-Host "[오류] $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
