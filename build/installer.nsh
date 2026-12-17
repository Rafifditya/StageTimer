; Stage Timer: install / update / uninstall just replaces the files.
;
; electron-builder's default (1) checks whether the app is running and (2) before installing,
; runs the OLD version's uninstaller. Older Stage Timer uninstallers have a faulty
; "is it running?" check that can fail even when nothing runs, and then the installer stops
; with "Stage Timer cannot be closed". So we: quietly close any running Stage Timer, and
; skip the old uninstaller - the new files are simply copied over the old ones.

; The uninstaller is put together on a Mac by electron-builder, and its integrity checksum
; can come out wrong: Windows then says "Installer integrity check has failed" when you
; uninstall (seen with 1.3.2). Skip that check - downloads are already verified by their
; sha512 (the updater checks it before installing).
CRCCheck off

!macro customCheckAppRunning
  DetailPrint `Closing "${PRODUCT_NAME}" if it is open...`
  ; /f force; every helper process has the same name. No /t: during an update the app
  ; starts this installer, and /t would close the installer too. Errors are ignored.
  nsExec::Exec `taskkill /f /im "${APP_EXECUTABLE_FILENAME}"`
  Pop $0
  ; let Windows release the files
  Sleep 800

  !ifndef BUILD_UNINSTALLER
    ; Don't run the old version's uninstaller: without its UninstallString the installer
    ; skips it and installs over the old files. (The new installer writes a fresh one.)
    DeleteRegValue SHCTX "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    !ifdef UNINSTALL_REGISTRY_KEY_2
      DeleteRegValue SHCTX "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
      DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    !endif
    ; Older versions opened the Stream Deck plugin straight from the install folder, and the
    ; Stream Deck app may still hold it. Move it out of the way so copying doesn't get stuck.
    Delete "$INSTDIR\resources\Stage-Timer.streamDeckPlugin.old"
    Rename "$INSTDIR\resources\Stage-Timer.streamDeckPlugin" "$INSTDIR\resources\Stage-Timer.streamDeckPlugin.old"
    ClearErrors
  !endif
!macroend
