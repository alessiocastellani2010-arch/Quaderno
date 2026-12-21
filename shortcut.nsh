!macro customInstall
  ${IfNot} ${isUpdated}
    MessageBox MB_YESNO "Creare un collegamento sul desktop? / Create a desktop shortcut?" /SD IDYES IDYES keepLink
    Delete "$newDesktopLink"
    keepLink:
  ${EndIf}
!macroend
