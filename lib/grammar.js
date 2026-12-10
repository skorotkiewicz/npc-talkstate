const reference = /\[\[([\w.-]+)\]\]|\{\{([\w.-]+)\}\}/g

export const defaultGrammar = {
  'voice.hello': ['Hello there.', 'Good to see you.'],
  'voice.goodbye': ['Take care.', 'See you around.'],
  greet: ['[[voice.hello]] What can I do for you?'],
  goodbye: ['[[voice.goodbye]]'],
  thanks: ['You’re welcome.', 'Anytime.'],
  identity: ['I’m {{name}}, the {{role}}.'],
  role: ['I work as the {{role}}.'],
  location: ['You’ll find me at {{location}}.', 'We’re at {{location}}.'],
  inventory: ['I have {{items}} with me.'],
  emptyInventory: ['I’m not carrying anything at the moment.'],
  fact: ['{{fact}}'],
  rumor: ['From what I’ve heard: {{fact}}', 'I can’t vouch for it, but here’s what I heard: {{fact}}'],
  noBelief: ['I don’t know anything about {{topic}}.', 'I’m not the one to ask about {{topic}}, I’m afraid.'],
  offer: ['I can spare one {{item}}. Would you like it?'],
  received: ['Here you go. One {{item}}.'],
  unavailable: ['I don’t have any {{item}} to give you.'],
  refuse: ['The {{item}} stays with me, I’m afraid.'],
  declined: ['Not a problem.'],
  knock: ['Who’s there?'],
  knockWho: ['{{setup}} who?'],
  jokeEnd: ['Good thing you’ve got a day job.', 'I’ll give you that one.'],
  agree: ['Fair enough.'],
  deny: ['Alright, then.'],
  clarify: ['What part did you want to ask about?'],
  unknown: ['I’m not sure what you mean. Could you ask another way?', 'You’ve lost me. Can you be more specific?'],
  unknownWarm: ['Try me again, friend. What were you asking?'],
  unknownCool: ['Keep it plain. What do you want to know?'],
}

export const slotTypes = {
  name: 'string',
  role: 'string',
  location: 'string',
  items: 'string',
  fact: 'string',
  topic: 'string',
  item: 'string',
  setup: 'string',
  disposition: 'number',
}

/** Compile a graph of authored alternatives. Graphs must terminate without cycles. */
export function compileGrammar(rules, slots = {}) {
  const graph = new Map()
  for (const [node, lines] of Object.entries(rules)) {
    if (!Array.isArray(lines) || !lines.length || lines.some(line => typeof line !== 'string' || !line.trim())) {
      throw new TypeError(`Grammar node "${node}" needs one or more non-empty strings`)
    }
    graph.set(
      node,
      lines.map(line => {
        const parts = []
        let from = 0
        for (const match of line.matchAll(reference)) {
          parts.push({ text: line.slice(from, match.index) })
          if (match[1]) parts.push({ node: match[1] })
          else {
            const slot = match[2]
            if (!Object.hasOwn(slots, slot) || !['string', 'number', 'boolean'].includes(slots[slot])) {
              throw new TypeError(`Undeclared or invalid grammar slot "${slot}"`)
            }
            parts.push({ slot, type: slots[slot] })
          }
          from = match.index + match[0].length
        }
        parts.push({ text: line.slice(from) })
        return parts
      })
    )
  }
  const checked = new Set()
  const visiting = new Set()
  function check(node) {
    if (checked.has(node)) return
    if (visiting.has(node)) throw new TypeError(`Grammar cycle at "${node}"`)
    if (!graph.has(node)) throw new TypeError(`Unknown grammar node "${node}"`)
    visiting.add(node)
    for (const line of graph.get(node)) for (const part of line) if (part.node) check(part.node)
    visiting.delete(node)
    checked.add(node)
  }
  for (const node of graph.keys()) check(node)

  return {
    has: node => graph.has(node),
    render(node, values = {}, visit = () => 0) {
      function expand(key) {
        const lines = graph.get(key)
        if (!lines) throw new TypeError(`Unknown grammar node "${key}"`)
        const index = visit(key)
        if (!Number.isSafeInteger(index) || index < 0)
          throw new TypeError('Grammar variation index must be a nonnegative safe integer')
        return lines[index % lines.length]
          .map(part => {
            if (part.node) return expand(part.node)
            if (!part.slot) return part.text
            const value = Object.hasOwn(values, part.slot) ? values[part.slot] : undefined
            if (typeof value !== part.type || (part.type === 'number' && !Number.isFinite(value))) {
              throw new TypeError(`Slot "${part.slot}" requires a ${part.type}`)
            }
            return String(value)
          })
          .join('')
      }
      return expand(node)
    },
  }
}
