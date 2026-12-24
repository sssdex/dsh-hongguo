/**
 * dsh-hongguo — Host half.
 *
 * Owns everything that needs Node: the openhongguo SDK (a pure-JS WebAssembly
 * build of the Go client), an anonymous device profile, a short drama-list
 * cache, and a same-origin proxy for playback manifests and media segments.
 * The Web page only ever sees same-origin URLs, so the CDN's signed query
 * strings never enter browser history or a reload's address.
 *
 * The Client half draws the player in the right Sidebar.
 */
import { execFile, spawn } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
// Built from upstream main until the playback signing fix is on npm; see sdk/openhongguo/UPSTREAM.
import { createClient } from './sdk/openhongguo/index.js'
import {
  createClient as createHgClient,
  fetchMirrors,
  probeLines,
  HGHUB_LINES,
  parseEpisodeId,
  episodeId as makeEpisodeId,
  isMediaHost,
  decryptCover,
  imageKind,
} from './sdk/hghub/index.js'

/** 备用片源的 id。两边路由都认这个名字。 */
const HGHUB_SOURCE = 'hghub'

export const name = 'dsh-hongguo'

/**
 * Settings schema in Schemastery's standard-schema form. It is built lazily by
 * `reflectConfig` so the Host's static schema projector never touches the
 * plain field map (it only reads plugins that exported a schema).
 */
function configSchema(z, DEFAULTS) {
  return z.object({
    panelWidth: z.number().step(1).min(320).max(960).default(DEFAULTS.panelWidth),
    source: z.union(['hongguo', 'hghub']).default(DEFAULTS.source),
    quality: z.union(['auto', '360p', '480p', '540p', '720p', '1080p']).default(DEFAULTS.quality),
    profilePath: z.string(),
    searchTerms: z.array(z.string()).default(DEFAULTS.searchTerms),
  })
}

/**
 * Read this plugin's raw config and resolve it against the declared fields:
 * unknown keys are dropped, absent ones take their default, and a value of
 * the wrong type falls back to the default instead of failing activation.
 */
export async function reflectConfig(raw = {}) {
  const DEFAULTS = { panelWidth: 480, source: 'hongguo', quality: 'auto', searchTerms: ['总裁', '重生', '逆袭'] }
  const input = Object.fromEntries(
    Object.entries(raw ?? {}).filter(([key]) => ['panelWidth', 'source', 'quality', 'profilePath', 'searchTerms'].includes(key)),
  )
  let value
  try {
    const { default: z } = await import('@deepseek-ai/schemastery')
    const result = configSchema(z, DEFAULTS)('~standard').validate(input)
    value = 'then' in result ? await result : result.value
    if (result?.issues) throw new Error(result.issues.map((issue) => issue.message).join('; '))
  } catch (error) {
    value = { ...DEFAULTS }
    if (Number.isFinite(input.panelWidth)) value.panelWidth = Math.min(960, Math.max(320, Math.round(input.panelWidth)))
    if (input.source === 'hghub' || input.source === 'hongguo') value.source = input.source
    if (typeof input.quality === 'string') value.quality = input.quality
    if (typeof input.profilePath === 'string') value.profilePath = input.profilePath
    if (Array.isArray(input.searchTerms)) value.searchTerms = input.searchTerms.map(String)
    if (!value.searchTerms.length) value.searchTerms = DEFAULTS.searchTerms
  }
  return { ...DEFAULTS, ...value }
}

/** Proxy route prefix served by the Web server. */
const ROUTE_PREFIX = '/api/hongguo'
/** Cover proxy: HEIC posters converted to JPEG for the browser. */
const COVER_PREFIX = '/api/hongguo/cover'
/** Static route prefix for the vendored player libraries. */
const VENDOR_PREFIX = '/api/hongguo/vendor'
/**
 * The standalone player window. A Sidebar tab is owned by one conversation, so
 * switching conversations unmounts it and the drama stops; a window holds its
 * own document and outlives that switch, a Sidebar layout change and a reload.
 */
