/**
 * ACP health checks for one configured target.
 *
 * Two levels:
 * - `probe`: spawn the target, run `initialize` + `session/new`, dispose. Costs
 *   no model tokens; used for the availability dot and the model list.
 * - `verify`: the same handshake, then one short `session/prompt`, so the agent
 *   actually answers. This costs model tokens and is the only real "does it
 *   work end to end" check.
 *
 * Both report **facts only** — which step failed, the raw error, and the tail of
 * the child's stderr. Failures are not classified into advice: the main agent
 * analyses them in conversation, so a new CLI failure mode needs no plugin
 * update.
 *
 * This is a client-side health check, not a second ACP driver: real
 * delegations always go through the official `@deepseek-ai/dsh-subagent-acp`
 * provider.
 *
 * @module dsh-subagent-acp-ui/probe
 */
import { accessSync, constants, existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { Readable, Writable } from 'node:stream'
import {
  ClientSideConnection,
  ndJsonStream,
  PROTOCOL_VERSION,
} from '@agentclientprotocol/sdk'

/** How many trailing stderr characters are kept for diagnosis. */
const STDERR_TAIL_LIMIT = 1_500

/** Prompt sent by the token-costing verify pass. */
export const VERIFY_PROMPT = '只回复两个字：收到'

/** User-level install dirs probed after the process PATH. GUI and service
 * launches inherit a minimal PATH that misses `~/.local/bin` and the
 * Homebrew prefix, even though a login shell finds them. */
const EXTRA_BIN_DIRS = process.platform === 'win32'
  ? []
  : [
      resolve(homedir(), '.local/bin'),
      resolve(homedir(), '.opencode/bin'),
      resolve(homedir(), '.kimi-code/bin'),
      resolve(homedir(), '.mimocode/bin'),
      resolve(homedir(), '.qoder-cn/bin'),
      resolve(homedir(), '.qoder/bin'),
      resolve(homedir(), '.minimax-code/bin'),
      resolve(homedir(), '.codebuddy/bin'),
      '/opt/homebrew/bin',
      '/usr/local/bin',
      resolve(homedir(), 'bin'),
    ]

/** Whether a launch command goes through npm's package runner (slow cold start). */
export function isNpxCommand(command) {
  const name = String(command ?? '').trim().toLowerCase()
  return name === 'npx' || name === 'npx.cmd' || name === 'npx.exe'
}

/** Derive the bin name an npm package installs (heuristic: last path segment
 * of the package name, without scope or version). `@scope/name@ver` → `name`,
 * `name@ver` → `name`. The true bin may differ; this is only a PATH probe. */
function npmBinName(pkg) {
  if (pkg.startsWith('@')) {
    const scoped = pkg.split('@', 2)[1]
    return scoped?.split('/').pop()
  }
  return pkg.split('@')[0]
}

/**
 * Locate an executable on PATH plus the user-level install dirs.
 * On Windows a `.cmd` shim is followed to the executable it launches.
 *
 * @param bin - bare command name.
 * @returns the absolute executable path, or undefined when not found.
 */
export function whichExecutable(bin) {
  const trimmed = String(bin ?? '').trim()
  if (trimmed === '' || /[\\/:]/.test(trimmed)) return undefined
  const dirs = [
    ...String(process.env.PATH ?? '').split(delimiter).filter(dir => dir !== ''),
    ...EXTRA_BIN_DIRS,
  ]
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : ['']
  for (const ext of exts) {
    for (const dir of dirs) {
      const candidate = join(dir, trimmed + ext)
      if (!existsSync(candidate)) continue
      if (ext === '.exe' || ext === '') {
        try {
          accessSync(candidate, constants.X_OK)
          return candidate
        } catch {
          continue
        }
      }
      return executableBehindShim(candidate) ?? candidate
    }
  }
  return undefined
}

/**
 * Resolve a bare command name to an executable that can actually be spawned.
 *
 * npm installs `.cmd` shims on Windows and those shims cannot be spawned
 * without a shell, so a bare `opencode` dies within a few hundred milliseconds.
 * A real `.exe` on PATH wins; otherwise the shim is read and the executable it
 * launches is returned.
 *
 * @param command - configured command, bare name or path.
 * @returns the resolved executable, or the input when nothing better is found.
 */
export function resolveExecutable(command) {
  const trimmed = String(command ?? '').trim()
  if (trimmed === '' || /[\\/:]/.test(trimmed)) return trimmed
  return whichExecutable(trimmed) ?? trimmed
}

/**
 * Rewrite a `npx -y <pkg> [args…]` spawn to use the package's bin directly
 * when it is already in PATH, avoiding an npm fetch. Settings still store the
 * `npx` form (portable); the rewrite is a spawn-time optimization.
 *
 * @param command - configured launch command.
 * @param args - configured launch arguments.
 * @returns the effective command and arguments.
 */
function resolveNpxShortcut(command, args) {
  if (command !== 'npx' && command !== 'npx.cmd') return { command, args: [...args] }
  const idx = args.findIndex(a => a === '-y' || a === '--yes')
  if (idx < 0 || idx + 1 >= args.length) return { command, args: [...args] }
  const pkg = args[idx + 1]
  if (typeof pkg !== 'string' || pkg.length === 0) return { command, args: [...args] }
  const rest = args.slice(idx + 2)
  const bin = npmBinName(pkg)
  if (bin === undefined) return { command, args: [...args] }
  const resolved = whichExecutable(bin)
  if (resolved === undefined) return { command, args: [...args] }
  return { command: resolved, args: rest }
}

/**
 * Resolve one target's launch spec for spawning: apply the `npx -y` PATH
 * shortcut, then resolve a bare command to an executable path.
 *
 * @param command - configured launch command.
 * @param args - configured launch arguments.
 * @returns the spawnable command and arguments.
 */
export function resolveSpawnSpec(command, args) {
  const shortcut = resolveNpxShortcut(command, Array.isArray(args) ? args : [])
  const resolved = resolveExecutable(shortcut.command)
  const isCmdShim = process.platform === 'win32' && /\.(cmd|bat)$/i.test(resolved)
  if (isCmdShim) {
    // A Windows `.cmd`/`.bat` shim is a script, not a PE image: spawn it
    // through cmd.exe, otherwise CreateProcess fails or opens a console.
    return {
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', resolved, ...shortcut.args],
    }
  }
  return {
    command: resolved,
    args: shortcut.args,
  }
}

/**
 * Resolve one preset's launch contract for this host.
 *
 * Built-in presets describe a native CLI invocation plus an npm `npx`
 * fallback. On Windows a native npm `.cmd` shim must go through `cmd /c`, so
 * a preset may carry `winCommand`/`winArgs`. When the native command is not
 * installed the fallback launches the package through `npx`, which works on
 * every platform and lets a fresh install add an agent without a global
 * install.
 *
 * @param preset - one preset entry from adapters/agents.json.
 * @returns the preset with `command`, `args`, `env` resolved for this host.
 */
export function resolvePresetLaunch(preset) {
  if (preset === null || typeof preset !== 'object') return preset
  const isWindows = process.platform === 'win32'
  const names = [
    typeof preset.command === 'string' ? preset.command : '',
    ...(Array.isArray(preset.aliases) ? preset.aliases.map(String) : []),
  ].map(name => name.trim()).filter(name => name !== '')
  const native = names.find(name => whichExecutable(name) !== undefined)
  const env = preset.env !== null && typeof preset.env === 'object' && !Array.isArray(preset.env)
    ? { ...preset.env }
    : {}
  if (native !== undefined) {
    const nativePath = whichExecutable(native)
    if (isWindows && typeof preset.winCommand === 'string' && preset.winCommand !== '') {
      return {
        ...preset,
        command: preset.winCommand,
        args: Array.isArray(preset.winArgs) ? [...preset.winArgs] : [],
        env,
      }
    }
    if (isWindows && nativePath !== undefined && /\.(cmd|bat)$/i.test(nativePath)) {
      return {
        ...preset,
        command: process.env.ComSpec || 'cmd.exe',
        args: ['/d', '/s', '/c', nativePath, ...(Array.isArray(preset.args) ? preset.args : [])],
        env,
      }
    }
    return {
      ...preset,
      command: native,
      args: Array.isArray(preset.args) ? [...preset.args] : [],
      env,
    }
  }
  const fallback = preset.npx
  if (fallback !== null && typeof fallback === 'object' && typeof fallback.package === 'string' && fallback.package !== '') {
    return {
      ...preset,
      command: 'npx',
      args: ['-y', fallback.package, ...(Array.isArray(fallback.args) ? fallback.args : [])],
      env: fallback.env !== null && typeof fallback.env === 'object' && !Array.isArray(fallback.env)
        ? { ...fallback.env }
        : env,
      fallback: true,
    }
  }
  return {
    ...preset,
    command: typeof preset.command === 'string' ? preset.command : '',
    args: Array.isArray(preset.args) ? [...preset.args] : [],
    env,
  }
}

/**
 * Read an npm `.cmd` shim and return the executable it launches.
 *
 * @param shimPath - absolute path of the `.cmd` wrapper.
 * @returns the launched executable when it exists, otherwise undefined.
 */
function executableBehindShim(shimPath) {
  try {
    const text = readFileSync(shimPath, 'utf8')
    const match = text.match(/"([^"]+\.exe)"/i)
    if (match === null) return undefined
    const expanded = match[1].replace(/%dp0%/gi, dirname(shimPath))
    const absolute = resolve(expanded)
    return existsSync(absolute) ? absolute : undefined
  } catch {
    return undefined
  }
}

