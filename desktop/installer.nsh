; Added to the Windows installer by electron-builder (build.nsis.include in package.json).
;
; ZoomDown joins the apps that Open with lists for PDF files: the installer adds its own file
; class, ZoomDown.pdf, to the OpenWithProgids of .pdf. It never makes ZoomDown the default app for
; PDFs, so the value of the .pdf key itself, which names the default class, stays as it is.

!macro customInstall
  WriteRegStr SHELL_CONTEXT "Software\Classes\ZoomDown.pdf" "" "PDF document"
  WriteRegStr SHELL_CONTEXT "Software\Classes\ZoomDown.pdf\DefaultIcon" "" "$appExe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\ZoomDown.pdf\shell\open" "" "Open with ZoomDown"
  WriteRegStr SHELL_CONTEXT "Software\Classes\ZoomDown.pdf\shell\open\command" "" '"$appExe" "%1"'
  WriteRegNone SHELL_CONTEXT "Software\Classes\.pdf\OpenWithProgids" "ZoomDown.pdf"
  ; Explorer reads the file types again.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.pdf\OpenWithProgids" "ZoomDown.pdf"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\ZoomDown.pdf"
!macroend
