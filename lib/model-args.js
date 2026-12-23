/**
 * Model-placeholder expansion shared by the plugin's mount path and the
 * `acp_targets` tool.
 *
 * A target keeps its model delivery method in its launch contract: `args` or
 * `env` values may carry a `{model}` placeholder, which is expanded with the
 * target's configured model. That keeps per-CLI model flags out of this
 * package — a new CLI only needs a different template, not new code.
 *
 * Saving a target with a model selected but no placeholder would silently drop
 * that model (the CLI never receives it). {@link applyModelDelivery} closes that
 * gap: it injects the CLI's known model delivery form, or appends the common
 * `--model {model}` form, before the target is persisted or mounted.
 *
 * @module dsh-subagent-acp-ui/model-args
 */

/** Arguments that carry a model id as the following element. */
const MODEL_FLAGS = new Set(['--model', '-m'])

/** Known CLI model-delivery templates, matched against command + args. */
const DELIVERY_RULES = [
  {
    match: text => text.includes('opencode'),
    env: { OPENCODE_CONFIG_CONTENT: '{"model":"{model}"}' },
  },
  {
    match: text => text.includes('mimo'),
    env: { MIMOCODE_CONFIG_CONTENT: '{"model":"{model}"}' },
  },
  {
    match: text => text.includes('claude'),
    env: { ANTHROPIC_MODEL: '{model}' },
  },
  {
    match: text => text.includes('codex'),
    env: { CODEX_CONFIG: '{"model":"{model}"}' },
  },
  {
    match: text => text.includes('kimi'),
    args: ['-m', '{model}'],
    before: 'acp',
  },
  {
    match: text => text.includes('minimax') || text.includes('mcode'),
    args: ['-m', '{model}'],
    before: 'acp',
  },
]

/** Whether the launch contract already delivers the configured model. */
function hasModelPlaceholder(args, env) {
  if (args.some(arg => String(arg).includes('{model}'))) return true
  return Object.values(env).some(value => String(value).includes('{model}'))
}

/**
 * Turn a literal model flag value into the `{model}` placeholder.
 *
 * This handles targets whose launch arguments already carry a hard-coded
 * `--model <id>` / `-m <id>`: the configured model should win over the literal.
 * @returns the rewritten arguments, or undefined when no literal flag was found.
 */
function replaceLiteralModelFlag(args) {
  let changed = false
  const out = [...args]
  for (let index = 0; index < out.length; index += 1) {
    const arg = String(out[index])
    if (MODEL_FLAGS.has(arg)) {
      const next = index + 1 < out.length ? String(out[index + 1]) : undefined
      if (next !== undefined && next !== '' && !next.startsWith('-') && next !== '{model}') {
        out[index + 1] = '{model}'
        changed = true
      }
      continue
    }
    if (arg.startsWith('--model=') || arg.startsWith('-m=')) {
      const at = arg.indexOf('=')
      const value = arg.slice(at + 1)
      if (value !== '' && value !== '{model}') {
        out[index] = `${arg.slice(0, at + 1)}{model}`
        changed = true
      }
    }
  }
  return changed ? out : undefined
}

/**
 * Merge an environment model template into the target env.
 *
 * A JSON config env value (e.g. `OPENCODE_CONFIG_CONTENT`) keeps its other keys
 * and only replaces its `model` field; a plain env value is replaced outright.
 * @returns the updated env, or undefined when nothing changed.
 */
function applyEnvTemplate(env, template) {
  const next = { ...env }
  let changed = false
  for (const [key, value] of Object.entries(template)) {
    if (next[key] === undefined) {
      next[key] = value
      changed = true
      continue
    }
    const current = String(next[key])
    if (current.includes('{model}')) continue
    try {
      const parsed = JSON.parse(current)
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.model === 'string') {
        parsed.model = '{model}'
        next[key] = JSON.stringify(parsed)
        changed = true
        continue
      }
    } catch { /* not a JSON config value */ }
    next[key] = value
    changed = true
  }
  return changed ? next : undefined
}

/** Insert a model argument template, optionally before a subcommand. */
function applyArgsTemplate(args, template, before) {
  const out = [...args]
  if (before !== undefined) {
    const index = out.findIndex(arg => String(arg) === before)
    if (index >= 0) {
      out.splice(index, 0, ...template)
      return out
    }
  }
  out.push(...template)
  return out
}

/**
 * Ensure a target with a configured model actually delivers it to the CLI.
 *
 * Idempotent: a launch contract that already contains `{model}` is returned
 * unchanged. When a model is set and no placeholder exists, this rewrites an
 * existing literal model flag to `{model}`, applies the known CLI's env/arg
 * template, or falls back to appending `--model {model}`.
 *
 * @param target - one target ({ command, args, env, model, ... }).
 * @returns the target with a model-delivery placeholder, or the input unchanged.
 */
export function applyModelDelivery(target) {
  const model = typeof target?.model === 'string' ? target.model.trim() : ''
  if (model === '') return target
  const args = Array.isArray(target.args) ? target.args.map(String) : ['acp']
  const env = target.env !== null && typeof target.env === 'object' ? { ...target.env } : {}
  if (hasModelPlaceholder(args, env)) return target

  const replaced = replaceLiteralModelFlag(args)
  if (replaced !== undefined) return { ...target, args: replaced, env }

  const text = `${target.command ?? ''} ${args.join(' ')}`.toLowerCase()
  const rule = DELIVERY_RULES.find(item => item.match(text))
  if (rule?.env !== undefined) {
    const nextEnv = applyEnvTemplate(env, rule.env)
    if (nextEnv !== undefined) return { ...target, args, env: nextEnv }
  }
  if (rule?.args !== undefined) {
    return { ...target, args: applyArgsTemplate(args, rule.args, rule.before), env }
  }
  return { ...target, args: [...args, '--model', '{model}'], env }
}

/**
 * Expand `{model}` in one argument list.
 *
 * A standalone `{model}` element expands to the model, or disappears together
 * with the flag before it when no model is configured — so
 * `['--model', '{model}']` never leaves a dangling flag.
 *
 * @param args - configured launch arguments.
 * @param model - the fixed model, or an empty string.
 * @returns the effective launch arguments.
 */
export function expandModelArgs(args, model) {
  const result = []
  for (const arg of args ?? []) {
    if (arg === '{model}') {
      if (model === '') {
        if (result.length > 0 && String(result[result.length - 1]).startsWith('-')) result.pop()
        continue
      }
      result.push(model)
      continue
    }
    result.push(arg.includes('{model}') ? arg.replaceAll('{model}', model) : arg)
  }
  return result
}

/**
 * Expand `{model}` in environment values; a templated value is dropped when no
 * model is configured.
 *
 * @param env - configured environment overrides.
 * @param model - the fixed model, or an empty string.
 * @returns the effective environment overrides.
 */
export function expandModelEnv(env, model) {
  const result = {}
  for (const [key, value] of Object.entries(env ?? {})) {
    const text = String(value)
    if (!text.includes('{model}')) { result[key] = text; continue }
    if (model === '') continue
    result[key] = text.replaceAll('{model}', model)
  }
  return result
}
