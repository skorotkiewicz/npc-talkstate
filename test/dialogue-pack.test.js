import { test } from 'node:test'
import { equal, match, throws } from 'node:assert/strict'
import { NPC, classify, compileDialoguePack } from 'talkstate'
import pack from '../src/dialogue/ferryman.json' with { type: 'json' }
import { makeWorld } from '../src/scenario.js'

const ferry = () => new NPC(compileDialoguePack(pack))

test('matches normalized exact examples and regex rules with deterministic priority', () => {
  const options = compileDialoguePack({
    version: 1,
    intents: [
      { id: 'broad', patterns: ['\\bapple\\b'] },
      { id: 'exact', examples: ['An apple, please!'] },
      { id: 'later', patterns: ['\\bapple\\b'] },
    ],
  })
  equal(classify('An ÁPPLE, please?', options).intent, 'exact')
  equal(classify('Another apple?', options).intent, 'broad')
  equal(classify('Pineapple?', options).intent, 'unknown')
})

test('example matching abstains on negative examples, unrelated text, and close ties', () => {
  const npc = ferry()
  equal(npc.talk('What time will the ferry leave tonight?').token.intent, 'askSchedule')
  equal(npc.talk('How much is my ferry ticket?').token.intent, 'unknown')
  equal(npc.talk('I missed the ferry last week').token.intent, 'unknown')
  equal(npc.talk('The innkeeper saw a moonlit owl').token.intent, 'unknown')
  const tie = compileDialoguePack({
    version: 1,
    intents: [
      { id: 'lost', examples: ['lost red scarf'] },
      { id: 'buy', examples: ['buy red scarf'] },
    ],
    similarity: { minScore: 0.4 },
  })
  equal(classify('red scarf?', tie).intent, 'unknown')
})

test('fallback rules do not intercept built-in topics, offers, and multi-turn jokes', () => {
  const fallbackRules = [() => 'custom']
  const npc = new NPC({ inventory: [{ id: 'apple', giftable: true }], fallbackRules })
  equal(npc.talk('Give me the apple').node, 'offer')
  equal(npc.talk('Yes, please').node, 'received')
  equal(npc.talk('Knock knock').node, 'knock')
  equal(npc.talk('Orange').node, 'knockWho')
  equal(npc.talk('Orange you glad?').node, 'jokeEnd')
  equal(npc.talk('Hello').node, 'greet')
  equal(npc.talk('This was not understood').token.intent, 'custom')
  equal(classify('Find an apple', { topics: [{ id: 'apple' }], fallbackRules }).intent, 'askTopic')
})

test('reads typed slots and chooses the first eligible state gate with authored variation', () => {
  const { ivo } = makeWorld()
  const request = 'Can you take me across?'
  equal(ivo.talk(request).node, 'ferry.held')
  equal(ivo.talk(request, { world: { bellReady: 'true' } }).node, 'ferry.held')
  const first = ivo.talk(request, { world: { bellReady: true, departureHour: 22 } })
  equal(first.node, 'ferry.open')
  match(first.text, /22:00/)
  const second = ivo.talk(request, { world: { bellReady: true, departureHour: 'late' } })
  equal(second.node, 'ferry.open')
  match(second.text, /taking passengers again.*21:00/)
  equal(ivo.talk(request, { world: { bellReady: true, windKnots: 25 } }).node, 'ferry.storm')
})

test('supports nested conditions against world and conversation state', () => {
  const npc = new NPC(
    compileDialoguePack({
      version: 1,
      intents: [{ id: 'enter', examples: ['Can I enter?'] }],
      grammar: { unlocked: ['Come in.'], locked: ['Wait out here.'] },
      reactions: [
        {
          intent: 'enter',
          node: 'unlocked',
          when: {
            all: [
              { not: { path: 'world.locked', eq: true } },
              {
                any: [
                  { path: 'memory.turns', gte: 1 },
                  { path: 'world.guard.distance', lte: 4 },
                ],
              },
            ],
          },
        },
        { intent: 'enter', node: 'locked' },
      ],
    })
  )
  equal(npc.talk('Can I enter?').node, 'locked')
  equal(npc.talk('Can I enter?').node, 'unlocked')
  equal(npc.talk('Can I enter?', { world: { locked: true } }).node, 'locked')
  equal(npc.talk('Can I enter?', { playerId: 'other', world: { guard: { distance: 4 } } }).node, 'unlocked')
})

test('rejects conflicting examples, broken patterns and grammar, and invalid reaction data', () => {
  const compile = changes => compileDialoguePack({ version: 1, ...changes })
  throws(() => compileDialoguePack({ version: 2 }), /version 1/)
  throws(() => compile({ similarity: { minScore: 2 } }), /minScore/)
  throws(
    () =>
      compile({
        intents: [
          { id: 'up', examples: ['Go!'] },
          { id: 'down', examples: ['go'] },
        ],
      }),
    /conflicting labels/
  )
  throws(() => compile({ intents: [{ id: 'broken', patterns: ['['] }] }), /invalid pattern/)
  throws(() => compile({ grammar: { broken: ['[[missing]]'] } }), /Unknown grammar/)
  throws(() => compile({ reactions: [{ intent: 'broken', node: 'missing' }] }), /unknown reaction node/)
  throws(
    () => compile({ reactions: [{ intent: 'broken', node: 'greet', when: { path: 'world.open', equals: true } }] }),
    /condition/
  )
  throws(
    () =>
      compile({
        slots: { hour: 'number' },
        reactions: [{ intent: 'broken', node: 'greet', values: { hour: { from: 'world.hour', fallback: 'late' } } }],
      }),
    /fallback must be a number/
  )
  throws(
    () =>
      compile({
        reactions: [
          { intent: 'greet', node: 'greet' },
          { intent: 'greet', node: 'greet' },
        ],
      }),
    /unreachable/
  )
})
