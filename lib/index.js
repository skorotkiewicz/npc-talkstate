import { classify } from './classify.js'
import { compileGrammar, defaultGrammar, slotTypes } from './grammar.js'

export { classify, compileGrammar }
export { compileDialoguePack } from './dialogue-pack.js'

const clone = value => structuredClone(value)
const blank = () => ({ turns: 0, lastTopic: null, pending: null, variations: [] })
const nonempty = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${label} must be a non-empty string`)
  return value
}
const count = (value, label, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min) throw new TypeError(`${label} must be an integer ≥ ${min}`)
  return value
}
const unique = (entries, label) => {
  const map = new Map()
  for (const entry of entries) {
    const id = nonempty(entry.id, `${label} id`)
    if (map.has(id)) throw new TypeError(`Duplicate ${label} id "${id}"`)
    map.set(id, entry)
  }
  return map
}
const point = ({ x = 0, y = 0, z } = {}) => {
  if (![x, y, ...(z === undefined ? [] : [z])].every(Number.isFinite))
    throw new TypeError('Position coordinates must be finite numbers')
  return { x, y, ...(z === undefined ? {} : { z }) }
}
const beliefRecord = input => {
  const { topic, subject, predicate, object, source = 'self', certainty = 1 } = input
  for (const [label, value] of Object.entries({ topic, subject, predicate, object, source }))
    nonempty(value, `Belief ${label}`)
  if (!Number.isFinite(certainty) || certainty < 0 || certainty > 1)
    throw new TypeError('Belief certainty must be between 0 and 1')
  return { topic, subject, predicate, object, source, certainty }
}
const named = ({ id, label = id, aliases = [] }) => ({ id, label: nonempty(label, 'Label'), aliases: [...aliases] })

export class NPC {
  #memory = new Map()
  #inventory
  #topics
  #beliefs = new Map()
  #grammar
  #rules
  #fallbackRules
  #reactions
  #profile
  #position

  constructor({
    id = 'npc',
    name = 'Traveler',
    role = 'traveler',
    location = 'here',
    disposition = 0,
    spawn,
    position = spawn,
    topics = [],
    beliefs = [],
    inventory = [],
    grammar = {},
    slots = {},
    rules = [],
    fallbackRules = [],
    reactions = [],
  } = {}) {
    for (const [label, value] of Object.entries({ id, name, role, location })) nonempty(value, label)
    if (!Number.isFinite(disposition) || disposition < -1 || disposition > 1)
      throw new TypeError('Disposition must be between -1 and 1')
    this.#profile = { id, name, role, location, disposition, spawn: point(spawn ?? position) }
    this.#position = point(position)
    this.#topics = unique(topics.map(named), 'topic')
    this.#inventory = unique(
      inventory.map(input => ({
        ...named(input),
        quantity: count(input.quantity ?? 1, 'Item quantity'),
        giftable: input.giftable === true,
      })),
      'item'
    )
    for (const belief of beliefs) this.learn(belief)
    this.#grammar = compileGrammar({ ...defaultGrammar, ...grammar }, { ...slots, ...slotTypes })
    this.#rules = [...rules]
    this.#fallbackRules = [...fallbackRules]
    this.#reactions = reactions.map(({ intent, ...reaction }) => {
      if (!this.#grammar.has(reaction.node)) throw new TypeError(`Unknown reaction node "${reaction.node}"`)
      return { intent: nonempty(intent, 'Reaction intent'), ...reaction }
    })
  }

  get profile() {
    return clone(this.#profile)
  }
  get position() {
    return { ...this.#position }
  }
  get inventory() {
    return clone([...this.#inventory.values()])
  }
  get beliefs() {
    return clone([...this.#beliefs.values()])
  }

  moveTo(position) {
    this.#position = point(position)
    return this.position
  }
  respawn() {
    return this.moveTo(this.#profile.spawn)
  }
  learn(input) {
    const belief = beliefRecord(input)
    if (!this.#topics.has(belief.topic)) throw new TypeError(`Unknown belief topic "${belief.topic}"`)
    this.#beliefs.set(belief.topic, belief)
    return { ...belief }
  }

  memory(playerId = 'player') {
    const { variations, ...state } = this.#memory.get(playerId) ?? blank()
    return clone(state)
  }

  resetConversation(playerId = 'player') {
    this.#memory.delete(playerId)
  }

  talk(input, { playerId = 'player', world = {} } = {}) {
    nonempty(playerId, 'Player id')
    if (typeof input !== 'string' || !input.trim()) throw new TypeError('Dialogue input must be a non-empty string')
    const draft = clone(this.#memory.get(playerId) ?? blank())
    const token = classify(input, {
      topics: [...this.#topics.values()],
      items: [...this.#inventory.values()],
      rules: this.#rules,
      fallbackRules: this.#fallbackRules,
      pending: clone(draft.pending),
      lastTopic: draft.lastTopic,
    })
    const values = {
      name: this.#profile.name,
      role: this.#profile.role,
      location: this.#profile.location,
      disposition: this.#profile.disposition,
    }
    const events = []
    let belief, node, transfer
    const item = this.#inventory.get(token.item)
    const context = {
      token: clone(token),
      world: clone(world),
      memory: this.memory(playerId),
      profile: this.profile,
      inventory: this.inventory,
      beliefs: this.beliefs,
    }
    const custom = this.#reactions.find(
      reaction => reaction.intent === token.intent && (!reaction.when || reaction.when(context))
    )
    if (custom) {
      node = custom.node
      const extra = typeof custom.values === 'function' ? custom.values(context) : custom.values
      Object.assign(values, extra)
    } else {
      switch (token.intent) {
        case 'greet':
        case 'thanks':
        case 'identity':
        case 'role':
        case 'location':
        case 'agree':
        case 'deny':
          node = token.intent
          break
        case 'goodbye':
          draft.pending = null
          node = 'goodbye'
          break
        case 'inventory': {
          const items = this.inventory.filter(entry => entry.quantity > 0)
          values.items = new Intl.ListFormat('en').format(
            items.map(entry => (entry.quantity === 1 ? entry.label : `${entry.label} ×${entry.quantity}`))
          )
          node = items.length ? 'inventory' : 'emptyInventory'
          break
        }
        case 'askTopic':
        case 'clarify': {
          if (!token.topic || !this.#topics.has(token.topic)) {
            node = 'clarify'
            break
          }
          draft.lastTopic = token.topic
          values.topic = this.#topics.get(token.topic).label
          const record = this.#beliefs.get(token.topic)
          if (!record) {
            node = 'noBelief'
            break
          }
          belief = { ...record }
          values.fact = belief.object
          node = belief.certainty >= 0.8 ? 'fact' : 'rumor'
          break
        }
        case 'askItem': {
          values.item = item?.label ?? token.item ?? 'that item'
          values.items = values.item
          node = item?.quantity ? 'inventory' : 'unavailable'
          break
        }
        case 'requestItem': {
          draft.pending = null
          values.item = item?.label ?? token.item ?? 'that item'
          if (!item?.quantity) node = 'unavailable'
          else if (!item.giftable) node = 'refuse'
          else {
            node = 'offer'
            draft.pending = { kind: 'offer', item: item.id }
          }
          break
        }
        case 'accept': {
          draft.pending = null
          values.item = item?.label ?? token.item ?? 'that item'
          if (!item?.quantity) node = 'unavailable'
          else if (
            !item.giftable ||
            context.memory.pending?.kind !== 'offer' ||
            context.memory.pending.item !== item.id
          )
            node = 'refuse'
          else {
            node = 'received'
            transfer = item
            events.push({
              type: 'itemTransferred',
              npcId: this.#profile.id,
              playerId,
              itemId: item.id,
              label: item.label,
              quantity: 1,
            })
          }
          break
        }
        case 'decline':
          draft.pending = null
          node = 'declined'
          break
        case 'knock':
          draft.pending = { kind: 'joke', stage: 'setup' }
          node = 'knock'
          break
        case 'jokeSetup':
          values.setup = input
            .trim()
            .replace(/[.!?]+$/, '')
            .slice(0, 100)
          draft.pending = { kind: 'joke', stage: 'punchline' }
          node = 'knockWho'
          break
        case 'jokeEnd':
          draft.pending = null
          node = 'jokeEnd'
          break
        default:
          node =
            this.#profile.disposition >= 0.5
              ? 'unknownWarm'
              : this.#profile.disposition <= -0.5
                ? 'unknownCool'
                : 'unknown'
      }
    }
    const variations = new Map(draft.variations)
    const text = this.#grammar.render(node, values, key => {
      const visits = variations.get(key) ?? 0
      variations.set(key, visits + 1)
      return visits
    })
    draft.variations = [...variations]
    draft.turns++
    if (transfer) transfer.quantity--
    this.#memory.set(playerId, draft)
    return { text, token, node, events, memory: this.memory(playerId), ...(belief ? { belief } : {}) }
  }

  snapshot() {
    return clone({
      version: 1,
      npcId: this.#profile.id,
      position: this.#position,
      inventory: [...this.#inventory.values()].map(({ id, quantity }) => ({ id, quantity })),
      beliefs: this.beliefs,
      conversations: [...this.#memory],
    })
  }

  restore(save) {
    if (save?.version !== 1 || save.npcId !== this.#profile.id)
      throw new TypeError('Snapshot does not match NPC or schema version')
    const position = point(save.position)
    const items = unique(save.inventory, 'saved item')
    if (items.size !== this.#inventory.size || [...items.keys()].some(id => !this.#inventory.has(id)))
      throw new TypeError('Snapshot inventory does not match configuration')
    const quantities = [...items].map(([id, entry]) => [
      this.#inventory.get(id),
      count(entry.quantity, 'Saved item quantity'),
    ])
    const beliefs = new Map()
    for (const input of save.beliefs) {
      const belief = beliefRecord(input)
      if (!this.#topics.has(belief.topic) || beliefs.has(belief.topic))
        throw new TypeError('Invalid saved belief topic')
      beliefs.set(belief.topic, belief)
    }
    const memory = new Map()
    for (const [player, input] of save.conversations) {
      nonempty(player, 'Saved player id')
      if (memory.has(player)) throw new TypeError('Duplicate saved player id')
      const { turns, pending, lastTopic, variations } = input
      count(turns, 'Saved turn count')
      if (lastTopic !== null && !this.#topics.has(lastTopic)) throw new TypeError('Invalid saved conversation topic')
      let nextPending = null
      if (pending !== null) {
        if (pending?.kind === 'offer' && this.#inventory.has(pending.item))
          nextPending = { kind: 'offer', item: pending.item }
        else if (pending?.kind === 'joke' && ['setup', 'punchline'].includes(pending.stage))
          nextPending = { kind: 'joke', stage: pending.stage }
        else throw new TypeError('Invalid saved conversation context')
      }
      const visited = new Map()
      for (const [node, visits] of variations) {
        if (!this.#grammar.has(node) || visited.has(node)) throw new TypeError('Invalid saved grammar node')
        visited.set(node, count(visits, 'Saved grammar count'))
      }
      memory.set(player, { turns, pending: nextPending, lastTopic, variations: [...visited] })
    }
    for (const [item, quantity] of quantities) item.quantity = quantity
    this.#beliefs = beliefs
    this.#position = position
    this.#memory = memory
    return this
  }
}
