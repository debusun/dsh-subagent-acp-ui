/**
 * ACP registry helpers: derive a launch spec from an ACP registry agent's
 * distribution (npx / uvx / binary) for the current host platform.
 *
 * This is shared by the host registry endpoint, the `acp_targets` tool, and
 * the browser registry browser (through the enriched `/acp-ui-registry`
 * response).
 *
 * @module dsh-subagent-acp-ui/registry
 */

/**
 * Current ACP registry platform key, e.g. `linux-x86_64`.
 * @returns the platform key.
 */
export function currentPlatform() {
  const os = process.platform === 'darwin'
    ? 'darwin'
    : process.platform === 'win32' ? 'windows' : 'linux'
  const arch = process.arch === 'arm64'
    ? 'aarch64'
    : process.arch === 'x64' ? 'x86_64' : process.arch
  return `${os}-${arch}`
}

/**
 * Basename of a binary distribution's `cmd` (e.g. `./bin/devin` → `devin`).
 * @param cmd - command path from the registry entry.
 * @returns the bare executable name.
 */
export function commandBasename(cmd) {
  const parts = String(cmd ?? '').split(/[\\/]/)
  return parts[parts.length - 1] ?? ''
}

/**
 * Derive a launch spec from a registry agent's distribution.
 * @param agent - one ACP registry agent entry.
 * @returns command, args and env for spawning, or undefined when no distribution is usable.
 */
export function deriveLaunch(agent) {
  const dist = agent?.distribution
  if (dist === null || typeof dist !== 'object') return undefined
  if (dist.npx !== undefined && typeof dist.npx?.package === 'string') {
    return {
      command: 'npx',
      args: ['-y', dist.npx.package, ...(Array.isArray(dist.npx.args) ? dist.npx.args : [])],
      env: dist.npx.env !== null && typeof dist.npx.env === 'object' ? { ...dist.npx.env } : {},
    }
  }
  if (dist.uvx !== undefined && typeof dist.uvx?.package === 'string') {
    return {
      command: 'uvx',
      args: [dist.uvx.package, ...(Array.isArray(dist.uvx.args) ? dist.uvx.args : [])],
      env: dist.uvx.env !== null && typeof dist.uvx.env === 'object' ? { ...dist.uvx.env } : {},
    }
  }
  if (dist.binary !== null && typeof dist.binary === 'object') {
    const platform = currentPlatform()
    const keys = Object.keys(dist.binary)
    const key = keys.includes(platform)
      ? platform
      : keys.find(candidate => candidate.startsWith(`${platform}-`)) ?? keys[0]
    const entry = key === undefined ? undefined : dist.binary[key]
    if (entry === null || typeof entry !== 'object' || typeof entry.cmd !== 'string') return undefined
    return {
      command: commandBasename(entry.cmd),
      args: Array.isArray(entry.args) ? [...entry.args] : [],
      env: entry.env !== null && typeof entry.env === 'object' ? { ...entry.env } : {},
    }
  }
  return undefined
}

/**
 * Distribution type label for display.
 * @param agent - one ACP registry agent entry.
 * @returns `npx`, `uvx`, `binary`, or `unknown`.
 */
export function distributionType(agent) {
  const dist = agent?.distribution ?? {}
  if (dist.npx !== undefined) return 'npx'
  if (dist.uvx !== undefined) return 'uvx'
  if (dist.binary !== undefined) return 'binary'
  return 'unknown'
}

/**
 * Enrich a registry agent with host-derived launch facts.
 * @param agent - raw registry entry.
 * @returns a copy carrying `launch` and `distributionType`.
 */
export function enrichRegistryAgent(agent) {
  return {
    ...agent,
    distributionType: distributionType(agent),
    launch: deriveLaunch(agent),
  }
}
