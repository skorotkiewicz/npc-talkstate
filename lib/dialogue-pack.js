import { normalize } from './classify.js'
import { compileGrammar, defaultGrammar, slotTypes } from './grammar.js'

const identifier = /^[\w.-]+$/
const names = /^(?:world|memory|profile|token)\.[\w-]+(?:\.[\w-]+)*$/
const stop = new Set(
  'a an the i me my you your it they them this that to of in on for is do does will would could please'.split(' ')
)
const finite = value => typeof value === 'number' && Number.isFinite(value)
const scalar = value => typeof value === 'string' || typeof value === 'boolean' || finite(value)
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const valid = (condition, message) => {
  if (!condition) throw new TypeError(`Dialogue pack: ${message}`)
}
const list = (value, label) => {
  valid(Array.isArray(value), `${label} must be an array`)
  return value
}
const textList = (value, label) =>
  list(value, label).map(line => {
    valid(typeof line === 'string' && !!line.trim(), `${label} requires non-empty strings`)
    return line
  })
const keysAre = (value, keys) => Object.keys(value).every(key => keys.includes(key))

function pathReader(path) {
  valid(typeof path === 'string' && names.test(path), 'path must start with world., memory., profile., or token.')
  const keys = path.split('.')
  return context =>
    keys.reduce(
      (value, key) =>
        value != null && typeof value === 'object' && Object.hasOwn(value, key) ? value[key] : undefined,
      context
    )
}

function gate(spec) {
  valid(record(spec), 'when must be a condition object')
  const keys = Object.keys(spec)
  if (keys.length === 1 && (keys[0] === 'all' || keys[0] === 'any')) {
    const operator = keys[0]
    const tests = list(spec[operator], operator).map(gate)
    valid(tests.length, `${operator} requires at least one condition`)
    return context => (operator === 'all' ? tests.every(test => test(context)) : tests.some(test => test(context)))
  }
  if (keys.length === 1 && keys[0] === 'not') {
    const test = gate(spec.not)
    return context => !test(context)
  }
  const operator = keys.find(key => key !== 'path')
  valid(
    keys.length === 2 && Object.hasOwn(spec, 'path') && ['eq', 'gte', 'lte'].includes(operator),
    'condition requires a path and one of eq, gte, or lte'
  )
  const read = pathReader(spec.path)
  const target = spec[operator]
  if (operator === 'eq') {
    valid(target === null || scalar(target), 'eq needs a scalar or null')
    return context => read(context) === target
  }
  valid(finite(target), `${operator} needs a finite number`)
  return context => {
    const value = read(context)
    return finite(value) && (operator === 'gte' ? value >= target : value <= target)
  }
}

function slotReader(spec, key, type) {
  const matches = value => typeof value === type && scalar(value)
  if (record(spec)) {
    valid(keysAre(spec, ['from', 'fallback']), `slot "${key}" expects from and optional fallback`)
    const path = spec.from
    const read = pathReader(path)
    const fallback = spec.fallback
    valid(!Object.hasOwn(spec, 'fallback') || matches(fallback), `slot "${key}" fallback must be a ${type}`)
    return context => {
      const value = read(context)
      if (matches(value)) return value
      if (fallback !== undefined) return fallback
      throw new TypeError(`Dialogue pack: slot "${key}" requires a ${type} at "${path}"`)
    }
  }
  valid(matches(spec), `slot "${key}" must be a ${type}`)
  return () => spec
}

function vector(text) {
  const words = text.split(' ').filter(word => !stop.has(word))
  const features = new Map(words.map(word => [word, 1]))
  for (let i = 1; i < words.length; i++) features.set(`${words[i - 1]} ${words[i]}`, 0.55)
  let squares = 0
  for (const weight of features.values()) squares += weight * weight
  const magnitude = Math.sqrt(squares)
  return { features, magnitude }
}

function similarity(input, example) {
  let overlap = 0
  let words = 0
  for (const [feature, weight] of input.features) {
    if (!example.features.has(feature)) continue
    if (weight === 1) words++
    overlap += weight * example.features.get(feature)
  }
  return words < 2 ? 0 : overlap / (input.magnitude * example.magnitude)
}

