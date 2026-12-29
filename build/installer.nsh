; Custom NSIS pieces for the Windows installer, pulled in through
; `nsis.include` in electron-builder.yml. The installer is the assisted (wizard)
; form so it can ask four questions on one options page:
;   1. Associate .chd files with this app (double-click to open).
;   2. Enable AI features (seeds the aiFeaturesEnabled preference).
;   3. Put the chd command on the PATH (ADR 0139).
;   4. Create a desktop shortcut.
; The first two default to ticked, the last two to unticked. All are first-run choices: an update
; (--updated) skips the page and leaves everything as the user last left it.
;
; The desktop shortcut is made here because electron-builder's own setting cannot ask. An unticked
; box leaves an existing shortcut alone, and never puts a deleted one back.
;
; The file association is written here, by hand, instead of through
; electron-builder's global `fileAssociations`, because that registers
; unconditionally. Everything goes under SHELL_CONTEXT (HKCU for the default
; per-user install, so no elevation). Windows' own "default app" choice still
; wins over this, so the first double-click may show an "open with" chooser.

!include nsDialogs.nsh
!include LogicLib.nsh
!include "chdPath.nsh"

!define CHD_PROGID "ContextHeavyDiagrams.Diagram"
!define CHD_BACKUP_VALUE "ContextHeavyDiagrams.backup"

; electron-builder runs this file twice (installer, then the uninstaller build);
; NSIS warnings are errors here, so variables only the installer uses are not
; declared in the uninstaller pass.
!ifndef BUILD_UNINSTALLER
  Var ChdAssocWanted
  Var ChdAiWanted
  Var ChdPathWanted
  Var ChdDesktopWanted
  Var ChdAssocBox
  Var ChdAiBox
  Var ChdPathBox
  Var ChdDesktopBox
  !insertmacro ChdPathRemove ""
  !insertmacro ChdPathAdd
!else
  !insertmacro ChdPathRemove "un."
!endif

; Silent installs never show the page, so the defaults have to be set up front.
!macro customInit
  StrCpy $ChdAssocWanted ${BST_CHECKED}
  StrCpy $ChdAiWanted ${BST_CHECKED}
  StrCpy $ChdPathWanted ${BST_UNCHECKED}
  StrCpy $ChdDesktopWanted ${BST_UNCHECKED}
!macroend

!macro customPageAfterChangeDir
  Function ChdOptionsPageCreate
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "Setup options" "Choose how ${PRODUCT_NAME} fits in with your system."
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateCheckbox} 0 0u 100% 12u "Open .chd diagram files with this app (double-click to open)"
    Pop $ChdAssocBox
    ${NSD_SetState} $ChdAssocBox $ChdAssocWanted
    ${NSD_CreateLabel} 12u 11u 94% 24u "Untick this if another program, for example an emulator, should keep opening .chd files. You can still open diagrams from File > Open or by dragging them onto the window."
    Pop $0

    ${NSD_CreateCheckbox} 0 36u 100% 12u "Enable AI features (adds an AI menu)"
    Pop $ChdAiBox
    ${NSD_SetState} $ChdAiBox $ChdAiWanted
    ${NSD_CreateLabel} 12u 48u 94% 40u "Warning: this only prepares your diagrams for AI tools you choose to use. Anything you share with an AI assistant, including diagram contents, may leave your computer and be sent to the company that runs it. Leave this off if your diagrams are confidential. You can change this later in Preferences."
    Pop $0

    ${NSD_CreateCheckbox} 0 90u 100% 12u "Add the chd command to your PATH (type chd in a terminal)"
    Pop $ChdPathBox
    ${NSD_SetState} $ChdPathBox $ChdPathWanted
    ${NSD_CreateLabel} 12u 102u 94% 18u "Adds the app's bin folder to your user PATH; terminals that are already open need to be reopened. Uninstalling removes it again."
    Pop $0

    ${NSD_CreateCheckbox} 0 124u 100% 12u "Create a desktop shortcut"
    Pop $ChdDesktopBox
    ${NSD_SetState} $ChdDesktopBox $ChdDesktopWanted

    nsDialogs::Show
  FunctionEnd

  Function ChdOptionsPageLeave
    ${NSD_GetState} $ChdAssocBox $ChdAssocWanted
    ${NSD_GetState} $ChdAiBox $ChdAiWanted
    ${NSD_GetState} $ChdPathBox $ChdPathWanted
    ${NSD_GetState} $ChdDesktopBox $ChdDesktopWanted
  FunctionEnd

  Page custom ChdOptionsPageCreate ChdOptionsPageLeave
