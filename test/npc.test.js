import { test } from 'node:test'
import { deepEqual, equal, match, notEqual, ok, throws } from 'node:assert/strict'
import { NPC, classify, compileGrammar } from 'talkstate'
import { makeWorld } from '../src/scenario.js'

const topics = [
  { id: 'bell-key', label: 'the bell key', aliases: ['bell', 'clé'] },
  { id: 'harbor', label: 'harbor' },
]
const inventory = [
  { id: 'lantern', label: 'oil lantern', giftable: true },
  { id: 'ledger', label: 'ledger' },
]
const record = { topic: 'bell-key', subject: 'Bell key', predicate: 'location', object: 'It’s in the loft.' }
const options = { id: 'keeper', name: 'Rynn', role: 'keeper', spawn: { x: 8, y: 3 }, topics, inventory }

test('classifies normalized phrases, preferring longer overlapping aliases', () => {
  equal(classify('Where is the BELL KEY? ', { topics }).topic, 'bell-key')
  equal(classify('La Cle\u0301?', { topics }).intent, 'askTopic')
  equal(classify('Why is rebellion common?', { topics }).intent, 'unknown')
  equal(classify('Could I borrow an oil lantern?', { items: inventory }).intent, 'requestItem')
  equal(classify('Why did you take the lantern?', { items: inventory }).intent, 'unknown')
  equal(classify('What are you carrying?').intent, 'inventory')
  equal(classify('Who are you?').intent, 'identity')
  equal(classify('Tell me more about it.', { lastTopic: 'harbor' }).topic, 'harbor')
  deepEqual(classify('Bell and harbor?', { topics }).mentions.topics, ['bell-key', 'harbor'])
})

test('expands reusable grammar nodes and validates slots, cycles, and references', () => {
  const grammar = compileGrammar(
    { greet: ['[[voice]], {{who}} ({{turn}})!'], voice: ['Hi', 'Hello'] },
    { who: 'string', turn: 'number' }
  )
  equal(grammar.render('greet', { who: 'Rynn', turn: 1 }), 'Hi, Rynn (1)!')
  equal(
    grammar.render('greet', { who: '[[voice]]', turn: 2 }, () => 1),
    'Hello, [[voice]] (2)!'
  )
  throws(() => grammar.render('greet', { who: 'Rynn', turn: '1' }), /requires a number/)
  throws(() => compileGrammar({ greet: ['{{who}}'] }), /Undeclared/)
  throws(() => compileGrammar({ a: ['[[b]]'] }), /Unknown grammar/)
  throws(() => compileGrammar({ a: ['[[b]]'], b: ['[[a]]'] }), /cycle/)
})

test('beliefs and follow-ups reflect what the NPC knows, not world truth', () => {
  const npc = new NPC(options)
  equal(npc.talk('Where is the bell key?').node, 'noBelief')
  equal(npc.talk('Tell me more', { playerId: 'other' }).node, 'clarify')
  npc.learn({ ...record, source: 'Dockhand', certainty: 0.4 })
  const rumor = npc.talk('Tell me more')
  equal(rumor.node, 'rumor')
  equal(rumor.belief.source, 'Dockhand')
  npc.learn({ ...record, object: 'It’s on the hook.' })
  equal(npc.talk('What do you mean?').text, 'It’s on the hook.')
  throws(() => npc.learn({ ...record, topic: 'absent' }), /Unknown belief topic/)
})

test('runs multi-turn jokes per player and cycles authored variants deterministically', () => {
  const npc = new NPC(options)
  equal(npc.talk('Knock knock', { playerId: 'a' }).text, 'Who’s there?')
  equal(npc.talk('Cows go', { playerId: 'b' }).token.intent, 'unknown')
  equal(npc.talk('Cows go!', { playerId: 'a' }).text, 'Cows go who?')
  equal(npc.talk('Cows go moo', { playerId: 'a' }).node, 'jokeEnd')
  equal(npc.memory('a').pending, null)
  const first = npc.talk('hello', { playerId: 'a' }).text
  notEqual(npc.talk('hello', { playerId: 'a' }).text, first)
  equal(npc.talk('hello', { playerId: 'b' }).text, first)
  equal(npc.talk('hello', { playerId: 'a' }).text, first)
})

