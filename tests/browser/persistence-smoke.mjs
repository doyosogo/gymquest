import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { legacyValues } from '../fixtures/legacyStorage.js'

const stateKey = 'gymquest:state:v1'
const backupKey = 'gymquest:legacy-backup:v1'
const preview = 'http://127.0.0.1:4177'
const dev = 'http://127.0.0.1:4178'
const output = resolve('docs/screenshots/milestone-05')
await mkdir(output, { recursive: true })
await mkdir(resolve('node_modules/.cache/gymquest-m05'), { recursive: true })
const downloads = await mkdtemp(resolve('node_modules/.cache/gymquest-m05/downloads-'))

const { webSocketDebuggerUrl } = await fetch('http://127.0.0.1:9227/json/version').then(result => result.json())
const socket = new WebSocket(webSocketDebuggerUrl)
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))
const pending = new Map()
const contexts = []
const exceptions = []
const externalRequests = []
let sequence = 0
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  if (message.id) {
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
  } else if (message.method === 'Network.requestWillBeSent') {
    const url = new URL(message.params.request.url)
    if (['http:', 'https:'].includes(url.protocol) && url.hostname !== '127.0.0.1') externalRequests.push(url.hostname)
  } else if (message.method === 'Runtime.exceptionThrown') {
    exceptions.push(message.params.exceptionDetails.exception?.className ?? message.params.exceptionDetails.text)
  }
}

function send(method, params = {}, sessionId) {
  const id = ++sequence
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params, sessionId }))
  })
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const includes = text => 'document.body?.innerText.includes(' + JSON.stringify(text) + ')'

async function newContext() {
  const { browserContextId } = await send('Target.createBrowserContext')
  contexts.push(browserContextId)
  return browserContextId
}

