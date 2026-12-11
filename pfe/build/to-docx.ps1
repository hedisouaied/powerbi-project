# Minimal Word conversion: rapport-word.html -> Rapport_PFE_Mission_Control.docx (pictures embedded, A4, page numbers).
# Logs each step to to-docx.log. ASCII only.
$ErrorActionPreference = 'Stop'
$build = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $build
$log = Join-Path $build 'to-docx.log'
function Log($m) { Add-Content -Path $log -Value ((Get-Date -Format 'HH:mm:ss') + ' ' + $m) }
Set-Content -Path $log -Value 'start'
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.Options.Pagination = $false
try {
    $doc = $word.Documents.Open((Join-Path $build 'rapport-word.html'), $false, $true, $false)
    Log 'opened'
    $word.ActiveWindow.View.Type = 3
    $n = $doc.InlineShapes.Count
    for ($i = $n; $i -ge 1; $i--) {
        $s = $doc.InlineShapes.Item($i)
        if ($s.LinkFormat -ne $null) { $s.LinkFormat.SavePictureWithDocument = $true; $s.LinkFormat.BreakLink() }
    }
    Log ("pictures embedded: " + $n)
    $ps = $doc.Sections.Item(1).PageSetup
    $ps.PaperSize = 7
    $ps.TopMargin = $word.CentimetersToPoints(2.2); $ps.BottomMargin = $word.CentimetersToPoints(2.2)
    $ps.LeftMargin = $word.CentimetersToPoints(2.5); $ps.RightMargin = $word.CentimetersToPoints(2.2)
    $ps.DifferentFirstPageHeaderFooter = $true
    Log 'page setup'
    [void]$doc.Sections.Item(1).Footers.Item(1).PageNumbers.Add(1, $false)
    Log 'page numbers'
    $doc.SaveAs2((Join-Path $root 'Rapport_PFE_Mission_Control.docx'), 16)
    Log 'saved docx'
    $doc.Close($false)
}
catch { Log ('ERROR ' + $_.Exception.Message) }
finally {
    $word.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
    Log 'quit'
}
