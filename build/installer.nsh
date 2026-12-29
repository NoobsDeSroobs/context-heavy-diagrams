; Custom NSIS pieces for the Windows installer, pulled in through
; `nsis.include` in electron-builder.yml. The installer is the assisted (wizard)
; form so it can ask four questions on one options page:
;   1. Associate .chd files with this app (double-click to open).
;   2. Enable AI features (seeds the aiFeaturesEnabled preference).
;   3. Put the chd command on the PATH (ADR 0139).
;   4. Create a desktop shortcut.
; On a new install the first two default to ticked and the last two to unticked.
;
; Over an installed version the wizard says whether it upgrades or reinstalls, and offers the
; options page only on request: its boxes then show what is true now, and only a changed box
; changes anything. An option that is newer than the installed version is asked for up front.
; AI features are not asked again, because the preference is seeded only once. An older
; installer over a newer version stops. An update (--updated) asks and changes nothing.
;
; The desktop shortcut is made here because electron-builder's own setting cannot ask.
;
; The file association is written here, by hand, instead of through
; electron-builder's global `fileAssociations`, because that registers
; unconditionally. Everything goes under SHELL_CONTEXT (HKCU for the default
; per-user install, so no elevation). Windows' own "default app" choice still
; wins over this, so the first double-click may show an "open with" chooser.

!include nsDialogs.nsh
!include LogicLib.nsh
!include WordFunc.nsh
!include "chdPath.nsh"

!define CHD_PROGID "ContextHeavyDiagrams.Diagram"
!define CHD_BACKUP_VALUE "ContextHeavyDiagrams.backup"
; The first version whose setup asked each of these.
!define CHD_PATH_SINCE "0.8.0"
!define CHD_DESKTOP_SINCE "0.24.0"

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
  ; The installed version ("" for a new install), its folder, and what it has set up.
  Var ChdOldVersion
  Var ChdOldDir
  Var ChdAssocWas
  Var ChdPathWas
  Var ChdDesktopWas
  ; The upgrade page.
  Var ChdSeenMode
  Var ChdVerb
  Var ChdChangeWanted
  Var ChdChangeBox
  Var ChdNewPathBox
  Var ChdNewDesktopBox
  !insertmacro ChdPathRemove ""
  !insertmacro ChdPathAdd
  !insertmacro ChdPathHas
!else
  Var ChdRemovePrefs
  Var ChdRemovePrefsBox
  !insertmacro ChdPathRemove "un."
!endif

; Gives .chd back to whoever had it, and only if the default still points at us.
!macro ChdAssocRemove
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
!macroend

; Silent installs never show a page, so the choices have to be set up front.
!macro customInit
  StrCpy $ChdSeenMode ""
  Call ChdDetect
!macroend

