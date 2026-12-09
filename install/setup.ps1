# P.AXIS 설치·업데이트 스크립트 — 팀원 PC에서 실행(Windows PowerShell). 관리자 권한은 필요 없습니다. 새 버전이 나오면 같은 한 줄을 다시 실행하면 업데이트됩니다.
# 팀데스크 「설치·업데이트 한 줄 복사」의 한 줄:  irm https://raw.githubusercontent.com/kongsima/paxis/main/install/setup.ps1 | iex
# 하는 일: ① Git·Node.js(18 이상)·npm 확인(없으면 winget 설치) ② P.AXIS 플러그인 설치(처음) 또는 업데이트(이미 있으면)
#          ③ 설치된 폴더에서 도구 패키지 설치 + 상태 점검(doctor --fix) — 점검을 통과해야 「설치가 끝났습니다」
# 공개 설치(기본)는 GitHub 로그인·git 작성자를 묻지 않습니다. 시스템 원본(pulip-axis-work/p.axis)을 받는 팀원은 -Repo pulip-axis-work/p.axis(또는 -Dev)로 실행 — GitHub CLI·로그인·작성자까지 준비합니다(INSTALL.md).
# 비밀번호·토큰을 이 스크립트에 적거나 화면에 출력하지 않습니다(GitHub 로그인은 브라우저에서).
# 2026-12-09 설치 보완(Codex 검토 F1~F7): 단계마다 결과를 확인하고, 실제 설치 기록의 폴더에서만 점검을 돌립니다.
param([string]$Repo = 'kongsima/paxis', [switch]$Dev)
$ErrorActionPreference = 'Continue'
function Say([string]$m) { Write-Host $m }
function Has([string]$c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Stop-Setup([string]$m) { Say "  ✖ $m"; Say ''; Say '설치를 멈췄습니다. 이 창의 내용을 모두 복사해 담당자에게 보내 주십시오.'; }
function Tail([object[]]$out) { ($out | ForEach-Object { "$_" } | Select-Object -Last 6) -join "`n    " }

if ($Repo -like '*{{*') { Say '✖ 저장소 주소가 비어 있습니다. 팀데스크의 한 줄을 그대로 쓰거나 -Repo 소유자/저장소 를 주십시오.'; return }
$Full = $Dev -or ($Repo -like 'pulip-axis-work/*')
Say "P.AXIS 설치·업데이트 — $Repo$(if ($Full) { ' (시스템 원본 — GitHub 로그인 포함)' } else { '' })"
$N = if ($Full) { 5 } else { 3 }; $i = 0

# ① 준비물
$i++; Say "$i/$N 준비물(Git · Node.js · npm$(if ($Full) { ' · GitHub CLI' } else { '' }))"
$need = @(
  @{ c = 'git';  id = 'Git.Git';           n = 'Git';          url = 'https://git-scm.com/download/win' },
  @{ c = 'node'; id = 'OpenJS.NodeJS.LTS'; n = 'Node.js(LTS)'; url = 'https://nodejs.org/ko/download' }
)
if ($Full) { $need += @{ c = 'gh'; id = 'GitHub.cli'; n = 'GitHub CLI'; url = 'https://cli.github.com' } }
foreach ($x in $need) {
  if (Has $x.c) { Say "  ✔ $($x.n)"; continue }
  if (-not (Has 'winget')) { Stop-Setup "$($x.n)이(가) 없고, 자동 설치 도구(winget)도 없습니다. $($x.url) 에서 설치한 뒤 PowerShell을 새로 열고 같은 한 줄을 다시 실행하십시오."; return }
  Say "  - $($x.n) 설치 중(winget)…"
  $w = winget install --id $x.id -e --silent --accept-source-agreements --accept-package-agreements 2>&1
  RefreshPath
  if (Has $x.c) { Say "  ✔ $($x.n) 설치됨" } else { Stop-Setup "$($x.n) 설치를 확인하지 못했습니다(회사 PC 정책·다운로드 차단일 수 있음). $($x.url) 에서 직접 설치하거나 PowerShell을 새로 열고 다시 실행하십시오.`n    $(Tail $w)"; return }
}
$nv = [int]((node -p "process.versions.node.split('.')[0]" 2>$null) | Select-Object -First 1)
if ($nv -lt 18) { Stop-Setup "Node.js $nv 버전입니다(18 이상 필요). https://nodejs.org/ko/download 에서 LTS를 설치한 뒤 다시 실행하십시오."; return }
if (-not (Has 'npm')) { Stop-Setup 'npm이 없습니다(Node.js와 함께 설치됨). Node.js LTS를 다시 설치한 뒤 다시 실행하십시오.'; return }
Say "  ✔ Node.js $nv · npm"

if ($Full) {
  # GitHub 로그인·git 작성자 — 시스템 원본(비공개)을 받고 고치는 팀원만
  $i++; Say "$i/$N GitHub 로그인"
  gh auth status 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Say '  브라우저가 열리면 GitHub 계정으로 로그인하고 화면의 코드를 입력하십시오.'
    gh auth login --web --git-protocol https --hostname github.com
    gh auth status 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { Stop-Setup 'GitHub 로그인이 끝나지 않았습니다. 다시 실행하십시오.'; return }
  }
  gh auth setup-git 2>$null | Out-Null
  Say '  ✔ 로그인됨'
  $i++; Say "$i/$N git 작성자(기록에 남는 이름·메일)"
  if (-not (git config --global user.name)) { $n = Read-Host '  이름(팀에서 부르는 이름)'; if ($n) { git config --global user.name "$n" } }
  if (-not (git config --global user.email)) { $m = Read-Host '  메일(GitHub 계정 메일 권장)'; if ($m) { git config --global user.email "$m" } }
  Say "  ✔ $(git config --global user.name)"
}

