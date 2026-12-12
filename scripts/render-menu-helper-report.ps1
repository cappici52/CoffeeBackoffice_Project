param([switch]$SkipPdf,[string]$Document='.local/word/CoffeeBackoffice_6605675_Menu_Recommendations_Rev9_Final.docx')
$ErrorActionPreference='Stop'
$path=(Resolve-Path $Document).Path
$dir=Join-Path (Split-Path $path) 'rev9-assets'
Write-Output 'Starting isolated Word automation'
$word=New-Object -ComObject Word.Application
$opened=$null
try {
  $word.DisplayAlerts=0
  $word.AutomationSecurity=3
  $word.ScreenUpdating=$false
  Write-Output 'Opening revised report'
  $opened=$word.Documents.Open($path,$false,$false,$false)
  Write-Output 'Updating sequence fields'
  foreach($field in $opened.Fields){ if($field.Type -eq 12){ [void]$field.Update() } }
  Write-Output 'Updating contents'
  foreach($toc in $opened.TablesOfContents){ $toc.TabLeader=0; $toc.Update() }
  foreach($list in $opened.TablesOfFigures){ $list.TabLeader=0; $list.Update() }
  Write-Output 'Paginating'
  $opened.Repaginate()
  foreach($toc in $opened.TablesOfContents){ $toc.TabLeader=0; $toc.UpdatePageNumbers() }
  foreach($list in $opened.TablesOfFigures){ $list.TabLeader=0; $list.UpdatePageNumbers() }
  $opened.Save()
  if(-not $SkipPdf){
    Write-Output 'Exporting PDF'
    # Explicit options avoid the native exporter stalling on its default
    # document-tagging/rights options. Export the complete report for printing.
    $pdfPath=[IO.Path]::ChangeExtension($path,'.pdf')
    $pageCount=$opened.ComputeStatistics(2)
    $opened.ExportAsFixedFormat($pdfPath,17,$false,0,0,1,$pageCount,0,$false,$false,0,$false,$false,$false)
  }
  'Word pages: '+$opened.ComputeStatistics(2)
} finally {
  if($opened){$opened.Close(0)}
  if($word.Documents.Count -eq 0){$word.Quit()}
}
