import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { legacyValues } from '../fixtures/legacyStorage.js'

const stateKey = 'gymquest:state:v1'
const backupKey = 'gymquest:legacy-backup:v1'
const preview = 'http://127.0.0.1:4177'
const dev = 'http://127.0.0.1:4178'
const output = resolve('docs/screenshots/milestone-03')
await mkdir(output, { recursive: true })
await mkdir(resolve('.gymquest-m03-verify'), { recursive: true })
const downloads = await mkdtemp(resolve('.gymquest-m03-verify/downloads-'))

const { webSocketDebuggerUrl } = await fetch('http://127.0.0.1:9227/json/version').then(result => result.json())
const socket = new WebSocket(webSocketDebuggerUrl)
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))
const pending = new Map()
const contexts = []
const exceptions = []
let sequence = 0
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  if (message.id) {
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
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
      const originalFetch = window.fetch
      window.fetch = (input, ...args) => typeof input === 'string' && input.includes('rapidapi.com')
        ? Promise.resolve(Response.json([{ id: 'demo-m03', name: 'synthetic press', target: 'chest', equipment: 'dumbbell' }]))
        : originalFetch(input, ...args)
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
        const button = [...document.querySelectorAll('button')].find(button => button.innerText === ${JSON.stringify(text)})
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
      const { data } = await command('Page.captureScreenshot', { format: 'png' })
      await writeFile(resolve(output, filename), Buffer.from(data, 'base64'))
    },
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
  await fresh.fill('Search exercise', 'synthetic')
  await fresh.click('Search')
  await fresh.until(includes('More Info'))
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
  const old = await tab(oldContext, preview, { ...legacy, unrelated: 'synthetic unrelated value' })
  await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: oldContext, downloadPath: downloads })
  await old.route('/history', 'Review your workout data')
  assert.equal(await old.state(), null)
  await old.shot('legacy-migration-preview.png')
  await old.click('Export recovery copy')
  await old.until(includes('Backup download started.'))
  let backup
  for (let index = 0; index < 50 && !backup; index++) {
    try { backup = JSON.parse(await readFile(resolve(downloads, 'gymquest-recovery.json'), 'utf8')) } catch { await wait(100) }
  }
  assert.equal(backup.format, 'gymquest-local-backup')
  assert.deepEqual(backup.keys, legacy)
  await old.click('Confirm migration')
  await old.until(includes('Workout History'))
  await old.until(includes('1440 kg'))
  const originalHistory = (await old.state()).completedSessions
  assert.equal((await old.state()).progression.xp, 220)
  await old.link('Achievements', 'Achievements')
  await old.until(includes('7-Day Streak'))
  await old.link('Log', 'Workout Log')
  await log(old, '10')
  await old.click('Complete Quest')
  await old.until(includes('Quest completed! +10 XP'))
  await old.reload('Workout Log')
  const combined = await old.state()
  assert.deepEqual(combined.completedSessions.slice(0, 2), originalHistory)
  assert.equal(combined.completedSessions.length, 3)
  assert.equal(combined.progression.xp, 230)
  assert.deepEqual(await old.js(`Object.fromEntries(Object.keys(${JSON.stringify(legacy)}).map(k => [k, localStorage.getItem(k)]))`), legacy)
  assert.deepEqual(await old.js(`JSON.parse(localStorage.getItem('${backupKey}')).raw`), legacy)
  console.log('PASS legacy user: preview, downloaded export, verified backup, migration, retained history and XP, new workout, refresh')

  const broken = await tab(await newContext(), preview, { [stateKey]: '{broken' })
  await broken.route('/dashboard', 'Workout data recovery')
  await broken.until(includes('Saved workout data could not be read'))
  await broken.shot('corrupted-state-recovery.png')
  assert.equal(await broken.js(`localStorage.getItem('${stateKey}')`), '{broken')
  const future = await tab(await newContext(), preview, { [stateKey]: '{"schemaVersion":9}' })
  await future.route('/dashboard', 'cannot safely read the saved data')
  await future.shot('unsupported-version-recovery.png')
  assert.deepEqual(await future.js('window.testWrites'), [])
  const unavailable = await tab(await newContext(), preview, {}, { unavailable: true })
  await unavailable.route('/dashboard', 'Browser storage is unavailable')
  const malformed = await tab(await newContext(), preview, { ...legacy, workouts: '{broken' })
  await malformed.route('/history', 'Review your workout data')
  await malformed.until(includes('invalid json'))
  assert.equal(await malformed.js('[...document.querySelectorAll("button")].find(b => b.innerText === "Confirm migration").disabled'), true)
  await malformed.shot('malformed-legacy-review.png')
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

  const strict = await tab(await newContext(), dev)
  await strict.route('/dashboard', 'No quests completed yet.')
  assert.deepEqual(await strict.js('window.testWrites'), [stateKey])
  assert.deepEqual(exceptions, [])
  console.log('PASS React StrictMode: exactly one initialisation write in Vite development mode')
} finally {
  for (const browserContextId of contexts) await send('Target.disposeBrowserContext', { browserContextId })
  socket.close()
}