# ② 플러그인 설치 또는 업데이트
$cfg = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$ip = Join-Path $cfg 'plugins\installed_plugins.json'
function Get-Paxis {
  if (-not (Test-Path $ip)) { return $null }
  try {
    $j = Get-Content $ip -Raw -Encoding UTF8 | ConvertFrom-Json
    $src = if ($j.plugins) { $j.plugins } else { $j }
    $e = $src.PSObject.Properties | Where-Object { $_.Name -eq 'paxis@paxis' } | Select-Object -First 1
    if ($e) { return @($e.Value)[0] }
  } catch { }
  return $null
}
$i++; Say "$i/$N P.AXIS 플러그인"
$before = Get-Paxis
if (Has 'claude') {
  if ($before) {
    Say "  - 이미 설치됨($($before.version)) — 업데이트합니다"
    $o1 = claude plugin marketplace update paxis 2>&1
    if ($LASTEXITCODE -ne 0) { Stop-Setup "P.AXIS 목록을 새로 받지 못했습니다(인터넷·GitHub 접속 확인).`n    $(Tail $o1)"; return }
    $o2 = claude plugin update paxis@paxis 2>&1
    if ($LASTEXITCODE -ne 0) { Stop-Setup "플러그인 업데이트에 실패했습니다.`n    $(Tail $o2)"; return }
  } else {
    Say '  - 처음 설치합니다'
    $o = claude plugin install paxis --marketplace $Repo 2>&1
    if ($LASTEXITCODE -ne 0) { Stop-Setup "플러그인 설치에 실패했습니다(인터넷·GitHub 접속 확인).`n    $(Tail $o)"; return }
  }
} else {
  Say '  이 PC에는 Claude Code 명령줄(claude)이 없어 Claude 데스크톱 앱에서 설치합니다.'
  Say '  Claude 앱 → 왼쪽 위 「Code」 탭 → 아무 폴더나 열고 → 대화창에 아래를 차례로 입력하십시오(일반 채팅·Cowork 창이 아닙니다):'
  if ($before) {
    Say '    /plugin marketplace update paxis'
    Say '    /plugin update paxis@paxis'
  } else {
    Say "    /plugin marketplace add $Repo"
    Say '    /plugin install paxis@paxis'
  }
  Say '  Code 탭이 없으면 Claude 계정에서 Claude Code를 쓸 수 없는 것입니다 — 담당자에게 알려 주십시오.'
  Read-Host '  입력해서 끝났으면 Enter'
}
$now = Get-Paxis
if (-not $now -or -not $now.installPath -or -not (Test-Path (Join-Path $now.installPath 'tools\doctor.mjs'))) { Stop-Setup '설치 기록에서 P.AXIS 폴더를 찾지 못했습니다 — 플러그인 설치가 끝나지 않았습니다.'; return }
Say "  ✔ P.AXIS $($now.version)$(if ($before -and $before.version -eq $now.version) { '(이미 최신)' } elseif ($before) { "(이전 $($before.version))" } else { '' })"

# ③ 도구 패키지 + 상태 점검 — 실제 설치 폴더에서
$i++; Say "$i/$N 도구 패키지 + 상태 점검"
$doc = Join-Path $now.installPath 'tools\doctor.mjs'
if ($Full) { node $doc --fix } else { node $doc --fix --public }
if ($LASTEXITCODE -ne 0) { Stop-Setup '상태 점검에서 고칠 것이 남았습니다 — 위의 ✖ 줄과 「고치는 법」을 확인하십시오.'; return }
Say ''
Say "✔ 설치가 끝났습니다(P.AXIS $($now.version)). Claude 앱을 완전히 닫았다가 다시 열고, Code 탭에서 새 대화를 시작하십시오."
Say '  새 버전이 나오면 팀데스크의 같은 한 줄을 다시 실행하면 업데이트됩니다.'
