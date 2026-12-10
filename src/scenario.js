import { NPC, compileDialoguePack } from 'talkstate'
import ferry from './dialogue/ferryman.json' with { type: 'json' }

const ferryPack = compileDialoguePack(ferry)

const topics = [
  {
    id: 'bell-key',
    label: 'the bell key',
    aliases: ['missing key', 'harbor key', 'key', 'bell', 'theft', 'tide bell'],
  },
  { id: 'harbor', label: 'the quay', aliases: ['quay', 'docks', 'dock', 'pier', 'bellwether'] },
  {
    id: 'last-night',
    label: 'last night',
    aliases: ['yesterday', 'your alibi', 'what happened', 'anything suspicious'],
  },
]
const belief = (topic, object, source = 'self', certainty = 1) => ({
  topic,
  subject: { 'bell-key': 'Harbor bell key', harbor: 'Bellwether Quay', 'last-night': 'Previous night' }[topic],
  predicate: 'account',
  object,
  source,
  certainty,
})

export const witnesses = [
  {
    id: 'mara',
    name: 'Mara Voss',
    role: 'Harbor Keeper',
    location: 'the harbor office',
    disposition: 0.25,
    spawn: { x: 245, y: 145 },
    status: 'On duty',
    color: 'amber',
    temperament: 'Dry and watchful',
    opening:
      'Evening, traveler. If you’re here for the tide bell, it’s been quiet since sundown. Someone’s walked off with its key.',
    options: ['Ask about the bell key', 'What are you carrying?', 'Tell me about the harbor'],
    topics,
    beliefs: [
      belief(
        'bell-key',
        'The bell key was on its hook at dusk. By the time the fog rolled in, it was gone. Ivo was the last one through here.'
      ),
      belief('harbor', 'This is Bellwether Quay. Follow the cobbles to the east pier, but mind the last two boards.'),
      belief(
        'last-night',
        'I was closing the office shutters. When I came back inside, the hook was empty and Ivo was headed down the pier.'
      ),
    ],
    inventory: [
      { id: 'lantern', label: 'oil lantern', aliases: ['lantern', 'lamp'], quantity: 1, giftable: true },
      { id: 'ledger', label: 'tide ledger', aliases: ['ledger', 'book'] },
    ],
    grammar: {
      'voice.hello': ['Evening, traveler.', 'Back at the quay, I see.'],
      'voice.goodbye': ['Mind the slick boards on your way out.', 'Fair tides, traveler.'],
      identity: ['Mara Voss. I keep this harbor running, or try to.'],
      offer: ['Take the spare {{item}} if you’re headed down the pier. Do you want it?'],
      received: ['Here, one {{item}}. Mind the wick in this wind.'],
      unknown: [
        'Wind’s picking up. Say that another way, would you?',
        'I can tell you about the quay, the missing key, or what I’ve got on me.',
      ],
      needClues: ['That’s a lead, not a certainty. Ask Ivo and Nell what they saw before I send anyone up there.'],
      needLight: ['The loft steps are pitch-dark. Take my spare lantern before we go poking around.'],
      solved: [
        'The loft? Then the bell key wasn’t stolen after all. Good work, traveler. I’ll have Nell fetch it before the tide turns.',
      ],
    },
    rules: [
      ({ text }) => (/\b(?:lantern loft|key is in the loft|key s in the loft)\b/.test(text) ? 'reportLocation' : null),
    ],
    reactions: [
      { intent: 'reportLocation', when: ({ world }) => !world.hasAllClues, node: 'needClues' },
      { intent: 'reportLocation', when: ({ world }) => !world.hasLantern, node: 'needLight' },
      { intent: 'reportLocation', node: 'solved' },
    ],
  },
  {
    ...ferryPack,
    id: 'ivo',
    name: 'Ivo Reed',
    role: 'Ferryman',
    location: 'the east pier',
    disposition: -0.65,
    spawn: { x: 414, y: 143 },
    status: 'At the pier',
    color: 'teal',
    temperament: 'Blunt and guarded',
    opening: 'Last ferry’s tied up. If Mara sent you, get on with it before the water rises.',
    options: ['What do you know about the bell key?', 'Where were you last night?', 'Can you take me across?'],
    topics,
    beliefs: [
      belief(
        'bell-key',
        'Didn’t touch the key. I saw Nell carrying something brass toward the lantern shop, though. Ask her yourself.'
      ),
      belief('harbor', 'East pier. Last boat’s in. Come back after the bell if you want a crossing.'),
      belief(
        'last-night',
        'I was tying off my boat. Nell reckons she heard the bell after dark, but it could’ve been the buoy.',
        'Nell',
        0.5
      ),
    ],
    inventory: [{ id: 'rope', label: 'coil of rope', aliases: ['rope'], quantity: 2, giftable: true }],
    grammar: {
      ...ferryPack.grammar,
      'voice.hello': ['Aye?', 'What is it?'],
      thanks: ['Right, then.'],
      unknownCool: ['Keep it plain. I’m not one for riddles.'],
    },
  },
  {
    id: 'nell',
    name: 'Nell Finch',
    role: 'Lanternwright',
    location: 'the lantern shop',
    disposition: 0.8,
    spawn: { x: 272, y: 255 },
    status: 'In the yard',
    color: 'lilac',
    temperament: 'Warm and curious',
    opening: 'Come closer if you like. It gets terribly dark here when the lamps go out!',
    options: ['Did you see the bell key?', 'What happened last night?', 'What are you carrying?'],
    topics,
    beliefs: [
      belief(
        'bell-key',
        'Oh! I put the bell key in the lantern loft to keep it dry. The steps are dark, so bring a light, then tell Mara where it is.'
      ),
      belief(
        'harbor',
        'My shop is just off the lower dock. See the warm windows? I keep those burning for the folks out at sea.'
      ),
      belief(
        'last-night',
        'I was drying lanterns. I thought I heard the bell, but the fog makes everything sound like it’s right behind you.'
      ),
    ],
    inventory: [{ id: 'oil', label: 'flask of lamp oil', aliases: ['oil', 'flask'], quantity: 2, giftable: true }],
    grammar: {
      'voice.hello': ['Well, hello you!', 'Lovely to see you!'],
      thanks: ['My pleasure, honestly.'],
      unknownWarm: ['Sorry, love, I didn’t catch that. What did you want to know?'],
    },
  },
]

export const makeWorld = () => Object.fromEntries(witnesses.map(witness => [witness.id, new NPC(witness)]))
