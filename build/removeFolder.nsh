; Removes a folder and everything in it, for the uninstaller's "delete all app data" box.
;
; Not NSIS's `RMDir /r`: it follows junctions, so it would also empty whatever a junction inside
; the folder points at (a metamodels folder linked to somewhere of the person's own, say). The
; rmdir of cmd.exe removes the junction itself. Needs LogicLib.
!macro ChdRemoveFolder FOLDER
  ${If} ${FileExists} "${FOLDER}\*.*"
    nsExec::Exec '"$SYSDIR\cmd.exe" /d /c rmdir /s /q "${FOLDER}"'
    Pop $0
  ${EndIf}
!macroend
