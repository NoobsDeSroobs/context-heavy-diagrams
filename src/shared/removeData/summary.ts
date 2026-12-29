// What Help -> Remove all app data tells the person before they confirm. Main decides all of it; the
// renderer sends no path (ADR 0112).
export interface RemovalSummary {
  // The folder with everything the app keeps for this person.
  dataFolder: string
  // Why it cannot be removed from here now, or null.
  blocked: 'other-windows' | 'moved-folder' | null
  // The chd link the app made (Linux), removed with the data.
  chdLink: string | null
  // How the app itself is taken off the computer, which this does not do.
  install: 'windows' | 'deb' | 'snap' | 'appimage' | 'macos'
  // What the system keeps about the app outside the data folder, for the person to delete.
  leftovers: string[]
}
