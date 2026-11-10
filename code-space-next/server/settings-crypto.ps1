param(
    [Parameter(Mandatory = $true)][ValidateSet('read', 'write')][string]$Mode,
    [Parameter(Mandatory = $true)][string]$Path
)
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Security
$entropy = [Text.Encoding]::UTF8.GetBytes('AstraCodeSpace.Hosting.v1')
if ($Mode -eq 'write') {
    $json = [Console]::In.ReadToEnd()
    $data = [Text.Encoding]::UTF8.GetBytes($json)
    $encrypted = [Security.Cryptography.ProtectedData]::Protect(
        $data, $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [IO.File]::WriteAllBytes($Path, $encrypted)
} else {
    $encrypted = [IO.File]::ReadAllBytes($Path)
    $data = [Security.Cryptography.ProtectedData]::Unprotect(
        $encrypted, $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [Console]::Out.Write([Text.Encoding]::UTF8.GetString($data))
}
