# Talkstate

[![GitHub repository](https://img.shields.io/badge/GitHub-npc--talkstate-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/skorotkiewicz/npc-talkstate)
[![npm version](https://img.shields.io/npm/v/talkstate?style=flat-square&logo=npm&logoColor=white&color=CB3837)](https://www.npmjs.com/package/talkstate)

Talkstate is a model-free NPC dialogue SDK for games. Players type free-form text; the engine recognizes configured meanings and chooses an authored line based on the NPC’s beliefs, inventory, and conversation state. The same configuration, save state, and inputs produce the same result. It needs no model, API key, dataset, network connection, or runtime dependency.

## Play the demo

```sh
npm install
npm run dev
```

In **Bellwether Quay**, talk to the harbor keeper, ferryman, and lanternwright to investigate a missing bell key. You can type or use a suggested prompt, switch characters on the map, and open the case journal or **NPC State** inspector. For a multi-turn exchange, try `Knock knock` → `Cows go` → `Cows go moo`.

The Vite demo is separate from the SDK. It requires the Node version supported by Vite 8 (20.19+ or 22.12+); `npm test` checks the SDK and scenario, and `npm run build` makes a static site in `dist/`.

## Install in another project

Install from npm:

```sh
npm install talkstate
```

To try the SDK from this checkout instead, run `npm pack` here and install the resulting archive in your game project:

```sh
npm install /path/to/talkstate-0.1.0.tgz
```

It ships as native ESM with TypeScript declarations. Use it in a modern browser or Node.js with `structuredClone` support. It does not import Vite, canvas, or any of the demo files.

```js
import { NPC } from 'talkstate'

const keeper = new NPC({
  id: 'mara',
  name: 'Mara Voss',
  role: 'Harbor Keeper',
  location: 'the harbor office',
  disposition: 0.25,
  spawn: { x: 245, y: 145 }, // z is optional; the game defines the units
  topics: [{ id: 'bell-key', label: 'the bell key', aliases: ['missing key', 'bell'] }],
  beliefs: [
    {
      topic: 'bell-key',
      subject: 'Bell key',
      predicate: 'location',
      object: 'I last saw it hanging by the office door.',
      source: 'self',
      certainty: 0.95,
    },
  ],
  inventory: [{ id: 'lantern', label: 'oil lantern', quantity: 1, giftable: true }],
  grammar: { 'voice.hello': ['Evening, traveler.', 'Fair tides.'] },
})

const player = { playerId: 'player-1' }
console.log(keeper.talk('Have you seen the missing key?', player).text)
// I last saw it hanging by the office door.

keeper.talk('Can I have the lantern?', player)
const { text, token, events } = keeper.talk('Yes, please', player)
// Apply itemTransferred events to your game's player inventory.
// The corresponding NPC inventory has already been decremented.
```

## SDK reference

| API                                                          | Use it to…                                                                                                                                                                                                  |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new NPC(options?)`                                          | Set up identity, role, location, disposition (`−1` to `1`), spawn/current position, topics, beliefs, inventory, grammar, rules, and reactions.                                                              |
| `npc.talk(text, { playerId?, world? })`                      | Get a synchronous turn: `text`, semantic `token`, response `node`, `events`, conversation `memory`, and `belief` if one was used. `world` is optional structured-cloneable game context.                    |
| `npc.profile`, `.position`, `.inventory`, `.beliefs`         | Read copies of the character’s current data. Only explicitly `giftable` items can be transferred by the default dialogue.                                                                                   |
| `npc.moveTo(position)` / `npc.respawn()`                     | Store new coordinates or return to spawn. Your game owns rendering, collision, routing, and proximity checks.                                                                                               |
| `npc.learn(belief)`                                          | Add or replace the NPC’s account for a configured topic. Certainty below `0.8` uses the rumor response. Two NPCs can hold conflicting accounts.                                                             |
| `npc.memory(playerId?)` / `npc.resetConversation(playerId?)` | Read or clear separate player sessions. Inventory and beliefs are shared across sessions for that NPC.                                                                                                      |
| `npc.snapshot()` / `.restore(save)`                          | Store position, inventory counts, beliefs, and conversations as JSON-compatible data. Restore onto an NPC built with the same configuration. Save player inventory and world flags in your game separately. |
| `classify(text, options?)` / `compileGrammar(rules, slots?)` | Run the intent parser or authored grammar independently of an NPC.                                                                                                                                          |

### Author new behavior

- **Topics and inventory aliases** tell the classifier which visible terms map to stable IDs. Built-ins handle common English greetings, requests, follow-ups, and more. Custom `rules` run before the built-ins and can return a new intent or `null` to fall through.
- **Grammar** entries are arrays of authored alternatives. `[[node]]` expands another grammar node; `{{slot}}` fills a declared `string`, `number`, or `boolean`. Unresolved references and cycles are rejected. Variations rotate per player. Existing nodes can be overridden with character-specific lines.
- **Reactions** match a semantic intent and optional `when` predicate. The first matching reaction wins. It can supply extra typed slot values from a read-only-by-copy view of the turn, beliefs, and game state. A custom reaction replaces the default handling of that turn; it doesn’t run the default item or conversation transition.

```js
const ferryman = new NPC({
  name: 'Ivo',
  rules: [({ text }) => (/\blast ferry\b/.test(text) ? 'askSchedule' : null)],
  slots: { hour: 'number' },
  grammar: {
    ferry: ['[[voice.hello]] Last ferry leaves at {{hour}}:00.'],
    noFerry: ['Nothing is crossing in this fog.'],
  },
  reactions: [
    { intent: 'askSchedule', when: ({ world }) => world.fog === true, node: 'noFerry' },
    { intent: 'askSchedule', node: 'ferry', values: () => ({ hour: 21 }) },
  ],
})
```

Talkstate recognizes supported phrasing rather than inferring arbitrary meaning. Unrecognized or ambiguous inputs may need rephrasing. Expand the rules and aliases for the words your players use, and author new topics rather than expecting the NPC to invent facts.

## Inspiration

Based on the semantic-token, grammar, typed-slot, and belief-state ideas in [_I Created The PERFECT NPC with NO GenAI_](https://www.youtube.com/watch?v=kqN6N5gQd3c). The demo’s world, dialogue, and artwork are original; the video, captions, and external dialogue datasets are not included in the npm package.