test('offers items transactionally with independent sessions and shared stock', () => {
  const npc = new NPC(options)
  equal(npc.talk('Give me your ledger').node, 'refuse')
  equal(npc.talk('Can I have the lantern?', { playerId: 'a' }).node, 'offer')
  equal(npc.talk('Yes', { playerId: 'b' }).events.length, 0)
  equal(npc.talk('Can I have the lantern?', { playerId: 'b' }).node, 'offer')
  const result = npc.talk('Yes, please', { playerId: 'a' })
  deepEqual(result.events, [
    { type: 'itemTransferred', npcId: 'keeper', playerId: 'a', itemId: 'lantern', label: 'oil lantern', quantity: 1 },
  ])
  equal(npc.talk('Yes, please', { playerId: 'b' }).node, 'unavailable')
  equal(npc.inventory[0].quantity, 0)
  equal(npc.talk('Yes', { playerId: 'a' }).events.length, 0)
})

test('lets authored world conditions select a typed response', () => {
  const npc = new NPC({
    ...options,
    slots: { hour: 'number' },
    grammar: { closed: ['The gate closes at {{hour}}.'] },
    rules: [({ text }) => text === 'gate' && 'gate'],
    reactions: [
      {
        intent: 'gate',
        node: 'closed',
        when: ({ world }) => world.closed === true,
        values: ({ world }) => ({ hour: world.hour }),
      },
    ],
  })
  equal(npc.talk('gate').node, 'unknown')
  equal(npc.talk('gate', { world: { closed: true, hour: 21 } }).text, 'The gate closes at 21.')
  throws(() => npc.talk('gate', { world: { closed: true, hour: 'late' } }), /requires a number/)
  equal(npc.memory().turns, 2)
})

test('round-trips position, beliefs, stocks, and pending conversations through JSON', () => {
  const original = new NPC(options)
  original.moveTo({ x: 11, y: 8, z: 2 })
  original.learn(record)
  original.talk('Hello')
  original.talk('Can I have the lantern?')
  const snapshot = JSON.parse(JSON.stringify(original.snapshot()))
  const restored = new NPC(options).restore(snapshot)
  deepEqual(restored.snapshot(), original.snapshot())
  deepEqual(restored.talk('yes'), original.talk('yes'))
  deepEqual(restored.respawn(), { x: 8, y: 3 })
  equal(restored.memory().turns, 3)
  restored.resetConversation()
  equal(restored.memory().turns, 0)
  equal(restored.inventory[0].quantity, 0)
  const before = restored.snapshot()
  snapshot.inventory[1].quantity = -1
  throws(() => restored.restore(snapshot), /Saved item quantity/)
  deepEqual(restored.snapshot(), before)
})

test('demo witnesses each have their own account and respect the case gates', () => {
  const { mara, ivo, nell } = makeWorld()
  const accounts = [mara, ivo, nell].map(npc => npc.talk('Did you see the bell key?').belief?.object)
  ok(accounts.every(Boolean))
  equal(new Set(accounts).size, 3)
  match(accounts[2], /loft/)
  const report = 'The key is in the lantern loft'
  equal(mara.talk(report).node, 'needClues')
  equal(mara.talk(report, { world: { hasAllClues: true } }).node, 'needLight')
  equal(mara.talk('Can I have the lantern?').node, 'offer')
  equal(mara.talk('Yes, please').events[0].itemId, 'lantern')
  equal(mara.talk(report, { world: { hasAllClues: true, hasLantern: true } }).node, 'solved')
})
