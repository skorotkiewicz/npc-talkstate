export type SlotType = 'string' | 'number' | 'boolean'
export type SlotValues = Record<string, string | number | boolean>
export type Grammar = Record<string, readonly string[]>
export function compileGrammar(
  rules: Grammar,
  slots?: Record<string, SlotType>
): {
  has(node: string): boolean
  render(node: string, values?: SlotValues, visit?: (node: string) => number): string
}
export interface Position {
  x: number
  y: number
  z?: number
}
export interface Named {
  id: string
  label?: string
  aliases?: readonly string[]
}
export interface Item extends Named {
  quantity?: number
  giftable?: boolean
}
export interface Stock extends Named {
  label: string
  aliases: string[]
  quantity: number
  giftable: boolean
}
export interface Belief {
  topic: string
  subject: string
  predicate: string
  object: string
  source?: string
  certainty?: number
}
export type KnownBelief = Required<Belief>
export type Pending = { kind: 'offer'; item: string } | { kind: 'joke'; stage: 'setup' | 'punchline' } | null
export interface Memory {
  turns: number
  lastTopic: string | null
  pending: Pending
}
export interface Mentions {
  topics: string[]
  items: string[]
}
export interface Token {
  intent: string
  text: string
  mentions: Mentions
  topic?: string
  item?: string
}
export type Rule = (context: {
  text: string
  input: string
  mentions: Mentions
  pending: Pending
  lastTopic: string | null
}) => string | Omit<Token, 'text' | 'mentions'> | null | undefined | false
export function classify(
  input: string,
  options?: {
    topics?: readonly Named[]
    items?: readonly Named[]
    rules?: readonly Rule[]
    fallbackRules?: readonly Rule[]
    pending?: Pending
    lastTopic?: string | null
  }
): Token
export interface Profile {
  id: string
  name: string
  role: string
  location: string
  disposition: number
  spawn: Position
}
export interface ReactionContext {
  token: Token
  world: Record<string, unknown>
  memory: Memory
  profile: Profile
  inventory: Stock[]
  beliefs: KnownBelief[]
}
export interface Reaction {
  intent: string
  node: string
  when?: (context: ReactionContext) => boolean
  values?: SlotValues | ((context: ReactionContext) => SlotValues)
}
export interface NPCOptions extends Partial<Omit<Profile, 'spawn'>> {
  spawn?: Partial<Position>
  position?: Partial<Position>
  topics?: readonly Named[]
  beliefs?: readonly Belief[]
  inventory?: readonly Item[]
  grammar?: Grammar
  slots?: Record<string, SlotType>
  rules?: readonly Rule[]
  fallbackRules?: readonly Rule[]
  reactions?: readonly Reaction[]
}
export type Condition =
  | { path: string; eq: string | number | boolean | null }
  | { path: string; gte: number }
  | { path: string; lte: number }
  | { all: readonly Condition[] }
  | { any: readonly Condition[] }
  | { not: Condition }
export type SlotBinding = string | number | boolean | { from: string; fallback?: string | number | boolean }
export interface DialoguePack {
  version: 1
  intents?: readonly { id: string; examples?: readonly string[]; patterns?: readonly string[] }[]
  reject?: readonly string[]
  similarity?: { minScore?: number; minMargin?: number }
  grammar?: Grammar
  slots?: Record<string, SlotType>
  reactions?: readonly { intent: string; node: string; when?: Condition; values?: Record<string, SlotBinding> }[]
}
export function compileDialoguePack(
  pack: DialoguePack
): Required<Pick<NPCOptions, 'grammar' | 'slots' | 'rules' | 'fallbackRules' | 'reactions'>>
export interface ItemTransferred {
  type: 'itemTransferred'
  npcId: string
  playerId: string
  itemId: string
  label: string
  quantity: number
}
export interface Turn {
  text: string
  token: Token
  node: string
  belief?: KnownBelief
  events: ItemTransferred[]
  memory: Memory
}
export interface Snapshot {
  version: 1
  npcId: string
  position: Position
  inventory: { id: string; quantity: number }[]
  beliefs: KnownBelief[]
  conversations: [string, Memory & { variations: [string, number][] }][]
}
export class NPC {
  constructor(options?: NPCOptions)
  get profile(): Profile
  get position(): Position
  get inventory(): Stock[]
  get beliefs(): KnownBelief[]
  moveTo(position: Position): Position
  respawn(): Position
  learn(belief: Belief): KnownBelief
  memory(playerId?: string): Memory
  resetConversation(playerId?: string): void
  talk(input: string, options?: { playerId?: string; world?: Record<string, unknown> }): Turn
  snapshot(): Snapshot
  restore(save: Snapshot): this
}
