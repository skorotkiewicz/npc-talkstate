export function normalize(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[’'‘]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function findMentions(text, entries) {
  const all = []
  for (const { id, label, aliases = [] } of entries) {
    for (const value of [id, label, ...aliases]) {
      const alias = normalize(value)
      if (!alias) continue
      const index = ` ${text} `.indexOf(` ${alias} `)
      if (index !== -1) all.push({ id, index, length: alias.length })
    }
  }
  all.sort((a, b) => a.index - b.index || b.length - a.length)
  const seen = new Set()
  let end = -1
  return all
    .filter(({ id, index, length }) => {
      if (index < end || seen.has(id)) return false
      end = index + length
      seen.add(id)
      return true
    })
    .map(({ id }) => id)
}

/** Turn text into a semantic token, without selecting a response. */
export function classify(
  input,
  { topics = [], items = [], rules = [], fallbackRules = [], pending = null, lastTopic = null } = {}
) {
  const text = normalize(input)
  const mentions = { topics: findMentions(text, topics), items: findMentions(text, items) }
  const token = (intent, fields) => ({ intent, text, mentions, ...fields })
  if (!text) return token('unknown')
  function matchRules(candidates) {
    for (const rule of candidates) {
      const match = rule({ text, input, mentions, pending, lastTopic })
      if (typeof match === 'string' && match) return token(match)
      if (match?.intent && typeof match.intent === 'string') return { ...match, text, mentions }
    }
    return null
  }
  const custom = matchRules(rules)
  if (custom) return custom
  if (/^(please )?knock knock$/.test(text)) return token('knock')
  const positive =
    /^(?:yes|yep|yeah|sure|aye|ok|okay|absolutely|please do|go ahead|ill take it|i will take it|i accept|take it)(?: please| thanks)?$/
  const negative = /^(?:no|nah|nope|not now|no thanks|no thank you|never mind|forget it|i decline)$/
  const goodbye =
    /^(?:goodbye|bye|farewell|see you|see you later|later|good night|ive got to go|i have to go)(?: for now)?$/
  const greeting = /^(?:hi|hey|hello|greetings|hiya|howdy|good (?:morning|evening|afternoon))(?: there| friend)?$/
  const thanks = /^(?:thanks|thank you|much obliged|cheers)(?: a lot| very much| for your help)?$/
  if (goodbye.test(text)) return token('goodbye')
  if (pending?.kind === 'offer') {
    if (positive.test(text)) return token('accept', { item: pending.item })
    if (negative.test(text)) return token('decline', { item: pending.item })
  }
  if (pending?.kind === 'joke' && pending.stage === 'punchline') return token('jokeEnd')
  if (pending?.kind === 'joke' && pending.stage === 'setup') return token('jokeSetup')

  const item = mentions.items[0]
  const topic = mentions.topics[0]
  const wants =
    /\b(?:(?:give|lend|hand) me|(?:could|can|may) i (?:have|take|borrow|get)|i (?:want|need|would like|would love)|id like|please (?:give|lend|hand))\b|^(?:please )?(?:take|borrow|buy|trade for)\b/
  if (item && wants.test(text)) return token('requestItem', { item })
  if (/\b(?:your (?:name|identity)|who (?:are|r) you|introduce yourself|whats your name)\b/.test(text))
    return token('identity')
  if (
    /\b(?:what (?:do you do|is your job|s your job|are you doing here)|whats your (?:job|role)|your (?:job|role)|what do you do here)\b/.test(
      text
    )
  )
    return token('role')
  if (
    /\b(?:what (?:are you carrying|do you (?:have|carry)|is in your (?:bag|pockets))|your inventory|show me (?:your|what you have)|whats in your (?:bag|pockets))\b/.test(
      text
    ) &&
    !item
  )
    return token('inventory')
  if (topic) return token('askTopic', { topic })
  if (
    item &&
    (/\b(?:have|got|carry|carrying|own|possess)\b/.test(text) ||
      items.some(
        entry =>
          entry.id === item &&
          [entry.id, entry.label, ...(entry.aliases ?? [])].some(alias => normalize(alias) === text)
      ))
  )
    return token('askItem', { item })
  if (/\b(?:where (?:am i|are we|are you)|where is this|whats this place|what is this place)\b/.test(text))
    return token('location')
  if (
    /^(?:what do you mean|how so|why|how come|tell me more(?: about (?:it|that))?|go on|what about that|can you elaborate|what happened next)(?: please)?$/.test(
      text
    )
  ) {
    return token('clarify', lastTopic ? { topic: lastTopic } : undefined)
  }
  if (greeting.test(text)) return token('greet')
  if (thanks.test(text)) return token('thanks')
  if (positive.test(text)) return token('agree')
  if (negative.test(text)) return token('deny')
  return matchRules(fallbackRules) ?? token('unknown')
}
