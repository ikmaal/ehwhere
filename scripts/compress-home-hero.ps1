Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$png = Join-Path $root 'public\ehwhere_home_page.png'
$jpg = Join-Path $root 'public\ehwhere_home_page.jpg'
$img = [System.Drawing.Image]::FromFile($png)
$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
  Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters(1)
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
  [System.Drawing.Imaging.Encoder]::Quality,
  82
)
$img.Save($jpg, $encoder, $params)
$img.Dispose()
Write-Host ("Wrote {0} ({1:N0} KB)" -f $jpg, ((Get-Item $jpg).Length / 1KB))