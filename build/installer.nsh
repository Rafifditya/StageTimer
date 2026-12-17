; Stage Timer: close a running copy before installing / uninstalling / updating.
; Replaces electron-builder's default check, which gives up after two quick tries
; ("Stage Timer cannot be closed"). This one force-closes every Stage Timer process
; and keeps trying for about 15 seconds before asking the user.

; electron-builder only loads these when there is no custom check, so load them here
!include "getProcessInfo.nsh"
Var pid

!macro customCheckAppRunning
  ${GetProcessInfo} 0 $pid $1 $2 $3 $4
  ${if} $3 != "${APP_EXECUTABLE_FILENAME}"
    StrCpy $R1 0

    stCheck:
    !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      ${if} $R1 == 0
        ${if} ${isUpdated}
          ; the app is closing itself for the update: give it a moment
          Sleep 1500
        ${else}
          MessageBox MB_OKCANCEL|MB_ICONINFORMATION "Stage Timer is open.$\r$\n$\r$\nClick OK to close it and continue." /SD IDOK IDOK stClose
          Quit
        ${endIf}
      ${endIf}

      stClose:
      DetailPrint `Closing "${PRODUCT_NAME}"...`
      ; /f force. Every helper process has the same name, so /im closes them all.
      ; No /t: during an update this installer is started by the app, and /t would close it too.
      nsExec::Exec `taskkill /f /im "${APP_EXECUTABLE_FILENAME}" /fi "PID ne $pid"`
      Pop $R2
      Sleep 1000
      IntOp $R1 $R1 + 1
      ${if} $R1 < 15
        Goto stCheck
      ${endIf}

      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Stage Timer is still open and could not be closed.$\r$\n$\r$\nClose it yourself: press Ctrl+Shift+Esc, select Stage Timer, click End task.$\r$\nThen click Retry." /SD IDCANCEL IDRETRY stRetry
      Quit

      stRetry:
      StrCpy $R1 1
      Goto stCheck
    ${endIf}
  ${endIf}
!macroend
