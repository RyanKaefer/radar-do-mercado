param([string]$Raw, [string]$Out)
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $Out | Out-Null
# key = fx, fy (face centre as fraction), hf (crop height as fraction of image height)
$Cfg = @{
  and=@(.50,.42,1.0); cvi=@(.50,.30,1.0); dan=@(.55,.15,.60); dsa=@(.45,.20,.60); gab=@(.50,.30,1.0); gan=@(.40,.45,1.0)
  jvi=@(.50,.25,1.0); kce=@(.50,.40,1.0); kjo=@(.40,.20,.70); lmo=@(.55,.40,1.0); mem=@(.50,.35,1.0); ner=@(.40,.30,1.0)
  pla=@(.45,.15,.60); rre=@(.50,.20,1.0); vei=@(.55,.11,.45); vit=@(.50,.39,.70); yur=@(.45,.20,.65); mar=@(.54,.24,.34); mos=@(.47,.40,.75)
}
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? MimeType -eq 'image/jpeg'
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 86L
foreach ($k in $Cfg.Keys) {
  $f = Get-ChildItem $Raw -Filter "$k.*" | Select-Object -First 1
  $im = [System.Drawing.Image]::FromFile($f.FullName); $W = $im.Width; $H = $im.Height; $q = $Cfg[$k]
  $ch = $q[2] * $H; $cw = $ch * 0.8; if ($cw -gt $W) { $cw = $W; $ch = $W / 0.8 }; if ($ch -gt $H) { $ch = $H; $cw = $H * 0.8 }
  $l = [math]::Min([math]::Max(0, $q[0] * $W - $cw / 2), $W - $cw); $t = [math]::Min([math]::Max(0, $q[1] * $H - 0.38 * $ch), $H - $ch)
  $o = New-Object System.Drawing.Bitmap 480, 600; $g = [System.Drawing.Graphics]::FromImage($o)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'; $g.Clear([System.Drawing.Color]::FromArgb(23,23,26))
  $g.DrawImage($im, (New-Object System.Drawing.Rectangle 0, 0, 480, 600), [single]$l, [single]$t, [single]$cw, [single]$ch, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose(); $im.Dispose(); $o.Save((Join-Path $Out "$k.jpg"), $enc, $ep); $o.Dispose()
}
# contact sheet
$fs = Get-ChildItem $Out -Filter *.jpg; $sheet = New-Object System.Drawing.Bitmap (9*160), (2*200); $g = [System.Drawing.Graphics]::FromImage($sheet); $g.InterpolationMode='HighQualityBicubic'
$i=0; foreach ($f in $fs) { $im=[System.Drawing.Image]::FromFile($f.FullName); $g.DrawImage($im, ($i%9)*160, [math]::Floor($i/9)*200, 160, 200); $g.DrawString($f.BaseName,(New-Object System.Drawing.Font 'Arial',9),[System.Drawing.Brushes]::Yellow,($i%9)*160+3,[math]::Floor($i/9)*200+3); $im.Dispose(); $i++ }
$sheet.Save((Join-Path (Split-Path $Out) 'prancha_crop.png')); "ok $i"


