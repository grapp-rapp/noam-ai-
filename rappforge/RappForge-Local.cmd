@echo off
setlocal EnableExtensions DisableDelayedExpansion
title RappForge local AI
set "RF_FOLDER=%~dp0"
echo.
echo  RappForge local AI  -  Windows 10 or 11, Intel or AMD 64-bit
echo.
echo  1. Qwen Coder 0.5B  -  676 MB  -  faster
echo  2. Qwen Coder 1.5B  -  753 MB  -  larger model
echo  3. Ministral 3 3B  -  2.15 GB  -  graphics and game code
echo  Q. Quit
echo.
echo  First run downloads your choice from Hugging Face and a 28 MB
echo  CPU runtime from GitHub. Official files beside this launcher
echo  are reused. All files are checked first.
echo  Allow 1 GB free for 1 or 2, or 3 GB free for 3.
echo  If interrupted, reopen this launcher and pick the same number.
echo  Files are saved in "%LOCALAPPDATA%\RappForgeLocal".
echo.
"%SystemRoot%\System32\choice.exe" /C 123Q /N /M "Choose 1, 2, 3 or Q  "
if errorlevel 4 exit /b
if not errorlevel 1 exit /b
if errorlevel 3 (set "RF_MODEL=ministral") else if errorlevel 2 (set "RF_MODEL=balanced") else (set "RF_MODEL=tiny")
echo.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue';" ^
 "$base=Join-Path $env:LOCALAPPDATA RappForgeLocal;" ^
 "$bin=Join-Path $base llama-b13880;" ^
 "$curl=Join-Path $env:SystemRoot System32\curl.exe;" ^
 "$kind=$env:RF_MODEL;" ^
 "$server=$lock=$null;" ^
 "function Check-File($file,$size,$hash) {" ^
 " return ((Test-Path -LiteralPath $file -PathType Leaf) -and ((Get-Item -LiteralPath $file).Length -eq $size) -and ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -eq $hash))" ^
 "}" ^
 "function Get-Verified($name,$url,$size,$hash) {" ^
 " $dest=Join-Path $base $name;" ^
 " $part=$dest+'.part';" ^
 " $source=Join-Path $env:RF_FOLDER ([IO.Path]::GetFileName($url));" ^
 " Write-Host ('Checking '+$name+' ...');" ^
 " if (Check-File $dest $size $hash) {return};" ^
 " if (Test-Path -LiteralPath $source -PathType Leaf) {" ^
 "  Write-Host ('Checking local copy '+$source);" ^
 "  if (-not (Check-File $source $size $hash)) {throw 'Local file failed verification. Move it away and retry.'};" ^
 "  Copy-Item -LiteralPath $source -Destination $part -Force" ^
 " } elseif (-not (Check-File $part $size $hash)) {" ^
 "  Write-Host ('Source '+$url);" ^
 "  if (-not (Test-Path -LiteralPath $curl)) {throw 'Windows curl missing. Put the official file beside the launcher.'};" ^
 "  if (Test-Path -LiteralPath $part) {" ^
 "   $done=(Get-Item -LiteralPath $part).Length;" ^
 "   if ($done -ge $size) {Remove-Item -LiteralPath $part} else {Write-Host ('Resuming at '+$done+' bytes ...')}" ^
 "  };" ^
 "  for ($i=0;$i -lt 2;$i++) {" ^
 "   & $curl -q --fail --location --proto '=https' --proto-redir '=https' --connect-timeout 20 --speed-limit 1 --speed-time 60 --max-filesize $size --retry 2 --continue-at - --progress-bar --output $part $url;" ^
 "   if ($LASTEXITCODE -eq 0) {break};" ^
 "   if ($i -eq 0 -and $LASTEXITCODE -in 33,36) {" ^
 "    Write-Host 'Resume unavailable. Restarting this file.';" ^
 "    Remove-Item -LiteralPath $part -ErrorAction SilentlyContinue" ^
 "   } else {throw ('Download error '+$LASTEXITCODE+'. Check connection and free space. Reopen to resume or supply the official file beside the launcher.')}" ^
 "  }" ^
 " };" ^
 " if (-not (Check-File $part $size $hash)) {" ^
 "  if ((Get-Item -LiteralPath $part).Length -ge $size) {Remove-Item -LiteralPath $part};" ^
 "  throw 'File incomplete or failed verification. Reopen to retry.'" ^
 " };" ^
 " Move-Item -LiteralPath $part -Destination $dest -Force" ^
 "}" ^
 "try {" ^
 " if (-not [Environment]::Is64BitOperatingSystem) {throw 'Requires 64-bit Windows.'};" ^
 " $ports=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners();" ^
 " if ($ports.Port -contains 16947) {throw 'Port 16947 busy. Close the old runner or use browser mode.'};" ^
 " [IO.Directory]::CreateDirectory($base) | Out-Null;" ^
 " try {$lock=[IO.File]::Open((Join-Path $base runner.lock),'OpenOrCreate','Write','None')} catch {throw 'Close any other launcher and check write access in Local AppData.'};" ^
 " Get-Verified 'llama-b13880.zip' 'https://github.com/ggml-org/llama.cpp/releases/download/b13880/llama-b13880-bin-win-cpu-x64.zip' 27845554 '7e68d505477f6389defca1a1108e3e2c513cdbce4ac6589070062e284c3c24f0';" ^
 " if ($kind -eq 'tiny') {" ^
 "  Get-Verified 'tiny.gguf' 'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q8_0.gguf' 675710848 'e1a77721fa97d412f121878223eec81fb4ae6f271e18f922d746711f67b344d1'" ^
 " } elseif ($kind -eq 'ministral') {" ^
 "  Get-Verified 'ministral.gguf' 'https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512-GGUF/resolve/eb599d408350ea2bb60452cb86be7c7b2fc28227/Ministral-3-3B-Instruct-2512-Q4_K_M.gguf' 2147023008 '9ed150d4367e68df0ac8e1540f6ddc65b42d0ee26378329d1ecbca60f93fc5f8'" ^
 " } else {" ^
 "  Get-Verified 'balanced.gguf' 'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q2_k.gguf' 752880192 '3ec56d48cc5acdb93c4323f0d01a3b5db0c73c54fe71831199223720d37f6fcd'" ^
 " };" ^
 " Write-Host 'Preparing the verified CPU runtime ...';" ^
 " Expand-Archive -LiteralPath (Join-Path $base 'llama-b13880.zip') -DestinationPath $bin -Force;" ^
 " $random=[Security.Cryptography.RandomNumberGenerator]::Create();" ^
 " $bytes=New-Object byte[] 16; $random.GetBytes($bytes); $random.Dispose();" ^
 " $key=[BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant();" ^
 " Get-ChildItem Env:LLAMA_* | Remove-Item;" ^
 " $env:LLAMA_API_KEY=$key;" ^
 " $env:OMP_NUM_THREADS='4';" ^
 " $options='--host 127.0.0.1 --port 16947 --cors-origins https://rappforge-game-lab.vercel.app --cors-headers authorization,content-type --cors-methods GET,POST,OPTIONS --no-cors-credentials --no-ui --no-agent --no-slots --offline --threads 4 --threads-batch 4 --parallel 1 --ctx-size 8192 --cache-ram 128 --no-warmup --log-verbosity 1 --alias rappforge-'+$kind+' --model ..\'+$kind+'.gguf';" ^
 " $server=Start-Process -FilePath (Join-Path $bin 'llama-server.exe') -ArgumentList $options -WorkingDirectory $bin -NoNewWindow -PassThru;" ^
 " Remove-Item Env:LLAMA_API_KEY;" ^
 " $health=New-Object Net.WebClient; $health.Proxy=$null;" ^
 " $limit=[DateTime]::UtcNow.AddMinutes(2);" ^
 " while ($true) {" ^
 "  if ($server.HasExited) {throw 'Server stopped. Read the error above or use browser mode.'};" ^
 "  if ([DateTime]::UtcNow -gt $limit) {throw 'Startup timed out. Close extra apps and try model 1.'};" ^
 "  try {if (($health.DownloadString('http://127.0.0.1:16947/health') | ConvertFrom-Json).status -eq 'ok') {break}} catch {};" ^
 "  Start-Sleep -Milliseconds 450" ^
 " };" ^
 " $health.Dispose();" ^
 " if ($server.HasExited) {throw 'Could not open the local AI server.'};" ^
 " Write-Host 'AI is ready. Leave this open. Close to stop.';" ^
 " Write-Host 'Paste the temporary key only in RappForge Windows runner. Click Connect to PC.';" ^
 " Write-Host $key -ForegroundColor Green;" ^
 " $site='https://rappforge-game-lab.vercel.app/?local=1';" ^
 " Write-Host ('Open '+$site);" ^
 " Write-Host 'If prompted, allow RappForge to reach this PC.';" ^
 " try {Start-Process $site} catch {};" ^
 " $server.WaitForExit()" ^
 "} catch {" ^
 " Write-Host ('RappForge error - '+$_.Exception.Message) -ForegroundColor Red;" ^
 " exit 1" ^
 "} finally {" ^
 " if ($server -and -not $server.HasExited) {$server.Kill()};" ^
 " if ($lock) {$lock.Dispose()}" ^
 "}"
if errorlevel 1 (
 echo.
 echo  You can still use browser mode at https://rappforge-game-lab.vercel.app/
 pause
 exit /b 1
)
exit /b 0
