# Natoma Macro: build, push and open the release kit.
# Usage (from C:\dev\macro-site):
#   .\publish.ps1                                   -> builds, pushes, checks every article/page published in the last 7 days
#   .\publish.ps1 -Message "Add coin-flip post"     -> custom commit message
#   .\publish.ps1 -NoPush                           -> build and check locally only
#   .\publish.ps1 -NoOpen                           -> skip opening the browser and the X/newsletter files
param([string]$Message = "", [switch]$NoPush, [switch]$NoOpen, [int]$Days = 7)
$ErrorActionPreference = "Stop"
$site = "C:\dev\macro-site"
$base = "https://natomamacro.com"
Set-Location $site

function Fail($msg) { Write-Host "STOP: $msg" -ForegroundColor Red; exit 1 }

# 1. Find what is new: articles dated within the last $Days days, plus every plain page
$cut = (Get-Date).AddDays(-$Days).ToString("yyyy-MM-dd")
$new = @()
foreach ($f in Get-ChildItem content\articles\*.html) {
    $first = (Get-Content $f.FullName -TotalCount 1 -Encoding UTF8)
    if ($first -match '"date":\s*"(\d{4}-\d{2}-\d{2})"' -and $Matches[1] -ge $cut) {
        $new += [pscustomobject]@{ Slug = $f.BaseName; Date = $Matches[1]; Url = "research/$($f.BaseName)/" }
    }
}
$pages = Get-ChildItem content\pages\*.html | ForEach-Object { "$($_.BaseName)/" }
Write-Host "Articles dated $cut or later:" ($new.Slug -join ", ")

# 2. Build
Write-Host "`n== Building" -ForegroundColor Cyan
python build.py
if ($LASTEXITCODE -ne 0) { Fail "build.py failed" }

# 3. Check the built files exist (and their images)
$missing = @()
foreach ($a in $new) {
    if (-not (Test-Path "docs\research\$($a.Slug)\index.html")) { $missing += "docs\research\$($a.Slug)\index.html" }
    $first = (Get-Content "content\articles\$($a.Slug).html" -TotalCount 1 -Encoding UTF8)
    if ($first -match '"image":\s*"([^"]+)"' -and -not (Test-Path "docs\static\$($Matches[1])")) { $missing += "docs\static\$($Matches[1])" }
}
foreach ($p in $pages) { if (-not (Test-Path "docs\$($p)index.html")) { $missing += "docs\$($p)index.html" } }
if ($missing) { Fail ("missing after build: " + ($missing -join ", ")) }
Write-Host "Build OK: $($new.Count) new article(s), $($pages.Count) page(s)" -ForegroundColor Green

if ($NoPush) { Write-Host "`n-NoPush: stopping before git."; exit 0 }

# 4. Commit and push
Write-Host "`n== Git" -ForegroundColor Cyan
git add -A
$changes = git status --porcelain
if (-not $changes) { Write-Host "Nothing changed; nothing to push." } else {
    git status --short
    if (-not $Message) { $Message = if ($new) { "Publish: " + ($new.Slug -join ", ") } else { "Site update $(Get-Date -Format yyyy-MM-dd)" } }
    git commit -m $Message
    if ($LASTEXITCODE -ne 0) { Fail "git commit failed" }
    git push origin main
    if ($LASTEXITCODE -ne 0) { Fail "git push failed (paste the output to Claude)" }
}

# 5. Wait for GitHub Pages, then check the new URLs are live
$urls = @($new | ForEach-Object { "$base/$($_.Url)" }) + @($pages | Where-Object { $_ -notin @("about/","disclaimer/","privacy/") } | ForEach-Object { "$base/$_" })
if ($urls) {
    Write-Host "`n== Waiting for GitHub Pages (checks every 20 s, up to 5 min)" -ForegroundColor Cyan
    $pending = [System.Collections.ArrayList]@($urls)
    for ($i = 0; $i -lt 15 -and $pending.Count; $i++) {
        Start-Sleep -Seconds 20
        foreach ($url in @($pending)) {
            try { $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15 -Headers @{ "Cache-Control" = "no-cache" }
                  if ($r.StatusCode -eq 200) { Write-Host "LIVE  $url" -ForegroundColor Green; $pending.Remove($url) } } catch { }
        }
    }
    foreach ($url in $pending) { Write-Host "NOT YET  $url  (Pages can take a few more minutes; recheck before posting)" -ForegroundColor Yellow }
    if ($pending.Count) { $NoOpen = $true; Write-Host "Not opening the X/newsletter files until every page is live: rerun with -NoPush later." -ForegroundColor Yellow }
}

# 6. Open the live pages and the release kits
if (-not $NoOpen) {
    foreach ($a in $new) {
        Start-Process "$base/$($a.Url)"
        $x = "newsletter\x-$($a.Date)-$($a.Slug).txt"; $nl = "newsletter\$($a.Date)-$($a.Slug).md"
        if (Test-Path $x) { notepad $x } else { Write-Host "No X kit found: $x" -ForegroundColor Yellow }
        if (Test-Path $nl) { notepad $nl } else { Write-Host "No newsletter draft found: $nl" -ForegroundColor Yellow }
    }
}
Write-Host "`nDone. Release order: confirm the page loads -> post on X (chart attached, link in first reply) -> publish the Buttondown email." -ForegroundColor Cyan
