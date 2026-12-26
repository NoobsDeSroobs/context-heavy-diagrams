// Same topics as `chd spec` (resources/cli/chd.mjs): the default is only the
// skill itself, the references are opt-in because they are tens of KB.
export const SPEC_TOPICS = ['build', 'fields', 'authoring', 'layout', 'conformance', 'all']

const TITLES = {
  build: 'Building with edit_diagram',
  fields: 'Field reference',
  authoring: 'Authoring guide',
  layout: 'Layout guide',
  conformance: 'Architecture checks'
}

// The skill file starts with YAML frontmatter meant for skill loaders.
function stripFrontmatter(text) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trimStart()
}

const PREAMBLE = `(Output of get_format_spec. File links below such as references/field-reference.md are the
topics of the same tool ("build", "fields", "authoring", "layout", "conformance"). This server has tools in
place of the commands the text names: \`node scripts/validate_chd.mjs <file>\` is validate_diagram
(for a .chdmeta file, \`chd validate\` is validate_metamodel),
\`chd hash <file>\` is the fingerprint read_file returns, \`chd diff\` is diff_diagrams (its \`--rev\` is
the revision argument; \`chd diff --format\` is its format, and save writes what \`-o\` would) and \`chd check\` is check_diagram. \`chd edit\` is edit_diagram (\`--base\` is
its base_fingerprint), \`chd ask inspect\` is inspect_diagram and \`chd ask room\` is room_for_label.
Use update_file/create_file to write, a metamodel too.)

If you build or change a diagram with edit_diagram you need very little of what follows: that tool
keeps ids unique, parents before children, paths relative and the file valid, so the rules below on
writing the JSON by hand apply to create_file and update_file only. The "build" topic is the page
you need instead. Note that edit_diagram takes absolute coordinates even inside a container (the
file stores a child relative to its parent; the tool converts both ways).

`

export function formatSpec(sources, topic) {
  if (topic !== undefined && topic !== 'core' && !SPEC_TOPICS.includes(topic)) {
    throw new Error(`unknown topic '${topic}' (expected core, ${SPEC_TOPICS.join(', ')})`)
  }
  const parts = []
  if (topic === undefined || topic === 'core' || topic === 'all') {
    parts.push(PREAMBLE + stripFrontmatter(sources.skill))
  }
  for (const [name, title] of Object.entries(TITLES)) {
    if (topic === name) parts.push(`# ${title}\n\n${sources[name]}`)
  }
  // The references together are about 66 KB, over what some clients accept in one result, so
  // "all" is the core rules plus an index; the topics are read one at a time.
  if (topic === 'all') parts.push(topicIndex(sources))
  if (topic === undefined || topic === 'core') {
    parts.push(
      'More detail, one topic per call: "build", "fields", "authoring", "layout", "conformance" (or "all" for an index).'
    )
  }
  return parts.join('\n\n---\n\n').trimEnd()
}

function topicIndex(sources) {
  const lines = Object.entries(TITLES).map(
    ([name, title]) =>
      `- "${name}" (${Math.ceil(Buffer.byteLength(sources[name], 'utf-8') / 1024)} KB): ${title}`
  )
  return `# Topics\n\nCall get_format_spec once per topic you need:\n\n${lines.join('\n')}`
}
