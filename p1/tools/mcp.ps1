# 独立编写的 Bot.js MCP 最小客户端（Phase 1 复用；令牌从环境变量 BOTJS_MCP_TOKEN 读取，不含任何密钥）
# 用法： . D:\botjs\verify\mcp.ps1 ; $sid = Mcp-Init -ClientName 'probe' ; Mcp-Tool -Session $sid -Name 'device' -Arguments @{ op='info' }
$ErrorActionPreference = 'Stop'
$script:McpToken = if ($env:BOTJS_MCP_TOKEN) { $env:BOTJS_MCP_TOKEN } else { throw 'Set env BOTJS_MCP_TOKEN first' }
$script:McpUrl = 'http://127.0.0.1:19637/mcp'

function Mcp-Post([hashtable]$Headers, [string]$Body, [int]$TimeoutSec = 30) {
  $r = Invoke-WebRequest -Uri $script:McpUrl -Method Post -Headers $Headers -ContentType 'application/json' -Body $Body -TimeoutSec $TimeoutSec -SkipHttpErrorCheck
  $raw = $r.Content
  if ($raw -is [byte[]]) { $raw = [System.Text.Encoding]::UTF8.GetString($raw) }
  $lines = $raw -split "`n"
  $dataLine = $lines | Where-Object { $_ -like 'data:*' } | Select-Object -Last 1
  if ($dataLine) { $json = ($dataLine -replace '^data:\s*', '') } elseif ($raw.Trim().StartsWith('{')) { $json = $raw } else { $json = $null }
  return [pscustomobject]@{ Status = [int]$r.StatusCode; SessionId = ($r.Headers['Mcp-Session-Id'] | Select-Object -First 1); Json = $json; Raw = $raw }
}

function Mcp-Init([string]$ClientName = 'verify-agent', [string]$ClientVersion = '1.0') {
  $h = @{ Authorization = "Bearer $script:McpToken"; Accept = 'application/json, text/event-stream' }
  $body = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"' + $ClientName + '","version":"' + $ClientVersion + '"}}}'
  $r = Mcp-Post -Headers $h -Body $body
  if ($r.Status -ne 200) { throw "initialize failed status=$($r.Status): $($r.Raw)" }
  $sid = $r.SessionId
  $h2 = @{ Authorization = "Bearer $script:McpToken"; Accept = 'application/json, text/event-stream'; 'Mcp-Session-Id' = $sid }
  Mcp-Post -Headers $h2 -Body '{"jsonrpc":"2.0","method":"notifications/initialized"}' | Out-Null
  return [pscustomobject]@{ SessionId = $sid; Headers = $h2; InitRaw = $r.Raw }
}

function Mcp-Tools($Session) {
  $r = Mcp-Post -Headers $Session.Headers -Body '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
  if ($r.Json) { return ($r.Json | ConvertFrom-Json) } else { return $r.Raw }
}

function Mcp-Tool($Session, [string]$Name, [hashtable]$Arguments = @{}, [int]$Id = 3, [int]$TimeoutSec = 30) {
  $payload = @{ jsonrpc = '2.0'; id = $Id; method = 'tools/call'; params = @{ name = $Name; arguments = $Arguments } } | ConvertTo-Json -Depth 8 -Compress
  $r = Mcp-Post -Headers $Session.Headers -Body $payload -TimeoutSec $TimeoutSec
  if ($r.Json) { return ($r.Json | ConvertFrom-Json) } else { return [pscustomobject]@{ raw = $r.Raw; status = $r.Status } }
}
