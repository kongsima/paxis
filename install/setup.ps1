# P.AXIS 설치 스크립트 — 팀원 PC에서 한 번 실행(Windows PowerShell). 관리자 권한은 필요 없습니다.
# 담당자가 준 한 줄:  irm https://raw.githubusercontent.com/kongsima/paxis/main/install/setup.ps1 | iex
# 하는 일: ① Git·Node.js·GitHub CLI 확인(없으면 winget 설치) ② GitHub 로그인 ③ git 작성자 이름·메일
#          ④ P.AXIS 플러그인 설치·업데이트 ⑤ 도구 패키지 설치 + 상태 점검(doctor --fix)
# 비밀번호·토큰을 이 스크립트에 적거나 화면에 출력하지 않습니다(GitHub 로그인은 브라우저에서).
param([string]$Repo = 'kongsima/paxis')
$ErrorActionPreference = 'Continue'
function Say([string]$m) { Write-Host $m }
function Has([string]$c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }

if ($Repo -like '*{{*') { Say '✖ 저장소 주소가 비어 있습니다. 담당자가 준 한 줄을 그대로 쓰거나 -Repo 소유자/저장소 를 주세요.'; return }
Say "P.AXIS 설치 — 저장소 $Repo"

Say '1/5 준비물(Git · Node.js · GitHub CLI)'
$need = @(
  @{ c = 'git';  id = 'Git.Git';           n = 'Git' },
  @{ c = 'node'; id = 'OpenJS.NodeJS.LTS'; n = 'Node.js(LTS)' },
  @{ c = 'gh';   id = 'GitHub.cli';        n = 'GitHub CLI' }
)
foreach ($x in $need) {
  if (Has $x.c) { Say "  ✔ $($x.n)"; continue }
  if (-not (Has 'winget')) { Say "  ✖ $($x.n)이(가) 없고 winget도 없습니다. 직접 설치한 뒤 다시 실행하세요."; return }
  Say "  - $($x.n) 설치 중(winget)…"
  winget install --id $x.id -e --silent --accept-source-agreements --accept-package-agreements | Out-Null
  RefreshPath
  if (Has $x.c) { Say "  ✔ $($x.n) 설치됨" } else { Say "  ✖ $($x.n) 설치를 확인하지 못했습니다. PowerShell을 새로 열고 다시 실행하세요."; return }
}

Say '2/5 GitHub 로그인'
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Say '  브라우저가 열리면 GitHub 계정으로 로그인하고 화면의 코드를 입력하세요.'
  gh auth login --web --git-protocol https --hostname github.com
  gh auth status 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Say '  ✖ GitHub 로그인이 끝나지 않았습니다. 다시 실행하세요.'; return }
}
gh auth setup-git 2>$null | Out-Null
Say '  ✔ 로그인됨'

Say '3/5 git 작성자(기록에 남는 이름·메일)'
if (-not (git config --global user.name)) { $n = Read-Host '  이름(팀에서 부르는 이름)'; if ($n) { git config --global user.name "$n" } }
if (-not (git config --global user.email)) { $m = Read-Host '  메일(GitHub 계정 메일 권장)'; if ($m) { git config --global user.email "$m" } }
Say "  ✔ $(git config --global user.name)"

Say '4/5 P.AXIS 플러그인'
if (Has 'claude') {
  claude plugin marketplace add $Repo 2>&1 | Out-Null
  claude plugin marketplace update paxis 2>&1 | Out-Null
  claude plugin install paxis@paxis 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { claude plugin update paxis@paxis 2>&1 | Out-Null }
  Say '  ✔ 설치·업데이트 요청함(Claude 앱을 다시 시작하면 적용)'
} else {
  Say '  Claude 명령줄이 없어 앱에서 설치합니다. Claude 앱 대화창에 아래 두 줄을 차례로 입력하세요:'
  Say "    /plugin marketplace add $Repo"
  Say '    /plugin install paxis@paxis'
  Read-Host '  입력해서 설치가 끝났으면 Enter'
}

Say '5/5 도구 패키지 + 상태 점검'
$tools = $null
$ip = Join-Path $HOME '.claude\plugins\installed_plugins.json'
if (Test-Path $ip) {
  try {
    $j = Get-Content $ip -Raw -Encoding UTF8 | ConvertFrom-Json
    $src = if ($j.plugins) { $j.plugins } else { $j }
    $e = $src.PSObject.Properties | Where-Object { $_.Name -like 'paxis@*' } | Select-Object -First 1
    if ($e) { $p = @($e.Value)[0].installPath; if ($p -and (Test-Path (Join-Path $p 'tools\doctor.mjs'))) { $tools = Join-Path $p 'tools' } }
  } catch { }
}
if (-not $tools) {
  $cands = @()
  $cache = Join-Path $HOME '.claude\plugins\cache\paxis\paxis'
  if (Test-Path $cache) { $cands += Get-ChildItem $cache -Directory | Sort-Object LastWriteTime -Descending | ForEach-Object { Join-Path $_.FullName 'tools' } }
  $cands += Join-Path $HOME '.claude\plugins\marketplaces\paxis\tools'
  $tools = $cands | Where-Object { Test-Path (Join-Path $_ 'doctor.mjs') } | Select-Object -First 1
}
if (-not $tools) { Say '  ✖ 설치된 플러그인 폴더를 찾지 못했습니다. 4단계를 확인한 뒤 다시 실행하세요.'; return }
node (Join-Path $tools 'doctor.mjs') --fix
Say ''
Say '끝 — Claude 앱을 다시 시작한 뒤 대화창에 “P.AXIS 상태 점검”이라고 하면 같은 점검을 다시 합니다.'
