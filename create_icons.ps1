Add-Type -AssemblyName System.Drawing
$sourcePath = "C:\Users\ADMIN\.gemini\antigravity\brain\f4f6ad72-bc39-4d2a-b907-15e2e876f48d\extension_icon_1773024575874.png"
$img = [System.Drawing.Image]::FromFile($sourcePath)
$sizes = @(16, 48, 128)
foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $size, $size)
    $g.Dispose()
    $outPath = "d:\extention-entrade\icons\icon$size.png"
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Created icon${size}.png"
}
$img.Dispose()
Write-Host "All icons created successfully!"
