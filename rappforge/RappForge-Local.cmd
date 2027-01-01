@echo off
setlocal EnableExtensions DisableDelayedExpansion
title RappForge local AI
echo.
echo  RappForge local AI  -  Windows 10 or 11, Intel or AMD 64-bit
echo.
echo  1. Qwen Coder 0.5B  -  676 MB  -  faster
echo  2. Qwen Coder 1.5B  -  753 MB  -  larger model
echo  Q. Quit
echo.
echo  Downloads only the model you select from Hugging Face and a 28 MB
echo  llama.cpp CPU package from GitHub. Both are checked before use.
echo  Files stay in your Local AppData folder under RappForgeLocal.
echo  To remove them later, close this window and delete that folder.
echo.
"%SystemRoot%\System32\choice.exe" /C 12Q /N /M "Choose 1, 2 or Q  "
if errorlevel 3 exit /b
if errorlevel 2 (set "RF_MODEL=balanced") else (set "RF_MODEL=tiny")
echo.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue';" ^
 "$base=Join-Path $env:LOCALAPPDATA 'RappForgeLocal';" ^
 "$bin=Join-Path $base 'llama-b13880';" ^
 "$curl=Join-Path $env:SystemRoot 'System32\curl.exe';" ^
 "$kind=$env:RF_MODEL;" ^
 "$server=$null;" ^
 "function Check-File($file,$size,$hash) {" ^
 " return ((Test-Path -LiteralPath $file -PathType Leaf) -and ((Get-Item -LiteralPath $file).Length -eq $size) -and ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -eq $hash))" ^
 "}" ^
 "function Get-Verified($name,$url,$size,$hash) {" ^
 " $dest=Join-Path $base $name;" ^
 " Write-Host ('Checking '+$name+' ...');" ^
 " if (Check-File $dest $size $hash) {return};" ^
 " $temp=$dest+'.'+[guid]::NewGuid().ToString('N')+'.part';" ^
 " try {" ^
 "  Write-Host ('Downloading '+$name+' ...');" ^
 "  & $curl -q --fail --location --proto '=https' --proto-redir '=https' --retry 2 --progress-bar --output $temp $url;" ^
 "  if ($LASTEXITCODE -ne 0) {throw 'Could not complete this download. Check your connection and retry.'};" ^
 "  if (-not (Check-File $temp $size $hash)) {throw 'File did not pass validation. Please try again.'};" ^
 "  Move-Item -LiteralPath $temp -Destination $dest -Force" ^
 " } finally {" ^
 "  if (Test-Path -LiteralPath $temp) {Remove-Item -LiteralPath $temp -Force}" ^
 " }" ^
 "}" ^
 "try {" ^
 " if (-not [Environment]::Is64BitOperatingSystem) {throw 'A 64-bit Windows PC is required.'};" ^
 " if (-not (Test-Path -LiteralPath $curl)) {throw 'Windows curl is required. Use browser mode instead.'};" ^
 " $ports=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners();" ^
 " if ($ports.Port -contains 16947) {throw 'Port 16947 is already in use. Close any old RappForge Local window and try again.'};" ^
 " [IO.Directory]::CreateDirectory($base) | Out-Null;" ^
 " Get-Verified 'llama-b13880.zip' 'https://github.com/ggml-org/llama.cpp/releases/download/b13880/llama-b13880-bin-win-cpu-x64.zip' 27845554 '7e68d505477f6389defca1a1108e3e2c513cdbce4ac6589070062e284c3c24f0';" ^
 " if ($kind -eq 'tiny') {" ^
 "  Get-Verified 'tiny.gguf' 'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q8_0.gguf' 675710848 'e1a77721fa97d412f121878223eec81fb4ae6f271e18f922d746711f67b344d1'" ^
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
 " while ($true) {" ^
 "  if ($server.HasExited) {throw 'The AI server stopped. Read the message above or use browser mode.'};" ^
 "  try {if (($health.DownloadString('http://127.0.0.1:16947/health') | ConvertFrom-Json).status -eq 'ok') {break}} catch {};" ^
 "  Start-Sleep -Milliseconds 450" ^
 " };" ^
 " $health.Dispose();" ^
 " if ($server.HasExited) {throw 'Could not open the local AI server.'};" ^
 " Write-Host '';" ^
 " Write-Host 'AI is ready. Keep this window open while using RappForge.';" ^
 " Write-Host 'Copy this temporary key into RappForge only. Do not share it.';" ^
 " Write-Host '';" ^
 " Write-Host $key -ForegroundColor Green;" ^
 " Write-Host '';" ^
 " Write-Host 'Open https://rappforge-game-lab.vercel.app/?local=1';" ^
 " Write-Host 'If your browser asks, allow RappForge to connect to your own computer.';" ^
 " Write-Host 'Press Ctrl+C or close this window to stop the AI.';" ^
 " try {Start-Process 'https://rappforge-game-lab.vercel.app/?local=1'} catch {};" ^
 " $server.WaitForExit()" ^
 "} finally {" ^
 " if ($server -and -not $server.HasExited) {$server.Kill()}" ^
 "}"
if errorlevel 1 (
 echo.
 echo  RappForge could not start local AI. You can still use browser mode.
 pause
 exit /b 1
)
exit /b 0
