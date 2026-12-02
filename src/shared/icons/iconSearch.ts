// How a search over icons reads its words: the same for the installed packs and the diagram's own icon
// files. A query is split into words and an icon is shown when every word is part of its text, so the
// person need not write a name as it is spelt in the file ("ec2 inst" finds Amazon-EC2_Instance).

// Lower case, with `-` and `_` read as spaces.
export const searchText = (...texts: string[]): string =>
  texts.join(' ').toLowerCase().replace(/[-_]+/g, ' ')

export const searchWords = (query: string): string[] =>
  searchText(query)
    .split(/\s+/)
    .filter((word) => word !== '')

// `text` comes from searchText; `words` from searchWords. No words match everything.
export const hasAllWords = (text: string, words: readonly string[]): boolean =>
  words.every((word) => text.includes(word))
