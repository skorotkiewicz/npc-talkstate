import './style.css'
import { drawHarbor, portrait } from './harbor.js'
import { icon } from './icons.js'
import { makeWorld, witnesses } from './scenario.js'
import { version } from '../package.json'

const app = document.querySelector('#app')
const esc = value =>
  String(value).replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  )
const faces = Object.fromEntries(witnesses.map(({ id }) => [id, portrait(id)]))
const example = `import { NPC } from 'talkstate'

const keeper = new NPC({
  id: 'mara', name: 'Mara Voss', role: 'Harbor Keeper',
  spawn: { x: 245, y: 145 },
  inventory: [
    { id: 'lantern', label: 'oil lantern', giftable: true }
  ],
  grammar: { greet: ['Evening, traveler.'] }
})

const turn = keeper.talk('Can I have the lantern?')
console.log(turn.text) // I can spare one oil lantern. Would you like it?
const { events } = keeper.talk('Yes, please')
// Apply itemTransferred events to your player inventory.`

app.innerHTML = `
<header class="site-header">
  <div class="shell header-inner">
    <a class="brand" href="./" aria-label="Talkstate home"><span class="brand-mark">${icon('brand')}</span><span>Talkstate<span class="brand-dot">.</span></span></a>
    <nav aria-label="Main navigation" class="nav">
      <button class="nav-link is-current" data-action="playground" aria-current="page">${icon('compass')}<span>Playground</span></button>
      <button class="nav-link" data-open="guide">${icon('book')}<span>SDK Guide</span>${icon('external', 'nav-external')}</button>
    </nav>
    <span class="version" title="SDK version"><span class="version-dot"></span> v${esc(version)}</span>
  </div>
</header>
<main class="shell main">
  <section class="intro" aria-labelledby="page-title">
    <div><p class="eyebrow"><span></span> INTERACTIVE SDK DEMO</p>
    <h1 id="page-title">NPC Playground</h1>
    <p class="subtitle">Talk to characters who know their world. No models, just game logic.</p></div>
    <button class="button quiet reset" data-action="reset">${icon('reset')} Reset scenario</button>
  </section>
  <div class="workspace">
    <section class="panel world" aria-labelledby="world-heading">
      <div class="panel-header"><h2 id="world-heading">${icon('map')} World map</h2><span class="panel-tag">${icon('moon')} DUSK</span></div>
      <div class="scene">
        <canvas aria-hidden="true"></canvas>
        <div class="scene-location">${icon('pin')} <span>Bellwether Quay</span></div>
        <span class="map-label pier-label">EAST PIER</span><span class="map-label water-label">THE NARROWS</span>
        <div class="map-points" role="group" aria-label="Choose a character"></div>
        <div class="coordinate" aria-hidden="true"><span>N</span><svg viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="18" r="11" fill="none" stroke="currentColor" stroke-opacity=".35"/><path d="M18 2v5m16 11h-5m-11 16v-5M2 18h5" stroke="currentColor" stroke-opacity=".6"/><path d="m22 13-2.8 7-5.2 3 2.8-7z" fill="currentColor"/></svg></div>
      </div>
      <div class="map-legend"><span>${icon('pin')} Select a character on the map to talk</span><span class="legend-count"><i></i> ${witnesses.length} CHARACTERS</span></div>
      <div class="case-wrap">
        <button class="case-button" data-open="journal"><span class="case-icon">${icon('key')}</span><span class="case-copy"><span class="case-eyebrow" id="case-status">ACTIVE CASE</span><strong>The Missing Bell Key</strong><small id="case-summary">The tide bell has gone quiet. Find out who moved its key.</small></span><span class="case-progress" id="case-progress">0 / 3 clues</span>${icon('chevron', 'case-chevron')}</button>
      </div>
    </section>
    <section class="panel talk" aria-labelledby="talk-heading">
      <div class="panel-header"><h2 id="talk-heading">${icon('chat')} Conversation</h2><button class="panel-tag inspect" data-open="profile" title="Inspect the current NPC state">${icon('code')} NPC STATE</button></div>
      <div class="npc-header" id="npc-header"></div>
      <div class="turns" id="turns" role="log" aria-label="Conversation history" tabindex="0"></div>
      <div class="controls">
        <div class="suggest-label">${icon('message')} TRY ASKING</div>
        <div class="suggestions" id="suggestions"></div>
        <form class="composer" id="composer"><label class="sr-only" for="utterance">Your message</label><input id="utterance" type="text" placeholder="Say something…" maxlength="400" autocomplete="off" required /><button class="send" aria-label="Send message" type="submit" title="Send message">${icon('send')}</button></form>
        <div class="composer-help"><span><kbd>Enter</kbd> to send</span><span><i></i> DETERMINISTIC DIALOGUE</span></div>
      </div>
    </section>
  </div>
  <footer class="site-footer"><span><i></i> Engine running locally</span><button class="footer-link" data-open="guide"><span>Powered by <strong>talkstate</strong></span>${icon('external')}</button></footer>
</main>
<dialog id="modal" aria-labelledby="modal-title"><div class="modal-header"><h2 id="modal-title"></h2><form method="dialog"><button class="button modal-close" aria-label="Close dialog">${icon('x')}</button></form></div><div class="modal-content" id="modal-content"></div></dialog>
<output class="sr-only" id="notifier" aria-live="polite"></output>`

