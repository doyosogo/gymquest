import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { progressFixture } from '../fixtures/progressState.js'
import { dashboardFixture } from '../fixtures/dashboardState.js'
import { legacyValues } from '../fixtures/legacyStorage.js'

const stateKey = 'gymquest:state:v1'
const backupKey = 'gymquest:legacy-backup:v1'
const preview = 'http://127.0.0.1:4177'
const dev = 'http://127.0.0.1:4178'
const output = resolve('docs/screenshots/milestone-15')
await mkdir(output, { recursive: true })
await mkdir(resolve('node_modules/.cache/gymquest-m15'), { recursive: true })
const downloads = await mkdtemp(resolve('node_modules/.cache/gymquest-m15/downloads-'))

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
      if (${Boolean(options.clock)}) {
        const NativeDate = Date
        const [year, month, day, hour] = ${JSON.stringify(options.clock ?? [])}
        const instant = +new NativeDate(year, month, day, hour)
        window.Date = class extends NativeDate {
          constructor(...args) { super(...(args.length ? args : [instant])) }
          static now() { return instant }
        }
      }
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
    close: () => send('Target.closeTarget', { targetId }),
    async route(path, text) {
      await command('Page.navigate', { url: origin + path })
      await until(includes(text))
    },
    async reload(text) {
      await command('Page.reload')
      await until(includes(text))
    },
    async link(text, heading) {
      await evaluate(`[...document.querySelectorAll('nav a')].find(link => link.innerText.trim() === ${JSON.stringify(text)}).click()`)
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
      await command('Page.bringToFront')
      await wait(450)
      const { data } = await command('Page.captureScreenshot', { format: 'png' })
      await writeFile(resolve(output, filename), Buffer.from(data, 'base64'))
    },
  }
}

const sizes = [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [768, 1024], [390, 844], [320, 568]]

