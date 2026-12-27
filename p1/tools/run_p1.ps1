# 运行一个 p1 测试脚本：推送 → MCP engines.run_file → 拉回结果 JSON
# 用法: $env:BOTJS_MCP_TOKEN='...'; . D:\botjs\p1\tools\run_p1.ps1 -Name p1_01_introspect
param([Parameter(Mandatory)][string]$Name, [int]$TimeoutMs = 30000, [string]$ResultFile = '')

$ErrorActionPreference = 'Stop'
$adb = 'C:\Program Files\Netease\MuMu\nx_main\adb.exe'
$dev = '127.0.0.1:16384'
$localScript = "D:\botjs\p1\scripts\$Name.node.js"
$devDir = '/storage/emulated/0/botjs/mcp/p1/scripts'
$devOut = "/storage/emulated/0/botjs/p1/out/$Name.result.json"
if (-not $ResultFile) { $ResultFile = "$Name.result.json" }
$localOut = "D:\botjs\p1\out\$ResultFile"

& $adb -s $dev push $localScript "$devDir/" 2>&1 | Select-Object -Last 1
. D:\botjs\verify\mcp.ps1
$s = Mcp-Init -ClientName 'probe'
$r = Mcp-Tool $s -Name 'engines' -Arguments @{ op = 'run_file'; path = "$devDir/$Name.node.js"; timeoutMs = $TimeoutMs }
if ($r.result.isError) {
  Write-Output ("MCP ERROR: " + (($r.result.content | ForEach-Object { $_.text }) -join ' '))
  return
}
$sc = $r.result.structuredContent
Write-Output ("engine={0} status={1} exception={2} durationMs={3} execId={4} scriptExecId={5}" -f $sc.engine, $sc.status, $sc.exception, $sc.durationMs, $sc.executionId, $sc.scriptExecutionId)
& $adb -s $dev pull $devOut $localOut 2>&1 | Select-Object -Last 1
if (Test-Path $localOut) {
  $txt = Get-Content -Raw -LiteralPath $localOut -Encoding UTF8
  Write-Output ("result bytes: " + $txt.Length)
}