/** Pending interactive logins started by a probe; polled by the UI. */
const pendingAuth = new Map()

/** Login entries indexed by the caller-supplied request token (cancellation). */
const pendingAuthByToken = new Map()

/** Tokens whose in-flight login request should be cancelled as soon as it starts. */
const cancelledLoginTokens = new Set()

/** How long a probe waits for the agent to publish a login URL before returning. */
const AUTH_URL_WAIT_MS = 4_000

/** How long a pending interactive login may stay open before the child is reaped. */
const AUTH_PENDING_TIMEOUT_MS = 300_000

/** How long a terminal-auth login child gets to print its login URL/code. */
const TERMINAL_AUTH_WAIT_MS = 12_000

/** ANSI escape sequences some CLIs wrap around their login prompts. */
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;?]*[ -/]*[@-~]/gu

/** Whether an RPC failure is the ACP `authRequired` error (code -32000). */
function isAuthRequiredError(error) {
  if (!(error instanceof Error)) return false
  const code = Reflect.get(error, 'code')
  if (code === -32000 || /^authentication required/i.test(error.message)) return true
  const data = Reflect.get(error, 'data')
  const details = data !== null && typeof data === 'object' ? Reflect.get(data, 'details') : undefined
  return typeof details === 'string' && /^authentication required/i.test(details)
}