!macro customPageAfterChangeDir
  ; Sets the choices for the chosen install mode: the defaults, or what an installed
  ; version has now. Runs again only if the mode changes, so going back keeps the ticks.
  Function ChdDetect
    ${If} $ChdSeenMode == $installMode
      Return
    ${EndIf}
    StrCpy $ChdSeenMode $installMode

    StrCpy $ChdAssocWanted ${BST_CHECKED}
    StrCpy $ChdAiWanted ${BST_CHECKED}
    StrCpy $ChdPathWanted ${BST_UNCHECKED}
    StrCpy $ChdDesktopWanted ${BST_UNCHECKED}
    StrCpy $ChdAssocWas ${BST_UNCHECKED}
    StrCpy $ChdPathWas ${BST_UNCHECKED}
    StrCpy $ChdDesktopWas ${BST_UNCHECKED}
    StrCpy $ChdChangeWanted ${BST_UNCHECKED}

    ReadRegStr $ChdOldVersion SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "DisplayVersion"
    ${If} $ChdOldVersion == ""
    ${OrIf} ${isUpdated}
      Return
    ${EndIf}

    ${VersionCompare} $ChdOldVersion "${VERSION}" $0
    ${If} $0 == 1
      SetErrorLevel 2
      MessageBox MB_OK|MB_ICONEXCLAMATION "Version $ChdOldVersion of ${PRODUCT_NAME} is installed, which is newer than ${VERSION}.$\r$\n$\r$\nTo go back to the older version, uninstall the installed one first, then run this installer again." /SD IDOK
      Quit
    ${EndIf}

    ReadRegStr $0 SHELL_CONTEXT "Software\Classes\.chd" ""
    ${If} $0 == "${CHD_PROGID}"
      StrCpy $ChdAssocWas ${BST_CHECKED}
    ${EndIf}

    ReadRegStr $ChdOldDir SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "InstallLocation"
    Push "$ChdOldDir\bin"
    Call ChdPathHas
    Pop $0
    ${If} $0 == 1
      StrCpy $ChdPathWas ${BST_CHECKED}
    ${EndIf}

    ${If} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
      StrCpy $ChdDesktopWas ${BST_CHECKED}
    ${EndIf}

    StrCpy $ChdAssocWanted $ChdAssocWas
    StrCpy $ChdPathWanted $ChdPathWas
    StrCpy $ChdDesktopWanted $ChdDesktopWas

    ; The old uninstaller removes the whole folder, the seed for the preferences included.
    ${If} ${FileExists} "$ChdOldDir\install-options.json"
      InitPluginsDir
      CopyFiles /SILENT "$ChdOldDir\install-options.json" "$PLUGINSDIR\install-options.json"
    ${EndIf}
  FunctionEnd

  Function ChdUpgradePageCreate
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    Call ChdDetect
    ${If} $ChdOldVersion == ""
      Abort
    ${EndIf}

    ${VersionCompare} $ChdOldVersion "${VERSION}" $0
    ${If} $0 == 0
      StrCpy $ChdVerb "Reinstall"
      StrCpy $1 "Version ${VERSION} is already installed. This installs it again."
    ${Else}
      StrCpy $ChdVerb "Upgrade"
      StrCpy $1 "Version $ChdOldVersion is installed. This upgrades it to ${VERSION}."
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "$ChdVerb ${PRODUCT_NAME}" "Your preferences and setup choices are kept."
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0u 100% 20u "$1"
    Pop $0

    StrCpy $ChdNewDesktopBox 0
    StrCpy $ChdNewPathBox 0
    ${VersionCompare} $ChdOldVersion "${CHD_DESKTOP_SINCE}" $0
    ${If} $0 == 2
      ${NSD_CreateLabel} 0 28u 100% 12u "New since your version:"
      Pop $0
      ${NSD_CreateCheckbox} 0 42u 100% 12u "Desktop shortcut"
      Pop $ChdNewDesktopBox
      ${NSD_SetState} $ChdNewDesktopBox $ChdDesktopWanted
      ${VersionCompare} $ChdOldVersion "${CHD_PATH_SINCE}" $0
      ${If} $0 == 2
        ${NSD_CreateCheckbox} 0 58u 100% 12u "Add the chd command to your PATH (type chd in a terminal)"
        Pop $ChdNewPathBox
        ${NSD_SetState} $ChdNewPathBox $ChdPathWanted
      ${EndIf}
    ${EndIf}

    ${NSD_CreateCheckbox} 0 124u 100% 12u "Change setup options"
    Pop $ChdChangeBox
    ${NSD_SetState} $ChdChangeBox $ChdChangeWanted
    ${NSD_OnClick} $ChdChangeBox ChdUpgradeButtonClick
    Call ChdUpgradeButton

    nsDialogs::Show
  FunctionEnd

  ; The button says what it does: the next page, or the upgrade itself.
  Function ChdUpgradeButton
    ${NSD_GetState} $ChdChangeBox $0
    GetDlgItem $2 $HWNDPARENT 1
    ${If} $0 == ${BST_CHECKED}
      SendMessage $2 ${WM_SETTEXT} 0 "STR:$(^NextBtn)"
    ${Else}
      SendMessage $2 ${WM_SETTEXT} 0 "STR:$ChdVerb"
    ${EndIf}
  FunctionEnd

  Function ChdUpgradeButtonClick
    Pop $0
    Call ChdUpgradeButton
  FunctionEnd

  Function ChdUpgradePageLeave
    ${NSD_GetState} $ChdChangeBox $ChdChangeWanted
    ${If} $ChdNewDesktopBox != 0
      ${NSD_GetState} $ChdNewDesktopBox $ChdDesktopWanted
    ${EndIf}
    ${If} $ChdNewPathBox != 0
      ${NSD_GetState} $ChdNewPathBox $ChdPathWanted
    ${EndIf}
  FunctionEnd

  Function ChdOptionsPageCreate
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    Call ChdDetect
    ${If} $ChdOldVersion != ""
    ${AndIf} $ChdChangeWanted != ${BST_CHECKED}
      Abort
    ${EndIf}
    ${If} $ChdOldVersion == ""
      !insertmacro MUI_HEADER_TEXT "Setup options" "Choose how ${PRODUCT_NAME} fits in with your system."
    ${Else}
      !insertmacro MUI_HEADER_TEXT "Setup options" "Unticking a box removes what an earlier setup added."
    ${EndIf}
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

    ${If} $ChdOldVersion == ""
      ${NSD_CreateCheckbox} 0 36u 100% 12u "Enable AI features (adds an AI menu)"
      Pop $ChdAiBox
      ${NSD_SetState} $ChdAiBox $ChdAiWanted
      ${NSD_CreateLabel} 12u 48u 94% 40u "Warning: this only prepares your diagrams for AI tools you choose to use. Anything you share with an AI assistant, including diagram contents, may leave your computer and be sent to the company that runs it. Leave this off if your diagrams are confidential. You can change this later in Preferences."
      Pop $0
    ${Else}
      ${NSD_CreateLabel} 0 40u 100% 20u "AI features are turned on or off in the app's Preferences."
      Pop $0
    ${EndIf}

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
    ${If} $ChdOldVersion == ""
      ${NSD_GetState} $ChdAiBox $ChdAiWanted
    ${EndIf}
    ${NSD_GetState} $ChdPathBox $ChdPathWanted
    ${NSD_GetState} $ChdDesktopBox $ChdDesktopWanted
  FunctionEnd

  Page custom ChdUpgradePageCreate ChdUpgradePageLeave
  Page custom ChdOptionsPageCreate ChdOptionsPageLeave
