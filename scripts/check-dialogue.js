import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { NPC, compileDialoguePack } from 'talkstate'

const files = process.argv.slice(2)
const load = async file => JSON.parse(file === '-' ? readFileSync(0, 'utf8') : await readFile(file, 'utf8'))
try {
  if (files[0] === '--validate-only' && files.length === 2) {
    new NPC(compileDialoguePack(await load(files[1])))
    console.log('Valid Talkstate dialogue pack')
  } else {
    await checkCases()
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}

async function checkCases() {
  if (files.length !== 0 && files.length !== 2)
    throw new Error('Usage: npm run dialogue:check -- <pack.json> <cases.json>')
  const [packFile, casesFile] = files.length ? files : ['src/dialogue/ferryman.json', 'test/ferryman.cases.json']
  const options = compileDialoguePack(await load(packFile))
  const cases = await load(casesFile)
  if (!Array.isArray(cases) || !cases.length) throw new TypeError('Expected at least one dialogue case')
  let failures = 0
  for (const { input, world, expect } of cases) {
    if (
      !expect ||
      !Object.keys(expect).length ||
      Object.entries(expect).some(
        ([key, value]) => !['intent', 'node', 'textIncludes'].includes(key) || typeof value !== 'string'
      )
    ) {
      throw new TypeError(`Invalid expectations for ${JSON.stringify(input)}: use intent, node, or textIncludes`)
    }
    const turn = new NPC(options).talk(input, { world })
    const { intent, node, textIncludes } = expect
    const ok =
      (intent === undefined || turn.token.intent === intent) &&
      (node === undefined || turn.node === node) &&
      (textIncludes === undefined || turn.text.includes(textIncludes))
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(input)} → ${turn.token.intent} / ${turn.node}`)
    if (!ok) console.log(`  Expected ${JSON.stringify(expect)}; replied ${JSON.stringify(turn.text)}`)
  }
  console.log(`${cases.length - failures}/${cases.length} dialogue cases passed`)
  if (failures) process.exitCode = 1
}