/**
 * Resolve which advertised auth method a login round should use.
 * One method needs no choice; several methods are only used when the user
 * explicitly selected one.
 * @param methods - advertised auth methods.
 * @param configured - selected method id, `''` when unset.
 * @returns the chosen method, or undefined when the choice is unresolved.
 */
function resolveAuthMethod(methods, configured) {
  const picked = configured !== undefined && configured !== '' ? methods.find(m => m.id === configured) : undefined
  if (picked !== undefined) return picked
  if (methods.length === 1) return methods[0]
  return undefined
}

/** Strip ANSI escape sequences from a CLI text stream. */
function stripAnsi(text) {
  return String(text ?? '').replace(ANSI_ESCAPE_PATTERN, '')
}

/** Pull the first login URL out of a terminal-auth CLI's output. */
function extractLoginUrl(text) {
  const match = stripAnsi(text).match(/https?:\/\/[^\s"'<>]+/u)
  if (match === null) return undefined
  return match[0].replace(/[),.;]+$/u, '')
}

/** Pull a device/user code (e.g. `Code: ABCD-1234`) out of CLI output. */
function extractLoginCode(text) {
  const match = stripAnsi(text).match(/(?:^|\n)\s*Code:\s*(\S+)/iu)
  return match === null ? undefined : match[1]
}

/**
 * Normalize auth methods for the wire/UI.
 *
 * ACP agents advertise `agent` methods (passed to `authenticate`), while
 * newer agents also advertise `terminal` methods (the client runs the agent
 * invocation with the method's extra args in a terminal) and an `env_var`
 * extension (the client supplies environment variables for one round). Keep
 * those fields so the UI can drive each kind without guessing.
 */
function normalizeAuthMethods(methods) {
  return (Array.isArray(methods) ? methods : [])
    .filter(m => m !== null && typeof m === 'object' && typeof m.id === 'string')
    .map(m => {
      const type = m.type === 'terminal' ? 'terminal' : m.type === 'env_var' ? 'env_var' : 'agent'
      const out = {
        id: m.id,
        name: typeof m.name === 'string' && m.name !== '' ? m.name : m.id,
        type,
      }
      if (typeof m.description === 'string' && m.description !== '') out.description = m.description
      if (type === 'terminal') {
        if (Array.isArray(m.args)) out.args = m.args.map(String)
        if (m.env !== null && typeof m.env === 'object' && !Array.isArray(m.env)) {
          out.env = Object.fromEntries(Object.entries(m.env).map(([key, value]) => [key, String(value)]))
        }
      }
      if (type === 'env_var') {
        const vars = Array.isArray(m.vars) ? m.vars : []
        out.vars = vars
          .filter(v => v !== null && typeof v === 'object' && typeof v.name === 'string' && v.name !== '')
          .map(v => ({
            name: v.name,
            label: typeof v.label === 'string' && v.label !== '' ? v.label : v.name,
            secret: v.secret === true,
          }))
      }
      return out
    })
}

/** Best-effort teardown of a probe child process. */
function disposeChild(child) {
  child.stdin?.end()
  setTimeout(() => {
    try { child.terminate() } catch { /* child already gone */ }
  }, 1_500)
}

/**
 * Run a probe (handshake only) or a verify (handshake plus one prompt).
 *
 * When the agent requires authentication, the probe runs one `authenticate`
 * round (when the method is unambiguous), captures the login URL the agent
 * publishes (e.g. `_codebuddy.ai/authUrl`), keeps the child alive in the
 * background and reports `needsAuth` so the UI can show the login link. The
 * login's progress is tracked under `loginId` and polled by the UI.
 *
 * @param ctx - host context carrying `subprocess`.
 * @param target - resolved target ({ command, args, env, cwd, authMethod }).
 * @param timeoutMs - total budget in milliseconds.
 * @param prompt - when set, send this prompt after the handshake and collect
 *   the agent's answer; that round costs model tokens.
 * @returns success with elapsed time and either the model list or the answer,
 *   or failure facts (`message`, `stage`, `stderr` tail) plus elapsed time.
 */
export async function probeTarget(ctx, target, timeoutMs = undefined, prompt = undefined, options = {}) {
  const started = Date.now()
  const cwd = target.cwd ?? process.cwd()
  // An npx launch may download a package on a cold cache; give it a wider
  // budget than a locally installed CLI. Callers can still pass an explicit
  // budget (verify / login) which always wins.
  const effectiveTimeoutMs = typeof timeoutMs === 'number' && timeoutMs > 0
    ? timeoutMs
    : (isNpxCommand(target.command) ? 180_000 : 45_000)

  /** Trailing stderr text; most CLIs state the real reason there. */
  let stderr = ''

  /** Build one failure result from facts collected so far. */
  const failure = (error, stage) => ({
    ok: false,
    message: error instanceof Error ? error.message : String(error),
    stage,
    stderr: stderr.slice(-STDERR_TAIL_LIMIT),
    ms: Date.now() - started,
  })

  /** Ephemeral env values supplied for one env_var login round (never persisted). */
  const loginEnv = options.loginEnv !== null && typeof options.loginEnv === 'object' && !Array.isArray(options.loginEnv)
    ? options.loginEnv
    : undefined
  /** Target env plus any ephemeral login env for this spawn. */
  const spawnEnv = loginEnv === undefined ? target.env : { ...(target.env ?? {}), ...loginEnv }

  let child
  try {
    const spawn = resolveSpawnSpec(target.command, target.args ?? [])
    child = ctx.subprocess.spawn({
      argv: [spawn.command, ...spawn.args],
      cwd,
      env: spawnEnv,
      stdio: { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
      graceMs: 5_000,
    })
  } catch (error) {
    return failure(error, 'process')
  }

  // Keep only the tail: a crashing CLI can be chatty.
  if (typeof child.stderr?.on === 'function') {
    child.stderr.on('data', chunk => {
      stderr = (stderr + chunk.toString('utf8')).slice(-STDERR_TAIL_LIMIT)
    })
  }

  /** Spawn result, including a launch failure such as ENOENT. */
  const childDone = child.done.then(
    outcome => ({ outcome }),
    error => ({ error }),
  )
  /** Rejection for a process that cannot start or exits before the handshake. */
  const childExitFailure = () => childDone.then(result => {
    if (result.error !== undefined) {
      const detail = result.error instanceof Error ? result.error.message : String(result.error)
      throw new Error(`无法启动 ACP 进程：${detail}${stderr.trim() === '' ? '' : `（stderr：${stderr.trim().slice(-300)}）`}`)
    }
    const exitCode = result.outcome?.exitCode
    const signal = result.outcome?.signal
    const reason = signal !== null && signal !== undefined
      ? `信号 ${signal}`
      : `exit code ${String(exitCode ?? 'null')}`
    throw new Error(`ACP 进程在握手前退出（${reason}）${stderr.trim() === '' ? '' : `：${stderr.trim().slice(-300)}`}`)
  })

  /** Text the agent streamed back during a verify prompt. */
  const chunks = []
  /** Login URL published by the agent during an authenticate round. */
  let authUrl
  /** Human-readable login instruction (e.g. a device code) from the agent. */
  let authMessage
  /** Resolves when the agent publishes a login URL. */
  let signalAuthUrl
  const authUrlPromise = new Promise(resolve => { signalAuthUrl = resolve })
  /** The background login entry currently awaiting the user, if any. */
  let activeEntry

  /** Record one login URL/message published by the agent. */
  const publishAuthUrl = (url, message) => {
    if (typeof message === 'string' && message.length > 0) {
      authMessage = message
      if (activeEntry !== undefined) activeEntry.message = message
    }
    if (typeof url === 'string' && url.length > 0 && authUrl === undefined) {
      authUrl = url
      if (activeEntry !== undefined) activeEntry.url = url
      signalAuthUrl?.(url)
    }
  }

  const connection = new ClientSideConnection(() => ({
    sessionUpdate: async params => {
      const update = params?.update
      if (update?.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') {
        chunks.push(update.content.text)
      }
    },
    requestPermission: async () => ({ outcome: { outcome: 'cancelled' } }),
    extNotification: async (method, params) => {
      const url = params !== null && typeof params === 'object' ? params.authUrl : undefined
      publishAuthUrl(url)
    },
    extMethod: async () => ({}),
    createElicitation: async params => {
      // URL-based elicitation is how some agents (e.g. codex-acp device code)
      // surface a login page; accept so the agent continues waiting for login.
      const url = params !== null && typeof params === 'object' ? params.url : undefined
      const message = params !== null && typeof params === 'object' ? params.message : undefined
      publishAuthUrl(url, message)
      return { action: 'accept' }
    },
  }), ndJsonStream(
    Writable.toWeb(child.stdin),
    Readable.toWeb(child.stdout),
  ))
  const agent = connection

  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`等待超时（${effectiveTimeoutMs}ms）`)), effectiveTimeoutMs)
  })
  const waitFor = promise => Promise.race([promise, deadline])

  let phase = 'initialize'
  /** Set when the child is handed to a background login entry. */
  let keepAlive = false
  /** Whether this probe was requested as a proactive login. */
  const loginMode = options.login === true
  const forceLogin = options.force === true
  /** Whether this probe ran an authenticate round. */
  let didAuthenticate = false
  /** Caller-supplied cancellation token for this login request. */
  const loginToken = typeof options.token === 'string' && options.token !== '' ? options.token : ''
  try {
    const init = await waitFor(Promise.race([
      agent.initialize({
        protocolVersion: PROTOCOL_VERSION,
        // Advertise terminal auth so agents such as MiniMax Code publish their
        // interactive login methods (otherwise they advertise none). The
        // `_meta` mirror covers launchers that only read the legacy key.
        clientCapabilities: {
          elicitation: { url: {} },
          auth: { terminal: true },
          _meta: { 'terminal-auth': true },
        },
      }),
      childExitFailure(),
    ]))
    const authMethods = normalizeAuthMethods(init?.authMethods)

    /** Run one authenticate round, keeping the child alive while login is pending. */
    const beginAuth = async () => {
      // A cancel that arrived while the request was still initializing wins.
      if (loginToken !== '' && cancelledLoginTokens.has(loginToken)) {
        cancelledLoginTokens.delete(loginToken)
        const wrapped = new Error('已取消登录')
        wrapped.cancelled = true
        throw wrapped
      }
      if (authMethods.length === 0) {
        // The agent requires auth but advertised no method; surface the
        // requirement so the user can log in through the CLI itself.
        const wrapped = new Error('该 ACP 未公布登录方式，请先在终端完成该 CLI 的登录后重试')
        wrapped.needsAuth = true
        wrapped.authMethods = []
        throw wrapped
      }
      const method = resolveAuthMethod(authMethods, target.authMethod)
      if (method === undefined) {
        const wrapped = new Error('该 ACP 提供多种登录方式，请先选择一种登录方式后再重试')
        wrapped.needsAuth = true
        wrapped.needsChoice = true
        wrapped.authMethods = authMethods
        throw wrapped
      }

      // A terminal-auth method runs a separate interactive CLI process. Only an
      // explicit login request may start it; a passive probe reports the login
      // requirement instead of leaving a login child alive on every page load.
      if (method.type === 'terminal' && !loginMode) {
        const wrapped = new Error('该 ACP 需要登录，请点击「登录」按钮完成登录')
        wrapped.needsAuth = true
        wrapped.authMethod = method.id
        wrapped.authMethods = authMethods
        throw wrapped
      }

      // env_var methods need user-supplied values before any authenticate call.
      if (method.type === 'env_var') {
        const vars = Array.isArray(method.vars) ? method.vars : []
        const supplied = loginEnv ?? {}
        const missing = vars.filter(v => typeof supplied[v.name] !== 'string' || supplied[v.name] === '')
        if (missing.length > 0) {
          const wrapped = new Error('该 ACP 需要提供登录所需的凭据（环境变量）后才能登录')
          wrapped.needsAuth = true
          wrapped.needsEnv = true
          wrapped.authMethod = method.id
          wrapped.authMethods = authMethods
          wrapped.authVars = vars
          throw wrapped
        }
      }

      phase = 'auth'
      didAuthenticate = true
      const loginId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      const entry = {
        status: 'pending',
        url: authUrl,
        message: authMessage ?? '',
        methodId: method.id,
        createdAt: Date.now(),
      }
      pendingAuth.set(loginId, entry)
      if (loginToken !== '') pendingAuthByToken.set(loginToken, entry)
      activeEntry = entry

      /** Ephemeral terminal-auth child, when this round runs a terminal method. */
      let authChild
      /** Timer that lets a terminal-auth CLI finish printing its code line. */
      let authSettleTimer
      const cleanupEntry = () => {
        if (entry.timer !== undefined) clearTimeout(entry.timer)
        entry.timer = undefined
        if (authSettleTimer !== undefined) clearTimeout(authSettleTimer)
        authSettleTimer = undefined
        if (authChild !== undefined) {
          disposeChild(authChild)
          authChild = undefined
        }
        disposeChild(child)
        if (loginToken !== '') pendingAuthByToken.delete(loginToken)
        setTimeout(() => { pendingAuth.delete(loginId) }, 600_000).unref?.()
      }
      /** Resolves when the UI cancels this round, waking any pending wait. */
      let signalCancelled
      const cancelledPromise = new Promise(resolve => { signalCancelled = resolve })

      /** Cancel one pending login from the UI: stop the children and mark it cancelled. */
      entry.cancel = () => {
        if (entry.status !== 'pending') return
        entry.status = 'cancelled'
        entry.message = '已取消登录'
        cleanupEntry()
        signalCancelled?.('cancelled')
      }

      /** Throw the shared cancellation error when the UI cancelled this round. */
      const throwIfCancelled = () => {
        if (entry.status !== 'cancelled') return
        const wrapped = new Error('已取消登录')
        wrapped.cancelled = true
        throw wrapped
      }

      /** Mark the pending login done/error once the agent session can be opened. */
      const finishLogin = async () => {
        if (entry.status !== 'pending') return
        try {
          const retried = await agent.newSession({ cwd, mcpServers: [] })
          if (typeof retried?.sessionId === 'string') {
            entry.status = 'done'
            entry.message = '登录完成'
          } else {
            entry.status = 'error'
            entry.message = '登录后仍未建立会话'
          }
        } catch (error) {
          entry.status = 'error'
          entry.message = error instanceof Error ? error.message : String(error)
        } finally {
          cleanupEntry()
        }
      }

      if (method.type === 'terminal') {
        // Terminal auth: run the configured agent invocation with the method's
        // extra args in a temporary child. It prints a login URL/code and exits
        // 0 once the user finishes; the child is closed after login.
        const base = resolveSpawnSpec(target.command, target.args ?? [])
        const methodArgs = Array.isArray(method.args) ? method.args : []
        const methodEnv = method.env !== null && typeof method.env === 'object' && !Array.isArray(method.env)
          ? method.env
          : {}
        try {
          authChild = ctx.subprocess.spawn({
            argv: [base.command, ...base.args, ...methodArgs],
            cwd,
            env: { ...(spawnEnv ?? {}), ...methodEnv },
            stdio: { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
            graceMs: 5_000,
          })
        } catch (error) {
          pendingAuth.delete(loginId)
          activeEntry = undefined
          throw error
        }
        let authOutput = ''
        /** Resolves once the CLI has printed enough for the UI (URL and code). */
        let signalAuthInfo
        const authInfoPromise = new Promise(resolve => { signalAuthInfo = () => resolve('info') })
        let settleTimer
        const collect = chunk => {
          authOutput = (authOutput + chunk.toString('utf8')).slice(-8_000)
          const url = extractLoginUrl(authOutput)
          const code = extractLoginCode(authOutput)
          if (url !== undefined && authUrl === undefined) {
            authUrl = url
            entry.url = url
            // Give the CLI a moment to print the code line, then report.
            if (authSettleTimer === undefined) {
              authSettleTimer = setTimeout(() => signalAuthInfo?.(), 800)
              authSettleTimer.unref?.()
            }
          }
          if (code !== undefined) {
            authMessage = `Code: ${code}`
            entry.message = authMessage
            signalAuthInfo?.()
          } else if (entry.message === '' && stripAnsi(authOutput).trim() !== '') {
            // Keep a short plain-text prompt as a fallback for CLIs that print
            // instructions instead of a code.
            authMessage = stripAnsi(authOutput).trim().slice(-500)
            entry.message = authMessage
          }
        }
        authChild.stdout?.on('data', collect)
        authChild.stderr?.on('data', collect)

        const done = authChild.done.then(
          outcome => ({ outcome }),
          error => ({ error }),
        )
        const first = await Promise.race([
          done,
          authInfoPromise,
          cancelledPromise,
          new Promise(resolve => setTimeout(() => resolve('waiting'), TERMINAL_AUTH_WAIT_MS)),
        ])
        if (entry.status === 'cancelled') throwIfCancelled()
        if (first !== 'waiting' && first !== 'info') {
          // Login child exited before we returned: exit 0 means login finished.
          const okExit = first.outcome !== undefined && first.outcome.exitCode === 0
          if (okExit) {
            pendingAuth.delete(loginId)
            activeEntry = undefined
            authChild = undefined
            phase = 'new-session'
            return await waitFor(agent.newSession({ cwd, mcpServers: [] }))
          }
          pendingAuth.delete(loginId)
          activeEntry = undefined
          authChild = undefined
          const message = first.error !== undefined
            ? (first.error instanceof Error ? first.error.message : String(first.error))
            : `登录进程退出（exit code ${String(first.outcome?.exitCode ?? 'null')}）`
          throw new Error(message)
        }

        // Login is pending: keep the ACP child and the temporary login child
        // alive; both are closed as soon as login finishes or times out.
        keepAlive = true
        entry.url = authUrl
        entry.timer = setTimeout(() => {
          if (entry.status !== 'pending') return
          entry.status = 'error'
          entry.message = '登录等待超时，请重试'
          cleanupEntry()
        }, AUTH_PENDING_TIMEOUT_MS)
        entry.timer.unref?.()

        void done.then(result => {
          if (entry.status !== 'pending') return
          const okExit = result.outcome !== undefined && result.outcome.exitCode === 0
          if (!okExit) {
            entry.status = 'error'
            entry.message = result.error !== undefined
              ? (result.error instanceof Error ? result.error.message : String(result.error))
              : `登录进程退出（exit code ${String(result.outcome?.exitCode ?? 'null')}）`
            cleanupEntry()
            return
          }
          void finishLogin()
        })

        const wrapped = new Error(authUrl === undefined
          ? '该 ACP 正在等待终端登录流程给出登录地址…'
          : '该 ACP 需要登录后才能获取模型')
        wrapped.needsAuth = true
        wrapped.pending = true
        wrapped.authUrl = authUrl
        wrapped.authMessage = authMessage
        wrapped.loginId = loginId
        wrapped.authMethod = method.id
        wrapped.authMethods = authMethods
        throw wrapped
      }

      // agent / env_var: call authenticate on the ACP connection.
      const authAttempt = agent.authenticate({ methodId: method.id })
      authAttempt.catch(() => { /* observed below */ })

      // Wait briefly for either completion (cached login) or a published URL.
      const first = await Promise.race([
        authAttempt.then(() => 'done', error => ({ error })),
        authUrlPromise.then(() => 'url'),
        cancelledPromise,
        new Promise(resolve => setTimeout(() => resolve('waiting'), AUTH_URL_WAIT_MS)),
      ])
      if (entry.status === 'cancelled') throwIfCancelled()
      if (first === 'done') {
        pendingAuth.delete(loginId)
        activeEntry = undefined
        phase = 'new-session'
        return await waitFor(agent.newSession({ cwd, mcpServers: [] }))
      }
      if (first !== null && typeof first === 'object' && 'error' in first) {
        pendingAuth.delete(loginId)
        activeEntry = undefined
        throw first.error
      }

      // Interactive login is pending: keep the child alive in the background
      // and report the login state so the UI can show the link and poll.
      keepAlive = true
      entry.url = authUrl
      entry.timer = setTimeout(() => {
        if (entry.status !== 'pending') return
        entry.status = 'error'
        entry.message = '登录等待超时，请重试'
        cleanupEntry()
      }, AUTH_PENDING_TIMEOUT_MS)
      entry.timer.unref?.()

      void authAttempt.then(async () => {
        if (entry.status !== 'pending') return
        await finishLogin()
      }, error => {
        if (entry.status !== 'pending') return
        entry.status = 'error'
        entry.message = error instanceof Error ? error.message : String(error)
        cleanupEntry()
      })

      const wrapped = new Error(authUrl === undefined
        ? '该 ACP 需要登录，正在等待登录流程给出登录地址…'
        : '该 ACP 需要登录后才能获取模型')
      wrapped.needsAuth = true
      wrapped.pending = true
      wrapped.authUrl = authUrl
      wrapped.authMessage = authMessage
      wrapped.loginId = loginId
      wrapped.authMethod = method.id
      wrapped.authMethods = authMethods
      throw wrapped
    }

    /** Create the session, running one authenticate round when the agent requires it. */
    const openSession = async () => {
      if (loginMode && forceLogin) return await beginAuth()
      try {
        return await waitFor(agent.newSession({ cwd, mcpServers: [] }))
      } catch (error) {
        if (!isAuthRequiredError(error)) throw error
        return await beginAuth()
      }
    }

    phase = 'new-session'
    const session = await openSession()
    phase = 'result'
    if (typeof session.sessionId !== 'string') throw new Error('会话未返回 session id')
    const modelOption = (session.configOptions ?? []).find(option => option.id === 'model')
    const models = (modelOption?.options ?? []).map(option => ({
      id: String(option.value ?? option.name ?? ''),
      name: String(option.name ?? option.value ?? ''),
    }))
    const currentValue = typeof modelOption?.currentValue === 'string' ? modelOption.currentValue : undefined

    if (loginMode) {
      const elapsed = Date.now() - started
      return {
        ok: true,
        alreadyLoggedIn: !didAuthenticate,
        loggedIn: true,
        message: didAuthenticate
          ? `登录完成（${elapsed}ms）`
          : '该 ACP 当前已登录，无需登录',
        models,
        currentValue,
        authMethods,
        ms: elapsed,
      }
    }

    if (prompt !== undefined) {
      phase = 'prompt'
      const result = await waitFor(agent.prompt({
        sessionId: session.sessionId,
        prompt: [{ type: 'text', text: prompt }],
      }))
      const elapsed = Date.now() - started
      const answer = String(chunks.join('')).trim()
      const preview = answer === '' ? '（没有返回文本）' : answer.slice(0, 200)
      return {
        ok: true,
        message: `测试通过（${elapsed}ms）：${preview}`,
        models,
        currentValue,
        stopReason: result.stopReason,
        text: answer,
        ms: elapsed,
      }
    }

    const elapsed = Date.now() - started
    return {
      ok: true,
      message: models.length === 0
        ? 'ACP 握手成功（该 agent 未公布模型列表）'
        : `ACP 握手成功，可用模型 ${models.length} 个：${models.slice(0, 5).map(model => model.name).join('、')}${models.length > 5 ? '…' : ''}`,
      models,
      currentValue,
      authMethods,
      ms: elapsed,
    }
  } catch (error) {
    const elapsed = Date.now() - started
    if (error !== null && typeof error === 'object' && error.cancelled === true) {
      return {
        ok: false,
        cancelled: true,
        message: '已取消登录',
        stage: 'auth',
        stderr: stderr.slice(-STDERR_TAIL_LIMIT),
        ms: elapsed,
      }
    }
    if (error !== null && typeof error === 'object' && error.needsAuth === true) {
      return {
        ok: false,
        needsAuth: true,
        needsChoice: error.needsChoice === true,
        needsEnv: error.needsEnv === true,
        pending: error.pending === true,
        authMethods: Array.isArray(error.authMethods) ? error.authMethods : [],
        authMethod: typeof error.authMethod === 'string' ? error.authMethod : undefined,
        authVars: Array.isArray(error.authVars) ? error.authVars : undefined,
        authUrl: typeof error.authUrl === 'string' ? error.authUrl : undefined,
        authMessage: typeof error.authMessage === 'string' ? error.authMessage : undefined,
        loginId: typeof error.loginId === 'string' ? error.loginId : undefined,
        message: error instanceof Error ? error.message : String(error),
        stage: 'auth',
        stderr: stderr.slice(-STDERR_TAIL_LIMIT),
        ms: elapsed,
      }
    }
    return failure(error, phase)
  } finally {
    clearTimeout(timer)
    if (loginToken !== '') cancelledLoginTokens.delete(loginToken)
    if (!keepAlive) disposeChild(child)
  }
}

