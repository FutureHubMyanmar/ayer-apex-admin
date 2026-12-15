[CmdletBinding(DefaultParameterSetName = 'Observe')]
param(
    [uri]$Origin = 'http://192.168.16.53',
    [string]$Username = 'admin',
    [Parameter(Mandatory, ParameterSetName = 'Answer')]
    [switch]$AnswerAndHangUp,
    [Parameter(Mandatory, ParameterSetName = 'Media')]
    [switch]$MediaCapabilities,
    [Parameter(Mandatory, ParameterSetName = 'CallerInfo')]
    [switch]$CompareCallerInfo
)

$ErrorActionPreference = 'Stop'

if (-not $Origin.IsAbsoluteUri -or $Origin.Scheme -notin @('http', 'https') -or
    $Origin.UserInfo -or $Origin.AbsolutePath -ne '/' -or $Origin.Query -or $Origin.Fragment) {
    throw 'Provide the door station origin, such as http://192.168.16.53.'
}

Add-Type -AssemblyName System.Net.Http
$password = Read-Host 'Door station password' -AsSecureString
$credentials = [System.Net.CredentialCache]::new()
$credentials.Add($Origin, 'Digest', [System.Net.NetworkCredential]::new($Username, $password))
$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$handler.UseProxy = $false
$handler.Credentials = $credentials
$client = [System.Net.Http.HttpClient]::new($handler)
$client.BaseAddress = $Origin
$client.Timeout = [TimeSpan]::FromSeconds(5)

function Get-CallState {
    $response = $client.GetAsync('/ISAPI/VideoIntercom/callStatus?format=json').GetAwaiter().GetResult()
    try {
        $response.EnsureSuccessStatusCode() | Out-Null
        $reply = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
        $state = $reply.CallStatus.status
        if ($state -cnotin @('idle', 'ring', 'onCall')) {
            throw 'The station returned an unrecognized call status.'
        }
        return $state
    } finally {
        $response.Dispose()
    }
}

function Send-CallSignal([string]$Command) {
    $body = @{ CallSignal = @{ cmdType = $Command } } | ConvertTo-Json -Compress
    $content = [System.Net.Http.StringContent]::new($body, [Text.Encoding]::UTF8, 'application/json')
    try {
        $response = $client.PutAsync('/ISAPI/VideoIntercom/callSignal?format=json', $content).GetAwaiter().GetResult()
        try {
            $response.EnsureSuccessStatusCode() | Out-Null
            $reply = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
            if ($reply.statusCode -ne 1) {
                throw "Station rejected ${Command}: $($reply.statusCode) $($reply.subStatusCode)"
            }
            Write-Host "$Command acknowledged ($($reply.statusString))"
        } finally {
            $response.Dispose()
        }
    } finally {
        $content.Dispose()
    }
}

function Wait-CallState([string]$InitialState, [string[]]$Until, [int]$Seconds) {
    $previous = $InitialState
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    while ($timer.Elapsed.TotalSeconds -lt $Seconds) {
        $state = Get-CallState
        if ($state -cne $previous) {
            Write-Host "$(Get-Date -Format HH:mm:ss.fff)  $previous -> $state"
            $previous = $state
        }
        if ($state -cin $Until) {
            break
        }
        Start-Sleep -Milliseconds 250
    }
    return $previous
}

function Show-MediaCapabilities {
    $endpoints = @(
        @{ Label = 'Video'; Path = '/ISAPI/Streaming/channels'; Element = 'StreamingChannel'; Codec = 'videoCodecType' }
        @{ Label = 'Two-way audio'; Path = '/ISAPI/System/TwoWayAudio/channels'; Element = 'TwoWayAudioChannel'; Codec = 'audioCompressionType' }
    )

    foreach ($endpoint in $endpoints) {
        $response = $null
        try {
            $response = $client.GetAsync($endpoint.Path).GetAwaiter().GetResult()
            Write-Host "$($endpoint.Label): HTTP $([int]$response.StatusCode)"
            if (-not $response.IsSuccessStatusCode) { continue }

            [xml]$payload = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            $channels = $payload.SelectNodes("//*[local-name()='$($endpoint.Element)']")
            if ($channels.Count -eq 0) {
                Write-Host '  No channel information returned.'
            }
            foreach ($channel in $channels) {
                $id = $channel.SelectSingleNode("./*[local-name()='id']").InnerText
                $codec = $channel.SelectSingleNode(".//*[local-name()='$($endpoint.Codec)']").InnerText
                Write-Host "  Channel $id, codec $codec"
            }
        } catch {
            Write-Host "$($endpoint.Label): could not read channel information."
        } finally {
            if ($response) { $response.Dispose() }
        }
    }
}

function Show-CallerInfo([string]$Stage) {
    $response = $client.GetAsync('/ISAPI/VideoIntercom/callerInfo?format=json').GetAwaiter().GetResult()
    try {
        Write-Host "CallerInfo ${Stage}: HTTP $([int]$response.StatusCode)"
        Write-Host $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    } finally {
        $response.Dispose()
    }
}

try {
    if ($MediaCapabilities) {
        Show-MediaCapabilities
        return
    }

    $initial = Get-CallState
    if ($CompareCallerInfo) {
        if ($initial -cne 'idle') {
            throw "Station is $initial. Wait for idle to capture the before and during samples."
        }
        Show-CallerInfo 'before bell'
        Write-Host 'Ready (idle). Press the test bell once and let it ring.'
        $state = Wait-CallState -InitialState 'idle' -Until @('ring', 'onCall') -Seconds 45
        if ($state -cne 'ring') {
            throw "Expected ring. Last status was $state."
        }
        Show-CallerInfo 'after ring detected'
        $afterCapture = Get-CallState
        Write-Host "CallStatus after CallerInfo capture: $afterCapture"
        if ($afterCapture -cne 'ring') {
            throw 'The ring ended during capture. Repeat with a new test call and let it ring.'
        }
        return
    }
    if ($initial -cne 'idle' -and ($AnswerAndHangUp -or $initial -cne 'ring')) {
        throw "Station is $initial. Wait for idle before starting the test."
    }

    if ($AnswerAndHangUp) {
        Write-Host 'Ready (idle). Press the test bell once. Let the script answer and end the call.'
    } elseif ($initial -ceq 'ring') {
        Write-Host 'Observing an existing ring. Answer and end it in the HikCentral Control Client.'
    } else {
        Write-Host 'Ready (idle). Press the test bell once, then answer and end it in the HikCentral Control Client.'
    }

    if ($initial -ceq 'idle') {
        $state = Wait-CallState -InitialState 'idle' -Until @('ring', 'onCall') -Seconds 45
        if ($state -cne 'ring') {
            throw "Expected ring. Last status was $state."
        }
    }
    if ($AnswerAndHangUp) {
        Send-CallSignal 'answer'
    }

    $state = Wait-CallState -InitialState 'ring' -Until @('onCall', 'idle') -Seconds 15
    if ($state -cne 'onCall') {
        throw "The station never reported onCall. Last status was $state."
    }
    if ($AnswerAndHangUp) {
        Send-CallSignal 'hangUp'
    }

    $state = Wait-CallState -InitialState 'onCall' -Until @('idle') -Seconds 20
    if ($state -cne 'idle') {
        throw "The station never returned to idle. Last status was $state."
    }
    Write-Host 'Verified: ring -> onCall -> idle'
} finally {
    $client.Dispose()
    $password.Dispose()
}