/** Compile trusted, JSON-compatible authoring data into existing NPC options. */
export function compileDialoguePack(pack) {
  valid(record(pack) && pack.version === 1, 'expected a version 1 object')
  const { intents = [], reactions = [], grammar = {}, slots = {}, similarity: settings, reject = [] } = pack
  valid(
    keysAre(pack, ['version', 'intents', 'reactions', 'grammar', 'slots', 'similarity', 'reject']),
    'unknown top-level field'
  )
  valid(record(slots) && record(grammar), 'slots and grammar must be objects')
  for (const [key, type] of Object.entries(slots)) {
    valid(identifier.test(key) && ['string', 'number', 'boolean'].includes(type), `invalid slot "${key}"`)
    valid(!Object.hasOwn(slotTypes, key) || slotTypes[key] === type, `cannot change the type of built-in slot "${key}"`)
  }
  const grammarData = structuredClone(grammar)
  const slotData = { ...slots }
  const types = { ...slotData, ...slotTypes }
  const graph = compileGrammar({ ...defaultGrammar, ...grammarData }, types)
  const exact = new Map(),
    patterns = [],
    ids = new Set()
  function addExample(line, label) {
    const normalized = normalize(line)
    valid(normalized, `example "${line}" contains no words`)
    valid(!exact.has(normalized) || exact.get(normalized) === label, `conflicting labels for "${line}"`)
    exact.set(normalized, label)
  }
  for (const entry of list(intents, 'intents')) {
    valid(record(entry) && keysAre(entry, ['id', 'examples', 'patterns']), 'invalid intent fields')
    const { id, examples = [], patterns: sources = [] } = entry
    valid(typeof id === 'string' && identifier.test(id) && !ids.has(id), `invalid or duplicate intent "${id}"`)
    ids.add(id)
    for (const line of textList(examples, `examples for ${id}`)) addExample(line, id)
    for (const source of textList(sources, `patterns for ${id}`)) {
      try {
        patterns.push({ id, expression: new RegExp(source, 'u') })
      } catch (error) {
        throw new TypeError(`Dialogue pack: invalid pattern for "${id}": ${error.message}`)
      }
    }
    valid(examples.length || sources.length, `intent "${id}" needs at least one example or pattern`)
  }
  for (const line of textList(reject, 'reject examples')) addExample(line, null)
  const rules = ids.size
    ? [({ text }) => exact.get(text) ?? (exact.has(text) ? null : patterns.find(p => p.expression.test(text))?.id)]
    : []
  const fallbackRules = []
  if (settings !== undefined) {
    valid(record(settings) && keysAre(settings, ['minScore', 'minMargin']), 'invalid similarity settings')
    const { minScore = 0.58, minMargin = 0.12 } = settings
    valid(finite(minScore) && minScore > 0 && minScore <= 1, 'minScore must be greater than 0 and at most 1')
    valid(finite(minMargin) && minMargin > 0 && minMargin <= 1, 'minMargin must be greater than 0 and at most 1')
    const examples = [...exact].map(([phrase, label]) => ({ label, features: vector(phrase) }))
    fallbackRules.push(({ text }) => {
      if (exact.has(text)) return null
      const input = vector(text)
      const scores = new Map()
      for (const example of examples) {
        const score = similarity(input, example.features)
        if (score >= minScore - minMargin && score > (scores.get(example.label) ?? 0)) scores.set(example.label, score)
      }
      const [[label, best] = [null, 0], [, second] = [null, 0]] = [...scores].sort((a, b) => b[1] - a[1])
      return label !== null && best >= minScore && best - second >= minMargin ? label : null
    })
  }
  const unconditional = new Set()
  const compiled = list(reactions, 'reactions').map(entry => {
    valid(record(entry) && keysAre(entry, ['intent', 'node', 'when', 'values']), 'invalid reaction fields')
    const { intent, node, when, values = {} } = entry
    valid(typeof intent === 'string' && identifier.test(intent), 'reaction needs a valid intent')
    valid(typeof node === 'string' && graph.has(node), `unknown reaction node "${node}"`)
    valid(!unconditional.has(intent), `unreachable reaction after unconditional "${intent}"`)
    if (when === undefined) unconditional.add(intent)
    valid(record(values), 'reaction values must be an object')
    const fields = Object.entries(values).map(([key, spec]) => {
      valid(Object.hasOwn(types, key), `undeclared reaction slot "${key}"`)
      return [key, slotReader(spec, key, types[key])]
    })
    return {
      intent,
      node,
      ...(when === undefined ? {} : { when: gate(when) }),
      values: context => Object.fromEntries(fields.map(([key, read]) => [key, read(context)])),
    }
  })
  return { grammar: grammarData, slots: slotData, rules, fallbackRules, reactions: compiled }
}
