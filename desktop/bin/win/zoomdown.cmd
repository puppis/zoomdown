@echo off
rem The zoomdown command of the ZoomDown app (Windows): the app's own program runs ZoomDown's
rem command-line tool, as Node.js would, so that no Node.js is needed. The app's setup puts this
rem folder on your PATH; the folder holds this file only.
setlocal
set "ELECTRON_RUN_AS_NODE=1"
"%~dp0..\..\..\..\..\ZoomDown.exe" "%~dp0..\..\..\bin\zoomdown.mjs" %*