async function tab(context, origin = preview, seed = {}, options = {}) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId: context })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const command = (method, params) => send(method, params, sessionId)
  await command('Page.enable')
  await command('Runtime.enable')
  await command('Network.enable')
  await command('Network.setBlockedURLs', { urls: ['*rapidapi.com*'] })
  await command('Emulation.setDeviceMetricsOverride', { width: 1366, height: 940, deviceScaleFactor: 1, mobile: false })
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (location.origin === ${JSON.stringify(origin)}) {
      const originalSet = Storage.prototype.setItem
      const originalGet = Storage.prototype.getItem
      if (!sessionStorage.getItem('synthetic-seeded')) {
        for (const [key, raw] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(key, raw)
        sessionStorage.setItem('synthetic-seeded', '1')
      }
      window.testWrites = []
      Storage.prototype.setItem = function(key, raw) {
        if (this === localStorage) {
          window.testWrites.push(key)
          if (key === window.testFailKey) throw new DOMException('Synthetic quota failure', 'QuotaExceededError')
        }
        originalSet.call(this, key, raw)
        if (this === localStorage && key === window.testUnverifyKey) {
          window.testUnverifyKey = null
          window.testRejectRead = key
        }
      }
      Storage.prototype.getItem = function(key) {
        if (this === localStorage && key === window.testRejectRead) {
          window.testRejectRead = null
          throw new DOMException('Synthetic acknowledgement failure', 'SecurityError')
        }
        return originalGet.call(this, key)
      }
      if (${Boolean(options.unavailable)}) Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Synthetic storage restriction', 'SecurityError') },
      })
    }`,
  })

  async function evaluate(expression) {
    const reply = await command('Runtime.evaluate', { expression, returnByValue: true })
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description)
    return reply.result.value
  }

  async function until(expression) {
    for (let index = 0; index < 120; index++) {
      try { if (await evaluate(expression)) return } catch { /* wait for navigation */ }
      await wait(100)
    }
    throw new Error('Timed out: ' + expression)
  }

  return {
    js: evaluate, until, command,
    async route(path, text) {
      await command('Page.navigate', { url: origin + path })
      await until(includes(text))
    },
    async reload(text) {
      await command('Page.reload')
      await until(includes(text))
    },
    async link(text, heading) {
      await evaluate(`[...document.querySelectorAll('nav a')].find(link => link.textContent.trim() === ${JSON.stringify(text)}).click()`)
      await until(`[...document.querySelectorAll('h1')].some(heading => heading.textContent.trim() === ${JSON.stringify(heading)})`)
      await wait(400)
    },
    async click(text, twice = false) {
      await evaluate(`(() => {
        const button = [...document.querySelectorAll('button')].find(button => [button.getAttribute('aria-label'), button.innerText].includes(${JSON.stringify(text)}))
        button.focus()
        button.click()
        if (${twice}) button.click()
      })()`)
    },
    async fill(placeholder, value, index = 0) {
      await evaluate(`(() => {
        const input = document.querySelectorAll('input[placeholder^="' + ${JSON.stringify(placeholder)} + '"]')[${index}]
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)})
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })()`)
    },
    state: () => evaluate(`JSON.parse(localStorage.getItem('${stateKey}'))`),
    async shot(filename) {
      await wait(450)
      const { data } = await command('Page.captureScreenshot', { format: 'png' })
      await writeFile(resolve(output, filename), Buffer.from(data, 'base64'))
    },
  }
}

const sizes = [[1440, 900], [1280, 800], [768, 1024], [390, 844], [320, 568]]

async function resize(page, width, height) {
  await page.command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 })
  assert.equal(await page.js('innerWidth'), width)
  const [scrollWidth, clientWidth] = await page.js('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
  assert.ok(scrollWidth <= clientWidth, `Horizontal overflow at ${width} × ${height}: ${scrollWidth}`)
}

async function press(page, key, code) {
  await page.command('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, text: key === 'Enter' ? '\r' : undefined, windowsVirtualKeyCode: code })
  await page.command('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code })
}

async function checkContrast(page) {
  const pairs = [
    ['foreground', 'canvas', 4.5], ['secondary', 'surface', 4.5], ['muted', 'surface-secondary', 4.5],
    ['accent-foreground', 'accent', 4.5], ['accent-foreground', 'accent-hover', 4.5],
    ['accent-foreground', 'accent-active', 4.5], ['focus', 'surface-elevated', 3],
    ['border-strong', 'surface-elevated', 3], ['success', 'surface-secondary', 4.5],
    ['error', 'surface-secondary', 4.5], ['warning', 'surface-secondary', 4.5],
    ['info', 'surface-secondary', 4.5],
  ]
  const tokens = await page.js(`Object.fromEntries(${JSON.stringify([...new Set(pairs.flatMap(pair => pair.slice(0, 2)))])}
    .map(name => [name, getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim()]))`)
  function luminance(hex) {
    return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255)
      .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0)
  }
  for (const [foreground, background, minimum] of pairs) {
    const colours = [luminance(tokens[foreground]), luminance(tokens[background])].sort((a, b) => b - a)
    const ratio = (colours[0] + 0.05) / (colours[1] + 0.05)
    assert.ok(ratio >= minimum, `${foreground}/${background}: ${ratio.toFixed(2)} < ${minimum}`)
    console.log(`CONTRAST ${foreground}/${background}: ${ratio.toFixed(2)}:1`)
  }
}

async function log(page, weight) {
  await page.fill('Sets', '3')
  await page.fill('Reps', '8')
  await page.fill('Weight', weight)
}

try {
  const freshContext = await newContext()
  const fresh = await tab(freshContext)
  await fresh.route('/create-workout', 'Create Workout')
  assert.equal((await fresh.state()).completedSessions.length, 0)
  await fresh.fill('Workout name', 'Synthetic Strength Plan')
  await fresh.fill('Search exercise', 'rdl')
  await fresh.click('Search')
  await fresh.until('document.querySelector("h3")?.textContent === "Romanian deadlift"')
  for (const size of sizes) await resize(fresh, ...size)
  await resize(fresh, 1440, 900)
  await checkContrast(fresh)
  assert.equal(await fresh.js('document.querySelector("input[type=search]").labels[0].textContent'), 'Search exercises')
  assert.equal(await fresh.js('document.querySelector("button[type=submit]").type'), 'submit')
  await fresh.shot('routine-search-desktop.png')
  await resize(fresh, 390, 844)
  await fresh.js('[...document.querySelectorAll("button")].find(button => button.textContent === "More Info").focus()')
  await press(fresh, 'Enter', 13)
  await fresh.until('Boolean(document.querySelector("dialog[open]"))')
  await fresh.until(includes('Move your hips back'))
  assert.equal(await fresh.js('document.querySelector("dialog img, dialog video, dialog iframe")'), null)
  assert.equal(await fresh.js('document.activeElement.getAttribute("aria-label")'), 'Close')
  const visibleFocus = await fresh.js('getComputedStyle(document.activeElement).outlineStyle')
  assert.equal(visibleFocus, 'solid')
  await fresh.js('document.querySelector("input[type=search]").focus()')
  assert.equal(await fresh.js('document.activeElement.getAttribute("aria-label")'), 'Close')
  assert.equal(await fresh.js('document.getElementById(document.querySelector("dialog").getAttribute("aria-labelledby")).textContent'), 'Romanian deadlift')
  await fresh.shot('exercise-dialog-mobile.png')
  await press(fresh, 'Escape', 27)
  await fresh.until('!document.querySelector("dialog[open]")')
  assert.equal(await fresh.js('document.activeElement.textContent'), 'More Info')
  await resize(fresh, 1440, 900)
  await fresh.click('Add')
  await fresh.click('Save Workout')
  await fresh.until(includes('Workout saved.'))
  await fresh.link('Log', 'Workout Log')
  await log(fresh, '25.5')
  await fresh.click('Complete Quest', true)
  await fresh.until(includes('Quest completed! +60 XP'))
  assert.equal((await fresh.state()).completedSessions.length, 1)
  await fresh.link('History', 'Workout History')
  await fresh.until(includes('612 kg'))
  await fresh.link('Records', 'Personal Records')
  await fresh.until(includes('25.5 kg'))
  await fresh.link('Dashboard', 'Dashboard')
  await fresh.until(includes('60 / 100 XP'))
  await fresh.reload('60 / 100 XP')
  assert.deepEqual(await fresh.js('Object.keys(localStorage)'), [stateKey])
  console.log('PASS new user: routine, aggregate completion, double submission, history, records, dashboard, refresh')

  const oldContext = await newContext()
  const legacy = legacyValues()
  const legacyRoutines = JSON.parse(legacy.workouts)
  const fixtureMedia = 'https://exercisedb.p.rapidapi.com/image?rapidapi-key=synthetic-test-only'
  legacyRoutines[0].exercises[0].gifUrl = fixtureMedia
  legacy.workouts = JSON.stringify(legacyRoutines)
  const old = await tab(oldContext, preview, { ...legacy, unrelated: 'synthetic unrelated value' })
  await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: oldContext, downloadPath: downloads })
  await old.route('/history', 'Review your workout data')
  assert.equal(await old.state(), null)
  await old.click('Export recovery copy')
  await old.until(includes('Backup download started.'))
  let backup
  for (let index = 0; index < 50 && !backup; index++) {
    try { backup = JSON.parse(await readFile(resolve(downloads, 'gymquest-recovery.json'), 'utf8')) } catch { await wait(100) }
  }
  assert.equal(backup.format, 'gymquest-local-backup')
  assert.deepEqual(Object.keys(backup.keys).sort(), Object.keys(legacy).sort())
  assert.equal(JSON.stringify(backup).includes('synthetic-test-only'), false)
  assert.equal(JSON.parse(backup.keys.workouts)[0].exercises[0].instructions[0], 'Pause briefly.')
  await old.click('Confirm migration')
  await old.until(includes('Workout History'))
  await old.until(includes('1440 kg'))
  const originalHistory = (await old.state()).completedSessions
  assert.equal((await old.state()).progression.xp, 220)
  await old.link('Achievements', 'Achievements')
  await old.until(includes('7-Day Streak'))
  await old.link('Log', 'Workout Log')
  await old.click('More Info')
  await old.until(includes('Pause briefly.'))
  assert.equal(await old.js('document.querySelector("dialog img, dialog video, dialog iframe")'), null)
  await old.shot('legacy-exercise-details.png')
  await old.click('Close')
  await log(old, '10')
  await old.click('Complete Quest')
  await old.until(includes('Quest completed! +10 XP'))
  await old.link('Create', 'Create Workout')
  await old.fill('Workout name', 'New local plan')
  await old.fill('Search exercise', 'rdl')
  await old.click('Search')
  await old.until('document.querySelector("h3")?.textContent === "Romanian deadlift"')
  await old.click('Add')
  await old.click('Save Workout')
  await old.until(includes('Workout saved.'))
  await old.reload('Create Workout')
  const combined = await old.state()
  assert.deepEqual(combined.completedSessions.slice(0, 2), originalHistory)
  assert.equal(combined.completedSessions.length, 3)
  assert.equal(combined.routines.at(-1).entries[0].exercise.exerciseId, 'local:romanian-deadlift')
  assert.equal(combined.progression.xp, 230)
  assert.deepEqual(await old.js(`Object.fromEntries(Object.keys(${JSON.stringify(legacy)}).map(k => [k, localStorage.getItem(k)]))`), legacy)
  assert.deepEqual(await old.js(`JSON.parse(localStorage.getItem('${backupKey}')).raw`), legacy)
  console.log('PASS legacy user: preview, downloaded export, verified backup, migration, retained history and XP, new workout, refresh')

  const broken = await tab(await newContext(), preview, { [stateKey]: '{broken' })
  await broken.route('/dashboard', 'Workout data recovery')
  await broken.until(includes('Saved workout data could not be read'))
  assert.equal(await broken.js(`localStorage.getItem('${stateKey}')`), '{broken')
  await resize(broken, 320, 568)
  assert.ok(await broken.js('Boolean(document.querySelector("[role=alert]"))'))
  await broken.shot('recovery-small-mobile.png')
  const future = await tab(await newContext(), preview, { [stateKey]: '{"schemaVersion":9}' })
  await future.route('/dashboard', 'cannot safely read the saved data')
  assert.deepEqual(await future.js('window.testWrites'), [])
  const unavailable = await tab(await newContext(), preview, {}, { unavailable: true })
  await unavailable.route('/dashboard', 'Browser storage is unavailable')
  const malformed = await tab(await newContext(), preview, { ...legacy, workouts: '{broken' })
  await malformed.route('/history', 'Review your workout data')
  await malformed.until(includes('invalid json'))
  assert.equal(await malformed.js('[...document.querySelectorAll("button")].find(b => b.innerText === "Confirm migration").disabled'), true)
  const migrationFailure = await tab(await newContext(), preview, legacy)
  await migrationFailure.route('/history', 'Review your workout data')
  await migrationFailure.js(`window.testFailKey = '${backupKey}'`)
  await migrationFailure.click('Confirm migration')
  await migrationFailure.until(includes('could not verify a local backup'))
  assert.equal(await migrationFailure.state(), null)

  await fresh.link('Log', 'Workout Log')
  await log(fresh, '0')
  await fresh.js(`window.testFailKey = '${stateKey}'`)
  await fresh.click('Complete Quest')
  await fresh.until(includes('GymQuest could not save the change'))
  assert.equal(await fresh.js('document.querySelector("input[placeholder^=Weight]").value'), '0')
  assert.equal((await fresh.state()).completedSessions.length, 1)
  await fresh.js(`window.testFailKey = null; window.testUnverifyKey = '${stateKey}'`)
  await fresh.click('Complete Quest')
  await fresh.until(includes('GymQuest could not confirm the save'))
  await fresh.click('Complete Quest')
  await fresh.until(includes('Saved data changed'))
  await fresh.click('Complete Quest')
  await fresh.until(includes('This workout was already saved'))
  assert.equal((await fresh.state()).completedSessions.length, 2)
  assert.equal((await fresh.state()).progression.xp, 120)
  console.log('PASS recovery: corrupt, unsupported, unavailable, malformed preview, backup failure and failed/unverified workout writes')

  const second = await tab(freshContext)
  await second.route('/dashboard', '20 / 100 XP')
  assert.equal(await second.js('Boolean(navigator.locks)'), true)
  await log(fresh, '15')
  await fresh.click('Complete Quest')
  await second.until(includes('Saved data was refreshed from another tab.'))
  await second.until(includes('80 / 100 XP'))
  await second.click('Claim Reward', true)
  await second.until(includes('Weekly quest reward claimed!'))
  assert.equal((await second.state()).progression.xp, 280)
  assert.equal((await second.state()).progression.rewardClaims.length, 1)
  assert.equal((await fresh.state()).progression.xp, 280)
  await second.js(`void navigator.locks.request('gymquest:persistence', () => new Promise(resolve => {
    window.releaseTestLock = resolve
  }))`)
  await second.until('typeof window.releaseTestLock === "function"')
  await log(fresh, '16')
  await fresh.click('Complete Quest')
  await fresh.until('document.querySelector("input[placeholder^=Weight]").disabled')
  await second.js(`(() => {
    const state = JSON.parse(localStorage.getItem('${stateKey}'))
    state.progression.xp += 1
    localStorage.setItem('${stateKey}', JSON.stringify(state))
    window.releaseTestLock()
  })()`)
  await fresh.until(includes('Saved data changed'))
  assert.equal(await fresh.js('document.querySelector("input[placeholder^=Weight]").value'), '16')
  assert.equal((await fresh.state()).completedSessions.length, 3)
  assert.equal((await fresh.state()).progression.xp, 281)
  await fresh.click('Complete Quest')
  await fresh.until(includes('Quest completed! +60 XP'))
  assert.equal((await fresh.state()).completedSessions.length, 4)
  console.log('PASS two tabs: real Web Locks, storage event refresh, one weekly award, rejected stale queued write and successful retry')

  const showcase = await tab(await newContext(), dev)
  await showcase.route('/tests/fixtures/design/', 'Design system')
  for (const size of sizes) await resize(showcase, ...size)
  await resize(showcase, 390, 844)
  await showcase.shot('showcase-mobile.png')
  await resize(showcase, 1440, 900)
  await showcase.shot('showcase-desktop.png')
  const target = await showcase.js('document.querySelector("button[data-variant=primary]").getBoundingClientRect().height')
  assert.ok(target >= 48)
  assert.equal(await showcase.js('document.querySelector("[aria-busy=true]").disabled'), true)
  assert.equal(await showcase.js('document.querySelector("[aria-invalid=true]").getAttribute("aria-describedby").length > 0'), true)
  assert.deepEqual(await showcase.js('[...document.querySelectorAll("progress")].map(node => [node.value, node.max])'), [[2, 3], [65, 100]])
  await showcase.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  assert.equal(await showcase.js('getComputedStyle(document.querySelector(".gq-button")).transitionDuration'), '0s, 0s')
  assert.deepEqual(await showcase.js('window.testWrites'), [])
  console.log('PASS design: five viewports, keyboard dialog, contrast, reduced motion and no showcase writes')

  const strict = await tab(await newContext(), dev)
  await strict.route('/dashboard', 'No quests completed yet.')
  assert.deepEqual(await strict.js('window.testWrites'), [stateKey])
  assert.deepEqual(exceptions, [])
  assert.deepEqual(externalRequests, [])
  console.log('PASS zero external HTTP(S) requests across exercised routes')
  console.log('PASS React StrictMode: exactly one initialisation write in Vite development mode')
} finally {
  for (const browserContextId of contexts) await send('Target.disposeBrowserContext', { browserContextId })
  socket.close()
}
