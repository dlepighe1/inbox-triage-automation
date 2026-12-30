# Start Relay in this process only. No secrets are saved to files or command history.
[CmdletBinding()]
param(
    [ValidateSet('Demo','Preview','Gmail')][string]$Mailbox = 'Demo',
    [switch]$OpenRouter
)
$ErrorActionPreference = 'Stop'
if ($Mailbox -eq 'Preview' -and $OpenRouter) { throw 'Preview is local only.' }
function Read-RelayPrivateValue([string]$Prompt) {
    $secure = Read-Host $Prompt -AsSecureString
    try { return [System.Net.NetworkCredential]::new('', $secure).Password }
    finally { $secure.Dispose() }
}
$fields = @('RELAY_MODE','RELAY_TOKEN','RELAY_MAILBOX','RELAY_LABELS','RELAY_CUSTOM_LABELS_FILE','RELAY_ALLOW_EXTERNAL','RELAY_OPENROUTER_MODEL','RELAY_REASONING','OPENROUTER_API_KEY')
$original = @{}
foreach ($key in $fields) {
    $original[$key] = [Environment]::GetEnvironmentVariable($key,'Process')
    [Environment]::SetEnvironmentVariable($key,$null,'Process')
}
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    if ($Mailbox -ne 'Demo' -or $OpenRouter) {
        $env:RELAY_TOKEN = Read-RelayPrivateValue 'Relay local token from your password manager, also used in n8n'
        if ($env:RELAY_TOKEN.Length -lt 32) { throw 'Relay token must be at least 32 characters.' }
    }
    if ($Mailbox -eq 'Gmail') {
        $env:RELAY_MODE = 'gmail'
        $env:RELAY_MAILBOX = Read-Host 'Disposable mailbox alias (lowercase, digits, hyphen or underscore)'
        $labels = @{}
        foreach ($label in @('Important','Requests','Updates','Receipts','Promotions')) {
            $labels[$label] = Read-Host "Label ID for Relay/$label"
        }
        $env:RELAY_LABELS = $labels | ConvertTo-Json -Compress
    }
    if ($OpenRouter) {
        Write-Warning 'Choosing a remote engine or testing a connection may incur charges. This switch enables the connection. Check saved mailbox rules before starting intake.'
        $env:RELAY_OPENROUTER_MODEL = Read-Host 'OpenRouter model ID (provider/model)'
        $env:RELAY_REASONING = Read-Host 'Reasoning effort: low for models that always reason, such as GLM 5.3. Leave blank otherwise'
        $env:OPENROUTER_API_KEY = Read-RelayPrivateValue 'Dedicated OpenRouter key'
        $env:RELAY_ALLOW_EXTERNAL = 'yes'
    }
    if ($Mailbox -eq 'Preview') { node src/server.mjs --preview }
    else { node src/server.mjs }
}
finally {
    Pop-Location
    foreach ($key in $fields) { [Environment]::SetEnvironmentVariable($key,$original[$key],'Process') }
}