!macroend

!macro customInstall
  ${ifNot} ${isUpdated}
    ; Read once by the app on its first run, then ignored (src/main/appPreferences.ts).
    ${If} $ChdAiWanted == ${BST_CHECKED}
      StrCpy $0 "true"
    ${Else}
      StrCpy $0 "false"
    ${EndIf}
    FileOpen $1 "$INSTDIR\install-options.json" w
    FileWrite $1 '{ "aiFeaturesEnabled": $0 }$\r$\n'
    FileClose $1

    ${If} $ChdPathWanted == ${BST_CHECKED}
      Push "$INSTDIR\bin"
      Call ChdPathAdd
    ${EndIf}

    ${If} $ChdDesktopWanted == ${BST_CHECKED}
      CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
      ClearErrors
      WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    ${EndIf}

    ${If} $ChdAssocWanted == ${BST_CHECKED}
      ; Remember whoever owned .chd before us so uninstalling can hand it back.
      ReadRegStr $0 SHELL_CONTEXT "Software\Classes\.chd" ""
      ${If} $0 != ""
      ${AndIf} $0 != "${CHD_PROGID}"
        WriteRegStr SHELL_CONTEXT "Software\Classes\.chd" "${CHD_BACKUP_VALUE}" $0
      ${EndIf}
      WriteRegStr SHELL_CONTEXT "Software\Classes\.chd" "" "${CHD_PROGID}"
      WriteRegNone SHELL_CONTEXT "Software\Classes\.chd\OpenWithProgids" "${CHD_PROGID}"
      WriteRegStr SHELL_CONTEXT "Software\Classes\${CHD_PROGID}" "" "Context-Heavy Diagram"
      WriteRegStr SHELL_CONTEXT "Software\Classes\${CHD_PROGID}\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
      WriteRegStr SHELL_CONTEXT "Software\Classes\${CHD_PROGID}\shell" "" "open"
      WriteRegStr SHELL_CONTEXT "Software\Classes\${CHD_PROGID}\shell\open" "" "Open"
      WriteRegStr SHELL_CONTEXT "Software\Classes\${CHD_PROGID}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
      ; SHCNE_ASSOCCHANGED: tell Explorer to refresh icons and handlers now.
      System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
    ${EndIf}
  ${endIf}
!macroend

; Removes only what customInstall wrote, and only the .chd default if it still
; points at us. Skipped on an update: the old version's uninstaller runs first
; and must not undo a choice the (skipped) options page cannot re-ask.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ReadRegStr $0 SHELL_CONTEXT "Software\Classes\.chd" ""
    ${If} $0 == "${CHD_PROGID}"
      ReadRegStr $1 SHELL_CONTEXT "Software\Classes\.chd" "${CHD_BACKUP_VALUE}"
      ${If} $1 != ""
        WriteRegStr SHELL_CONTEXT "Software\Classes\.chd" "" $1
        DeleteRegValue SHELL_CONTEXT "Software\Classes\.chd" "${CHD_BACKUP_VALUE}"
      ${Else}
        DeleteRegValue SHELL_CONTEXT "Software\Classes\.chd" ""
      ${EndIf}
    ${EndIf}
    DeleteRegValue SHELL_CONTEXT "Software\Classes\.chd\OpenWithProgids" "${CHD_PROGID}"
    DeleteRegKey /ifempty SHELL_CONTEXT "Software\Classes\.chd\OpenWithProgids"
    DeleteRegKey /ifempty SHELL_CONTEXT "Software\Classes\.chd"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\${CHD_PROGID}"
    Delete "$INSTDIR\install-options.json"
    ; electron-builder leaves the desktop alone when it did not make the shortcut.
    WinShell::UninstShortcut "$oldDesktopLink"
    Delete "$oldDesktopLink"
    Push "$INSTDIR\bin"
    Call un.ChdPathRemove
    System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${endIf}
!macroend
