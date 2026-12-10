# Converts pfe/build/report.html into pfe/Rapport_PFE_Mission_Control.docx and .pdf with Microsoft Word.
# Embeds the pictures, styles the captions, inserts the table of contents and the lists of figures and tables,
# adds centred page numbers (none on the cover) and updates every field. ASCII only (Windows PowerShell 5.1).
$ErrorActionPreference = 'Stop'
$build = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $build
$html = Join-Path $build 'report-v2.html'
$docx = Join-Path $root 'Rapport_PFE_Mission_Control.docx'
$pdf = Join-Path $root 'Rapport_PFE_Mission_Control.pdf'
$missing = [Type]::Missing

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
    $doc = $word.Documents.Open($html, $false, $true, $false)
    $word.ActiveWindow.View.Type = 3   # print layout

    # Pictures: keep them inside the document instead of linking to img/
    for ($i = $doc.InlineShapes.Count; $i -ge 1; $i--) {
        $s = $doc.InlineShapes.Item($i)
        if ($s.LinkFormat -ne $null) { $s.LinkFormat.SavePictureWithDocument = $true; $s.LinkFormat.BreakLink() }
    }
    Write-Output ("pictures: " + $doc.InlineShapes.Count)

    # Page setup: A4
    foreach ($sec in $doc.Sections) {
        $ps = $sec.PageSetup
        $ps.PaperSize = 7
        $ps.TopMargin = $word.CentimetersToPoints(2.5); $ps.BottomMargin = $word.CentimetersToPoints(2.5)
        $ps.LeftMargin = $word.CentimetersToPoints(2.5); $ps.RightMargin = $word.CentimetersToPoints(2.2)
        $ps.DifferentFirstPageHeaderFooter = $true
    }

    # Caption styles, applied by wildcard search on "Figure 3.1 :" / "Tableau 3.1 :"
    function Add-CaptionStyle($name) {
        try { $st = $doc.Styles.Item($name) } catch { $st = $doc.Styles.Add($name, 1) }
        $st.Font.Name = 'Times New Roman'; $st.Font.Size = 10.5; $st.Font.Italic = $true
        $st.ParagraphFormat.Alignment = 1
        return $st
    }
    $figStyle = Add-CaptionStyle 'Legende figure'
    $tabStyle = Add-CaptionStyle 'Legende tableau'
    function Set-CaptionStyle($pattern, $style) {
        $rng = $doc.Content
        $f = $rng.Find
        $f.ClearFormatting(); $f.Replacement.ClearFormatting()
        $f.Text = $pattern; $f.MatchWildcards = $true
        $f.Replacement.Text = '^&'; $f.Replacement.Style = $style
        $f.Forward = $true; $f.Wrap = 1
        [void]$f.Execute($missing, $missing, $missing, $missing, $missing, $missing, $missing, $missing, $missing, $missing, 2)
    }
    Set-CaptionStyle 'Figure [0-9]@.[0-9]@ :' $figStyle
    Set-CaptionStyle 'Tableau [0-9]@.[0-9]@ :' $tabStyle

    function Find-Marker($text) {
        $rng = $doc.Content
        $f = $rng.Find
        $f.ClearFormatting(); $f.Text = $text; $f.MatchWildcards = $false; $f.Forward = $true; $f.Wrap = 0
        if ($f.Execute()) { $rng.Text = ''; return $rng }
        throw "marker not found: $text"
    }
    # Table of contents (headings 1-3), list of figures, list of tables
    $r = Find-Marker '[[TOC]]'
    [void]$doc.TablesOfContents.Add($r, $true, 1, 3, $false, $missing, $true, $true, $missing, $true, $true, $false)
    $r = Find-Marker '[[LOF]]'
    [void]$doc.TablesOfContents.Add($r, $false, 1, 1, $false, $missing, $true, $true, 'Legende figure,1', $true, $true, $false)
    $r = Find-Marker '[[LOT]]'
    [void]$doc.TablesOfContents.Add($r, $false, 1, 1, $false, $missing, $true, $true, 'Legende tableau,1', $true, $true, $false)

    # Page numbers, centred, not on the cover
    [void]$doc.Sections.Item(1).Footers.Item(1).PageNumbers.Add(1, $false)

    $doc.Repaginate()
    foreach ($t in $doc.TablesOfContents) { $t.Update() }
    $doc.Fields.Update() | Out-Null

    $doc.SaveAs2($docx, 16)
    $doc.ExportAsFixedFormat($pdf, 17)
    Write-Output ("pages: " + $doc.ComputeStatistics(2))
    $doc.Close($false)
}
finally {
    $word.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
Write-Output "ok"