async function resize(page, width, height) {
  await page.command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 })
  await wait(200)
  assert.equal(await page.js('innerWidth'), width)
  const [scrollWidth, clientWidth] = await page.js('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
  assert.ok(scrollWidth <= clientWidth, `Horizontal overflow at ${width} × ${height}: ${scrollWidth}`)
  return { clientWidth, scrollWidth }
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

async function logSet(page, reps, weight, button = 'Log set') {
  await page.fill('Reps', reps)
  await page.fill('Weight', weight)
  await page.click(button)
}

async function startWorkout(page) {
  await page.click('Start workout')
  await page.until(includes('Active workout'))
}

async function log(page, weight, start = true) {
  if (start) {
    if (await page.js('location.pathname') !== '/workout-log') await page.link('Workouts', 'Workout Log')
    await startWorkout(page)
  }
  for (let index = 0; index < 3; index++) {
    await logSet(page, '8', weight, index ? 'Log another set' : 'Log set')
    await page.until(includes(`Set ${index + 1} logged`))
  }
}

async function finish(page, twice = false) {
  await page.click('Finish workout')
  await page.until(includes('Only logged sets count'))
  await page.click('Save workout', twice)
}

try {
  const release = await tab(await newContext())
  await release.route('/', 'Build your first routine')
  const scriptAssets = page => page.js(`performance.getEntriesByType('resource')
    .map(entry => new URL(entry.name).pathname)
    .filter(path => path.startsWith('/assets/') && path.endsWith('.js'))`)
  const emptyAssets = await scriptAssets(release)
  assert.ok(emptyAssets.length > 0)
  assert.ok(emptyAssets.every(path => !/DashboardVolumeChart|BarChart|ExerciseDiscovery|PersonalRecords/.test(path)))
  await release.command('Network.emulateNetworkConditions', {
    offline: false, latency: 750, downloadThroughput: 1250000, uploadThroughput: 1250000,
  })
  await release.js(`[...document.querySelectorAll('nav a')].find(link => link.innerText === 'Progress').click()`)
  await release.until(includes('Loading this page…'))
  await release.until(includes('Training overview'))
  await release.command('Network.emulateNetworkConditions', {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
  })
  assert.ok((await scriptAssets(release)).some(path => /PersonalRecords/.test(path)))
  await release.reload('Training overview')
  await release.js('history.back()')
  await release.until(includes('Build your first routine'))
  await release.js('history.forward()')
  await release.until(includes('Training overview'))
  console.log('ASSETS empty Dashboard', JSON.stringify(emptyAssets))
  console.log('PASS lazy production routes: loading feedback, refresh and history traversal')

  const freshContext = await newContext()
  const fresh = await tab(freshContext)
  await fresh.route('/', 'Build your first routine')
  assert.deepEqual((await fresh.state()).routines, [])
  await resize(fresh, 1440, 900)
  await resize(fresh, 390, 844)
  await fresh.js('document.querySelector(\'main a[href="/create-workout"]\').focus()')
  await press(fresh, 'Enter', 13)
  await fresh.until(includes('New routine'))
  assert.equal((await fresh.state()).completedSessions.length, 0)
  await fresh.fill('Workout name', 'Synthetic Strength Plan')
  await fresh.fill('Search exercise', 'rdl')
  await fresh.click('Search')
  await fresh.until('document.querySelector("h3")?.textContent === "Romanian deadlift"')
  for (const [width, height] of sizes) {
    console.log('PLANS', width, height, JSON.stringify(await resize(fresh, width, height)))
  }
  await resize(fresh, 1440, 900)
  await checkContrast(fresh)
  assert.equal(await fresh.js('document.querySelector("input[type=search]").labels[0].textContent'), 'Search exercises')
  assert.equal(await fresh.js('document.querySelector("button[type=submit]").type'), 'submit')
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
  await press(fresh, 'Escape', 27)
  await fresh.until('!document.querySelector("dialog[open]")')
  assert.equal(await fresh.js('document.activeElement.textContent'), 'More Info')
  await resize(fresh, 1440, 900)
  await fresh.click('Add')
  await fresh.click('Save routine')
  await fresh.until('location.pathname === "/plans" && document.body.innerText.includes("Synthetic Strength Plan")')
  await fresh.link('Dashboard', 'Ready to train.')
  const firstRoutine = (await fresh.state()).routines[0].id
  await fresh.js('document.querySelector(\'main a[href^="/workout-log?routine="]\').focus()')
  await press(fresh, 'Enter', 13)
  await fresh.until(includes('Workout Log'))
  assert.equal(await fresh.js('new URLSearchParams(location.search).get("routine")'), firstRoutine)
  await log(fresh, '25.5')
  await finish(fresh, true)
  await fresh.until(includes('Workout saved'))
  assert.equal((await fresh.state()).completedSessions.length, 1)
  await fresh.link('History', 'Workout History')
  await fresh.until(includes('612 kg'))
  await fresh.link('Progress', 'Progress')
  await fresh.until(includes('25.5 kg'))
  await fresh.link('Dashboard', 'Ready to train.')
  await fresh.until(includes('60 / 100 XP'))
  await fresh.reload('60 / 100 XP')
  await fresh.until(includes('one session with recorded volume'))
  assert.equal(await fresh.js(`document.querySelector("progress[aria-label='Progress to next level']").value`), 60)
  for (const [width, height] of sizes) {
    const measurement = await resize(fresh, width, height)
    const shell = await fresh.js(`(() => {
      const nav = document.querySelector('nav[aria-label="Main navigation"]')
      const links = [...nav.querySelectorAll('a')]
      const main = document.querySelector('main').getBoundingClientRect()
      return {
        position: getComputedStyle(nav).position,
        sidebar: document.querySelector('header').getBoundingClientRect().width,
        mainLeft: main.left,
        bar: nav.getBoundingClientRect().height,
        targetWidth: Math.min(...links.map(link => link.getBoundingClientRect().width)),
        targetHeight: Math.min(...links.map(link => link.getBoundingClientRect().height)),
        links: links.length,
        active: links.filter(link => link.hasAttribute('aria-current')).length,
      }
    })()`)
    assert.equal(shell.links, 5)
    assert.equal(shell.active, 1)
    assert.equal(shell.position, width >= 1280 ? 'static' : 'fixed')
    assert.ok(shell.targetWidth >= 44 && shell.targetHeight >= 44)
    if (width >= 1280) assert.equal(shell.sidebar, 240)
    console.log('DASHBOARD', width, height, JSON.stringify({ ...measurement, ...shell }))

  }
  await resize(fresh, 1440, 520)
  assert.equal(await fresh.js('getComputedStyle(document.querySelector("header")).position'), 'static')
  await resize(fresh, 320, 568)
  await fresh.link('Home', 'Ready to train.')
  assert.equal(await fresh.js('location.pathname'), '/')
  await fresh.js(`document.querySelector("a[href='#main-content']").focus()`)
  assert.equal(await fresh.js('getComputedStyle(document.activeElement).outlineStyle'), 'solid')
  await press(fresh, 'Enter', 13)
  assert.equal(await fresh.js('document.activeElement.id'), 'main-content')

  await fresh.js('scrollTo(0, 500)')
  await fresh.until('scrollY === 500')
  await wait(100)
  await fresh.link('Workouts', 'Workout Log')
  assert.equal(await fresh.js('scrollY'), 0)
  assert.equal(await fresh.js('document.activeElement.id'), 'main-content')
  await fresh.link('History', 'Workout History')
  assert.equal(await fresh.js(`document.querySelector("nav[aria-label='Main navigation'] [aria-current]").innerText.trim()`), 'Workouts')
  assert.equal(await fresh.js('document.querySelector("nav[aria-label=Workouts] [aria-current=page]").innerText.trim()'), 'History')
  await fresh.js('history.back()')
  await fresh.until('location.pathname === "/workout-log"')
  await fresh.js('history.back()')
  await fresh.until('location.pathname === "/" && scrollY === 500')
  await fresh.js('history.forward()')
  await fresh.until('location.pathname === "/workout-log" && scrollY === 0')

  await resize(fresh, 320, 568)
  const clearance = await fresh.js(`(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const action = [...document.querySelectorAll('button')].find(button => button.textContent.includes('Start workout'))
    return document.querySelector('nav[aria-label="Main navigation"]').getBoundingClientRect().top - action.getBoundingClientRect().bottom
  })()`)
  assert.ok(clearance >= 16, `Final action overlaps bottom navigation: ${clearance}`)
  console.log('SMALL MOBILE workout action clearance', clearance)

  const normalDownloads = resolve(downloads, 'normal')
  await mkdir(normalDownloads)
  await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: freshContext, downloadPath: normalDownloads })
  await fresh.js('scrollTo(0, 0)')
  await fresh.click('Local data')
  await fresh.until('Boolean(document.querySelector("dialog[open]"))')
  await fresh.click('Export recovery copy')
  await fresh.until(includes('Backup download started.'))
  let normalExport
  for (let index = 0; index < 50 && !normalExport; index++) {
    try { normalExport = JSON.parse(await readFile(resolve(normalDownloads, 'gymquest-recovery.json'), 'utf8')) } catch { await wait(100) }
  }
  assert.equal(normalExport.format, 'gymquest-local-backup')
  assert.deepEqual(Object.keys(normalExport.keys), [stateKey])
  await press(fresh, 'Escape', 27)
  await fresh.until('!document.querySelector("dialog[open]")')
  assert.equal(await fresh.js('document.activeElement.innerText.trim()'), 'Local data')
  await fresh.click('Local data')
  await fresh.until('Boolean(document.querySelector("dialog[open]"))')
  await fresh.js('document.querySelector("dialog a[href=\'/welcome\']").click()')
  await fresh.until('location.pathname === "/welcome" && !document.querySelector("dialog[open]")')
  await fresh.link('Quests', 'Quests')
  await fresh.link('Plans', 'Plans')
  await fresh.link('Progress', 'Progress')
  for (const [path, heading] of [
    ['/dashboard', 'Ready to train.'], ['/create-workout', 'New routine'], ['/workout-log', 'Workout Log'],
    ['/history', 'Workout History'], ['/records', 'Progress'], ['/achievements', 'Quests'],
    ['/welcome', 'Plan your training. Track your progress.'],
  ]) {
    await fresh.route(path, heading)
    await resize(fresh, 320, 568)
  }
  await resize(fresh, 1440, 900)
  console.log('PASS shell: navigation, bookmarks, history, scroll restoration, skip link, mobile clearance and normal backup')
  assert.deepEqual(await fresh.js('Object.keys(localStorage)'), [stateKey])
  console.log('PASS new user: routine, individual-set completion, double submission, history, records, dashboard, refresh')

  const oldContext = await newContext()
  const legacy = legacyValues()
  const legacyRoutines = JSON.parse(legacy.workouts)
  const fixtureMedia = 'https://exercisedb.p.rapidapi.com/image?rapidapi-key=synthetic-test-only'
  legacyRoutines[0].exercises[0].gifUrl = fixtureMedia
  legacy.workouts = JSON.stringify(legacyRoutines)
  const old = await tab(oldContext, preview, { ...legacy, unrelated: 'synthetic unrelated value' })
  await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: oldContext, downloadPath: downloads })
  await old.route('/history', 'Review your workout data')
  assert.equal(await old.js('document.querySelector("nav[aria-label=\'Main navigation\']")'), null)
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
  await old.until(includes('1,440 kg'))
  const originalHistory = (await old.state()).completedSessions
  assert.equal((await old.state()).progression.xp, 220)
  await old.link('Quests', 'Quests')
  await old.until(includes('7-Day Streak'))
  await old.link('Workouts', 'Workout Log')
  await old.js(`(() => {
    const data = JSON.parse(localStorage.getItem('${stateKey}'))
    data.routines.at(-1).name = 'SyntheticRoutine'.repeat(12)
    data.routines.at(-1).entries[0].exercise.name = 'SyntheticExercise'.repeat(12)
    localStorage.setItem('${stateKey}', JSON.stringify(data))
  })()`)
  await old.reload('SyntheticRoutine')
  console.log('LONG LABELS', JSON.stringify(await resize(old, 320, 568)))
  await resize(old, 1440, 900)
  await startWorkout(old)
  await old.click('More Info')
  await old.until(includes('Pause briefly.'))
  assert.equal(await old.js('document.querySelector("dialog img, dialog video, dialog iframe")'), null)
  await old.click('Close')
  await log(old, '10', false)
  await finish(old)
  await old.until(includes('Workout saved'))
  await old.route('/create-workout', 'New routine')
  await old.fill('Workout name', 'New local plan')
  await old.fill('Search exercise', 'rdl')
  await old.click('Search')
  await old.until('document.querySelector("h3")?.textContent === "Romanian deadlift"')
  await old.click('Add')
  await old.click('Save routine')
  await old.until('location.pathname === "/plans" && document.body.innerText.includes("New local plan")')
  await old.reload('New local plan')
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

  await fresh.link('Workouts', 'Workout Log')
  await log(fresh, '0')
  await fresh.js(`window.testFailKey = '${stateKey}'`)
  await finish(fresh)
  await fresh.until(includes('GymQuest could not save the change'))
  assert.equal(await fresh.js('location.pathname'), '/workout-log')
  assert.equal((await fresh.state()).activeSession.entries[0].observation.sets[0].load.kg, 0)
  assert.equal((await fresh.state()).completedSessions.length, 1)
  await fresh.js(`window.testFailKey = null; window.testUnverifyKey = '${stateKey}'`)
  await fresh.click('Save workout', true)
  await fresh.until(includes('Workout saved'))
  assert.equal((await fresh.state()).completedSessions.length, 2)
  assert.equal((await fresh.state()).activeSession, null)
  assert.equal((await fresh.state()).progression.xp, 120)
  console.log('PASS recovery: corrupt, unsupported, unavailable, malformed preview, backup failure and failed/uncertain workout writes')

  const second = await tab(freshContext)
  await second.route('/dashboard', '20 / 100 XP')
  assert.equal(await second.js('Boolean(navigator.locks)'), true)
  await log(fresh, '15')
  await finish(fresh)
  await second.until(includes('Saved data was refreshed from another tab.'))
  await second.until(includes('80 / 100 XP'))
  await second.js(`window.testFailKey = '${stateKey}'`)
  await second.click('Claim Reward')
  await second.until(includes('GymQuest could not save the change'))
  assert.equal((await second.state()).progression.xp, 180)
  assert.equal((await second.state()).progression.rewardClaims.length, 0)
  await second.js('window.testFailKey = null')
  await second.click('Claim Reward', true)
  await second.until(includes('Weekly quest reward claimed!'))
  assert.equal((await second.state()).progression.xp, 280)
  assert.equal((await second.state()).progression.rewardClaims.length, 1)
  assert.equal((await fresh.state()).progression.xp, 280)
  await fresh.command('Page.bringToFront')
  await fresh.until(`document.querySelector('.gq-sidebar-progress').textContent.includes('80 / 100 XP')`)
  await second.reload('Reward claimed')
  assert.equal((await second.state()).progression.rewardClaims.length, 1)
  await log(fresh, '16')
  await second.js(`void navigator.locks.request('gymquest:persistence', () => new Promise(resolve => {
    window.releaseTestLock = resolve
  }))`)
  await second.until('typeof window.releaseTestLock === "function"')
  await finish(fresh)
  await fresh.until('document.querySelector("dialog button[aria-busy=true]") !== null')
  await second.js(`(() => {
    const state = JSON.parse(localStorage.getItem('${stateKey}'))
    state.progression.xp += 1
    localStorage.setItem('${stateKey}', JSON.stringify(state))
    window.releaseTestLock()
  })()`)
  await fresh.until(includes('Saved data changed'))
  assert.equal((await fresh.state()).activeSession.entries[0].observation.sets[0].load.kg, 16)
  assert.equal((await fresh.state()).completedSessions.length, 3)
  assert.equal((await fresh.state()).progression.xp, 281)
  await finish(fresh)
  await fresh.until(includes('Workout saved'))
  assert.equal((await fresh.state()).completedSessions.length, 4)
  console.log('PASS two tabs: real Web Locks, storage event refresh, one weekly award, rejected stale queued write and successful retry')

  const fixture = dashboardFixture()
  const populated = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(fixture) })
  await populated.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await populated.route('/dashboard', 'Upper Body A')
  await populated.until('Boolean(document.querySelector(".recharts-surface"))')
  const dashboardAssets = await scriptAssets(populated)
  assert.ok(dashboardAssets.some(path => /DashboardVolumeChart/.test(path)))
  assert.ok(dashboardAssets.every(path => !/ExerciseDiscovery|PersonalRecords/.test(path)))
  console.log('ASSETS populated Dashboard', JSON.stringify(dashboardAssets))
  await resize(populated, 1440, 900)
  await populated.shot('dashboard-desktop.png')
  await resize(populated, 390, 844)
  await populated.shot('dashboard-mobile.png')
  assert.deepEqual(await populated.state(), fixture)
  for (const [width, height] of sizes) {
    await populated.command('Page.bringToFront')
    await populated.command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 })
    await populated.reload('Upper Body A')
    const measurement = await resize(populated, width, height)
    const chartWidths = `[document.querySelector('.dash-chart .recharts-wrapper').getBoundingClientRect().width,
      document.querySelector('.dash-chart').getBoundingClientRect().width]`
    // Recharts observes the new container size asynchronously.
    await populated.until(`(() => { const [plot, frame] = ${chartWidths}; return plot > 0 && Math.abs(plot - frame) <= 1 })()`)
    const widths = await populated.js(chartWidths)
    console.log('POPULATED', width, height, JSON.stringify({ ...measurement, chartWidth: widths[0] }))
  }
  await resize(populated, 390, 844)
  assert.ok(await populated.js(`document.querySelector('main a[href^="/workout-log?routine="]').getBoundingClientRect().bottom <
    document.querySelector('nav[aria-label="Main navigation"]').getBoundingClientRect().top`))
  for (const [path, heading] of [
    ['/plans', 'Plans'], ['/history', 'Workout History'], ['/records', 'Progress'],
  ]) {
    await populated.js(`document.querySelector('main a[href="' + ${JSON.stringify(path)} + '"]').click()`)
    await populated.until(includes(heading))
    assert.equal(await populated.js('location.pathname'), path)
    await populated.js('history.back()')
    await populated.until('location.pathname === "/dashboard" && Boolean(document.getElementById("routine-heading"))')
  }
  await populated.js(`(() => {
    const state = JSON.parse(localStorage.getItem('${stateKey}'))
    state.routines.at(-1).name = 'SyntheticRoutine'.repeat(12)
    state.routines.at(-1).entries[0].exercise.name = 'SyntheticExercise'.repeat(12)
    state.progression.personalRecords[0].exercise.name = 'SyntheticRecord'.repeat(12)
    state.progression.personalRecords[0].bestVolumeKg = 999999999.5
    localStorage.setItem('${stateKey}', JSON.stringify(state))
  })()`)
  await populated.reload('SyntheticRoutine')
  console.log('DASHBOARD LONG LABELS', JSON.stringify(await resize(populated, 320, 568)))

  const eligible = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(dashboardFixture({ eligible: true })) })
  await eligible.route('/dashboard', 'Goal reached')
  await resize(eligible, 1440, 900)
  console.log('PASS dashboard: onboarding, suggested routine, secondary links, chart, seven viewports, long data and reward states')

  const planningContext = await newContext()
  const planning = await tab(planningContext)
  const reduce = { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }
  await planning.command('Emulation.setEmulatedMedia', reduce)
  await planning.route('/', 'Build your first routine')
  await planning.link('Plans', 'Plans')
  await planning.until(includes('No routines yet'))
  const mainLink = (page, path) => page.js(`document.querySelector('main a[href="' + ${JSON.stringify(path)} + '"]').click()`)
  const add = async query => {
    await planning.fill('Search exercise', query)
    await planning.click('Search')
    await planning.click('Add')
  }
  const savePlan = async title => {
    await planning.click('Save routine')
    await planning.until(`location.pathname === "/plans" && ${includes(title)}`)
  }
  await mainLink(planning, '/create-workout')
  await planning.until(includes('New routine'))
  await planning.fill('Workout name', 'Upper Body A')
  await add('barbell bench press')
  await add('seated cable row')
  await add('dumbbell shoulder press')
  await planning.fill('Sets', '3')
  await planning.fill('Reps', '8')
  await planning.fill('Load', '60.5')
  await planning.fill('Load', '0', 1)
  await savePlan('Upper Body A')
  await planning.reload('Upper Body A')
  const upper = (await planning.state()).routines[0]
  assert.deepEqual(upper.entries[0].prescription, { setCount: 3, reps: 8, weightKg: 60.5 })
  assert.deepEqual(upper.entries[1].prescription, { weightKg: 0 })
  assert.equal(upper.entries[2].prescription, undefined)
  await planning.route('/', 'Upper Body A')
  await planning.route('/plans', 'Upper Body A')
  await resize(planning, 1440, 900)
  await planning.shot('plans-desktop.png')
  const editUpper = '/plans/' + encodeURIComponent(upper.id) + '/edit'
  await planning.route(editUpper, 'Edit routine')
  await planning.shot('routine-editor-desktop.png')
  assert.equal(await planning.js('document.querySelector("nav a[aria-current=page]").textContent.trim()'), 'Plans')
  const unloadBlocked = `(() => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  })()`
  assert.equal(await planning.js(unloadBlocked), false)
  await planning.fill('Workout name', 'Upper Body B')
  assert.equal(await planning.js(unloadBlocked), true)
  await planning.fill('Reps', '10')
  await planning.click('Remove Dumbbell shoulder press')
  await add('lat pulldown')
  assert.equal(await planning.js(`document.querySelector('[aria-label="Move Barbell bench press up"]').disabled`), true)
  await planning.js(`document.querySelector('[aria-label="Move Seated cable row up"]').focus()`)
  await press(planning, 'Enter', 13)
  await planning.js(`document.querySelector('main footer a[href="/plans"]').click()`)
  await planning.until(includes('Discard unsaved changes?'))
  await planning.click('Keep editing')
  assert.equal(await planning.js('document.querySelector("input[placeholder^=Workout]").value'), 'Upper Body B')
  await planning.js(`window.testFailKey = '${stateKey}'`)
  await planning.click('Save routine')
  await planning.until(includes('could not save the change'))
  assert.equal((await planning.state()).routines[0].name, 'Upper Body A')
  assert.equal(await planning.js('document.querySelector("input[placeholder^=Workout]").value'), 'Upper Body B')
  await planning.js('window.testFailKey = null')
  await savePlan('Upper Body B')
  await planning.reload('Upper Body B')
  const edited = (await planning.state()).routines[0]
  assert.equal(edited.id, upper.id)
  assert.deepEqual(edited.entries.map(entry => entry.exercise.name), ['Seated cable row', 'Barbell bench press', 'Lat pulldown'])
  assert.equal(edited.entries[1].prescription.reps, 10)
  await planning.click('Duplicate Upper Body B')
  await planning.until(includes('Upper Body B (copy)'))
  const copy = (await planning.state()).routines[1]
  assert.notEqual(copy.id, upper.id)
  assert.notEqual(copy.entries[0].id, edited.entries[0].id)
  assert.deepEqual(copy.entries.map(entry => entry.prescription), edited.entries.map(entry => entry.prescription))
  await mainLink(planning, '/plans/' + encodeURIComponent(copy.id) + '/edit')
  await planning.until(includes('Edit routine'))
  await planning.fill('Workout name', 'Independent copy')
  await savePlan('Independent copy')
  assert.deepEqual((await planning.state()).routines[0], edited)
  await mainLink(planning, '/workout-log?routine=' + encodeURIComponent(upper.id))
  await planning.until(includes('Workout Log'))
  await log(planning, '20')
  await finish(planning)
  await planning.until(includes('Workout saved'))
  const trained = await planning.state()
  await planning.link('Plans', 'Plans')
  await planning.click('Delete Upper Body B')
  await planning.until(includes('Completed workouts and personal records stay available'))
  await planning.click('Cancel')
  assert.equal((await planning.state()).routines.length, 2)
  await planning.click('Delete Upper Body B')
  await planning.click('Delete routine')
  await planning.until(includes('Routine deleted.'))
  const afterDelete = await planning.state()
  assert.deepEqual(afterDelete.completedSessions, trained.completedSessions)
  assert.deepEqual(afterDelete.progression, trained.progression)
  await planning.route('/', 'Independent copy')
  assert.ok(!(await planning.js(includes('Suggested routine · Upper Body B'))))
  await planning.route(editUpper, 'Routine unavailable')
  const copyPath = '/plans/' + encodeURIComponent(copy.id) + '/edit'
  await planning.route('/plans', 'Independent copy')
  await mainLink(planning, copyPath)
  await planning.until(includes('Edit routine'))
  await planning.fill('Workout name', 'Local draft')
  await planning.js('history.back()')
  await planning.until(includes('Discard unsaved changes?'))
  await planning.click('Discard changes')
  await planning.until('location.pathname === "/plans"')
  await mainLink(planning, copyPath)
  await planning.until(includes('Edit routine'))
  await planning.fill('Workout name', 'Keep local draft')
  const editorPeer = await tab(planningContext)
  await editorPeer.route(copyPath, 'Edit routine')
  await editorPeer.fill('Workout name', 'Peer routine')
  await editorPeer.click('Save routine')
  await editorPeer.until(includes('Peer routine'))
  await planning.until(includes('This routine changed in another tab'))
  assert.equal(await planning.js('document.querySelector("input[placeholder^=Workout]").value'), 'Keep local draft')
  assert.equal(await planning.js('[...document.querySelectorAll("button")].find(button => button.textContent === "Save routine").disabled'), true)

  const legacyRoutine = (await old.state()).routines[0]
  await old.route('/plans/' + encodeURIComponent(legacyRoutine.id) + '/edit', 'Edit routine')
  await old.until(includes(legacyRoutine.entries[0].exercise.name))
  const oldBefore = await old.state()
  await old.fill('Workout name', 'Updated imported routine')
  await old.click('Save routine')
  await old.until(includes('Updated imported routine'))
  const oldAfter = await old.state()
  assert.deepEqual(oldAfter.completedSessions, oldBefore.completedSessions)
  assert.deepEqual(oldAfter.routines[0].entries, oldBefore.routines[0].entries)
  console.log('PASS routines: prescriptions, edit, ordering, duplication, deletion, history, dirty navigation, failed save and stale edit')

  const visualFixture = dashboardFixture()
  for (const routine of visualFixture.routines) {
    for (const [index, entry] of routine.entries.entries()) {
      entry.prescription = { setCount: 3, reps: index ? 10 : 8, weightKg: [60, 45, 20][index] }
    }
  }
  const visual = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(visualFixture) })
  await visual.command('Emulation.setEmulatedMedia', reduce)
  await visual.route('/plans', 'Upper Body A')
  for (const [width, height] of sizes) {
    console.log('PLANS OVERVIEW', width, height, JSON.stringify(await resize(visual, width, height)))
  }
  await resize(visual, 1440, 900)
  await visual.click('Delete Upper Body A')
  await visual.until(includes('Delete Upper Body A?'))
  await press(visual, 'Escape', 27)
  await visual.until('!document.querySelector("dialog[open]")')
  assert.equal(await visual.js('document.activeElement.getAttribute("aria-label")'), 'Delete Upper Body A')
  const visualUpper = visualFixture.routines.at(-1)
  await mainLink(visual, '/plans/' + encodeURIComponent(visualUpper.id) + '/edit')
  await visual.until(includes('Edit routine'))
  for (const [width, height] of sizes) {
    console.log('ROUTINE EDITOR', width, height, JSON.stringify(await resize(visual, width, height)))
  }
  assert.ok(await visual.js('document.querySelector(".plan-entry-heading button").getBoundingClientRect().height >= 44'))
  await visual.js('window.scrollTo(0, document.body.scrollHeight)')
  await visual.until(`document.querySelector('footer button').getBoundingClientRect().bottom <
    document.querySelector('nav[aria-label="Main navigation"]').getBoundingClientRect().top`)
  await resize(visual, 390, 844)
  await visual.fill('Search exercise', 'leg press')
  await visual.click('Search')
  await visual.until(includes('Leg press'))
  await visual.js('document.querySelector(".plan-picker").scrollIntoView({ block: "center" })')
  await visual.js(`(() => {
    const state = JSON.parse(localStorage.getItem('${stateKey}'))
    state.routines.at(-1).name = 'SyntheticRoutine'.repeat(15)
    state.routines.at(-1).entries[0].exercise.name = 'SyntheticExercise'.repeat(15)
    localStorage.setItem('${stateKey}', JSON.stringify(state))
  })()`)
  await visual.reload('SyntheticExercise')
  console.log('EDITOR LONG LABELS', JSON.stringify(await resize(visual, 320, 568)))
  await visual.route('/plans', 'SyntheticExercise')
  console.log('PLANS LONG LABELS', JSON.stringify(await resize(visual, 320, 568)))
  console.log('PASS Plans and editor: seven viewports, accessible confirmation focus and mobile action clearance')

  const library = await tab(await newContext())
  await library.command('Emulation.setEmulatedMedia', reduce)
  await library.route('/plans', 'No routines yet')
  await mainLink(library, '/exercises')
  await library.until(includes('Exercise Library'))
  assert.equal(await library.js(`document.querySelectorAll('nav[aria-label="Main navigation"] a').length`), 5)
  await library.js('history.back()')
  await library.until('location.pathname === "/plans"')
  await library.js('history.forward()')
  await library.until('location.pathname === "/exercises"')
  await library.route('/exercises', 'Exercise Library')
  await resize(library, 1440, 900)
  await library.shot('exercise-library-desktop.png')
  const search = async (page, terms) => {
    await page.fill('Search exercise', terms)
    await page.click('Search')
  }
  const filter = (page, label, value) => page.js(`(() => {
    const select = [...document.querySelectorAll('select')].find(node => node.labels[0].textContent === ${JSON.stringify(label)})
    select.value = ${JSON.stringify(value)}
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  const visibleResults = page => page.js('document.querySelectorAll(".exercise-result").length')
  assert.equal(await visibleResults(library), 18)
  await library.click('Show more exercises')
  assert.equal(await visibleResults(library), 36)
  await library.reload('Exercise Library')
  for (const [width, height] of sizes) {
    console.log('EXERCISE LIBRARY', width, height, JSON.stringify(await resize(library, width, height)))
  }
  assert.ok(await library.js('document.querySelector("select").getBoundingClientRect().height >= 44'))
  await library.js('window.scrollTo(0, document.body.scrollHeight)')
  await library.until(`[...document.querySelectorAll('main button')].at(-1).getBoundingClientRect().bottom <
    document.querySelector('nav[aria-label="Main navigation"]').getBoundingClientRect().top`)
  await search(library, 'RDL')
  assert.equal(await library.js('document.querySelector(".exercise-result h3").textContent'), 'Romanian deadlift')
  await search(library, 'bench press')
  assert.equal(await library.js('document.querySelector(".exercise-result h3").textContent'), 'Barbell bench press')
  await library.click('Clear filters')
  await filter(library, 'Muscle group', 'hamstrings')
  await filter(library, 'Equipment', 'dumbbells')
  assert.equal(await visibleResults(library), 2)
  await library.until(includes('2 exercises'))
  await search(library, 'goblet squat')
  await library.until(includes('No exercises match'))
  await library.js('window.scrollTo(0, 0)')
  await library.click('Clear filters')
  assert.deepEqual(await library.js('[...document.querySelectorAll("select")].map(node => node.value)'), ['', ''])
  assert.equal(await visibleResults(library), 18)
  await filter(library, 'Muscle group', 'hamstrings')
  await filter(library, 'Equipment', 'dumbbells')
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await resize(library, width, height)
    await library.js('document.querySelector(".exercise-result button").focus()')
    await press(library, 'Enter', 13)
    await library.until('Boolean(document.querySelector("dialog[open]"))')
    await library.until(includes('Secondary muscles'))
    assert.equal(await library.js('document.activeElement.getAttribute("aria-label")'), 'Close')
    await press(library, 'Escape', 27)
    await library.until('!document.querySelector("dialog[open]")')
    assert.equal(await library.js('document.activeElement.textContent'), 'More Info')
  }

  const discoveryPlan = await tab(await newContext())
  await discoveryPlan.command('Emulation.setEmulatedMedia', reduce)
  await discoveryPlan.route('/create-workout', 'New routine')
  await discoveryPlan.fill('Workout name', 'Synthetic discovery plan')
  await filter(discoveryPlan, 'Muscle group', 'hamstrings')
  await filter(discoveryPlan, 'Equipment', 'dumbbells')
  await discoveryPlan.click('More Info: Dumbbell Romanian deadlift')
  await discoveryPlan.until(includes('Send your hips back'))
  await discoveryPlan.click('Close')
  assert.equal(await discoveryPlan.js('document.querySelector("input[placeholder^=Workout]").value'), 'Synthetic discovery plan')
  await discoveryPlan.click('Add Dumbbell Romanian deadlift')
  await discoveryPlan.click('Add Dumbbell Romanian deadlift')
  await discoveryPlan.fill('Sets', '3')
  await discoveryPlan.fill('Reps', '8')
  await discoveryPlan.fill('Load', '32.5')
  await discoveryPlan.click('Clear filters')
  await filter(discoveryPlan, 'Muscle group', 'full body')
  await filter(discoveryPlan, 'Equipment', 'kettlebell')
  await search(discoveryPlan, 'kb swing')
  await discoveryPlan.click('Add Kettlebell swing')
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await resize(discoveryPlan, width, height)
    if (width < 768) await discoveryPlan.js('document.querySelector(".plan-picker").scrollIntoView({ block: "start" })')
  }
  await discoveryPlan.click('Save routine')
  await discoveryPlan.until('location.pathname === "/plans"')
  await discoveryPlan.reload('Synthetic discovery plan')
  const [discovered] = (await discoveryPlan.state()).routines
  const entries = discovered.entries
  assert.deepEqual(entries.map(entry => entry.exercise.exerciseId), [
    'local:dumbbell-romanian-deadlift', 'local:dumbbell-romanian-deadlift', 'local:kettlebell-swing',
  ])
  assert.notEqual(entries[0].id, entries[1].id)
  assert.deepEqual(entries[0].prescription, { setCount: 3, reps: 8, weightKg: 32.5 })
  assert.equal(entries[1].prescription, undefined)
  await discoveryPlan.until(`Boolean(document.querySelector('main a[aria-label="Edit Synthetic discovery plan"]'))`)
  await discoveryPlan.js(`document.querySelector('main a[aria-label="Edit Synthetic discovery plan"]').click()`)
  await discoveryPlan.until(includes('Edit routine'))
  assert.equal(await discoveryPlan.js('document.querySelector("input[placeholder=Sets]").value'), '3')
  assert.deepEqual((await discoveryPlan.state()).routines[0].entries, entries)
  await discoveryPlan.fill('Reps', '10', 1)
  await discoveryPlan.click('Save routine')
  await discoveryPlan.until('location.pathname === "/plans"')
  const updated = (await discoveryPlan.state()).routines[0]
  assert.equal(updated.id, discovered.id)
  assert.deepEqual(updated.entries.map(entry => entry.id), entries.map(entry => entry.id))
  assert.deepEqual(updated.entries[0].prescription, entries[0].prescription)
  assert.deepEqual(updated.entries[1].prescription, { reps: 10 })
  console.log('PASS Exercise Library: browsing, aliases, joined filters, reset, empty results, keyboard details, picker and persisted instance identities')

  const workoutFixture = dashboardFixture()
  const upperPlan = workoutFixture.routines.find(routine => routine.id === 'upper')
  upperPlan.entries.forEach((entry, index) => {
    entry.prescription = { setCount: 3, reps: index === 0 ? 8 : 10, weightKg: [60, 45, 20][index] }
  })
  const workoutContext = await newContext()
  let workout = await tab(workoutContext, preview, { [stateKey]: JSON.stringify(workoutFixture) })
  await workout.command('Emulation.setEmulatedMedia', reduce)
  await workout.route('/workout-log?routine=upper', 'Choose a routine')
  assert.equal((await workout.state()).activeSession, null)
  await startWorkout(workout)
  assert.equal(await workout.js('document.querySelector("input[placeholder=Reps]").value'), '8')
  assert.equal(await workout.js('document.querySelector("input[placeholder^=Weight]").value'), '60')
  assert.deepEqual((await workout.state()).activeSession.entries[0].observation.sets, [])
  const attempt = (await workout.state()).activeSession.id
  for (const [width, height] of sizes) {
    console.log('ACTIVE WORKOUT', width, height, JSON.stringify(await resize(workout, width, height)))
    if (width < 768) {
      const firstView = await workout.js(`(() => {
        const bar = document.querySelector('.workout-log-action').getBoundingClientRect()
        const field = document.querySelector('main input[placeholder=Reps]').getBoundingClientRect()
        return { fieldBottom: field.bottom, actionTop: bar.top, actionBottom: bar.bottom, viewport: innerHeight }
      })()`)
      assert.ok(firstView.fieldBottom <= firstView.actionTop && firstView.actionBottom <= firstView.viewport)
      assert.equal(await workout.js(`document.querySelector('.gq-shell-header').checkVisibility()`), false)
      console.log('FOCUSED FIRST VIEW', width, JSON.stringify(firstView))
    }
  }
  for (const [width, height, name] of [
    [1440, 900, 'desktop'], [390, 844, 'mobile'], [320, 568, 'small-mobile'],
  ]) {
    await resize(workout, width, height)
    await workout.shot(`active-workout-${name}.png`)
  }
  assert.ok(await workout.js('document.querySelector("input[placeholder=Reps]").getBoundingClientRect().height >= 44'))
  assert.equal(await workout.js(`document.querySelector('input[placeholder="Reps"]').labels[0].textContent`), 'Reps')
  await resize(workout, 320, 380)
  await workout.js(`document.querySelector('input[placeholder="Reps"]').scrollIntoView({ block: 'center' })`)
  const short = await workout.js(`[
    document.querySelector('input[placeholder="Reps"]').getBoundingClientRect().bottom,
    document.querySelector('.workout-log-action').getBoundingClientRect().top,
  ]`)
  assert.ok(short[0] <= short[1])
  console.log('SHORT WORKOUT INPUT CLEARANCE', short[1] - short[0])
  await resize(workout, 320, 568)
  await workout.js('window.scrollTo(0, document.body.scrollHeight)')
  await workout.until(`document.querySelector('footer button').getBoundingClientRect().bottom <
    document.querySelector('.workout-log-action').getBoundingClientRect().top`)
  await workout.click('Edit targets')
  await workout.fill('Reps', '9', 1)
  await workout.click('Save targets')
  await workout.until(includes('9 target reps'))
  assert.equal((await workout.state()).activeSession.entries[0].prescription.reps, 8)
  await workout.js(`window.testFailKey = '${stateKey}'`)
  await logSet(workout, '9', '62.5')
  await workout.until(includes('GymQuest could not save the change'))
  assert.equal(await workout.js('document.querySelector("input[placeholder^=Weight]").value'), '62.5')
  assert.equal((await workout.state()).activeSession.entries[0].observation.sets.length, 0)
  assert.equal((await workout.state()).activeSession.rest, undefined)
  await workout.js('window.testFailKey = null')
  await workout.click('Log set')
  await workout.until(includes('Set 1 logged'))
  const status = name => `document.querySelector('.workout-rest')?.dataset.restStatus === ${JSON.stringify(name)}`
  await workout.until(status('running'))
  assert.equal((await workout.state()).activeSession.rest.durationSeconds, 90)
  await resize(workout, 390, 844)
  await workout.js(`window.testFailKey = '${stateKey}'`)
  await workout.js('document.querySelector(".workout-rest").scrollIntoView({ block: "center" })')
  await workout.shot('rest-timer-mobile.png')
  const running = (await workout.state()).activeSession.rest
  await workout.click('Pause rest')
  await workout.until(includes('GymQuest could not save the change'))
  assert.deepEqual((await workout.state()).activeSession.rest, running)
  await workout.js('window.testFailKey = null')
  await workout.click('Pause rest')
  await workout.until(status('paused'))
  const paused = (await workout.state()).activeSession.rest.countdown.spanMs
  await workout.click('Add 15 seconds')
  await workout.until(`JSON.parse(localStorage.getItem('${stateKey}')).activeSession.rest.countdown.spanMs === ${paused + 15000}`)
  assert.equal((await workout.state()).activeSession.rest.countdown.spanMs, paused + 15000)
  await workout.click('Subtract 15 seconds')
  await workout.until(`JSON.parse(localStorage.getItem('${stateKey}')).activeSession.rest.countdown.spanMs === ${paused}`)
  assert.equal((await workout.state()).activeSession.rest.countdown.spanMs, paused)
  await workout.click('Resume rest')
  await workout.until(status('running'))
  await workout.click('Skip rest')
  await workout.until(status('idle'))
  await workout.click('Rest settings')
  await workout.until(includes('Rest duration (seconds)'))
  await workout.click('30 s')
  assert.equal(await workout.js(`document.querySelector('dialog [aria-pressed="true"]').textContent`), '30 s')
  const duration = value => workout.js(`(() => {
    const field = document.querySelector('dialog input[type=number]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(value)})
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await duration('1')
  await workout.click('Save rest settings')
  await workout.until('!document.querySelector("dialog[open]")')
  await workout.click('Start rest')
  await workout.until(status('complete'))
  assert.equal(await workout.js(`document.querySelector('.workout-rest [role=status]').textContent`), 'Rest complete')
  await workout.click('Reset rest')
  await workout.until(status('paused'))
  await workout.click('Rest settings')
  await duration('90')
  await workout.js(`document.querySelector('dialog input[type=checkbox]').click()`)
  await workout.click('Save rest settings')
  await workout.until('!document.querySelector("dialog[open]")')
  const pausedTimer = (await workout.state()).activeSession.rest.countdown
  assert.equal((await workout.state()).activeSession.rest.autoStart, false)
  await logSet(workout, '7', '60', 'Log another set')
  await workout.until(includes('Set 2 logged'))
  assert.deepEqual((await workout.state()).activeSession.rest.countdown, pausedTimer)
  await workout.click('Edit set 1')
  await workout.fill('Reps', '8')
  await workout.click('Save set')
  await workout.until(includes('8 reps · 62.5 kg'))
  await logSet(workout, '6', '0', 'Log another set')
  await workout.until(includes('Set 3 logged'))
  await workout.js('window.scrollTo(0, 0)')
  assert.ok(await workout.js(`document.querySelector('input[placeholder="Reps"]').getBoundingClientRect().bottom <
    document.querySelector('.workout-log-action').getBoundingClientRect().top`))
  await workout.click('Remove set 3')
  await workout.until(includes('Remove set 3?'))
  await workout.click('Remove logged set')
  await workout.until('!document.querySelector("dialog[open]")')
  assert.equal((await workout.state()).activeSession.entries[0].observation.sets.length, 2)
  assert.deepEqual((await workout.state()).activeSession.rest.countdown, pausedTimer)
  await resize(workout, 390, 844)
  await workout.js('window.scrollTo(0, 0)')
  await workout.js(`[...document.querySelectorAll('button')].find(node => node.textContent === 'Next exercise').focus()`)
  await press(workout, 'Enter', 13)
  await workout.until(includes('Exercise 2 of 3'))
  await logSet(workout, '10', '45')
  await workout.until(includes('Set 1 logged'))
  await workout.click('Skip rest')
  await workout.until(status('idle'))
  await workout.click('Start rest')
  await workout.until(status('running'))
  const logged = (await workout.state()).activeSession
  await workout.reload('Exercise 2 of 3')
  assert.deepEqual((await workout.state()).activeSession, logged)
  await workout.until(status('running'))
  const clock = () => workout.js(`document.querySelector('.workout-clock').textContent`)
  await workout.js(`(() => {
    window.realNow = Date.now
    Date.now = () => window.realNow() + 30000
    document.dispatchEvent(new Event('visibilitychange'))
  })()`)
  await workout.until(`document.querySelector('.workout-clock').textContent.startsWith('0:')`)
  const shown = await clock()
  assert.ok(Number(shown.split(':')[1]) <= 60)
  assert.deepEqual((await workout.state()).activeSession, logged)
  await workout.js(`Date.now = window.realNow; document.dispatchEvent(new Event('visibilitychange'))`)
  await workout.route('/history', 'Workout History')
  assert.deepEqual((await workout.state()).activeSession, logged)
  await workout.route('/records', 'Training overview')
  assert.deepEqual((await workout.state()).activeSession, logged)
  assert.deepEqual(await workout.js('window.testWrites'), [])
  await workout.route('/workout-log', 'Exercise 2 of 3')
  assert.deepEqual((await workout.state()).activeSession, logged)
  await workout.js(`[...document.querySelectorAll('main a')].find(link => link.textContent.trim() === 'Leave workout').click()`)
  await workout.until(includes('Ready to train.'))
  await workout.until(includes('Resume workout'))
  assert.equal(await workout.js(`document.querySelector('.gq-shell-header').checkVisibility()`), true)
  await mainLink(workout, '/workout-log')
  await workout.until(includes('Exercise 2 of 3'))
  await workout.close()
  workout = await tab(workoutContext)
  await workout.command('Emulation.setEmulatedMedia', reduce)
  await workout.route('/workout-log', 'Exercise 2 of 3')
  assert.deepEqual((await workout.state()).activeSession, logged)

  const peer = await tab(workoutContext)
  await peer.route('/workout-log?routine=lower', 'Active workout')
  await peer.until(includes('Finish or discard it before starting another'))
  assert.equal((await peer.state()).activeSession.id, attempt)
  await workout.click('Rest settings')
  await peer.click('Pause rest')
  await peer.until(status('paused'))
  await workout.until(status('paused'))
  await workout.click('Save rest settings')
  await workout.until(includes('The rest timer changed in another tab'))
  await workout.click('Close')
  await workout.click('Edit set 1')
  await workout.fill('Reps', '11')
  await peer.click('Edit set 1')
  await peer.fill('Reps', '12')
  await peer.click('Save set')
  await peer.until(includes('12 reps · 45 kg'))
  await workout.until(includes('12 reps · 45 kg'))
  await workout.click('Save set')
  await workout.until(includes('This set or target changed elsewhere'))
  assert.equal(await workout.js('document.querySelector("input[placeholder=Reps]").value'), '11')
  await workout.click('Cancel edit')
  await workout.click('Finish workout')
  await workout.until(includes('Finish partial workout?'))
  await workout.click('Save workout', true)
  await workout.until(includes('Workout saved'))
  const finished = await workout.state()
  const session = finished.completedSessions.at(-1)
  assert.equal(session.id, attempt)
  assert.equal(session.volumeKg, 1460)
  assert.equal(session.xpEarned, 20)
  assert.equal(finished.activeSession, null)
  assert.equal(session.rest, undefined)
  assert.deepEqual(finished.completedSessions.slice(0, -1), workoutFixture.completedSessions)
  assert.equal(finished.progression.xp, workoutFixture.progression.xp + 20)
  await workout.until(includes('Partial workout'))
  assert.equal(await workout.js(`document.querySelectorAll('.review-sets tbody tr').length`), 3)
  await resize(workout, 1440, 900)
  await workout.reload('Workout saved')
  assert.deepEqual(await workout.state(), finished)
  assert.equal((await workout.state()).completedSessions.filter(item => item.id === attempt).length, 1)

  await workout.route('/workout-log?routine=upper', 'Choose a routine')
  await startWorkout(workout)
  await logSet(workout, '9007199254740991', '123456789012345.678')
  await workout.until(includes('Set 1 logged'))
  console.log('ACTIVE WORKOUT LARGE VALUE', JSON.stringify(await resize(workout, 320, 568)))
  await resize(workout, 1440, 900)
  await workout.click('Edit set 1')
  await workout.fill('Reps', '8')
  await workout.fill('Weight', '60')
  await workout.click('Save set')
  await workout.until(includes('8 reps · 60 kg'))
  await workout.click('Discard workout')
  await workout.until(includes('Discard this workout?'))
  await press(workout, 'Escape', 27)
  await workout.until('!document.querySelector("dialog[open]")')
  assert.equal(await workout.js('document.activeElement.textContent'), 'Discard workout')
  assert.equal((await workout.state()).activeSession.entries[0].observation.sets.length, 1)
  await workout.click('Discard workout')
  await workout.click('Discard session')
  await workout.until(includes('Workout discarded'))
  assert.deepEqual(await workout.state(), finished)
  console.log('PASS focused workout and rest timer: sticky controls, set edits, navigation, recovery, timer transitions, failures, conflicts and cleanup')

  const reviewFixture = dashboardFixture()
  const reviewPlan = reviewFixture.routines.find(routine => routine.id === 'upper')
  reviewPlan.entries.forEach((entry, index) => {
    entry.prescription = { setCount: index === 0 ? 2 : 1, reps: 8, weightKg: [60, 45, 20][index] }
  })
  const reviewContext = await newContext()
  const review = await tab(reviewContext, preview, { [stateKey]: JSON.stringify(reviewFixture) })
  await review.command('Emulation.setEmulatedMedia', reduce)
  await review.route('/workout-log?routine=upper', 'Choose a routine')
  await startWorkout(review)
  await logSet(review, '8', '62.5')
  await review.until(includes('Set 1 logged'))
  await logSet(review, '7', '60', 'Log another set')
  await review.until(includes('Set 2 logged'))
  await review.click('Next exercise')
  await review.until(includes('Exercise 2 of 3'))
  await logSet(review, '10', '45')
  await review.until(includes('Set 1 logged'))
  await review.click('Next exercise')
  await review.until(includes('Exercise 3 of 3'))
  await logSet(review, '8', '20')
  await review.until(includes('Set 1 logged'))
  await finish(review, true)
  await review.until(includes('New personal records'))
  await review.until(includes('1,530 kg'))
  await review.until(includes('+80 XP'))
  assert.equal(await review.js('document.querySelectorAll(".review-sets tbody tr").length'), 4)
  const full = await review.state()
  const completed = full.completedSessions.at(-1)
  const detailPath = '/history/' + encodeURIComponent(completed.id)
  assert.equal(await review.js('location.pathname'), detailPath + '/complete')
  assert.equal(completed.xpEarned, 80)
  assert.equal(completed.volumeKg, 1530)
  assert.deepEqual(full.completedSessions.slice(0, -1), reviewFixture.completedSessions)
  assert.equal(full.progression.xp, reviewFixture.progression.xp + 80)
  assert.equal(await review.js('document.querySelector(".review-records li").innerText.includes("Max load 62.5 kg")'), true)
  for (const [width, height] of sizes) {
    console.log('COMPLETION', width, height, JSON.stringify(await resize(review, width, height)))
    if (width < 768) {
      const frame = await review.js(`[
        document.querySelector('.review-metrics').getBoundingClientRect().bottom,
        document.querySelector('nav[aria-label="Main navigation"]').getBoundingClientRect().top,
      ]`)
      assert.ok(frame[0] <= frame[1])
      console.log('COMPLETION METRIC CLEARANCE', width, frame[1] - frame[0])
    }
  }
  await resize(review, 1440, 900)
  await review.shot('workout-complete-desktop.png')
  await review.reload('Workout saved')
  await review.until(includes('+80 XP'))
  assert.deepEqual(await review.state(), full)
  assert.deepEqual(await review.js('window.testWrites'), [])
  const directReview = await tab(reviewContext)
  await directReview.route(detailPath + '/complete', 'Workout saved')
  assert.equal(await directReview.js('Boolean(document.querySelector(".review-records"))'), false)
  assert.deepEqual(await directReview.state(), full)
  await mainLink(review, detailPath)
  await review.until(includes('Workout details'))
  for (const [width, height] of sizes) {
    console.log('WORKOUT DETAIL', width, height, JSON.stringify(await resize(review, width, height)))
  }
  await review.link('History', 'Workout History')
  assert.equal(await review.js('document.querySelector(".review-history a").getAttribute("href")'), detailPath)
  for (const [width, height] of sizes) {
    console.log('TRAINING HISTORY', width, height, JSON.stringify(await resize(review, width, height)))
  }
  const period = value => review.js(`(() => {
    const select = document.querySelector('#workout-period')
    select.value = ${JSON.stringify(value)}
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await resize(review, 1440, 900)
  await review.js(`document.querySelector('input[placeholder="Workout name"]').focus()`)
  await review.shot('history-desktop.png')
  await review.fill('Workout name', 'lower')
  await review.until(includes('3 matching workouts'))
  assert.equal(await review.js('document.activeElement.placeholder'), 'Workout name')
  await period('week')
  await review.until(includes('1 matching workout'))
  await review.fill('Workout name', 'unmatched query')
  await review.until(includes('No workouts match your search'))
  await review.click('Clear filters')
  await review.until(includes('7 matching workouts'))
  await mainLink(review, detailPath)
  await review.until(includes('Workout details'))
  await review.js('history.back()')
  await review.until(includes('Workout History'))
  await review.js('history.forward()')
  await review.until(includes('Workout details'))
  assert.deepEqual(await review.js('window.testWrites'), [])
  await review.route('/history/not-a-real-session', 'Workout unavailable')
  assert.deepEqual(await review.state(), full)
  assert.deepEqual(await review.js('window.testWrites'), [])

  const emptyHistory = await tab(await newContext())
  await emptyHistory.command('Emulation.setEmulatedMedia', reduce)
  await emptyHistory.route('/history', 'No completed workouts yet')
  await resize(emptyHistory, 390, 844)

  await old.command('Emulation.setEmulatedMedia', reduce)
  const aggregateSession = originalHistory.find(item => item.entries.length > 0)
  const aggregateBefore = await old.state()
  await old.route('/history/' + encodeURIComponent(aggregateSession.id), 'Aggregate workout')
  await old.until(includes('3 sets × 8 reps × 60 kg'))
  assert.equal(await old.js('document.querySelectorAll(".review-sets").length'), 0)
  assert.deepEqual(await old.state(), aggregateBefore)
  await resize(old, 1440, 900)

  const uncommon = structuredClone(full)
  uncommon.completedSessions.push({
    id: 'legacy:large-review', source: 'legacy', completedAt: '2026-01-01T12:00:00.000Z',
    routineName: 'SyntheticLongWorkoutName'.repeat(10), exercisesCompleted: 1, volumeKg: 2e15,
    entries: [{ id: 'legacy:long-entry', exercise: { name: 'SyntheticLongExerciseName'.repeat(10) },
      observation: { kind: 'legacy-aggregate', setCount: 2, reps: 10, weightKg: 1e14 } }],
  })
  uncommon.completedSessions = [uncommon.completedSessions.at(-1)]
  const limited = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(uncommon) })
  await limited.route('/history?period=week', 'No workouts fall in the selected period')
  await limited.route('/history/legacy%3Alarge-review', 'SyntheticLongExerciseName')
  assert.ok(!(await limited.js(includes('XP earned'))))
  console.log('LONG WORKOUT REVIEW', JSON.stringify(await resize(limited, 320, 568)))
  console.log('PASS review and history: verified summaries, actual counts, transient PRs, refresh, filters, details, aggregate data and missing sessions')

  const analyticsFixture = progressFixture()
  const analytics = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(analyticsFixture) })
  await analytics.command('Emulation.setEmulatedMedia', reduce)
  await analytics.route('/records', 'Training overview')
  const setPeriod = (page, days) => filter(page, 'Training period', String(days))
  const stats = page => page.js(`[...document.querySelectorAll('dl[aria-label="Period statistics"] dd')].map(node => node.textContent)`)
  const formats = [10, 7, 23825, 9].map(value => new Intl.NumberFormat().format(value))
  formats[2] += ' kg'
  assert.deepEqual(await stats(analytics), formats)
  await analytics.until(includes('Volume unavailable for 1 workout.'))
  for (const [width, height] of sizes) {
    await analytics.command('Page.bringToFront')
    await resize(analytics, width, height)
    await analytics.reload('Training overview')
    const measure = await resize(analytics, width, height)
    await analytics.until(`(() => {
      const plots = [...document.querySelectorAll('.progress-plot')]
      return plots.length >= 2 && plots.every(plot => {
        const plotWidth = plot.getBoundingClientRect().width
        const svgWidth = plot.querySelector('svg')?.getBoundingClientRect().width
        return svgWidth > 0 && Math.abs(svgWidth - plotWidth) <= 2
      })
    })()`)
    const plotWidths = await analytics.js(`[...document.querySelectorAll('.progress-plot svg')].map(svg => Math.round(svg.getBoundingClientRect().width))`)
    console.log('PROGRESS', width, height, JSON.stringify({ ...measure, plotWidths }))
    if (width === 1440 || width === 390) await analytics.shot(width === 1440 ? 'progress-desktop.png' : 'progress-mobile.png')
  }
  const firstView = await analytics.js(`[
    document.querySelector('dl[aria-label="Period statistics"]').getBoundingClientRect().bottom,
    document.querySelector('.gq-primary-nav').getBoundingClientRect().top,
  ]`)
  assert.ok(firstView[0] <= firstView[1])
  console.log('PROGRESS FIRST VIEW', firstView[1] - firstView[0])
  await analytics.click('Exercise insights')
  await analytics.until(`document.activeElement.id === 'exercise-performance' && scrollY > 0`)
  assert.ok(await analytics.js('document.getElementById("progress-period").getBoundingClientRect().height >= 44'))
  assert.ok(await analytics.js('document.getElementById("progress-exercise").getBoundingClientRect().height >= 44'))
  await analytics.js('document.getElementById("progress-period").focus()')
  assert.equal(await analytics.js('document.activeElement.labels[0].textContent'), 'Training period')
  await setPeriod(analytics, 7)
  await analytics.until(includes('9,825 kg'))
  assert.deepEqual(await stats(analytics), ['5', '3', '9,825 kg', '6'])
  await resize(analytics, 1440, 900)
  await setPeriod(analytics, 90)
  await analytics.until(includes('25,145 kg'))
  await setPeriod(analytics, 0)
  await analytics.until(includes('Up to 13 weeks'))
  await analytics.fill('Exercise name', 'bench')
  const options = await analytics.js(`[...document.querySelectorAll('#progress-exercise option')].map(node => [node.textContent, node.value])`)
  assert.equal(options.length, 2)
  await filter(analytics, 'Recorded exercise', 'identified:local:barbell-bench-press')
  assert.deepEqual(await analytics.js(`[...document.querySelectorAll('dl[aria-label="Exercise statistics"] dd')].map(node => node.textContent)`),
    ['6', '65 kg', '65 kg', '870 kg'])
  await analytics.js('document.getElementById("exercise-performance").scrollIntoView()')
  await resize(analytics, 390, 844)
  await analytics.js('document.getElementById("exercise-performance").scrollIntoView()')
  await filter(analytics, 'Recorded exercise', options[1][1])
  await analytics.until(includes('Unresolved historical entry'))
  await analytics.until(includes('1,320 kg'))
  await analytics.fill('Exercise name', 'shoulder')
  assert.equal(await analytics.js('document.querySelector("#progress-exercise option").value'), 'identified:local:dumbbell-shoulder-press')
  await analytics.fill('Exercise name', 'nonexistent exercise')
  await analytics.until(includes('No exercises match your search'))
  await analytics.fill('Record exercise name', 'bench press')
  await analytics.until(includes('2 matching records'))
  const records = await analytics.js(`[...document.querySelectorAll('.progress-records li dl')].map(node => [...node.querySelectorAll('dd')].map(value => value.textContent))`)
  assert.deepEqual(records, [['65 kg', '1,440 kg'], ['55 kg', '1,320 kg']])
  await setPeriod(analytics, 7)
  assert.deepEqual(await analytics.js(`[...document.querySelectorAll('.progress-records li dd')].map(node => node.textContent)`), records.flat())
  await resize(analytics, 1440, 900)
  await analytics.js('document.getElementById("personal-records").scrollIntoView()')
  await resize(analytics, 320, 568)
  await analytics.js('scrollTo(0, document.body.scrollHeight)')
  const progressClearance = await analytics.js(`document.querySelector('.gq-primary-nav').getBoundingClientRect().top -
    [...document.querySelectorAll('.progress-records li')].at(-1).getBoundingClientRect().bottom`)
  assert.ok(progressClearance >= 16)
  console.log('PROGRESS NAV CLEARANCE', progressClearance)
  await analytics.js(`document.querySelector('.progress-record-action').click()`)
  await analytics.until(`document.getElementById('progress-exercise').value === 'identified:local:barbell-bench-press' && document.activeElement.id === 'exercise-performance'`)
  assert.deepEqual(await analytics.state(), analyticsFixture)
  assert.deepEqual(await analytics.js('window.testWrites'), [])

  const emptyProgress = await tab(await newContext())
  await emptyProgress.command('Emulation.setEmulatedMedia', reduce)
  await emptyProgress.route('/records', 'No completed training yet')
  await resize(emptyProgress, 390, 844)
  const legacyOnly = { ...analyticsFixture, completedSessions: analyticsFixture.completedSessions.filter(session => session.source === 'legacy') }
  legacyOnly.completedSessions[1].completedAt = legacyOnly.completedSessions[0].completedAt
  const legacyProgress = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(legacyOnly) })
  await legacyProgress.command('Emulation.setEmulatedMedia', reduce)
  await legacyProgress.route('/records', 'No workouts in this period')
  await legacyProgress.until(includes('No observations for this exercise in the selected period'))
  await setPeriod(legacyProgress, 0)
  await legacyProgress.until(includes('1,320 kg'))
  assert.deepEqual(await stats(legacyProgress), ['2', '1', '1,320 kg', 'Unavailable'])
  await resize(legacyProgress, 1440, 900)
  assert.deepEqual(await legacyProgress.js('window.testWrites'), [])

  const longProgress = structuredClone(legacyOnly)
  longProgress.completedSessions[0].entries[0].exercise.name = 'SyntheticLongExercise'.repeat(12)
  const [legacyLift] = longProgress.completedSessions[0].entries
  legacyLift.observation.weightKg = 1e14
  longProgress.completedSessions[0].volumeKg = 3 * 8 * 1e14
  const longAnalytics = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(longProgress) })
  await longAnalytics.route('/records', 'Training overview')
  await setPeriod(longAnalytics, 0)
  await longAnalytics.until(includes('2.4E15 kg'))
  console.log('LONG PROGRESS', JSON.stringify(await resize(longAnalytics, 320, 568)))
  console.log('PASS Progress: local periods, complete and limited volume, exercise identities, all-time records and read-only behaviour')

  const questContext = await newContext()
  const questState = dashboardFixture()
  const quests = await tab(questContext, preview, { [stateKey]: JSON.stringify(questState) })
  await quests.command('Emulation.setEmulatedMedia', reduce)
  await quests.route('/achievements', '1 workout to go')
  await resize(quests, 1440, 900)
  await quests.shot('quests-desktop.png')
  for (const [width, height] of sizes) {
    const bounds = await resize(quests, width, height)
    const panelWidth = await quests.js('Math.round(document.querySelector(".quests").getBoundingClientRect().width)')
    console.log('QUESTS', width, height, JSON.stringify({ ...bounds, panelWidth }))
  }
  await quests.js('scrollTo(0, document.body.scrollHeight)')
  const questClearance = await quests.js(`document.querySelector('.gq-primary-nav').getBoundingClientRect().top -
    [...document.querySelectorAll('.quest-achievement')].at(-1).getBoundingClientRect().bottom`)
  assert.ok(questClearance >= 16)
  console.log('QUESTS NAV CLEARANCE', questClearance)
  assert.deepEqual(await quests.js('window.testWrites'), [])
  assert.deepEqual(await quests.state(), questState)
  await quests.js('document.getElementById("achievement-title").scrollIntoView()')
  await resize(quests, 390, 844)
  await resize(quests, 1440, 900)
  await quests.js('document.getElementById("achievement-title").scrollIntoView()')
  const levelText = await quests.js('document.querySelector(".quest-level strong").textContent')
  assert.equal(await quests.js('document.querySelector(".gq-sidebar-progress .gq-label").textContent'), levelText)
  const newcomer = await tab(await newContext())
  await newcomer.route('/achievements', '0 / 5 unlocked')
  await resize(newcomer, 390, 844)

  await quests.route('/workout-log?routine=upper', 'Upper Body A')
  await startWorkout(quests)
  await logSet(quests, '8', '60')
  await quests.until(includes('Set 1 logged'))
  const activeWithTimer = (await quests.state()).activeSession
  assert.ok(activeWithTimer.rest)
  await quests.js(`[...document.querySelectorAll('main a')].find(link => link.textContent.trim() === 'Leave workout').click()`)
  await quests.until(includes('Resume workout'))
  await quests.link('Quests', 'Quests')
  assert.deepEqual((await quests.state()).activeSession, activeWithTimer)
  await quests.route('/workout-log', 'Active workout')
  await finish(quests)
  await quests.until(includes('Workout saved'))
  await quests.route('/achievements', 'Goal reached')
  await resize(quests, 390, 844)
  const competitor = await tab(questContext)
  await competitor.route('/dashboard', 'Goal reached')
  const preClaim = await quests.state()
  await quests.js(`window.testFailKey = '${stateKey}'`)
  await quests.click('Claim Reward')
  await quests.until('Boolean(document.querySelector(".dash-goal [role=alert]"))')
  assert.deepEqual(await quests.state(), preClaim)
  await quests.js(`window.testFailKey = null; window.testUnverifyKey = '${stateKey}'`)
  await quests.js(`void navigator.locks.request('gymquest:persistence', () => new Promise(resolve => {
    window.releaseQuestLock = resolve
  }))`)
  await quests.until('typeof window.releaseQuestLock === "function"')
  await quests.js('[...document.querySelectorAll("button")].find(button => button.innerText === "Claim Reward").focus()')
  const claimHeight = await quests.js('document.activeElement.getBoundingClientRect().height')
  assert.ok(claimHeight >= 44)
  assert.equal(await quests.js('getComputedStyle(document.activeElement).transitionDuration'), '0s, 0s')
  await press(quests, 'Enter', 13)
  await quests.until('Boolean(document.querySelector(".dash-goal button[aria-busy=true]"))')
  await competitor.click('Claim Reward')
  await competitor.until('Boolean(document.querySelector(".dash-goal button[aria-busy=true]"))')
  await quests.js('window.releaseQuestLock()')
  console.log('QUEST CLAIM TARGET', claimHeight)
  await quests.until(includes('Reward claimed'))
  await competitor.until(includes('Reward already claimed in another tab'))
  assert.ok(!(await competitor.js(includes('Review it before trying again'))))
  await quests.until('document.activeElement.id === "weekly-heading"')
  assert.equal((await quests.state()).progression.xp, preClaim.progression.xp + 100)
  assert.equal((await quests.state()).progression.rewardClaims.length, 1)
  await quests.reload('Reward claimed')
  assert.ok(!(await quests.js(includes('Claim Reward'))))
  await quests.shot('weekly-reward-claimed.png')

  const rollover = dashboardFixture({ eligible: true, now: new Date(2026, 11, 31, 12) })
  rollover.progression.streak = 7
  rollover.progression.lastWorkoutDay = '2026-12-31'
  rollover.progression.rewardClaims.push({ id: 'legacy:weekly:2026-W53', questId: 'weekly-training', periodId: '2026-W53' })
  const yearEnd = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(rollover) }, { clock: [2027, 0, 1, 12] })
  await yearEnd.route('/achievements', 'Reward claimed')
  await yearEnd.until(includes('7 days'))
  await yearEnd.until(includes('2027'))
  assert.deepEqual(await yearEnd.state(), rollover)
  const later = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(rollover) }, { clock: [2027, 0, 10, 12] })
  await later.route('/achievements', '3 workouts to go')
  await later.until(includes('0 days'))
  await later.until(includes('7-Day Streak'))
  assert.ok(await later.js('[...document.querySelectorAll(".quest-achievement")].some(item => item.innerText.includes("7-Day Streak") && item.innerText.includes("Unlocked"))'))
  assert.deepEqual(await later.state(), rollover)

  const highXP = structuredClone(questState)
  highXP.progression.xp = 12345678912345
  const highQuests = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(highXP) })
  await highQuests.route('/achievements', 'lifetime XP')
  console.log('QUESTS LARGE XP', JSON.stringify(await resize(highQuests, 320, 568)))
  console.log('PASS Quests: level consistency, genuine eligibility, active timer, qualifying completion, failure, uncertain acknowledgement, cross-tab claim, reload and legacy year rollover')

  const largeFixture = dashboardFixture()
  const templates = largeFixture.completedSessions
  largeFixture.completedSessions = Array.from({ length: 1000 }, (_, index) => ({
    ...templates[index % templates.length], id: `qa:${index}`,
    completedAt: new Date(Date.UTC(2026, 0, 1, 12) + (999 - index) * 21600000).toISOString(),
  }))
  const large = await tab(await newContext(), preview, { [stateKey]: JSON.stringify(largeFixture) })
  await large.route('/history', '1000 matching workouts')
  assert.equal(await large.js('document.querySelectorAll(".review-history li").length'), 12)
  await large.click('Show more workouts')
  assert.equal(await large.js('document.querySelectorAll(".review-history li").length'), 24)
  await large.fill('Workout name', 'Upper')
  await large.until(includes('500 matching workouts'))
  await large.route('/records', 'Training overview')
  await setPeriod(large, 0)
  await large.until(includes('1,000'))
  await large.route('/', 'Ready to train.')
  await large.until(includes('1,000'))
  assert.deepEqual(await large.state(), largeFixture)
  assert.deepEqual(await large.js('window.testWrites'), [])
  await large.route('/achievements', 'Quests')
  await large.js('document.documentElement.style.fontSize = "150%"')
  console.log('QUESTS ENLARGED TEXT', JSON.stringify(await resize(large, 320, 568)))
  console.log('PASS 1,000-workout fixture: history paging and search, all-time analytics, Dashboard, read-only visits and enlarged text')

  const showcase = await tab(await newContext(), dev)
  await showcase.route('/tests/fixtures/design/', 'Design system')
  for (const size of sizes) await resize(showcase, ...size)
  await resize(showcase, 390, 844)
  await resize(showcase, 1440, 900)
  const target = await showcase.js('document.querySelector("button[data-variant=primary]").getBoundingClientRect().height')
  assert.ok(target >= 48)
  assert.equal(await showcase.js('document.querySelector("[aria-busy=true]").disabled'), true)
  assert.equal(await showcase.js('document.querySelector("[aria-invalid=true]").getAttribute("aria-describedby").length > 0'), true)
  assert.deepEqual(await showcase.js('[...document.querySelectorAll("progress")].map(node => [node.value, node.max])'), [[2, 3], [65, 100]])
  await showcase.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  assert.equal(await showcase.js('getComputedStyle(document.querySelector(".gq-button")).transitionDuration'), '0s, 0s')
  assert.deepEqual(await showcase.js('window.testWrites'), [])
  console.log('PASS design: seven viewports, keyboard dialog, contrast, reduced motion and no showcase writes')

  const strict = await tab(await newContext(), dev)
  await strict.route('/dashboard', 'Build your first routine')
  assert.deepEqual(await strict.js('window.testWrites'), [stateKey])
  assert.deepEqual(exceptions, [])
  assert.deepEqual(externalRequests, [])
  console.log('PASS zero external HTTP(S) requests across exercised routes')
  console.log('PASS React StrictMode: exactly one initialisation write in Vite development mode')
} finally {
  for (const browserContextId of contexts) await send('Target.disposeBrowserContext', { browserContextId })
  socket.close()
}