const WINDOW_PREFIX = '/api/hongguo/window'
/** The fixed files the window serves; anything else under the prefix is a 404. */
const WINDOW_FILES = new Map([
  ['', ['standalone/index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['standalone/app.js', 'text/javascript; charset=utf-8']],
  ['/app.css', ['standalone/app.css', 'text/css; charset=utf-8']],
])
/**
 * Only the two ids a player window needs reach the launched URL. They are
 * interpolated into a URL the Host builds itself, never passed through whole.
 */
const WINDOW_ID = /^[A-Za-z0-9_-]{1,40}$/
/**
 * The data routes a player window may read without a Peer.
 *
 * The window opens in the user's own browser (`/open` spawns `cmd /c start`),
 * so it carries no DSH cookie and cannot authenticate: since DSH 0.3.0 a route
 * defaults to `auth: 'required'`, which answered every one of its requests with
 * 401. Browsing is what the window is for, so the routes that only *read*
 * published metadata stay anonymous. Everything that decrypts, proxies,
 * mutates account state, or reports on the Host stays authenticated — see
 * `WINDOW_AUTHENTICATED_ROUTES` for why each one is excluded.
 */
const WINDOW_ANONYMOUS_ROUTES = new Set(['/feed', '/search', '/series'])
/**
 * Routes under `ROUTE_PREFIX` that must keep requiring a Peer, spelled out so
 * the exclusion is deliberate rather than an accident of the whitelist above.
 *
 * `/play` is here on purpose even though it only reads: every source it returns
 * points at `/media` or `/stream` (both authenticated), so anonymous `/play`
 * buys the window no playback — it would only hand out the signed CDN URLs it
 * wraps and start a Host-side decrypt for any caller. `/media` returns a fully
 * decrypted MP4: anonymous would make every episode enumerable and
 * downloadable. `/stream` and `/hghub-manifest` are host-allowlisted proxies:
 * anonymous turns them into a bandwidth-abusing open proxy. `/running` reports
 * whether the user's Agent is working and how many sessions run. `/config`
 * returns the local profile path. The rest (`/account`, `/favorites`,
 * `/history`, `/favorite`, `/logout`, `/login/*`, `/open`, `/danmaku`,
 * `/filters`, `/browse`, `/rank`, `/playlist`) either touch credentials or
 * exist only for the Sidebar half.
 */
const WINDOW_AUTHENTICATED_ROUTES = new Set([
  '/play', '/media', '/stream', '/playlist', '/hghub-manifest', '/running', '/config',
  '/account', '/login/send', '/login/verify', '/logout',
  '/favorites', '/history', '/favorite', '/open', '/danmaku',
  '/filters', '/browse', '/rank',
])

/**
 * Admission rule for the `ROUTE_PREFIX` route, as a per-request selector.
 *
 * The Web server evaluates it on every request (`authPolicy` in
 * `dsh-host-webserver`), so one registered prefix can mix anonymous and
 * authenticated sub-routes. Only `WINDOW_ANONYMOUS_ROUTES` reads are anonymous,
 * and only for GET/HEAD: the standalone window is a reader, so a mutation still
 * needs a Peer. `WINDOW_AUTHENTICATED_ROUTES` is checked first and wins, so a
 * future addition to the anonymous set cannot silently open a sensitive route.
 *
 * The other three routes (`/vendor`, `/cover`, `/window`) are longer prefixes
 * and match on their own, so this selector never sees their paths.
 */
function routeAuth(request) {
  const method = request.method ?? 'GET'
  if (method !== 'GET' && method !== 'HEAD') return 'required'
  const path = request.url.pathname.slice(ROUTE_PREFIX.length) || '/'
  if (WINDOW_AUTHENTICATED_ROUTES.has(path)) return 'required'
  return WINDOW_ANONYMOUS_ROUTES.has(path) ? 'anonymous' : 'required'
}
/** Stream kinds in preference order, by the SDK's own `hls`/`dash` flags. */
const STREAM_PREFERENCE = ['hls', 'dash', 'file']
/**
 * The comment endpoint answers one playback-time window per request; 64 s is
 * the boundary the server itself rounds to (2026-12 measurement, `start_ms` /
 * `end_ms`). Requests are keyed after rounding, so seeking around a window
 * costs nothing.
 */
const DANMAKU_WINDOW_MS = 64_000
const DANMAKU_CACHE_MAX = 600
const DANMAKU_CACHE_TTL_MS = 30 * 60_000
/**
 * Route budgets. The drama page reads a ~1 MB upstream payload that can take
 * 40 s+ on a degraded link, so it gets a longer budget than the other routes.
 */
const ROUTE_TIMEOUT_MS = 45_000
const SERIES_TIMEOUT_MS = 130_000

/** Convert one image with macOS `sips` (HEIC is what the CDN publishes). */
const sips = promisify(execFile).bind(null, 'sips')

/**
 * The CDN publishes HEIC posters, which Chromium cannot decode. macOS ships
 * `sips`; everywhere else the ffmpeg the player already requires can decode
 * HEIC, because libavcodec reads the HEIF still as a one-frame HEVC stream.
 */
function coverConverter(runFfmpeg) {
  if (process.platform === 'darwin') {
    return async (rawPath, outPath) => {
      await sips(['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '--resampleWidth', '240', rawPath, '--out', outPath])
    }
  }
  return async (rawPath, outPath) => {
    await runFfmpeg(['-v', 'error', '-y', '-i', rawPath, '-frames:v', '1', '-vf', 'scale=240:-2', '-q:v', '6', '-update', '1', outPath], { timeout: 30_000 })
  }
}

/** A profile store on one JSON file, 0600 like the SDK's own file store. */
function fileProfileStore(path) {
  return {
    async load() {
      try {
        return await readFile(path, 'utf8')
      } catch (error) {
        if (error?.code === 'ENOENT') return null
        throw error
      }
    },
    async save(json) {
      await mkdir(dirname(path), { recursive: true, mode: 0o700 })
      const tmp = `${path}.${process.pid}.tmp`
      await writeFile(tmp, json, { mode: 0o600 })
      await rename(tmp, path)
    },
    async reset() {
      await rm(path, { force: true })
    },
  }
}

/** Recall a recovered session's last error while the UI is still connected. */
const ERROR_TEXT = {
  ANONYMOUS_LIMITED: '源站暂时限制匿名播放（通常几小时后恢复）；已看过的剧可直接从「观看历史」播放',
  RATE_LIMITED: '请求太频繁，稍后再试',
  AUTHENTICATION_REQUIRED: '红果登录态已失效，请重新登录',
  TRANSPORT: '网络请求失败',
  CONTENT_UNAVAILABLE: '内容已下架',
  DEVICE_REJECTED: '匿名设备被拒绝，已准备重置',
}

function shortError(error) {
  const code = error?.code ? String(error.code) : 'UNKNOWN'
  return { code, message: ERROR_TEXT[code] ?? (error?.message ? String(error.message) : code) }
}

export function apply(ctx, config = {}) {
  // `apply` stays synchronous for the Loader; the resolved config arrives by
  // the time any route is asked for it.
  const settings = reflectConfig(config)
  let resolved
  const ready = settings.then((value) => (resolved = value))
  const readConfig = () => ({ panelWidth: 480, source: 'hongguo', quality: 'auto', searchTerms: ['总裁', '重生', '逆袭'], ...(resolved ?? config) })
  const dataDir = process.env.DSH_PLUGIN_DATA_DIR
    ? join(process.env.DSH_PLUGIN_DATA_DIR, 'dsh-hongguo')
    : join(homedir(), '.dsh', 'plugin-data', 'dsh-hongguo')
  let profilePath = typeof config.profilePath === 'string' && config.profilePath ? config.profilePath : join(dataDir, 'anonymous.json')

  let clientPromise
  let games = []
  let gamesAt = 0
  // The whole discovered pool, the cursor for its next page, and whether the
  // service has nothing further. 换一批 asks for the next pages instead of
  // cycling a fixed list, so the grid can keep going past the first batch.
  let feedPool = new Map()
  let feedCursor = ''
  let feedDone = false
  let feedGrowPromise

  // Recently loaded drama pages, keyed by series id. Reopening a drama (or
  // retrying after a hiccup) answers from memory instead of asking upstream
  // again; a stale entry is still served when the source cannot be reached.
  const seriesCache = new Map()
  const SERIES_CACHE_TTL = 5 * 60_000
  const SERIES_CACHE_MAX = 40
  function rememberSeries(id, value) {
    seriesCache.delete(id)
    seriesCache.set(id, { at: Date.now(), value })
    while (seriesCache.size > SERIES_CACHE_MAX) seriesCache.delete(seriesCache.keys().next().value)
  }

  const logger = ctx.logger ?? { info() {}, warn() {}, error() {} }
  const VENDOR_DIR = join(dirname(fileURLToPath(import.meta.url)), 'vendor')
  const coverDir = join(dataDir, 'covers')
  const mediaDir = join(dataDir, 'media')

  /** One shared SDK client; the wasm instance is process-global anyway. */
  function client() {
    clientPromise ??= ready
      .then(() => {
        if (resolved?.profilePath) profilePath = resolved.profilePath
      })
      .then(() =>
        createClient({
          profile: fileProfileStore(profilePath),
          // A weak upstream link can trickle a ~1 MB drama payload for 40 s+.
          // Give each attempt a hard total deadline (an idle socket still
          // fails at 20 s), keep the TCP connection warm between requests, and
          // prefer IPv4: this host's IPv6 path to the API has been far slower.
          timeoutMs: 20_000,
          deadlineMs: 60_000,
          family: 4,
          retryAttempts: 2,
          log: (line) => logger.info?.(`[hongguo] ${line}`),
        }),
      )
      .catch((error) => {
        clientPromise = undefined
        throw error
      })
    return clientPromise
  }

  // ---- account -----------------------------------------------------------
  // 登录态只保存在本机：account.json 里是 Cookie 与账号设备，与匿名设备档案
  // 分开。Cookie 不出 Host，页面只看到昵称、头像和收藏列表。
  const accountPath = join(dataDir, 'account.json')
  let accountCache
  let accountLoaded = false
  let accountLoad

  const isAccountId = (value) => typeof value === 'string' && /^[0-9]{1,30}$/.test(value)

  /**
   * The plugin's own registered device (anonymous.json). Account reads are fine
   * on any device, but the video-shelf *write* is risk-checked: the fixed
   * passport login device (1905892595378490) is shared by every client that
   * logs in this way and is answered with 101144 HIT_SHARK_RULE
   * ("追剧失败，请稍后再试"). A device registered through the normal app flow,
   * such as this plugin's own anonymous one, writes fine with the same cookie.
   */
  async function registeredDevice() {
    try {
      const raw = JSON.parse(await readFile(profilePath, 'utf8'))
      const deviceId = String(raw?.device_id_str ?? raw?.device?.device_id ?? '')
      const installId = String(raw?.install_id_str ?? raw?.device?.iid ?? '')
      if (!isAccountId(deviceId) || !isAccountId(installId)) return undefined
      return { deviceId, installId, device: { device_id: deviceId, iid: installId } }
    } catch {
      return undefined
    }
  }

  /**
   * The anonymous profile is created by the first data request. A login done
   * before any list has loaded would otherwise fall back to the fixed login
   * device, which the shelf write path risk-rejects.
   */
  async function ensureRegisteredDevice(sdk) {
    const registered = await registeredDevice()
    if (registered) return registered
    try {
      // One discover page registers the anonymous device and writes the profile.
      await sdk.discover({})
    } catch {
      // A failed warm-up leaves the login-device fallback in place.
    }
    return registeredDevice()
  }

  function normalizeAccount(raw) {
    if (!raw || typeof raw !== 'object') return undefined
    const cookie = typeof raw.cookie === 'string' ? raw.cookie : ''
    const deviceId = typeof raw.deviceId === 'string' ? raw.deviceId : ''
    const installId = typeof raw.installId === 'string' ? raw.installId : ''
    if (!cookie || cookie.length > 131072 || !isAccountId(deviceId) || !isAccountId(installId)) return undefined
    const profile = raw.profile && typeof raw.profile === 'object' ? {
      id: typeof raw.profile.id === 'string' ? raw.profile.id : '',
      nickname: typeof raw.profile.nickname === 'string' && raw.profile.nickname ? raw.profile.nickname.slice(0, 60) : '红果用户',
      avatar: typeof raw.profile.avatar === 'string' ? raw.profile.avatar : '',
    } : undefined
    if (!profile || !isAccountId(profile.id)) return undefined
    return {
      cookie,
      deviceId,
      installId,
      device: { device_id: deviceId, iid: installId },
      profile,
      updatedAt: Number(raw.updatedAt) || 0,
    }
  }

  function loadAccount() {
    accountLoad ??= (async () => {
      if (accountLoaded) return accountCache
      try {
        accountCache = normalizeAccount(JSON.parse(await readFile(accountPath, 'utf8')))
      } catch {
        accountCache = undefined
      }
      accountLoaded = true
      return accountCache
    })()
    return accountLoad
  }

  async function saveAccount(account) {
    const payload = JSON.stringify({
      cookie: account.cookie,
      deviceId: account.deviceId,
      installId: account.installId,
      device: account.device,
      profile: account.profile,
      updatedAt: Date.now(),
    })
    await mkdir(dataDir, { recursive: true })
    const temporary = `${accountPath}.${process.pid}.tmp`
    await writeFile(temporary, payload, { mode: 0o600 })
    await rename(temporary, accountPath)
    accountCache = normalizeAccount({ ...account, updatedAt: Date.now() })
    accountLoaded = true
    accountLoad = Promise.resolve(accountCache)
  }

  async function forgetAccount() {
    accountCache = undefined
    accountLoaded = true
    accountLoad = Promise.resolve(undefined)
    await rm(accountPath, { force: true }).catch(() => {})
  }

  /**
   * Account requests go out on the plugin's registered device whenever one
   * exists; the login device stored in account.json is only a last resort
   * (a shelf write on it is risk-rejected with 101144). Read per call so a
   * device reset is picked up, and make sure a device exists before a write.
   */
  const accountCredentials = async (account, sdk) => {
    const registered = sdk ? await ensureRegisteredDevice(sdk) : await registeredDevice()
    const deviceId = registered?.deviceId ?? account.deviceId
    const installId = registered?.installId ?? account.installId
    return {
      cookie: account.cookie,
      deviceId,
      installId,
      device: registered?.device ?? account.device,
    }
  }

  const accountView = (account) => ({
    loggedIn: true,
    profile: {
      id: account.profile.id,
      nickname: account.profile.nickname,
      avatar: account.profile.avatar,
    },
  })

  const authError = (message = '请先登录红果账号') =>
    Object.assign(new Error(message), { status: 401, code: 'AUTHENTICATION_REQUIRED' })

  const isAuthFailure = (error) =>
    error?.code === 'AUTHENTICATION_REQUIRED' || /登录态已失效|请重新登录/.test(String(error?.message ?? ''))

  async function requireAccount() {
    const account = await loadAccount()
    if (!account) throw authError()
    return account
  }

  /** Map the SDK's shelf rows to the page's cards; covers are proxied by /cover. */
  function favoriteRows(rows) {
    return (rows ?? [])
      .filter((row) => isAccountId(String(row?.seriesId ?? '')))
      .map((row) => ({
        id: String(row.seriesId),
        // 2 = 短剧；合集/单视频（3/4）取消收藏时要按原类型写回。
        bookType: Number(row.bookType) || 2,
        title: String(row.title ?? '') || `剧集 ${row.seriesId}`,
        cover: typeof row.cover === 'string' ? row.cover : '',
        abstract: typeof row.abstract === 'string' ? row.abstract : '',
        episodes: Math.max(0, Number(row.episodeCount) || 0),
        collectedAt: Math.max(0, Number(row.collectedAt) || 0),
      }))
      .sort((a, b) => b.collectedAt - a.collectedAt)
  }

  const favoriteBusy = new Set()

  // ---- bullet comments ---------------------------------------------------
  /**
   * One fetched window per (episode, window start). The endpoint is
   * gateway-policed: asks are serialized and spaced, and a window that has
   * already been fetched is answered from memory while the player seeks around
   * inside it.
   */
  const danmakuCache = new Map()
  let danmakuQueue = Promise.resolve()
  let danmakuLastRequestAt = 0

  function queueDanmaku(task) {
    const run = danmakuQueue.then(async () => {
      const wait = 220 + Math.random() * 180 - (Date.now() - danmakuLastRequestAt)
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
      danmakuLastRequestAt = Date.now()
      return task()
    })
    // A failed request must not poison the queue for the next window.
    danmakuQueue = run.then(() => {}, () => {})
    return run
  }

  function rememberDanmaku(key, page) {
    danmakuCache.set(key, { at: Date.now(), page })
    while (danmakuCache.size > DANMAKU_CACHE_MAX) {
      const oldest = danmakuCache.keys().next().value
      danmakuCache.delete(oldest)
    }
  }

  async function requestStream(sdk, episodeId) {
    try {
      return { ...(await sdk.resolvePlayback(episodeId)), device: 'current' }
    } catch (error) {
      if (error?.code !== 'ANONYMOUS_LIMITED') throw error
      // The service hands out roughly one play model per anonymous device.
      await sdk.resetDevice()
      return { ...(await sdk.resolvePlayback(episodeId)), device: 'reset' }
    }
  }

  async function loadStream(episodeId) {
    const sdk = await client()
    let result = await requestStream(sdk, episodeId)
    const missing = !result?.playback?.streams?.length
    if (missing) {
      await sdk.resetDevice()
      result = await requestStream(sdk, episodeId)
    }
    if (!result?.playback?.streams?.length) throw Object.assign(new Error('没有可播放的地址'), { code: 'ANONYMOUS_LIMITED' })
    return result
  }

  /**
   * Protected episodes are CENC (cenc-aes-ctr) encrypted MP4s. Chromium has no
   * key system for them, so the Host decrypts each one with the content key
   * the SDK resolves, rewrites it as a plain faststart MP4 (no re-encoding),
   * and caches the result. The key stays in this process.
   */
  const mediaKeys = new Map()
  const mediaJobs = new Map()
  // Rendition labels learned for episodes already decrypted on disk, so a
  // cached episode offers its whole ladder without asking the source again.
  const episodeLadders = new Map()
  const MEDIA_KEEP = 40
  const ffmpegBin =
    [
      '/opt/homebrew/bin/ffmpeg',
      '/usr/local/bin/ffmpeg',
      '/usr/bin/ffmpeg',
      // Windows: WinGet's shim directory, then a plain Program Files install;
      // anything else (scoop, choco) is expected on PATH, which is the fallback.
      process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe') : '',
      process.env.ProgramFiles ? join(process.env.ProgramFiles, 'ffmpeg', 'bin', 'ffmpeg.exe') : '',
    ].find((path) => path && existsSync(path)) ?? 'ffmpeg'
  const runFfmpeg = promisify(execFile).bind(null, ffmpegBin)
  const convertCover = coverConverter(runFfmpeg)

  function safeId(id) {
    return /^[0-9A-Za-z_-]{1,64}$/.test(String(id ?? '')) ? String(id) : undefined
  }

  /**
   * Keep the newest episodes only: episodes are watched once, mostly.
   *
   * One episode can now be cached in several renditions (`<id>.1080p.mp4`,
   * `<id>.720p.mp4`, …), so the budget counts episodes, not files — otherwise
   * switching quality twice would evict two other episodes.
   */
  async function pruneMedia() {
    try {
      const names = (await readdir(mediaDir)).filter((name) => name.endsWith('.mp4') && !name.includes('.part'))
      const rows = await Promise.all(
        names.map(async (name) => ({
          name,
          id: name.split('.')[0],
          at: (await stat(join(mediaDir, name))).mtimeMs,
        })),
      )
      rows.sort((a, b) => b.at - a.at)
      const kept = new Set()
      const doomed = []
      for (const row of rows) {
        if (kept.has(row.id)) continue
        if (kept.size < MEDIA_KEEP) {
          kept.add(row.id)
          continue
        }
        doomed.push(row.name)
      }
      await Promise.all(doomed.map((name) => rm(join(mediaDir, name), { force: true })))
    } catch {
      // Pruning is housekeeping only.
    }
  }

  /**
   * Pick the stream the player should actually use.
   *
   * The service lists the same episode in several renditions and puts the
   * smallest first (360p, 480p, 540p, 720p, 1080p). Taking `streams[0]` — which
   * is what a naive read does — pins every episode to 360p even though all five
   * are CENC-protected the same way and decrypt with the same content key.
   * `quality: 'auto'` means highest_rendition; an explicit label pins that one.
   */
  function chooseStream(streams, wanted) {
    const usable = (streams ?? []).filter((stream) => stream?.url)
    if (!usable.length) return undefined
    if (wanted && wanted !== 'auto') {
      const pinned = usable.find((stream) => stream.definition === wanted)
      if (pinned) return pinned
    }
    // Highest rendition: rank by pixel count, then bitrate, so 1080p wins over
    // a mislabelled 720p with a bigger nominal "definition" string.
    return [...usable].sort((a, b) => {
      const pixels = (Number(b.width) || 0) * (Number(b.height) || 0) - (Number(a.width) || 0) * (Number(a.height) || 0)
      if (pixels !== 0) return pixels
      return (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0)
    })[0]
  }

  /** Remember how to decrypt one episode from a resolved play model. */
  function rememberKey(episodeId, result, stream) {
    const key = result?.contentKey?.key
    if (!key || !stream?.url) return false
    mediaKeys.set(episodeId, { key, url: stream.url, definition: stream.definition })
    return true
  }

  /** Renditions from best to worst, for picking a cached file. */
  const RENDITION_ORDER = ['1080p', '720p', '540p', '480p', '360p']

  /**
   * A decrypted episode already on disk. The source hands out roughly one play
   * model per anonymous device and can refuse them for a while; a file that is
   * already here needs neither the model nor the key.
   */
  async function cachedEpisode(episodeId, wanted) {
    let names
    try {
      names = await readdir(mediaDir)
    } catch {
      return undefined
    }
    const prefix = `${episodeId}.`
    const tags = []
    for (const name of names) {
      if (!name.startsWith(prefix) || !name.endsWith('.mp4') || name.includes('.part.')) continue
      const tag = name.slice(prefix.length, -4)
      if (tag && !tag.includes('.')) tags.push(tag)
    }
    if (!tags.length) return undefined
    const rank = (tag) => {
      const at = RENDITION_ORDER.indexOf(tag)
      return at >= 0 ? at : RENDITION_ORDER.length
    }
    const sorted = [...tags].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    const pick = wanted && wanted !== 'auto' && tags.includes(wanted) ? wanted : sorted[0]
    return { file: join(mediaDir, `${episodeId}.${pick}.mp4`), tag: pick, tags: sorted }
  }

  async function decryptEpisode(episodeId, wanted) {
    const cached = await cachedEpisode(episodeId, wanted)
    // A pinned rendition that is not on disk must be decrypted, not silently
    // replaced by whichever copy happens to be cached.
    const explicit = Boolean(wanted && wanted !== 'auto')
    if (cached && (!explicit || cached.tag === wanted)) return cached.file
    // Resolve first so the cache key names the rendition that actually got
    // picked: `auto` would otherwise store a second copy of the same file
    // under a `.best` alias next to the explicit `.1080p` one.
    let entry = mediaKeys.get(episodeId)
    if (!entry || (wanted && wanted !== 'auto' && entry.definition !== wanted)) {
      const result = await loadStream(episodeId)
      const stream = chooseStream(result.playback?.streams, wanted)
      if (!rememberKey(episodeId, result, stream)) throw new Error('没有内容密钥')
      entry = mediaKeys.get(episodeId)
    }
    const tag = String(entry.definition ?? (wanted && wanted !== 'auto' ? wanted : 'best'))
    const out = join(mediaDir, `${episodeId}.${tag}.mp4`)
    if (existsSync(out)) return out
    const jobKey = `${episodeId}.${tag}`
    let job = mediaJobs.get(jobKey)
    if (job) return job
    job = (async () => {
      await mkdir(mediaDir, { recursive: true, mode: 0o700 })
      const encrypted = join(mediaDir, `${episodeId}.${tag}.part.enc`)
      const partial = join(mediaDir, `${episodeId}.${tag}.part.mp4`)
      try {
        // The CDN drops the odd connection; a few spaced attempts ride it out.
        let body
        for (let attempt = 0; !body; attempt += 1) {
          try {
            const upstream = await fetch(entry.url, { signal: AbortSignal.timeout(60_000) })
            if (!upstream.ok) throw Object.assign(new Error(`CDN HTTP ${upstream.status}`), { status: upstream.status })
            body = Buffer.from(await upstream.arrayBuffer())
          } catch (error) {
            if (attempt >= 3 || (error?.status >= 400 && error?.status < 500)) {
              // A refused or expired address: resolve a fresh one next time.
              mediaKeys.delete(episodeId)
              throw error
            }
            await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)))
          }
        }
        await writeFile(encrypted, body)
        await runFfmpeg(
          ['-v', 'error', '-y', '-decryption_key', entry.key, '-i', encrypted, '-map', '0', '-c', 'copy', '-tag:v', 'hvc1', '-movflags', '+faststart', partial],
          { timeout: 120_000 },
        )
        await rename(partial, out)
      } finally {
        rm(encrypted, { force: true }).catch(() => {})
        rm(partial, { force: true }).catch(() => {})
      }
      pruneMedia()
      return out
    })().finally(() => mediaJobs.delete(jobKey))
    mediaJobs.set(jobKey, job)
    return job
  }

  /** Serve a decrypted episode with Range support so the element can seek. */
  async function serveMedia(request, response, episodeId, wanted) {
    let file
    try {
      file = await decryptEpisode(episodeId, wanted)
    } catch (error) {
      logger.warn?.(`[hongguo] decrypt failed: ${error?.message ?? error}`)
      response.statusCode = 502
      response.setHeader('content-type', 'application/json')
      return response.end(JSON.stringify({ ok: false, error: { message: String(error?.message ?? error) } }))
    }
    const size = (await stat(file)).size
    response.setHeader('content-type', 'video/mp4')
    response.setHeader('accept-ranges', 'bytes')
    response.setHeader('cache-control', 'private, max-age=3600')
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '')
    let start = 0
    let end = size - 1
    if (match) {
      if (match[1]) start = Number(match[1])
      if (match[2]) end = Math.min(Number(match[2]), size - 1)
      if (!match[1] && match[2]) {
        start = Math.max(0, size - Number(match[2]))
        end = size - 1
      }
      if (start > end || start >= size) {
        response.statusCode = 416
        response.setHeader('content-range', `bytes */${size}`)
        return response.end()
      }
      response.statusCode = 206
      response.setHeader('content-range', `bytes ${start}-${end}/${size}`)
    } else {
      response.statusCode = 200
    }
    response.setHeader('content-length', String(end - start + 1))
    if (request.method === 'HEAD') return response.end()
    const reader = createReadStream(file, { start, end })
    reader.on('error', () => response.end())
    request.on('close', () => reader.destroy())
    reader.pipe(response)
  }

  /** Domains the proxy is allowed to fetch. */
  function allowedHost(hostname) {
    // 备用片源（hghub）的分片与 key 落在 drleao.cn / hzjvlo.cn 这类 CDN 上。
    if (isMediaHost(hostname)) return true
    return /(^|\.)(qznovelvod\.com|byteimg\.com|fqnovelpic\.com|douyinvod\.com|bytecdn\.cn|ibytedtos\.com|snssdk\.com)$/.test(hostname)
  }

  async function proxyStream(mediaUrl) {
    const target = new URL(mediaUrl)
    if (!/^https?:$/.test(target.protocol) || !allowedHost(target.hostname)) {
      throw Object.assign(new Error(`unsupported stream host: ${target.hostname}`), { status: 403 })
    }
    return { absolute: target.href }
  }

  /**
   * Rewrite an HLS or DASH manifest so every URL it names points at our proxy
   * route. Relative segment paths are resolved against the upstream manifest;
   * the rewritten manifest travels with the absolute upstream base so the
   * player needs no knowledge of the CDN.
   */
  function rewriteManifest(text, upstream) {
    const base = new URL(upstream)
    const proxied = (raw) => `${ROUTE_PREFIX}/stream?u=${encodeURIComponent(raw)}`
    const absolute = (raw) => new URL(raw, base).href
    if (/<MPD[\s>]/.test(text)) {
      // DASH names coordinates (SegmentTemplate) or explicit URLs; rewrite only
      // when the representation is made of separate segments.
      const direct = text.replace(/(<(?:BaseURL|SegmentURL|Initialization|Media|SourceURL)[^>]*\b(?:media|sourceURL|initialization)=["'])([^"']+)(["'])/g, (_, a, raw, b) => a + proxied(absolute(raw)) + b)
      return direct.replace(/(<(?:BaseURL|SegmentURL|Initialization|Media)>)([^<]+)(<\/)/g, (_, a, raw, b) => a + proxied(absolute(raw.trim())) + b)
    }
    // HLS: resolve relative playlists and segments against the manifest's URL.
    // Tag attributes (KEY, MAP, MEDIA, ...) carry a URI; other lines do not.
    return text
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim()
        if (!trimmed) return line
        if (trimmed.startsWith('#EXT')) {
          if (!trimmed.includes('URI="')) return line
          return trimmed.replace(/URI="([^"]+)"/g, (_, raw) => `URI="${proxied(absolute(raw))}"`)
        }
        return proxied(absolute(trimmed))
      })
      .join('\n')
  }

  /** Bytes of the last rewritten manifest, keyed by the upstream manifest URL. */
  const manifestCache = new Map()

  /**
   * Follow a master playlist to one media playlist and rewrite it, so the
   * player receives a single playlist whose segments all point at this route.
   */
  async function serveManifest(access) {
    const fetchText = async (target) => {
      const fetched = await fetch(target, { signal: AbortSignal.timeout(30_000) })
      if (!fetched.ok) throw new Error(`manifest ${fetched.status}`)
      return { text: await fetched.text(), type: fetched.headers.get('content-type') ?? '' }
    }
    let { text, type } = await fetchText(access.absolute)
    let base = access.absolute
    if (/^#EXTM3U/.test(text.trimStart()) && /#EXT-X-STREAM-INF/.test(text)) {
      const child = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line && !line.startsWith('#'))
      if (child) {
        const childUrl = new URL(child, base).href
        ;({ text, type } = await fetchText(childUrl))
        base = childUrl
      }
    }
    const rewritten = rewriteManifest(text, base)
    const contentType = /<MPD[\s>]/.test(text) ? 'application/dash+xml' : 'application/vnd.apple.mpegurl'
    manifestCache.set(access.absolute, { body: rewritten, type: contentType, at: Date.now() })
    while (manifestCache.size > 64) manifestCache.delete(manifestCache.keys().next().value)
    return { body: rewritten, type: contentType }
  }

  /** Rewrite one HLS/DASH manifest delivered under an older signature. */
  async function playbackManifest() {
    for (const entry of [...manifestCache.values()].reverse()) {
      const served = await fetch(entry.url, { signal: AbortSignal.timeout(30_000) })
      if (!served.ok) continue
      return { ...(await serveManifest({ absolute: entry.url })) }
    }
    throw Object.assign(new Error('没有可用的播放列表'), { status: 404 })
  }

  /**
   * Serve the vendored player libraries. The package's own `/plugins` route
   * serves only the composed client module, so these assets get their own
   * prefix route on the same Web server.
   */
  /**
   * Serve one cover as JPEG. The CDN publishes HEIC, which Chromium cannot
   * decode, so anything that is not already a browser format is converted once
   * and cached on disk.
   */
  async function serveCover(request, response, url) {
    const source = url.searchParams.get('u') ?? ''
    let target
    try {
      target = new URL(source)
    } catch {
      target = undefined
    }
    if (!target || !/^https?:$/.test(target.protocol) || !/(^|\.)(fqnovelpic\.com|byteimg\.com|pstatp\.com|snssdk\.com|bytecdn\.cn|drleao\.cn|huangguoai\.com|huangguoai\.ai)$/.test(target.hostname)) {
      response.statusCode = 400
      return response.end()
    }
    const key = createHash('sha1').update(target.href).digest('hex')
    const cached = join(coverDir, `${key}.jpg`)
    const sendImage = (bytes, mime = 'image/jpeg') => {
      response.statusCode = 200
      response.setHeader('content-type', mime)
      response.setHeader('cache-control', 'public, max-age=86400')
      response.end(request.method === 'HEAD' ? undefined : bytes)
    }
    try {
      const hit = await readFile(cached)
      // An earlier build could cache raw HEIC under .jpg; drop it and convert.
      if (imageKind(hit)) return sendImage(hit, imageKind(hit))
      await rm(cached, { force: true })
    } catch {
      // Not converted yet.
    }
    // The CDN drops the odd request; one retry covers it.
    let upstream
    let bytes
    for (let attempt = 0; attempt < 2 && !bytes; attempt += 1) {
      try {
        upstream = await fetch(target.href, { signal: AbortSignal.timeout(20_000) })
        if (!upstream.ok) {
          if (upstream.status < 500) break
          continue
        }
        bytes = Buffer.from(await upstream.arrayBuffer())
      } catch {
        upstream = undefined
      }
    }
    if (!bytes) {
      response.statusCode = upstream && !upstream.ok ? upstream.status : 502
      return response.end()
    }
    const type = upstream.headers.get('content-type') ?? ''
    if (/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return sendImage(bytes, type)
    // 备用片源（hghub）的封面是 AES-128-CBC 密文：解出来是普通 JPEG，
    // 不需要 HEIC 转换，也不依赖 ffmpeg。
    try {
      const plain = decryptCover(bytes)
      await mkdir(coverDir, { recursive: true, mode: 0o700 })
      await writeFile(cached, plain)
      return sendImage(plain, imageKind(plain) || 'image/jpeg')
    } catch {
      // 不是这份密文，继续走下面的 HEIC 转换。
    }
    // HEIC goes through the platform converter (sips on macOS, ffmpeg elsewhere).
    const rawPath = join(coverDir, `${key}.heic`)
    const outPath = `${key}.jpg`
    try {
      await mkdir(coverDir, { recursive: true, mode: 0o700 })
      await writeFile(rawPath, bytes)
      await convertCover(rawPath, join(coverDir, outPath))
      const converted = await readFile(cached)
      return sendImage(converted)
    } catch (error) {
      logger.warn?.(`[hongguo] cover conversion failed: ${error?.message ?? error}`)
      response.statusCode = 415
      return response.end()
    } finally {
      rm(rawPath, { force: true }).catch(() => {})
    }
  }

  async function serveVendor(request, response) {
    const url = new URL(request.url, `http://${request.headers.host ?? 'localhost'}`)
    const name = url.pathname.slice(VENDOR_PREFIX.length + 1)
    const notFound = () => {
      response.statusCode = 404
      response.setHeader('content-type', 'text/plain; charset=utf-8')
      response.end('not found')
    }
    // Only the fixed vendor files, never a path outside the directory.
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || name.includes('..')) return notFound()
    try {
      const bytes = await readFile(join(VENDOR_DIR, name))
      const lower = name.toLowerCase()
      const type = lower.endsWith('.js') || lower.endsWith('.mjs')
        ? 'text/javascript; charset=utf-8'
        : lower.endsWith('.otf') ? 'font/otf'
          : lower.endsWith('.ttf') ? 'font/ttf'
            : lower.endsWith('.woff2') ? 'font/woff2'
              : lower.endsWith('.txt') ? 'text/plain; charset=utf-8'
                : 'application/octet-stream'
      response.statusCode = 200
      response.setHeader('content-type', type)
      response.setHeader('cache-control', 'public, max-age=86400')
      response.end(request.method === 'HEAD' ? undefined : bytes)
    } catch {
      notFound()
    }
  }

  /**
   * Serve the standalone player window.
   *
   * The page is a fixed trio of files from the package, never a caller-supplied
   * path, so this route cannot be turned into a file reader. It talks to the same
   * `/api/hongguo` routes the Sidebar uses: the content key stays in the Host.
   */
  async function serveWindow(request, response, url) {
    const entry = WINDOW_FILES.get(url.pathname.slice(WINDOW_PREFIX.length))
    if (!entry) {
      response.statusCode = 404
      response.setHeader('content-type', 'text/plain; charset=utf-8')
      return response.end('not found')
    }
    try {
      const bytes = await readFile(new URL(entry[0], import.meta.url))
      response.statusCode = 200
      response.setHeader('content-type', entry[1])
      // The window must pick up a changed page on its next open.
      response.setHeader('cache-control', 'no-cache')
      response.end(request.method === 'HEAD' ? undefined : bytes)
    } catch (error) {
      response.statusCode = 500
      response.setHeader('content-type', 'text/plain; charset=utf-8')
      response.end(String(error?.message ?? error))
    }
  }


  /**
   * Hand the player page to the user's own browser.
   *
   * The DSH shell is Electron and denies `window.open`, so the page cannot open
   * this itself; the Host runs on the same machine as the browser and starts it.
   * The URL is always one this plugin built, with nothing echoed from the caller.
   */
  async function launchBrowser(target) {
    const options = { detached: true, stdio: 'ignore' }
    if (process.platform === 'win32') {
      // `start` is a cmd built-in; the empty argument is the window title slot.
      spawn('cmd', ['/c', 'start', '', target], { ...options, windowsHide: true }).unref()
      return
    }
    spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [target], options).unref()
  }

  /** Read a small JSON body; a missing or malformed one reads as an empty object. */
  async function readJsonBody(request) {
    let raw = ''
    for await (const chunk of request) {
      raw += chunk
      if (raw.length > 4096) break
    }
    try {
      return JSON.parse(raw || '{}') ?? {}
    } catch {
      return {}
    }
  }

  /**
   * Map one result row to one list entry. Search rows carry no cover or impact
   * figure, so the feed's own rows are used whole and the first search page is
   * used only to append dramas the feed did not list.
   */
  function toRow(item) {
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      cover: item.cover_url,
      episodes: item.episode_count,
      heat: item.digg_count ?? item.comment_count,
    }
  }

  /** Merge rows, keeping the richer first sighting and preferring a cover. */
  function mergeRows(seen, item) {
    if (!item?.id) return
    const existing = seen.get(item.id)
    if (!existing) {
      seen.set(item.id, toRow(item))
      return
    }
    if (!existing.cover && item.cover_url) existing.cover = item.cover_url
    if (!existing.description && item.description) existing.description = item.description
    if (existing.episodes === undefined && item.episode_count !== undefined) existing.episodes = item.episode_count
  }

  /** One discover page into the pool; returns the cursor for the next page. */
  async function discoverInto(sdk, pool, cursor) {
    const page = await sdk.discover(cursor ? { cursor } : {})
    for (const item of page?.items ?? []) mergeRows(pool, item)
    return typeof page?.cursor === 'string' ? page.cursor : ''
  }

  /**
   * The list the page shows: full twelve-card rows, plus the one the client
   * removes from its grid because it is already featured at the top. Without
   * that extra row a trimmed batch would leave the last grid slot empty.
   */
  function feedView() {
    const rows = [...feedPool.values()].filter((row) => row.cover)
    if (feedDone) return rows
    const full = Math.floor((rows.length - 1) / 12) * 12 + 1
    return full >= 13 ? rows.slice(0, full) : rows
  }

  /**
   * The first drama list: several pages of the recommended feed (it is ranked
   * by heat and carries covers), then one page per configured search for
   * anything else. The cursor is kept so 换一批 can continue from here.
   */
  async function gather(sdk) {
    const pool = new Map()
    let cursor = ''
    let done = false
    // Every discover page is small and slow (~6 rows, ~2 s), so six pages is
    // the cold-start budget. A full refresh runs in the background at boot.
    try {
      for (let page = 0; page < 6; page += 1) {
        cursor = await discoverInto(sdk, pool, cursor)
        if (!cursor) {
          done = true
          break
        }
        if (pool.size >= 48) break
      }
    } catch (error) {
      if (error?.code !== 'ANONYMOUS_LIMITED' && pool.size === 0) throw error
    }
    for (const term of readConfig().searchTerms) {
      if (pool.size >= 24) break
      let page
      try {
        page = await sdk.search(term, {})
      } catch (error) {
        if (error?.code !== 'ANONYMOUS_LIMITED') throw error
        continue
      }
      for (const item of page?.items ?? []) mergeRows(pool, item)
    }
    return { pool, cursor, done }
  }

  /**
   * Pull the next discover pages for 换一批. Stops as soon as a full batch of
   * twelve new rows can be shown, so each click costs about two source pages.
   */
  async function feedGrow(sdk) {
    const before = feedView().length
    try {
      for (let page = 0; page < 4 && !feedDone; page += 1) {
        feedCursor = await discoverInto(sdk, feedPool, feedCursor)
        if (!feedCursor) feedDone = true
        if (feedView().length - before >= 12) break
      }
    } catch (error) {
      if (error?.code !== 'ANONYMOUS_LIMITED') throw error
      // A limited anonymous device rotates on the next data request.
    }
    games = feedView()
    gamesAt = Date.now()
    return games.length - before
  }

  /** Posters looked up for search results, by series id. */
  const searchCovers = new Map()

  /** Rebuild the cached list in the background. */
  let refreshing
  function refreshFeed() {
    refreshing ??= (async () => {
      try {
        const sdk = await client()
        const { pool, cursor, done } = await gather(sdk)
        if (pool.size > 0) {
          feedPool = pool
          feedCursor = cursor
          feedDone = done
          games = feedView()
          gamesAt = Date.now()
        }
      } catch (error) {
        logger.warn?.(`[hongguo] feed refresh failed: ${error?.message ?? error}`)
      } finally {
        refreshing = undefined
      }
    })()
    return refreshing
  }

  // ---- 分类 / 热播榜 ------------------------------------------------------
  // 这两块直接用 SDK 的短剧筛选与榜单接口：与推荐流同一台匿名设备、同一套
  // 签名，页面不需要再爬网页。筛选面板 30 分钟、列表 5 分钟，翻页游标本身
  // 就是缓存键的一部分。
  const FILTER_ROWS = new Set([
    'genre',
    'category_dim_theme',
    'category_dim_role',
    'category_dim_epoch',
    'sort',
    'gender',
    'online_time',
    'creation_status',
  ])
  const GENRES = new Set(['short_play', 'comic_series', 'ai_series'])
  const RANK_ID = /^[a-z0-9_]{1,60}$/
  const BROWSE_TTL = { panel: 30 * 60_000, list: 5 * 60_000, rank: 5 * 60_000 }
  const BROWSE_CACHE_MAX = 160
  const browseCache = new Map()
  const browsePending = new Map()
  /**
   * SDK cursors are long (over 600 bytes after one page, longer as paging
   * deepens) and carry the seen ids, so they do not belong in a URL. The page
   * gets a short token; the real cursor stays here.
   */
  const CURSOR_MAX = 500
  const cursorStore = new Map()

  function rememberCursor(scope, value) {
    if (!value) return ''
    const token = 'c' + createHash('sha1').update(scope + '\n' + value).digest('hex').slice(0, 24)
    cursorStore.delete(token)
    cursorStore.set(token, value)
    while (cursorStore.size > CURSOR_MAX) cursorStore.delete(cursorStore.keys().next().value)
    return token
  }

  function resolveCursor(token) {
    if (!token) return ''
    const value = cursorStore.get(token)
    if (typeof value !== 'string') {
      throw Object.assign(new Error('列表游标已过期，请重新加载'), { status: 400, code: 'BAD_CURSOR' })
    }
    // Move to the most-recent end so an active listing survives pruning.
    cursorStore.delete(token)
    cursorStore.set(token, value)
    return value
  }

  /** Same shape as the feed's own cache: one promise per key, TTL on the value. */
  function browseCached(key, ttlMs, produce) {
    const hit = browseCache.get(key)
    if (hit) {
      if (Date.now() - hit.at < ttlMs) return hit.value
      browseCache.delete(key)
    }
    const pending = browsePending.get(key)
    if (pending) return pending
    const promise = Promise.resolve()
      .then(produce)
      .then((value) => {
        browseCache.set(key, { at: Date.now(), value })
        while (browseCache.size > BROWSE_CACHE_MAX) {
          browseCache.delete(browseCache.keys().next().value)
        }
        return value
      })
      .finally(() => browsePending.delete(key))
    browsePending.set(key, promise)
    return promise
  }

  /**
   * A still-warm page, without starting work. It lets an expired token be
   * replaced by a fresh one as long as the page object itself is in memory.
   */
  function warmBrowse(key, ttlMs) {
    const hit = browseCache.get(key)
    if (!hit) return undefined
    if (Date.now() - hit.at >= ttlMs) {
      browseCache.delete(key)
      return undefined
    }
    return hit.value
  }

  /** A limited anonymous device gets replaced and the same call retried once. */
  async function withBrowseDevice(fn) {
    const sdk = await client()
    try {
      return await fn(sdk)
    } catch (error) {
      if (error?.code !== 'ANONYMOUS_LIMITED') throw error
      await sdk.resetDevice()
      return fn(sdk)
    }
  }

  function shapeFilterPanel(rows) {
    return (rows ?? [])
      .filter((row) => FILTER_ROWS.has(row?.key))
      .map((row) => ({
        key: row.key,
        name: String(row.name ?? ''),
        options: (row.options ?? [])
          .map((option) => ({ name: String(option?.name ?? ''), value: String(option?.value ?? '') }))
          .filter((option) => option.value !== ''),
      }))
      .filter((row) => row.options.length > 0)
  }

  /** 筛选页的一行：与推荐流的卡片同形，多带分类与名次。 */
  function toBrowseRow(item) {
    return {
      ...toRow(item),
      category: item.category ?? '',
      rank: Number(item.position ?? item.rank ?? 0),
      heat: item.score ?? item.heat ?? '',
    }
  }

  function shapeRankContents(contents) {
    return (contents ?? [])
      .map((content) => ({
        id: String(content?.id ?? ''),
        name: String(content?.name ?? ''),
        boards: (content?.boards ?? [])
          .map((board) => ({ id: String(board?.id ?? ''), name: String(board?.name ?? '') }))
          .filter((board) => board.id !== ''),
      }))
      .filter((content) => content.id !== '' && content.boards.length > 0)
  }

  function loadFilterPanel(genre) {
    return browseCached('panel:' + genre, BROWSE_TTL.panel, async () => {
      try {
        const rows = await withBrowseDevice((sdk) => sdk.shortFilterPanel(genre))
        return shapeFilterPanel(rows)
      } catch (error) {
        // A genre without a panel still has a usable listing; no chips is better
        // than a failed category page.
        if (error?.code === 'CONTENT_UNAVAILABLE') return []
        throw error
      }
    })
  }

  /**
   * One page of a category listing. The SDK answers 18–24 rows per cursor;
   * rows already seen are dropped because the service may repeat a few.
   *
   * `CONTENT_UNAVAILABLE` is what the service says when a filter combination
   * has no rows at all, so it is an empty page here, not a failed request.
   */
  async function loadBrowsePage(genre, selections, cursor) {
    let page
    try {
      page = await withBrowseDevice((sdk) => sdk.shortFilter({ selections, ...(cursor ? { cursor } : {}) }))
    } catch (error) {
      if (error?.code === 'CONTENT_UNAVAILABLE') {
        // Empty first page = no matches; a failed continuation = partial batch.
        return { items: [], cursor: '', hasMore: false, partial: Boolean(cursor) }
      }
      throw error
    }
    const seen = new Map()
    for (const item of page?.items ?? []) {
      if (!item?.id) continue
      const row = toBrowseRow(item)
      if (!seen.has(row.id)) seen.set(row.id, row)
    }
    const next = typeof page?.cursor === 'string' ? page.cursor : ''
    return {
      items: [...seen.values()],
      cursor: next,
      hasMore: page?.has_more === true && next !== '',
    }
  }

  /**
   * One page of a chart. The short-drama boards hand back only 4–10 rows per
   * cursor, so walk a few pages here instead of making the panel click four
   * times; the cursor returned is the one for the next batch.
   *
   * Two rules keep the walk from failing as a whole:
   * - the SDK cursor is bound to the content/board the server resolved, so
   *   pages after the first only pass the cursor (and a stale board falls back
   *   to the content default, then to 全部);
   * - a later page that fails keeps the rows already collected.
   */
  async function loadRankPage(content, board, cursor) {
    const rows = new Map()
    let contents = []
    let next = cursor
    let hasMore = false
    let partial = false
    let actualContent = content
    let actualBoard = board
    const started = Date.now()

    /** First page: requested board → content default → 全部, de-duplicated. */
    const openRank = async () => {
      const attempts = [
        { content: actualContent, ...(actualBoard ? { board: actualBoard } : {}) },
        { content: actualContent },
        { content: 'all' },
      ]
      const seen = new Set()
      let lastError
      for (const options of attempts) {
        const key = JSON.stringify(options)
        if (seen.has(key)) continue
        seen.add(key)
        try {
          return await withBrowseDevice((sdk) => sdk.shortRank(options))
        } catch (error) {
          if (!['PARAM_INVALID', 'CONTENT_UNAVAILABLE'].includes(error?.code)) throw error
          lastError = error
        }
      }
      throw lastError
    }

    for (let page = 0; page < 6; page += 1) {
      if (page > 0 && Date.now() - started > 25_000) break
      let result
      try {
        result = next
          ? await withBrowseDevice((sdk) => sdk.shortRank({ cursor: next }))
          : await openRank()
      } catch (error) {
        if (page === 0) {
          // A filter/content with no rows is an empty chart, not a failed page.
          if (error?.code === 'CONTENT_UNAVAILABLE') {
            return { items: [], cursor: '', hasMore: false, content: actualContent, board: actualBoard, contents: [] }
          }
          throw error
        }
        // Expired cursor or a rotated device: keep what the panel already has,
        // but tell the page this is a partial batch so it can offer a retry.
        partial = true
        next = ''
        hasMore = false
        break
      }
      if (contents.length === 0 && Array.isArray(result?.contents)) contents = shapeRankContents(result.contents)
      if (result?.content) actualContent = String(result.content)
      if (result?.board) actualBoard = String(result.board)
      for (const item of result?.items ?? []) {
        const id = String(item?.series_id ?? '')
        if (!id || rows.has(id)) continue
        rows.set(id, {
          id,
          title: String(item.title ?? ''),
          cover: String(item.cover_url ?? ''),
          episodes: Number(item.episode_count ?? 0),
          rank: Number(item.position ?? item.rank ?? 0),
          heat: String(item.score ?? ''),
          promoted: item.promoted === true,
        })
      }
      hasMore = result?.has_more === true && typeof result?.cursor === 'string' && result.cursor !== ''
      next = hasMore ? result.cursor : ''
      if (!hasMore || rows.size >= 16) break
    }
    return {
      items: [...rows.values()],
      cursor: next,
      hasMore: hasMore && rows.size > 0,
      partial,
      content: actualContent,
      board: actualBoard,
      contents,
    }
  }

  // ---- 备用片源（hghub）----------------------------------------------------
  // 第二个片源：HGhub 那套「单一信封接口」+ HLS（AES-128）。不签名、不登录、
  // 不建设备档案，所以接线比主片源薄得多。默认不用，`source: hghub` 才切过来。
  let hgClientPromise
  /** 当前线路。默认第一条固定线路，失败时换镜像。 */
  let hgLine = HGHUB_LINES[0].url
  function hgClient() {
    hgClientPromise ??= createHgClient({
      base: hgLine,
      timeoutMs: 25_000,
      // 上游按窗口限流；批量拉列表时给一点间隔更稳。
      minIntervalMs: 250,
    }).catch((error) => {
      hgClientPromise = undefined
      throw error
    })
    return hgClientPromise
  }

  /** 线路不可达时换一条镜像重试一次。 */
  async function withHgLine(fn) {
    const sdk = await hgClient()
    try {
      return await fn(sdk)
    } catch (error) {
      if (!['NETWORK', 'HTTP', 'EDGE_ERROR', 'BAD_JSON'].includes(error?.code)) throw error
      const next = await pickMirror(sdk.base).catch(() => undefined)
      if (!next) throw error
      logger.info?.(`[hghub] 线路 ${sdk.base} 失败，换 ${next}`)
      sdk.setBase(next)
      hgLine = next
      return fn(sdk)
    }
  }

  /** 从地址发布页挑一条可达的镜像（结果缓存五分钟）。 */
  let hgMirrors
  let hgMirrorsAt = 0
  async function pickMirror(skip) {
    if (!hgMirrors || Date.now() - hgMirrorsAt > 5 * 60_000) {
      const found = await fetchMirrors({ limit: 8 }).catch(() => undefined)
      hgMirrors = found?.items?.map((item) => item.url) ?? []
      hgMirrorsAt = Date.now()
    }
    const candidates = hgMirrors.filter((value) => value !== skip).slice(0, 4)
    if (candidates.length === 0) return undefined
    const probed = await probeLines(candidates)
    return probed.find((row) => row.ok)?.url
  }

  let hgGames = []
  let hgGamesAt = 0
  let hgRefreshing
  const hgManifests = new Map()

  /**
   * 首页聚合 + 第一页列表拼成一份目录：首页几栏质量最高（精选/最新/分类），
   * 不够 48 部再用全站列表补齐。只发两三个请求。
   */
  async function gatherHghub() {
    const seen = new Map()
    const push = (item) => {
      if (!item?.id || seen.has(item.id) || seen.size >= 48) return
      seen.set(item.id, {
        id: item.id,
        title: item.title,
        description: item.description ?? '',
        cover: item.cover,
        episodes: item.episodes,
        heat: item.hot,
      })
    }
    await withHgLine(async (sdk) => {
      const home = await sdk.home()
      for (const item of home.featured) push(item)
      for (const item of home.latest) push(item)
      for (const section of home.categories) for (const item of section.items) push(item)
      if (seen.size >= 24) return
      const feed = await sdk.feed({ page: 1, size: 40 })
      for (const item of feed.items) push(item)
    })
    return [...seen.values()].slice(0, 48)
  }

  function refreshHghub() {
    hgRefreshing ??= (async () => {
      try {
        const items = await gatherHghub()
        if (items.length > 0) {
          hgGames = items
          hgGamesAt = Date.now()
        }
      } catch (error) {
        logger.warn?.(`[hghub] feed refresh failed: ${error?.message ?? error}`)
      } finally {
        hgRefreshing = undefined
      }
    })()
    return hgRefreshing
  }

  async function handleHttp(request, response, url) {
    const send = (status, body, type = 'application/json; charset=utf-8') => {
      response.statusCode = status
      response.setHeader('content-type', type)
      response.setHeader('cache-control', 'no-store')
      response.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
    }
    const json = async (fn, timeoutMs = ROUTE_TIMEOUT_MS) => {
      try {
        // Bound every data route so a slow upstream never pins the request.
        const work = Promise.resolve().then(fn)
        const timer = ctx.get('timer')
        const limit = timer
          ? Promise.race([work, timer.timeout(timeoutMs).then(() => Promise.reject(Object.assign(new Error('上游响应超时'), { code: 'TIMEOUT' })))])
          : work
        send(200, await limit)
      } catch (error) {
        const detail = error?.status ? { code: error.code ?? 'HTTP', message: error.message } : shortError(error)
        send(error?.status ?? 502, { ok: false, error: detail })
      }
    }

    const path = url.pathname.slice(ROUTE_PREFIX.length) || '/'
    /** 这条请求走哪个片源：显式 `?source=` 优先，否则看配置。 */
    const usesHghub = (target) => {
      const asked = target.searchParams.get('source')
      if (asked === HGHUB_SOURCE) return true
      if (asked === 'hongguo') return false
      return readConfig().source === HGHUB_SOURCE
    }


    if (path === '/media') {
      const episodeId = safeId(url.searchParams.get('episode'))
      if (!episodeId) return send(400, { ok: false, error: { message: 'bad episode' } })
      return serveMedia(request, response, episodeId, url.searchParams.get('q') ?? readConfig().quality)
    }

    // ---- media: manifests are rewritten, segments stream through unchanged
    if (path === '/stream' || path === '/playlist') {
      if (path === '/playlist') {
        try {
          const served = await playbackManifest()
          response.statusCode = 200
          response.setHeader('content-type', served.type)
          response.setHeader('cache-control', 'no-store')
          return response.end(served.body)
        } catch (error) {
          return send(error?.status ?? 502, { ok: false, error: { message: String(error?.message ?? error) } })
        }
      }
      const upstream = url.searchParams.get('u')
      let access
      try {
        access = await proxyStream(upstream ?? '')
      } catch (error) {
        return send(error.status ?? 400, { ok: false, error: { message: error.message } })
      }
      // A cached manifest answers a stale signature: its own segment URLs
      // still carry the signature that was current when it was fetched.
      const cached = manifestCache.get(access.absolute)
      if (cached && /mpegurl|dash|m3u8|mpd/.test(access.absolute) && !request.headers.range) {
        response.statusCode = 200
        response.setHeader('content-type', cached.type)
        response.setHeader('cache-control', 'no-store')
        return response.end(cached.body)
      }
      const range = request.headers.range
      let upstreamResponse
      try {
        upstreamResponse = await fetch(access.absolute, {
          headers: range ? { range } : {},
          redirect: 'follow',
          signal: AbortSignal.timeout(30_000),
        })
      } catch (error) {
        return send(502, { ok: false, error: { message: String(error?.message ?? error) } })
      }
      const type = upstreamResponse.headers.get('content-type') ?? ''
      const isManifest =
        /mpegurl|dash\+xml/.test(type) ||
        /\.(m3u8|mpd)(\?|$)/.test(access.absolute)
      if (isManifest && upstreamResponse.ok) {
        upstreamResponse.body?.cancel().catch(() => {})
        const served = await serveManifest(access)
        response.statusCode = 200
        response.setHeader('content-type', served.type)
        response.setHeader('cache-control', 'no-store')
        response.end(served.body)
        return
      }
      response.statusCode = upstreamResponse.status
      for (const header of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified']) {
        const value = upstreamResponse.headers.get(header)
        if (value) response.setHeader(header, value)
      }
      response.setHeader('cache-control', 'public, max-age=3600')
      response.setHeader('access-control-allow-origin', '*')
      if (!upstreamResponse.body || request.method === 'HEAD') {
        response.end()
        return
      }
      const reader = upstreamResponse.body.getReader()
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          response.write(Buffer.from(value))
        }
      } catch {
        // The player aborted a seek; nothing to report.
      } finally {
        reader.cancel().catch(() => {})
        response.end()
      }
      return
    }

    if (path === '/hghub-manifest') {
      const episodeId = url.searchParams.get('episode') ?? ''
      const parsed = parseEpisodeId(episodeId)
      if (!parsed) return send(400, { ok: false, error: { message: 'bad episode' } })
      const cached = hgManifests.get(episodeId)
      if (cached && Date.now() - cached.at < 45_000) {
        response.statusCode = 200
        response.setHeader('content-type', 'application/vnd.apple.mpegurl')
        response.setHeader('cache-control', 'no-store')
        return response.end(cached.body)
      }
      try {
        const body = await withHgLine(async (sdk) => {
          const info = await sdk.getPlay(parsed.videoId, parsed.ep)
          const upstream = await fetch(info.videoUrl, {
            headers: { 'user-agent': sdk.userAgent, referer: `${new URL(info.videoUrl).origin}/` },
            signal: AbortSignal.timeout(30_000),
          })
          if (!upstream.ok) throw Object.assign(new Error(`播放列表 HTTP ${upstream.status}`), { status: 502, code: 'PLAYLIST_HTTP' })
          return rewriteManifest(await upstream.text(), info.videoUrl)
        })
        hgManifests.set(episodeId, { body, at: Date.now() })
        while (hgManifests.size > 32) hgManifests.delete(hgManifests.keys().next().value)
        response.statusCode = 200
        response.setHeader('content-type', 'application/vnd.apple.mpegurl')
        response.setHeader('cache-control', 'no-store')
        return response.end(body)
      } catch (error) {
        return send(error?.status ?? 502, { ok: false, error: { code: error?.code, message: String(error?.message ?? error) } })
      }
    }

    if (path === '/config') {
      return json(async () => {
        const current = readConfig()
        return {
          panelWidth: current.panelWidth,
          source: current.source,
          quality: current.quality,
          qualities: ['auto', '360p', '480p', '540p', '720p', '1080p'],
          sources: ['hongguo', HGHUB_SOURCE],
          searchTerms: current.searchTerms,
          profilePath,
        }
      })
    }

    // ---- account: SMS login and the video shelf (收藏) --------------------
    if (path === '/account') {
      return json(async () => {
        const account = await loadAccount()
        return account ? accountView(account) : { loggedIn: false }
      })
    }

    if (path === '/login/send' && request.method === 'POST') {
      return json(async () => {
        const body = await readJsonBody(request)
        const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 32) : ''
        if (!phone) throw Object.assign(new Error('请输入手机号'), { status: 400 })
        const sdk = await client()
        try {
          return await sdk.accountSendCode(phone)
        } catch (error) {
          throw Object.assign(new Error(error?.message ?? '验证码发送失败'), { status: 400, code: error?.code })
        }
      })
    }

    if (path === '/login/verify' && request.method === 'POST') {
      return json(async () => {
        const body = await readJsonBody(request)
        const code = typeof body?.code === 'string' ? body.code.trim().slice(0, 12) : ''
        if (!code) throw Object.assign(new Error('请输入验证码'), { status: 400 })
        const sdk = await client()
        let credentials
        try {
          credentials = await sdk.accountVerifyCode(code)
        } catch (error) {
          throw Object.assign(new Error(error?.message ?? '验证码校验失败'), { status: 400, code: error?.code })
        }
        let profile
        try {
          profile = await sdk.accountProfile(credentials)
        } catch (error) {
          throw Object.assign(new Error(error?.message ?? '登录态没有通过红果验证'), { status: 502, code: error?.code })
        }
        const registered = await ensureRegisteredDevice(sdk)
        const account = {
          cookie: credentials.cookie,
          deviceId: registered?.deviceId ?? credentials.deviceId,
          installId: registered?.installId ?? credentials.installId,
          device: registered?.device ?? { device_id: credentials.deviceId, iid: credentials.installId },
          profile: { id: profile.id, nickname: profile.nickname, avatar: profile.avatarUrl ?? '' },
        }
        await saveAccount(account)
        return accountView(account)
      })
    }

    if (path === '/logout' && request.method === 'POST') {
      return json(async () => {
        const sdk = await client().catch(() => undefined)
        if (sdk?.accountLogout) await sdk.accountLogout().catch(() => {})
        await forgetAccount()
        return { loggedIn: false }
      })
    }

    if (path === '/favorites') {
      return json(async () => {
        const account = await requireAccount()
        const sdk = await client()
        try {
          return { items: favoriteRows(await sdk.accountFavorites(await accountCredentials(account, sdk))) }
        } catch (error) {
          if (isAuthFailure(error)) await forgetAccount()
          throw error
        }
      })
    }

    if (path === '/history') {
      return json(async () => {
        const account = await requireAccount()
        const sdk = await client()
        try {
          const rows = await sdk.accountHistory(await accountCredentials(account, sdk))
          return {
            items: (rows ?? []).map((row) => ({
              id: String(row?.seriesId ?? ''),
              title: String(row?.title ?? '') || `剧集 ${row?.seriesId ?? ''}`,
              cover: typeof row?.cover === 'string' ? row.cover : '',
              episodes: Math.max(0, Number(row?.episodeCount) || 0),
              episodeId: String(row?.episodeId ?? ''),
              episodeIndex: Math.max(0, Number(row?.episodeIndex) || 0),
              // 云端进度是毫秒，页面按秒显示。
              position: Math.max(0, Math.round((Number(row?.position) || 0) / 1000)),
              duration: Math.max(0, Math.round((Number(row?.duration) || 0) / 1000)),
              updatedAt: Math.max(0, Number(row?.updatedAt) || 0),
            })).filter((row) => /^[0-9]{1,30}$/.test(row.id)),
          }
        } catch (error) {
          if (isAuthFailure(error)) await forgetAccount()
          throw error
        }
      })
    }

    if (path === '/favorite' && request.method === 'POST') {
      return json(async () => {
        const body = await readJsonBody(request)
        const id = typeof body?.id === 'string' ? body.id : ''
        if (!isAccountId(id)) throw Object.assign(new Error('剧集编号无效'), { status: 400 })
        if (typeof body?.add !== 'boolean') throw Object.assign(new Error('缺少收藏操作'), { status: 400 })
        if (favoriteBusy.has(id)) throw Object.assign(new Error('这次收藏还在处理中，请稍候'), { status: 409 })
        favoriteBusy.add(id)
        try {
          const account = await requireAccount()
          const sdk = await client()
          const credentials = await accountCredentials(account, sdk)
          const before = favoriteRows(await sdk.accountFavorites(credentials))
          if (before.some((row) => row.id === id) === body.add) {
            return { changed: false, confirmed: true, items: before }
          }
          // 写入不重试：code 0 只是受理，结果以再次读取的收藏列表为准。
          // 取消收藏按书架条目的原始 book_type 写回，混合书架不会删错类型。
          const row = before.find((item) => item.id === id)
          await sdk.accountSetFavorite(credentials, id, body.add, row?.bookType ?? 2)
          let after
          try {
            after = favoriteRows(await sdk.accountFavorites(credentials))
          } catch (error) {
            if (isAuthFailure(error)) await forgetAccount()
            throw Object.assign(new Error('收藏写入已送出，但确认读取失败；不会自动重试，请稍后刷新核对'), { status: 502, code: error?.code })
          }
          const confirmed = after.some((row) => row.id === id) === body.add
          return { changed: true, confirmed, items: after }
        } catch (error) {
          if (isAuthFailure(error)) await forgetAccount()
          throw error
        } finally {
          favoriteBusy.delete(id)
        }
      })
    }

    if (path === '/running') {
      const agents = ctx.get('agents')
      const list = agents?.list?.() ?? []
      return json(async () => ({
        running: list.some((agent) => agent?.status === 'running'),
        sessions: list.length,
      }))
    }

    if (path === '/feed') {
      if (usesHghub(url)) {
        return json(async () => {
          if (hgGames.length > 0 && Date.now() - hgGamesAt < 15 * 60_000) return { items: hgGames }
          if (hgGames.length > 0) {
            refreshHghub()
            return { items: hgGames }
          }
          await refreshHghub()
          if (hgGames.length === 0) throw Object.assign(new Error('暂时拿不到备用片源的剧集列表'), { code: 'UNAVAILABLE' })
          return { items: hgGames }
        })
      }
      const wantsMore = url.searchParams.get('more') === '1'
      return json(async () => {
        if (wantsMore) {
          // 换一批 at the end of the list: continue the discover cursor and
          // answer with the grown list. One grow is shared by double clicks.
          const sdk = await client()
          feedGrowPromise ??= feedGrow(sdk).finally(() => {
            feedGrowPromise = undefined
          })
          await feedGrowPromise
          if (games.length === 0) throw Object.assign(new Error('暂时拿不到剧集列表'), { code: 'UNAVAILABLE' })
          return { items: games, more: !feedDone }
        }
        if (games.length > 0 && Date.now() - gamesAt < 15 * 60_000) return { items: games, more: !feedDone }
        // A list built a moment ago is good enough while a refresh runs: the
        // SDK is slow on a cold device, and the page must not wait for it twice.
        if (games.length > 0) {
          refreshFeed()
          return { items: games, more: !feedDone }
        }
        // A warm-up already running answers this request too.
        await refreshFeed()
        if (games.length === 0) throw Object.assign(new Error('暂时拿不到剧集列表'), { code: 'UNAVAILABLE' })
        return { items: games, more: !feedDone }
      })
    }

    // ---- 分类浏览与热播榜：面板和列表都来自 SDK 自己的筛选/榜单接口 ----
    if (path === '/filters' || path === '/browse' || path === '/rank') {
      if (usesHghub(url)) {
        return send(400, { ok: false, error: { code: 'PARAM_INVALID', message: '分类与热播榜只支持红果片源' } })
      }
    }

    if (path === '/filters') {
      const genre = url.searchParams.get('genre') ?? ''
      if (genre && !GENRES.has(genre)) {
        return send(400, { ok: false, error: { code: 'PARAM_INVALID', message: 'bad genre' } })
      }
      return json(async () => ({ rows: await loadFilterPanel(genre) }))
    }

    if (path === '/browse') {
      const genre = url.searchParams.get('genre') ?? ''
      if (!GENRES.has(genre)) {
        return send(400, { ok: false, error: { code: 'PARAM_INVALID', message: 'bad genre' } })
      }
      const cursorToken = (url.searchParams.get('cursor') ?? '').slice(0, 80)
      const selections = { genre: [genre] }
      for (const key of FILTER_ROWS) {
        if (key === 'genre') continue
        const value = url.searchParams.get('f_' + key)
        if (value && value.length <= 64) selections[key] = [value]
      }
      return json(async () => {
        const cacheKey = 'browse:' + genre + ':' + JSON.stringify(selections) + ':' + cursorToken
        const warm = warmBrowse(cacheKey, BROWSE_TTL.list)
        if (warm) return { ...warm, cursor: rememberCursor('browse:' + genre, warm.cursor) }
        const cursor = resolveCursor(cursorToken)
        const page = await browseCached(cacheKey, BROWSE_TTL.list, () => loadBrowsePage(genre, selections, cursor))
        return { ...page, cursor: rememberCursor('browse:' + genre, page.cursor) }
      })
    }

    if (path === '/rank') {
      const content = (url.searchParams.get('content') ?? 'all').slice(0, 60)
      const board = (url.searchParams.get('board') ?? '').slice(0, 60)
      const cursorToken = (url.searchParams.get('cursor') ?? '').slice(0, 80)
      if (!RANK_ID.test(content) || (board !== '' && !RANK_ID.test(board))) {
        return send(400, { ok: false, error: { code: 'PARAM_INVALID', message: 'bad rank' } })
      }
      return json(async () => {
        const cacheKey = 'rank:' + content + ':' + board + ':' + cursorToken
        const warm = warmBrowse(cacheKey, BROWSE_TTL.rank)
        if (warm) return { ...warm, cursor: rememberCursor('rank:' + content + ':' + board, warm.cursor) }
        const cursor = resolveCursor(cursorToken)
        const page = await browseCached(cacheKey, BROWSE_TTL.rank, () => loadRankPage(content, board, cursor))
        return { ...page, cursor: rememberCursor('rank:' + content + ':' + board, page.cursor) }
      })
    }

    // Real search on the service, not a filter over the cached list.
    // One page is a handful of rows, so the cursor is passed both ways: the
    // first call shows results at once, the client walks the rest.
    if (path === '/search') {
      const keyword = (url.searchParams.get('q') ?? '').trim().slice(0, 40)
      const cursor = (url.searchParams.get('cursor') ?? '').trim().slice(0, 32)
      if (!keyword) return send(400, { ok: false, error: { message: 'empty query' } })
      if (usesHghub(url)) {
        return json(async () => {
          const page = await withHgLine((sdk) => sdk.search(keyword, { page: 1, size: 24 }))
          return {
            items: (page?.items ?? []).map((item) => ({
              id: item.id,
              title: item.title,
              description: item.description ?? '',
              cover: item.cover,
              episodes: item.episodes,
            })),
          }
        })
      }
      return json(async () => {
        const sdk = await client()
        const search = () => sdk.search(keyword, cursor ? { cursor } : {})
        let page
        try {
          page = await search()
        } catch (error) {
          if (error?.code !== 'ANONYMOUS_LIMITED') throw error
          // The anonymous device ran out; a fresh one answers the same query.
          await sdk.resetDevice()
          page = await search()
        }
        const seen = new Map()
        for (const item of page?.items ?? []) mergeRows(seen, item)
        const rows = [...seen.values()]
        // Search rows carry no poster; the cached list or the series detail does.
        const known = new Map(games.map((row) => [row.id, row.cover]))
        await Promise.all(
          rows.map(async (row) => {
            if (row.cover) return
            row.cover = known.get(row.id) ?? searchCovers.get(row.id)
            if (row.cover) return
            try {
              const detail = await sdk.getSeries(row.id)
              if (detail?.cover_url) {
                row.cover = detail.cover_url
                searchCovers.set(row.id, detail.cover_url)
              }
            } catch {
              // A drama without a poster still shows, with the placeholder.
            }
          }),
        )
        return { items: rows, cursor: page?.cursor ?? '', hasMore: page?.has_more === true }
      })
    }

    if (path === '/series') {
      return json(async () => {
        const id = url.searchParams.get('id')
        if (!id) throw Object.assign(new Error('missing id'), { status: 400 })
        if (usesHghub(url)) {
          // 详情里直接带分集列表，一次请求就够。
          const detail = await withHgLine((sdk) => sdk.getVideo(id))
          const known = hgGames.find((row) => String(row.id) === String(id))
          return {
            series: {
              id: detail.id,
              title: detail.title,
              description: detail.description,
              cover: detail.cover || known?.cover,
              episodes: detail.episodes,
            },
            episodes: detail.episodeList.map((ep) => ({
              // 本片源没有单集 id，用 `{videoId}_{ep}` 拼一个稳定的复合 id。
              id: makeEpisodeId(detail.id, ep.number),
              number: ep.number,
              title: ep.title,
              playable: ep.playable,
            })),
          }
        }
        const cached = seriesCache.get(id)
        if (cached && Date.now() - cached.at < SERIES_CACHE_TTL) return cached.value
        try {
          const sdk = await client()
          const known = games.find((item) => item.id === id)
          // Both getSeries and listEpisodes read the same video_detail payload.
          // A feed row already carries everything the page shows, so only ids
          // from outside the feed need the separate detail read; when it is
          // needed it runs alongside the episode read instead of before it.
          const [series, episodes] = await Promise.all([
            known?.title ? Promise.resolve(known) : sdk.getSeries(id).catch(() => undefined),
            sdk.listEpisodes(id),
          ])
          const value = {
            series: series ?? known ?? { id },
            episodes: (episodes.items ?? []).map((episode) => ({
              id: episode.id,
              number: episode.number,
              title: episode.title,
              cover: episode.cover_url,
              playable: episode.playable !== false,
            })),
          }
          if (value.episodes.length > 0) rememberSeries(id, value)
          return value
        } catch (error) {
          // The source hiccuped but a recent copy still lets the user watch.
          if (cached) return cached.value
          throw error
        }
      }, SERIES_TIMEOUT_MS)
    }

    if (path === '/play') {
      return json(async () => {
        const episodeId = url.searchParams.get('episode')
        if (!episodeId) throw Object.assign(new Error('missing episode'), { status: 400 })
        const seriesId = url.searchParams.get('series') ?? undefined
        if (usesHghub(url)) {
          const parsed = parseEpisodeId(episodeId)
          if (!parsed) throw Object.assign(new Error('bad episode'), { status: 400 })
          const info = await withHgLine((sdk) => sdk.getPlay(parsed.videoId, parsed.ep))
          return {
            episodeId,
            seriesId,
            duration: info.duration,
            preview: false,
            // 标准 HLS + AES-128：key 由 hls.js 自己向 CDN 取，Host 只改写清单，
            // 所以既不需要 ffmpeg，也不占 media/ 缓存。
            protected: false,
            sources: [
              {
                definition: 'HLS',
                kind: 'hlsjs',
                url: `${ROUTE_PREFIX}/hghub-manifest?episode=${encodeURIComponent(episodeId)}`,
              },
            ],
          }
        }
        // A decrypted copy already on disk plays even while the source is
        // refusing play models: no device, no key, no network.
        const requested = url.searchParams.get('quality') ?? url.searchParams.get('q') ?? readConfig().quality
        const cached = await cachedEpisode(episodeId, requested)
        const byPixels = (a, b) =>
          (Number(b.width) || 0) * (Number(b.height) || 0) - (Number(a.width) || 0) * (Number(a.height) || 0)
        if (cached) {
          // The decryptor caches the rendition that was played first (`auto`
          // = 1080p), so a shelf hit usually has a single file. Offer the whole
          // ladder again — every rendition decrypts on demand through /media —
          // but never stall a cached episode behind the network: the answer is
          // asked once per episode per session and learned for later opens.
          let tags = cached.tags
          if (tags.length === 1) {
            let definitions = episodeLadders.get(episodeId)
            if (!definitions) {
              const pending = loadStream(episodeId)
                .then((resolved) => {
                  const files = (resolved.playback?.streams ?? [])
                    .filter((stream) => stream.url && !stream.hls && !stream.dash)
                    .sort(byPixels)
                  const list = [...new Set(files.map((stream) => stream.definition).filter(Boolean))]
                  // Remember even a one-entry ladder: otherwise every open of a
                  // single-rendition episode asks the source again.
                  if (list.length > 0) {
                    if (episodeLadders.size >= 64) episodeLadders.delete(episodeLadders.keys().next().value)
                    episodeLadders.set(episodeId, list)
                  }
                  return list
                })
                .catch(() => undefined)
              definitions = await Promise.race([
                pending,
                new Promise((resolve) => setTimeout(() => resolve(undefined), 1500)),
              ])
            }
            if (definitions?.length > 1) {
              tags = [cached.tag, ...definitions.filter((definition) => definition !== cached.tag)]
            }
          }
          return {
            episodeId,
            seriesId,
            duration: 0,
            protected: false,
            decrypted: true,
            cached: true,
            quality: cached.tag,
            sources: tags.map((tag) => ({
              definition: tag,
              kind: 'file',
              url: `${ROUTE_PREFIX}/media?episode=${encodeURIComponent(episodeId)}&q=${encodeURIComponent(tag)}`,
            })),
          }
        }
        const result = await loadStream(episodeId)
        const playback = result.playback
        const streams = (playback.streams ?? []).filter((stream) => stream.url)
        const kindOf = (stream) => (stream.hls ? 'hls' : stream.dash ? 'dash' : 'file')
        const pick = (kind) => streams.find((stream) => kindOf(stream) === kind)
        const ordered = STREAM_PREFERENCE.map(pick).filter(Boolean)
        const chosen = ordered[0]
        if (!chosen) throw Object.assign(new Error('没有可用的清晰度'), { code: 'CONTENT_UNAVAILABLE' })
        const access = await proxyStream(chosen.url)
        const wanted = url.searchParams.get('quality') ?? url.searchParams.get('q') ?? readConfig().quality
        const wantedFile = chooseStream(streams.filter((stream) => kindOf(stream) === 'file'), wanted)
        const fileStream = wantedFile ?? pick('file')
        const decryptable =
          playback.protected === true && fileStream && safeId(playback.episode_id ?? episodeId) && rememberKey(playback.episode_id ?? episodeId, result, fileStream)
        if (decryptable) {
          const id = playback.episode_id ?? episodeId
          // Start now: by the time the element asks, most of the work is done.
          decryptEpisode(id, wanted).catch(() => {})
          // Every rendition decrypts with the same content key, so offer the
          // whole ladder and let the player's own picker switch between them.
          // The chosen rendition goes first: the Client falls back to
          // `sources[0]` whenever no explicit quality has been picked yet.
          const rest = streams.filter((stream) => kindOf(stream) === 'file').sort(byPixels)
          // Put the chosen rendition first rather than sorting it there: a
          // comparator cannot express "a wins" without breaking the sort for
          // the element compared against itself.
          const ladder = [fileStream, ...rest.filter((stream) => stream.definition !== fileStream.definition)]
          return {
            episodeId: id,
            seriesId,
            duration: playback.duration_seconds,
            expiresAt: playback.expires_at,
            protected: true,
            decrypted: true,
            device: result.device,
            quality: fileStream.definition,
            sources: ladder.map((stream) => ({
              definition: stream.definition,
              kind: 'file',
              url: `${ROUTE_PREFIX}/media?episode=${encodeURIComponent(id)}&q=${encodeURIComponent(stream.definition)}`,
            })),
          }
        }
        // A `file` model can carry several renditions; `ordered` keeps one per
        // kind, which collapsed the quality row to a single pill. Keep every
        // file rendition (best first) plus one stream per streaming kind.
        const fileStreams = streams.filter((stream) => kindOf(stream) === 'file').sort(byPixels)
        const exposed = []
        const seen = new Set()
        for (const stream of STREAM_PREFERENCE.flatMap((kind) =>
          kind === 'file' ? fileStreams : [pick(kind)].filter(Boolean),
        )) {
          const key = `${kindOf(stream)}:${stream.definition}`
          if (seen.has(key)) continue
          seen.add(key)
          exposed.push(stream)
        }
        return {
          episodeId: playback.episode_id,
          seriesId,
          duration: playback.duration_seconds,
          expiresAt: playback.expires_at,
          protected: playback.protected === true,
          device: result.device,
          // Protected (DRM) streams are handed to the MediaSource players in the
          // page, which demux and supply the coded frames to the browser
          // decoder; the content key itself never reaches the page.
          sources: exposed.map((stream) => ({
            definition: stream.definition,
            kind: kindOf(stream),
            url: `${ROUTE_PREFIX}/stream?u=${encodeURIComponent(stream.url)}`,
          })),
        }
      })
    }

    // ---- bullet comments: the platform's own, one 64-second window per ask
    if (path === '/danmaku') {
      return json(async () => {
        // The alternate source has its own episodes and no comment endpoint.
        if (usesHghub(url)) return { items: [], startMs: 0, hasMore: false, unavailable: true }
        const seriesId = safeId(url.searchParams.get('series'))
        const episodeId = safeId(url.searchParams.get('episode'))
        if (!seriesId || !episodeId) throw Object.assign(new Error('bad danmaku ids'), { status: 400 })
        const requested = Math.max(0, Math.floor(Number(url.searchParams.get('start')) || 0))
        const bucket = Math.floor(requested / DANMAKU_WINDOW_MS) * DANMAKU_WINDOW_MS
        const key = `${episodeId}:${bucket}`
        const cached = danmakuCache.get(key)
        if (cached && Date.now() - cached.at < DANMAKU_CACHE_TTL_MS) return cached.page
        const page = await queueDanmaku(async () => {
          const sdk = await client()
          const result = await sdk.listDanmaku(seriesId, episodeId, { startMs: bucket })
          const items = (result.items ?? [])
            .filter((item) => Number.isFinite(Number(item?.offset_ms)) && typeof item?.text === 'string' && item.text.trim())
            .map((item) => ({
              id: String(item.id ?? ''),
              text: String(item.text).slice(0, 200),
              offsetMs: Math.max(0, Number(item.offset_ms)),
              likes: Math.max(0, Number(item.likes ?? 0)) || 0,
            }))
          const startMs = Number(result.start_ms)
          const endMs = Number(result.end_ms)
          return {
            items,
            startMs: Number.isFinite(startMs) ? Math.max(0, startMs) : bucket,
            endMs: Number.isFinite(endMs) && endMs > 0 ? endMs : undefined,
            total: Number.isFinite(Number(result.total)) ? Number(result.total) : undefined,
            hasMore: result.has_more === true,
          }
        })
        rememberDanmaku(key, page)
        return page
      })
    }

    // Hand the player to the user's default browser: the shell denies window.open.
    if (path === '/open' && request.method === 'POST') {
      // A browser started here belongs to this machine. For a remote client that
      // would open the window where nobody is looking, so the page keeps the
      // job in that case and opens the window itself.
      const remote = String(request.socket?.remoteAddress ?? '')
      if (!/^(::1|::ffff:127\.0\.0\.1|127\.0\.0\.1)$/.test(remote)) {
        return send(409, { ok: false, error: { message: 'remote client: open the window from the page' } })
      }
      return json(async () => {
        const body = await readJsonBody(request)
        const params = new URLSearchParams()
        for (const key of ['series', 'episode']) {
          const value = body?.[key]
          if (typeof value === 'string' && WINDOW_ID.test(value)) params.set(key, value)
        }
        const at = Number(body?.at)
        if (Number.isFinite(at) && at > 0) params.set('at', String(Math.floor(at)))
        const proto = String(request.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim()
        const host = String(request.headers.host ?? '127.0.0.1:64866')
        const target = `${proto === 'https' ? 'https' : 'http'}://${host}${WINDOW_PREFIX}${params.toString() ? `?${params.toString()}` : ''}`
        await launchBrowser(target)
        return { opened: target }
      })
    }

    response.statusCode = 404
    response.end('{"ok":false,"error":{"message":"not found"}}')
  }

  // Build the list once at startup so the first page view does not wait for a
  // cold anonymous device.
  refreshFeed()
  // 备用片源只在被设成默认时才预热（它没有冷设备的问题，第一次切换自己会拉）。
  ready.then(() => { if (readConfig().source === HGHUB_SOURCE) refreshHghub() }).catch(() => {})

  // The Web server is optional in non-web profiles; everything else still works.
  ctx.inject(['webServer'], (web) => {
    const guard = (fn) => (request, response) =>
      Promise.resolve(fn(request, response)).catch((error) => {
        logger.warn?.(`[hongguo] route error: ${error?.stack ?? error}`)
        if (!response.headersSent) response.statusCode = 500
        response.end()
      })
    const data = guard((request, response) =>
      handleHttp(request, response, new URL(request.url, `http://${request.headers.host ?? 'localhost'}`)),
    )
    const vendor = guard(serveVendor)
    const cover = guard((request, response) =>
      serveCover(request, response, new URL(request.url, `http://${request.headers.host ?? 'localhost'}`)),
    )
    const windowed = guard((request, response) =>
      serveWindow(request, response, new URL(request.url, `http://${request.headers.host ?? 'localhost'}`)),
    )
    // One effect owns every route, so unloading the plugin frees them together.
    const dispose = ctx.effect(
      () => {
        // Since DSH 0.3.0 a route defaults to `auth: 'required'`, which the
        // standalone window cannot satisfy: `/open` starts the user's own
        // browser, which carries no DSH cookie. Each route therefore states its
        // policy, and the router matches the longest prefix first, so these four
        // never fall through to one another.
        const stops = [
          // Data routes: browsing is anonymous, decryption and account state
          // stay behind a Peer. The selector decides per request.
          web.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler: data, auth: routeAuth }),
          // Player libraries the window imports; static package files.
          web.webServer.register({ kind: 'prefix', path: VENDOR_PREFIX, handler: vendor, auth: 'anonymous' }),
          // Poster proxy: restricted to the platform's own image hosts, so it
          // can only ever fetch a cover.
          web.webServer.register({ kind: 'prefix', path: COVER_PREFIX, handler: cover, auth: 'anonymous' }),
          // The window's own three files — the reason it can load at all.
          // Before the API prefix in intent, though the router prefers the
          // longest match: `/api/hongguo/window` is its own document.
          web.webServer.register({ kind: 'prefix', path: WINDOW_PREFIX, handler: windowed, auth: 'anonymous' }),
        ]
        return () => stops.forEach((stop) => stop())
      },
      'hongguo: routes',
    )
    return dispose
  })

}