!macroend

!macro customInstall
  ${ifNot} ${isUpdated}
    ; Read once by the app on its first run, then ignored (src/main/appPreferences.ts).
    ${If} $ChdOldVersion == ""
      ${If} $ChdAiWanted == ${BST_CHECKED}
        StrCpy $0 "true"
      ${Else}
        StrCpy $0 "false"
      ${EndIf}
      FileOpen $1 "$INSTDIR\install-options.json" w
      FileWrite $1 '{ "aiFeaturesEnabled": $0 }$\r$\n'
      FileClose $1
    ${ElseIf} ${FileExists} "$PLUGINSDIR\install-options.json"
      CopyFiles /SILENT "$PLUGINSDIR\install-options.json" "$INSTDIR"
    ${EndIf}

    ; An entry that stays where it is keeps its place in the PATH.
    ${If} $ChdPathWanted != $ChdPathWas
    ${OrIf} $ChdOldDir != $INSTDIR
      ${If} $ChdPathWas == ${BST_CHECKED}
        Push "$ChdOldDir\bin"
        Call ChdPathRemove
      ${EndIf}
      ${If} $ChdPathWanted == ${BST_CHECKED}
        Push "$INSTDIR\bin"
        Call ChdPathAdd
      ${EndIf}
    ${EndIf}

    ${If} $ChdDesktopWanted == ${BST_CHECKED}
      CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
      ClearErrors
      WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    ${ElseIf} $ChdDesktopWas == ${BST_CHECKED}
      WinShell::UninstShortcut "$newDesktopLink"
      Delete "$newDesktopLink"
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
    ${ElseIf} $ChdAssocWas == ${BST_CHECKED}
      !insertmacro ChdAssocRemove
      System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
    ${EndIf}
  ${endIf}
!macroend

; Replaces the uninstaller's welcome page, to ask whether the preferences go too. A silent
; uninstall shows no page and keeps them.
!macro customUnWelcomePage
  Function un.ChdWelcomePageCreate
    !insertmacro MUI_HEADER_TEXT "Uninstall ${PRODUCT_NAME}" "Your diagrams are not touched."
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0u 100% 20u "This removes ${PRODUCT_NAME} from your computer."
    Pop $0
    ${NSD_CreateCheckbox} 0 28u 100% 12u "Also remove my preferences"
    Pop $ChdRemovePrefsBox
    ${NSD_SetState} $ChdRemovePrefsBox $ChdRemovePrefs
    ${NSD_CreateLabel} 12u 41u 94% 40u "Settings, theme and first-start answers, so that installing again starts fresh. Icon packs, your own metamodels and recovery copies of unsaved work are kept."
    Pop $0

    GetDlgItem $0 $HWNDPARENT 1
    SendMessage $0 ${WM_SETTEXT} 0 "STR:$(^UninstallBtn)"
    nsDialogs::Show
  FunctionEnd

  Function un.ChdWelcomePageLeave
    ${NSD_GetState} $ChdRemovePrefsBox $ChdRemovePrefs
  FunctionEnd

  UninstPage custom un.ChdWelcomePageCreate un.ChdWelcomePageLeave
!macroend

; The preference files in the app's data folder, which is named after the package. Local
; Storage holds the theme, and the settings of early versions, which would otherwise come back.
!macro ChdRemovePreferences
  ; Electron's data is per user, also for an install for all users.
  ${If} $installMode == "all"
    SetShellVarContext current
  ${EndIf}
  Delete "$APPDATA\${APP_PACKAGE_NAME}\settings.json"
  Delete "$APPDATA\${APP_PACKAGE_NAME}\asked-*"
  Delete "$APPDATA\${APP_PACKAGE_NAME}\Preferences"
  RMDir /r "$APPDATA\${APP_PACKAGE_NAME}\Local Storage"
  ${If} $installMode == "all"
    SetShellVarContext all
  ${EndIf}
!macroend

; Removes what customInstall wrote, and the preferences if asked to. Skipped on an update: the
; old version's uninstaller runs first and must not undo a choice the new one keeps.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    !insertmacro ChdAssocRemove
    Delete "$INSTDIR\install-options.json"
    ; electron-builder leaves the desktop alone when it did not make the shortcut.
    WinShell::UninstShortcut "$oldDesktopLink"
    Delete "$oldDesktopLink"
    Push "$INSTDIR\bin"
    Call un.ChdPathRemove
    ${If} $ChdRemovePrefs == ${BST_CHECKED}
      !insertmacro ChdRemovePreferences
    ${EndIf}
    System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${endIf}
!macroend