const query = selector => document.querySelector(selector)
const field = query('#utterance')
const modal = query('#modal')
let world, active, logs, clues, bag, solved
const playerId = 'traveler'
const scenes = Object.fromEntries(witnesses.map(w => [w.id, w]))
const dot = '<span class="status-dot"></span>'
const face = (id, css = '') => `<span class="face ${scenes[id].color} ${css}"><img src="${faces[id]}" alt=""/></span>`
const notice = text => {
  query('#notifier').textContent = text
}

function reset() {
  world = makeWorld()
  logs = Object.fromEntries(witnesses.map(({ id, opening }) => [id, [{ type: 'npc', text: opening }]]))
  active = 'mara'
  clues = new Map()
  bag = new Map()
  solved = false
  drawHarbor(
    query('canvas'),
    witnesses.map(({ id }) => ({ id, position: world[id].position }))
  )
  showNPC(active)
  updateCase()
}

function showNPC(id) {
  active = id
  const witness = scenes[id]
  query('.map-points').innerHTML = witnesses
    .map(({ id, name, color, role }) => {
      const { x, y } = world[id].position
      return `<button type="button" class="marker ${color} ${id === active ? 'selected' : ''}" style="--x:${(x / 576) * 100}%;--y:${(y / 316) * 100}%" data-npc="${id}" aria-pressed="${id === active}" aria-label="Talk to ${esc(name)}, ${esc(role)}"><span class="map-name">${dot}${esc(name)}</span><span class="map-ring"></span></button>`
    })
    .join('')
  query('#npc-header').innerHTML =
    `${face(id)}<div class="npc-name"><h3>${esc(witness.name)}</h3><span>${esc(witness.role)}</span></div><span class="npc-status ${witness.color}">${dot}${esc(witness.status)}</span>`
  field.placeholder = `Say something to ${witness.name.split(' ')[0]}…`
  query('#turns').innerHTML = ''
  showSuggestions()
  paintMessages(logs[id])
}

function paintMessages(entries) {
  const view = query('#turns')
  for (const { type, text } of entries) {
    if (type === 'system') {
      view.insertAdjacentHTML('beforeend', `<div class="system">${icon('check')}${esc(text)}</div>`)
      continue
    }
    const npc = type === 'npc'
    view.insertAdjacentHTML(
      'beforeend',
      `<article class="turn ${type}">${npc ? face(active, 'mini') : `<span class="player-face">${icon('user')}</span>`}<div><p class="speaker">${npc ? esc(scenes[active].name) : 'You'}</p><p class="bubble">${esc(text)}</p></div></article>`
    )
  }
  view.scrollTop = view.scrollHeight
}

function suggestions() {
  if (world[active].memory(playerId).pending?.kind === 'offer') return ['Yes, please', 'No, thanks']
  if (active === 'mara' && bag.has('lantern') && clues.size === witnesses.length && !solved)
    return ['The key is in the lantern loft', 'Tell me about the harbor']
  if (active === 'mara' && logs.mara.some(turn => turn.token === 'inventory') && !bag.has('lantern'))
    return ['Can I have the lantern?', 'Ask about the bell key', 'Tell me about the harbor']
  return scenes[active].options
}

function showSuggestions() {
  query('#suggestions').innerHTML = suggestions()
    .map(
      text =>
        `<button type="button" class="suggestion" data-say="${esc(text)}">${esc(text)} ${icon('chevron')}</button>`
    )
    .join('')
}

function updateCase() {
  query('#case-progress').textContent = `${clues.size} / ${witnesses.length} clues`
  query('#case-status').textContent = solved ? 'CASE CLOSED' : 'ACTIVE CASE'
  query('#case-summary').textContent = solved
    ? 'Mara knows where to find the key.'
    : 'The tide bell has gone quiet. Find out who moved its key.'
}

function send(text) {
  if (!text.trim()) {
    field.focus()
    return
  }
  field.value = ''
  const turn = world[active].talk(text, {
    playerId,
    world: { hasLantern: bag.has('lantern'), hasAllClues: clues.size === witnesses.length },
  })
  const entries = [
    { type: 'player', text },
    { type: 'npc', text: turn.text, token: turn.token.intent },
  ]
  if (turn.belief?.topic === 'bell-key' && !clues.has(active)) {
    clues.set(active, turn.belief.object)
    entries.push({ type: 'system', text: 'New clue added to your journal' })
  }
  for (const event of turn.events) {
    bag.set(event.itemId, { label: event.label, quantity: (bag.get(event.itemId)?.quantity ?? 0) + event.quantity })
    entries.push({ type: 'system', text: `Picked up: ${event.label}` })
  }
  if (turn.node === 'solved' && !solved) {
    solved = true
    entries.push({ type: 'system', text: 'Case closed: The Missing Bell Key' })
  }
  logs[active].push(...entries)
  showSuggestions()
  paintMessages(entries)
  updateCase()
  field.focus({ preventScroll: true })
}

