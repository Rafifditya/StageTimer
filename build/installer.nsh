; Stage Timer: install / update / uninstall just replaces the files.
; electron-builder's default first checks whether the app is running and can stop with
; "Stage Timer is running" or "cannot be closed" (even on a fresh PC). We skip that check:
; quietly close any running Stage Timer (if there is none this does nothing), then go on.

!macro customCheckAppRunning
  DetailPrint `Closing "${PRODUCT_NAME}" if it is open...`
  ; /f force; every helper process has the same name. No /t: during an update the app
  ; starts this installer, and /t would close the installer too. Errors are ignored.
  nsExec::Exec `taskkill /f /im "${APP_EXECUTABLE_FILENAME}"`
  Pop $0
  ; let Windows release the files
  Sleep 800
!macroend
