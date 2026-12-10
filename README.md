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

### Author dialogue in JSON

A **dialogue pack** groups input examples, rules, response variations, and game-state conditions in one file. Use the same `NPC` API; the pack compiler turns JSON into normal `rules`, `fallbackRules`, `grammar`, `slots`, and `reactions` options.

```js
import { NPC, compileDialoguePack } from 'talkstate'
import pack from './my-dialogue.json' with { type: 'json' }

const ferryman = new NPC({ name: 'Ivo', role: 'ferryman', ...compileDialoguePack(pack) })
ferryman.talk('Can you take me across?', { world: { bellReady: false } })
```

```json
{
  "version": 1,
  "intents": [
    {
      "id": "askCrossing",
      "examples": ["Can you take me across?", "Could you give me a ride across the water?"],
      "patterns": ["^ferry me(?: please)?$"]
    }
  ],
  "similarity": {},
  "slots": { "hour": "number" },
  "grammar": {
    "ferry.open": ["Aye. Next boat at {{hour}}:00.", "Be on the pier by {{hour}}:00."],
    "ferry.held": ["Not until the tide bell is fixed."]
  },
  "reactions": [
    {
      "intent": "askCrossing",
      "when": { "path": "world.bellReady", "eq": true },
      "node": "ferry.open",
      "values": { "hour": { "from": "world.departureHour", "fallback": 21 } }
    },
    { "intent": "askCrossing", "node": "ferry.held" }
  ]
}
```

- **Matching order:** normalized exact examples, then the first matching pattern, then the built-in classifier, then optional similarity. Regex strings use JavaScript syntax on normalized text (lowercase, punctuation removed); write JSON backslashes as `\\`. Load packs and patterns from trusted authors only.
- **Similarity** is off unless you include `"similarity": {}`. The matcher compares word unigrams and bigrams with labeled examples; it requires at least two matching content words and can abstain. Tune `minScore` (default `0.58`) and `minMargin` (default `0.12`), and add nearby phrases that should not match under `reject`. Scores are similarity measures, not calibrated probabilities. Built-in matches and active conversation stages take priority over this matcher.
- **State gates** check a dotted path rooted at `world`, `memory`, `profile`, or `token`. Use strict `eq`, numeric `gte`/`lte`, or combine conditions with `all`, `any`, and `not`. Reactions are checked in order; put the unconditional fallback last. Bind slots to literals or use `{ "from": "world.someValue", "fallback": ... }` for dynamic values. A missing or wrongly typed value without a fallback fails instead of producing a broken line.
- **Variations** follow the same grammar as the rest of the SDK: `[[node]]` reuses a grammar node; `{{slot}}` fills a declared value. List alternate lines in the same node to rotate them per player.

The full [ferry pack](src/dialogue/ferryman.json) is used by Ivo in the demo. Try asking for a crossing before and after you close the case. In a repository checkout run `bun run dialogue:check`, or run `npm run dialogue:check -- path/to/pack.json path/to/cases.json`. Each [case](test/ferryman.cases.json) runs on a fresh NPC and checks `expect.intent`, `expect.node`, and/or `expect.textIncludes`. Keep paraphrases you want to measure out of the examples, and include off-topic phrases you expect to fall through.

There’s no model download or training service. Start with a few game-specific examples and human-authored responses. If you use an external dataset or a model offline to suggest paraphrases, review the labels and licensing and import only the approved text examples; the game doesn’t need the source dataset or the model.

### Generate a draft pack with Python

The checkout includes [`scripts/generate-dialogue.py`](scripts/generate-dialogue.py). It needs Python 3.9+ and Node for validation, but no Python packages. Give it a [character brief](examples/authoring/innkeeper.brief.json) with intent descriptions, response variants, and state gates. The script assembles the Talkstate pack, merges candidate phrases, and validates the result with the actual SDK before writing it. The game loads only the resulting JSON, not the Python script or any model.

**Local dataset, no API calls:**

```sh
bun run dialogue:generate examples/authoring/innkeeper.brief.json \
  --dataset examples/authoring/innkeeper.dataset.jsonl \
  --cases examples/authoring/innkeeper.cases.json \
  --output innkeeper.pack.json
```

Datasets can be CSV, JSON arrays, or JSONL. The default columns are `text` and `intent`; use `--text-field` and `--label-field` for different names. `labelMap` in the brief maps dataset labels (including numeric IDs as strings) onto your intents; map explicit out-of-scope labels to `__reject__`. For Hugging Face, export a compatible slice of a licensed dataset to JSONL or CSV first. Review any imported text and labels before shipping. Unlabeled rows are skipped in local mode.

**Use Laya to label examples:**

```sh
bun run dialogue:generate examples/authoring/innkeeper.brief.json \
  --dataset examples/authoring/innkeeper.dataset.jsonl \
  --backend laya --url "$LAYA_URL" \
  --output innkeeper.laya.pack.json --report innkeeper.laya.review.json
```

Set `LAYA_URL` to your server base URL or `/v1/decisions` endpoint. The script uses a `choice` question per unlabeled phrase. Laya chooses from your intent descriptions plus an out-of-scope option. The script skips low-confidence and close calls; the defaults are `--min-confidence 0.85` and `--min-margin 0.15`. Laya does not write replies or invent gates. `LAYA_API_KEY` is optional if your server requires it.

**Use an OpenAI-compatible model to suggest new phrases and optional reply variants:**

```sh
bun run dialogue:generate examples/authoring/innkeeper.brief.json \
  --backend openai --url "$CHAT_API_URL" --model "$CHAT_MODEL" \
  --draft-lines --output innkeeper.draft.pack.json --report innkeeper.draft.review.json
```

`CHAT_API_URL` can be a base URL or a `/v1/chat/completions` endpoint; set `OPENAI_API_KEY` if authentication is needed. A local OpenAI-compatible model works too. Without `--draft-lines`, it only suggests player phrases. Drafted response variants must preserve their authored slot and node references; they can still be wrong about tone or facts, so review them. Neither API can change your gates or slot bindings. Laya receives the unlabeled text you choose to import; the chat backend receives authored intent descriptions and examples, plus reply templates if you opt in to line drafting. Send only data you’re comfortable sharing with that endpoint.

Use `--report` to review additions and skips, and `--cases` to catch regressions before writing. Without `--output`, the script prints pack JSON to stdout. Existing output files are left untouched unless you pass `--force`.

### Author new behavior in JavaScript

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
