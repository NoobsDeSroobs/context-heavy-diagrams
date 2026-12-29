import type { AppPreferences } from '../preferences/preferences'

// What the Windows installer asks on its options page, asked by the app itself where there is no such
// page: a package installs system-wide and cannot ask about one person's choices.
export type FirstStartQuestion = 'ai' | 'chd'

export interface FirstStartFacts {
  platform: string
  answered: readonly FirstStartQuestion[]
  // The chd launcher of this install, when it has one that stays in place (not an AppImage).
  chdLauncher: string | undefined
  // Whether anything is already where the link would go.
  chdLinkTaken: boolean
}

export function firstStartQuestions(facts: FirstStartFacts): FirstStartQuestion[] {
  if (facts.platform === 'win32') return []
  const questions: FirstStartQuestion[] = []
  if (!facts.answered.includes('ai')) questions.push('ai')
  if (
    facts.platform === 'linux' &&
    facts.chdLauncher !== undefined &&
    !facts.chdLinkTaken &&
    !facts.answered.includes('chd')
  ) {
    questions.push('chd')
  }
  return questions
}

// The preferences a first run starts from. Where the app asks the AI question itself, the AI menu
// stays off until it is answered.
export function firstRunPreferences(
  installOptions: Partial<AppPreferences>,
  platform: string
): Partial<AppPreferences> {
  if (platform === 'win32') return installOptions
  return { aiFeaturesEnabled: false, ...installOptions }
}