/**
 * Read the state of one pending interactive login started by a probe.
 * @param loginId - id returned by the probe's `needsAuth` result.
 * @returns the login state, or undefined when the id is unknown/expired.
 */
export function authLoginState(loginId) {
  const entry = pendingAuth.get(String(loginId ?? ''))
  if (entry === undefined) return undefined
  return {
    status: entry.status,
    url: entry.url,
    methodId: entry.methodId,
    message: entry.message,
  }
}

/**
 * Cancel one pending login started by a probe and tear down its children.
 * @param input - login id string, or `{ loginId, token }`; `token` also covers
 *   a login request whose response has not arrived yet.
 * @returns true when a login was cancelled (or marked for cancellation).
 */
export function cancelAuthLogin(input) {
  const loginId = typeof input === 'string' ? input : String(input?.loginId ?? '')
  const token = typeof input === 'object' && input !== null ? String(input.token ?? '') : ''
  let cancelled = false
  if (loginId !== '') {
    const entry = pendingAuth.get(loginId)
    if (entry !== undefined && typeof entry.cancel === 'function') {
      entry.cancel()
      cancelled = true
    }
  }
  if (token !== '') {
    const entry = pendingAuthByToken.get(token)
    if (entry !== undefined && typeof entry.cancel === 'function') {
      entry.cancel()
      cancelled = true
    } else if (!cancelled) {
      // The request is still starting; remember the token so it cancels on entry.
      // Bound the set: a stale cancel token for a request that already finished
      // must not accumulate forever.
      if (cancelledLoginTokens.size >= 256) {
        const oldest = cancelledLoginTokens.values().next().value
        if (oldest !== undefined) cancelledLoginTokens.delete(oldest)
      }
      cancelledLoginTokens.add(token)
      cancelled = true
    }
  }
  return cancelled
}
