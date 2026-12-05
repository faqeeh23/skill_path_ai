param([int]$ApiPort = 8000, [int]$ClientPort = 5173, [int]$AiPort = 8001)
$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$phpPath = (Get-Command php).Source
$nodePath = (Get-Command node).Source
$pythonPath = Join-Path $projectRoot 'ai-service\.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $pythonPath)) { throw 'Install the AI virtual environment first.' }
$logDir = Join-Path $projectRoot 'server\storage\logs\local-runtime'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$definitions = @(
    @{ Name='api'; File=$phpPath; Directory='server'; Arguments=@('artisan','serve','--host=localhost',"--port=$ApiPort") },
    @{ Name='client'; File=$nodePath; Directory='client'; Arguments=@('node_modules/vite/bin/vite.js','--host','localhost','--port',"$ClientPort",'--strictPort') },
    @{ Name='ai'; File=$pythonPath; Directory='ai-service'; Arguments=@('-m','uvicorn','app.main:app','--host','127.0.0.1','--port',"$AiPort") },
    @{ Name='video-worker'; File=$phpPath; Directory='server'; Arguments=@('artisan','queue:work','ai','--queue=video-processing','--timeout=60','--tries=250') },
    @{ Name='ai-worker'; File=$phpPath; Directory='server'; Arguments=@('artisan','queue:work','ai','--queue=lesson-indexing,quiz-generation,proposal-review','--timeout=310','--tries=3') },
    @{ Name='assessment-scheduler'; File=$phpPath; Directory='server'; Arguments=@('artisan','schedule:work','--no-interaction') }
)
foreach ($port in @($ApiPort,$ClientPort,$AiPort)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is already in use. Keep the existing service or choose another port with matching application settings." }
}
$started = @()
try {
    foreach ($definition in $definitions) {
        $process = Start-Process -FilePath $definition.File -ArgumentList $definition.Arguments -WorkingDirectory (Join-Path $projectRoot $definition.Directory) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDir ($definition.Name+'.out.log')) -RedirectStandardError (Join-Path $logDir ($definition.Name+'.err.log'))
        $started += $process
        Write-Output ($definition.Name + ' started; process ' + $process.Id)
    }
} catch {
    foreach ($process in $started) { if (!$process.HasExited) { $process.Kill() } }
    throw
}
Write-Output "Open http://localhost:$ClientPort. Logs: $logDir"
Write-Output 'Keep MariaDB and Ollama running. Match the ports in the existing application settings.'