function openModal(mode) {
  const titles = { guide: 'Talkstate SDK Guide', journal: 'Case journal', profile: 'NPC state' }
  const npc = world[active]
  const memory = npc.memory(playerId)
  const last = logs[active].findLast(item => item.token)?.token ?? '—'
  query('#modal-title').textContent = titles[mode]
  query('#modal-content').innerHTML = {
    guide: `<p>Talkstate is an npm-ready JavaScript library with TypeScript types and no runtime dependencies. The NPCs in this playground use the same public API.</p>
      <h3>Install from this repo</h3><p>Run <code>npm pack</code> here, then install the archive in your game project:</p><pre><code>npm install ./talkstate-${esc(version)}.tgz</code></pre>
      <div class="code-title"><h3>Create a character</h3><button class="button quiet" data-action="copy">${icon('copy')} Copy code</button></div><pre><code>${esc(example)}</code></pre>
      <p>Extend the classifier with your own rules, write variations in the grammar, and gate reactions on what’s happening in your game. See the repository’s README for all options.</p>`,
    journal: `<p class="modal-eyebrow">${solved ? 'CASE CLOSED' : 'ACTIVE CASE'} · ${clues.size} / ${witnesses.length} CLUES</p><h3>The Missing Bell Key</h3><p>${solved ? 'You told Mara where Nell put the key.' : 'Ask each character about the bell key. You’ll need a light to follow Nell’s clue, then you can report back to Mara.'}</p>
      <ul class="journal">${witnesses.map(({ id, name }) => `<li>${icon(clues.has(id) ? 'check' : 'info')}<div><strong>${esc(name)}</strong><p>${clues.has(id) ? esc(clues.get(id)) : 'No clue recorded yet.'}</p></div></li>`).join('')}</ul>
      <h3>${icon('bag')} Your gear</h3><p>${bag.size ? [...bag.values()].map(({ label, quantity }) => `${esc(label)} ×${quantity}`).join(', ') : 'You aren’t carrying anything yet.'}</p>`,
    profile: `<div class="inspector-name">${face(active)}<div><h3>${esc(npc.profile.name)}</h3><p>${esc(npc.profile.role)} · ${esc(scenes[active].temperament)}</p></div></div>
      <dl class="state-grid"><dt>Spawn</dt><dd>${npc.profile.spawn.x}, ${npc.profile.spawn.y}</dd><dt>Position</dt><dd>${npc.position.x}, ${npc.position.y}</dd><dt>Disposition</dt><dd>${npc.profile.disposition}</dd><dt>Turns</dt><dd>${memory.turns}</dd><dt>Last intent</dt><dd>${esc(last)}</dd><dt>Pending</dt><dd>${esc(memory.pending?.kind ?? '—')}</dd></dl>
      <h3>${icon('bag')} Inventory</h3><p>${npc.inventory.map(({ label, quantity }) => `${esc(label)} ×${quantity}`).join(', ') || 'None'}</p>
      <h3>Beliefs</h3><ul class="journal">${npc.beliefs.map(({ subject, source, certainty }) => `<li>${icon('info')}<div><strong>${esc(subject)}</strong><p>Source: ${esc(source)} · ${Math.round(certainty * 100)}% certainty</p></div></li>`).join('')}</ul>`,
  }[mode]
  modal.showModal()
}

query('#composer').addEventListener('submit', event => {
  event.preventDefault()
  send(field.value)
})
app.addEventListener('click', async event => {
  const target = event.target.closest('button')
  if (!target) return
  const { npc, say, open, action } = target.dataset
  if (npc && npc !== active) {
    field.value = ''
    showNPC(npc)
    query(`[data-npc="${npc}"]`).focus({ preventScroll: true })
    notice(`Talking to ${scenes[npc].name}`)
  }
  if (npc && matchMedia('(max-width: 830px)').matches) query('.talk').scrollIntoView({ block: 'nearest' })
  if (say) send(say)
  if (open) openModal(open)
  if (action === 'reset') {
    field.value = ''
    reset()
    notice('Scenario reset')
  }
  if (action === 'playground') {
    query('#page-title').scrollIntoView({ block: 'nearest' })
    field.focus({ preventScroll: true })
  }
  if (action === 'copy') {
    try {
      await navigator.clipboard.writeText(example)
      target.textContent = 'Copied!'
    } catch {
      target.textContent = 'Copy unavailable'
    }
  }
})
modal.addEventListener('click', event => {
  if (event.target === modal) modal.close()
})
reset()
