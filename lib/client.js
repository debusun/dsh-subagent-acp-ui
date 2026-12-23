/**
 * Browser half of dsh-subagent-acp-ui: the Plugins-page configuration page.
 *
 * Loaded through the Web client module loader (`window.__ModuleLoader__.load`)
 * and registered into the Plugins page's `plugins.bundle.config` slot. Text
 * comes from the client `locale` service, so the page follows the UI language.
 *
 * Shape of the page:
 * - an entry-placement card with one live switch per surface (left sidebar,
 *   Settings nav row): every flip writes straight
 *   through and re-mounts that surface, so there is no save button;
 * - the list is read-only; each row shows the live availability dot (one
 *   handshake per target when the page opens, which costs no model tokens) and
 *   two buttons: edit and remove;
 * - adding or editing opens a modal with one field per row, a preset picker for
 *   the verified agents, and the test / save / cancel actions;
 * - nothing persists until save, and the modal's test runs against the draft.
 * The same page renders as the sidebar panel and the Settings surfaces, where
 * the placement card is hidden (the mounts are created in `apply`).
 */
window.__ModuleLoader__.load({
  id: 'dsh-subagent-acp-ui',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const React = require('react')
    const {
      Button, IconAgentPresetOutlineMedium, Input, Modal, StateDot, Switch, Tooltip,
    } = require('@deepseek-ai/dsh-client-ui-primitives')
    const h = React.createElement

    /** The bundle package name: the key `plugins.bundle.config` is addressed by. */
    const PACKAGE = 'dsh-subagent-acp-ui'
    /** Settings namespaces to try: the expanded entry id first, then the raw row id. */
    const NAMESPACES = ['include:subagent-acp-ui', 'subagent-acp-ui']
    /** Locale namespace for this plugin's copy. */
    const NS = 'dsh-subagent-acp-ui'
    /** The sidebar pair shares one id: the row id, the main panel key and the
     * panel slot all use it so the host can pair the two registrations. */
    const PANEL_ID = 'subagent-acp-ui'
    const PANEL_ORDER = 20

    /**
     * Verified agents ship as data in `adapters/agents.json` and are fetched
     * from `/acp-ui-presets`, so adding one is a data edit rather than a code
     * change. Each entry carries the whole launch contract — command, arguments,
     * and model delivery — because getting only the command right leaves the
     * model setting silently ineffective.
     */
    const CUSTOM_PRESET = { id: 'custom', label: '', name: '', command: '', args: ['acp'], env: {} }

    /** Normalize the fetched preset document into a preset list. */
    function presetsOf(document) {
      const agents = Array.isArray(document?.agents) ? document.agents : []
      return [...agents, CUSTOM_PRESET]
    }

    /** Simplified Chinese and English copy (Chinese first, English second). */
    const LOCALE = {
      zh: {
        summary: '配置多个 ACP 子智能体目标',
        title: 'ACP 子智能体',
        settingsTab: 'ACP 子智能体',
        surfaceRow: '显示在 设置 - ACP 子智能体',
        surfaceRowHint: '显示在 设置 - ACP 子智能体',
        surfaceTitle: '入口显示配置',
        surfaceSidebar: '显示在左侧边栏',
        surfaceLive: '切换后立即生效，无需保存。',
        surfacePending: '正在读取配置…',
        intro: '每个目标基于官方 ACP provider 注册一个子代理、一个 subagent_acp_<名称> 工具。子智能体在自己的进程与模型里执行，只返回最终答案。',
        add: '+ 添加',
        edit: '修改',
        remove: '删除',
        save: '保存', saving: '保存中…', cancel: '取消',
        saved: '已保存。',
        saveRejected: '保存被拒绝：配置可能已被其他页面修改，请重试。',
        saveFailed: '保存失败：',
        editorAddTitle: '添加 ACP 子智能体',
        editorEditTitle: '修改 ACP 子智能体',
        agentKindLabel: 'ACP 服务目标',
        agentKindHint: '选择已验证的 agent 会自动填好启动命令与模型传法，之后仍可修改。',
        agentKindLocked: '修改时不能更换服务目标。',
        agentKindCustom: '其他',
        installMethod: '安装方式',
        adaptSummary: '适配概要',
        browse: '浏览…', browsing: '选择中…', browseFailed: '选择文件失败：',
        nameLabel: '实例名称', commandLabel: '启动命令', argsLabel: '启动参数',
        modelLabel: '模型', permissionLabel: '权限请求应答', enabledLabel: '启用',
        fetchModels: '获取模型', fetchingModels: '获取中…',
        modelPlaceholder: '留空使用该 CLI 默认模型',
        modelFetchFailed: '获取模型失败：',
        authNeeded: '需要登录',
        authNeededHint: '该 ACP 需要登录后才能获取模型；登录后会自动刷新。也可先保存目标，完成登录后再回来获取模型。',
        authOpenLogin: '打开登录页面',
        authWaitingLogin: '正在等待登录…',
        authLoginDone: '登录完成，正在获取模型…',
        authLoginFailed: '登录失败：',
        authLoginTimeout: '登录等待超时，请重新获取模型或先在终端登录。',
        authLoginExpired: '登录会话已失效，请重新获取模型。',
        authMethodLabel: '登录方式',
        authMethodHint: '该 ACP 公布多种登录方式时选择一种；仅一种时自动使用。',
        authMethodAuto: '自动（仅一种方式）',
        authChooseFirst: '该 ACP 公布多种登录方式，请先选择一种登录方式。',
        login: '登录',
        loggingIn: '登录中…',
        relogin: '重新登录',
        loginTitle: 'ACP 登录',
        loginHint: '主动触发该 ACP 的登录流程；登录完成后可获取模型或执行委派。',
        loginForTarget: '目标：',
        loginWaiting: '正在等待登录…',
        loginDone: '登录完成',
        loginAlready: '该 ACP 当前已登录，无需登录',
        loginNoMethods: '该 ACP 未公布登录方式，请先在终端完成登录',
        loginChoiceHint: '该 ACP 公布多种登录方式，请选择一种。',
        loginChoose: '请选择登录方式',
        loginRetry: '重试',
        loginCancel: '取消登录',
        loginMethodTerminal: '终端登录',
        loginMethodEnvVar: '环境变量',
        loginMethodAgent: '网页登录',
        loginEnvTitle: '填写登录凭据',
        loginEnvHint: '该登录方式需要填写以下凭据；仅用于本次登录，不会写入目标配置（CLI 自身可能保存）。',
        loginEnvSubmit: '使用该凭据登录',
        loginEnvMissing: '请填写以下必填项。',
        loginCancelled: '已取消登录',
        modelCurrent: '当前生效：',
        modelDefault: 'CLI 默认',
        detailName: '实例名称用于 provider 名与委派工具 subagent_acp_<名称>；必须唯一。',
        detailCommand: '启动该 ACP agent 的命令。可用「浏览…」选择可执行文件。',
        detailArgs: '启动参数，空格分隔。可写 {model} 占位符。',
        detailModel: '全局固定模型：保存后每次委派都用它。打开弹窗时会自动握手一次列出可用模型；保存时若启动参数/环境变量里还没有 {model} 占位符，会自动补上该 CLI 的模型传参（默认追加 --model {model}）。',
        detailPermission: '自动应答子 agent 的 session/request_permission：allow 自动允许，reject 拒绝（官方默认）。该请求由目标策略当场应答，不会上浮到主会话。',
        detailEnabled: '关闭后该目标不注册 provider 与工具，但配置保留。',
        phName: 'my-agent', phCommand: 'agent-cli', phArgs: 'acp',
        test: '测试', testing: '测试中…',
        testHint: '测试会真实调用一次模型（消耗少量 tokens）',
        testPassedTitle: '测试通过', testFailedTitle: '测试失败',
        testEmptyName: '请先填写实例名称再测试',
        testRequestFailed: '测试请求失败：',
        testDiag: '诊断',
        testStderr: 'CLI stderr（尾部）',
        testAskAgent: '把这段错误发到对话里，让主智能体基于原始错误与 stderr 分析原因。',
        noticeTitle: '提示',
        invalidEmpty: '请填写实例名称',
        invalidDup: '实例名称重复：{name}',
        invalidCommand: '请填写启动命令',
        empty: '还没有配置任何目标。点击「添加」开始。',
        loading: '正在读取配置…',
        unavailable: '配置不可用：命名空间未暴露。',
        missingService: '配置不可用：当前部署未暴露此插件的配置命名空间。',
        unnamed: '未命名目标', badgeOn: '已启用', badgeOff: '已禁用',
        enabledLabel: '启用状态',
        toggleEnable: '点击启用', toggleDisable: '点击禁用',
        optionOn: '启用', optionOff: '禁用',
        reachYes: '连接可达', reachNo: '连接不可用', reachChecking: '正在连接', reachUnknown: '正在连接', reachDisabled: '—',
        introLimit: '这是官方 ACP provider 的体验层：不支持调用时选模型、不支持续跑多轮、每次委派都会重新启动进程。',
        compatTitle: '兼容性', compatDsh: '当前 DSH 版本', compatPlugin: '插件验证版本',
        compatAcp: 'ACP 底座', compatAcpValue: '@deepseek-ai/dsh-subagent-acp（官方 provider）',
        compatLinks: '已验证 agent 的官方入口',
        registryOpen: '浏览 ACP 注册表',
        registryTitle: 'ACP 注册表',
        registryHint: '从在线 ACP 注册表选用 agent，自动填入启动命令、参数与环境变量；之后可继续修改。',
        registrySearch: '搜索 ACP agent…',
        registryEmpty: '没有匹配的 ACP agent。',
        registryLoading: '正在读取 ACP 注册表…',
        registryRefresh: '刷新注册表', registryRefreshing: '刷新中…',
        registryRefreshed: '注册表已刷新：{count} 项',
        registryRefreshFailed: '刷新注册表失败：',
        registryLoadFailed: '读取 ACP 注册表失败：',
        registryPick: '选用',
        registryNoLaunch: '无可用分发',
        registryUpdated: '在线更新于 {time}',
        registryBuiltin: '内置快照',
        registryVersion: '版本',
        registryAuthors: '作者',
        registryDistribution: '分发',
      },
      en: {
        summary: 'Configure multiple ACP subagent targets',
        title: 'ACP subagents',
        settingsTab: 'ACP subagents',
        surfaceRow: 'Shown in Settings - ACP subagents',
        surfaceRowHint: 'Shown in Settings - ACP subagents',
        surfaceTitle: 'Entry placement',
        surfaceSidebar: 'Shown in the left sidebar',
        surfaceLive: 'Applies immediately, no save needed.',
        surfacePending: 'Reading configuration…',
        intro: 'Each target registers one subagent and one subagent_acp_<name> tool on top of the official ACP provider. The child runs in its own process and model and returns only its final answer.',
        add: '+ Add',
        edit: 'Edit',
        remove: 'Remove',
        save: 'Save', saving: 'Saving…', cancel: 'Cancel',
        saved: 'Saved.',
        saveRejected: 'Save rejected: the configuration may have been changed from another page. Try again.',
        saveFailed: 'Save failed: ',
        editorAddTitle: 'Add ACP subagent',
        editorEditTitle: 'Edit ACP subagent',
        agentKindLabel: 'ACP target',
        agentKindHint: 'A verified agent preset fills in the launch command and model delivery; you can still edit them.',
        agentKindLocked: 'The target type cannot be changed while editing.',
        agentKindCustom: 'Custom',
        installMethod: 'Install method',
        adaptSummary: 'Adapter summary',
        browse: 'Browse…', browsing: 'Choosing…', browseFailed: 'File picker failed: ',
        nameLabel: 'Instance name', commandLabel: 'Launch command', argsLabel: 'Launch arguments',
        modelLabel: 'Model', permissionLabel: 'Permission requests', enabledLabel: 'Enabled',
        fetchModels: 'Fetch models', fetchingModels: 'Fetching…',
        modelPlaceholder: 'Leave empty to use the CLI default',
        modelFetchFailed: 'Fetching models failed: ',
        authNeeded: 'Login required',
        authNeededHint: 'This ACP must log in before it can list models. The list refreshes automatically after login. You can also save the target first, log in, and fetch models later.',
        authOpenLogin: 'Open login page',
        authWaitingLogin: 'Waiting for login…',
        authLoginDone: 'Login complete, fetching models…',
        authLoginFailed: 'Login failed: ',
        authLoginTimeout: 'Timed out waiting for login. Fetch models again or log in from a terminal first.',
        authLoginExpired: 'The login session expired. Fetch models again.',
        authMethodLabel: 'Login method',
        authMethodHint: 'Pick a method when this ACP advertises several; a single method is used automatically.',
        authMethodAuto: 'Automatic (single method)',
        authChooseFirst: 'This ACP advertises several login methods. Pick one first.',
        login: 'Log in',
        loggingIn: 'Logging in…',
        relogin: 'Log in again',
        loginTitle: 'ACP login',
        loginHint: 'Triggers this ACP login flow on demand; once logged in you can fetch models or delegate.',
        loginForTarget: 'Target: ',
        loginWaiting: 'Waiting for login…',
        loginDone: 'Login complete',
        loginAlready: 'This ACP is already logged in; no login needed',
        loginNoMethods: 'This ACP advertises no login method; log in from a terminal first',
        loginChoiceHint: 'This ACP advertises several login methods. Pick one.',
        loginChoose: 'Choose a login method',
        loginRetry: 'Retry',
        loginCancel: 'Cancel login',
        loginMethodTerminal: 'Terminal login',
        loginMethodEnvVar: 'Environment variables',
        loginMethodAgent: 'Browser login',
        loginEnvTitle: 'Enter login credentials',
        loginEnvHint: 'This login method needs the credentials below; they are used only for this login and are not written to the target config (the CLI itself may persist them).',
        loginEnvSubmit: 'Log in with these credentials',
        loginEnvMissing: 'Fill in the required fields below.',
        loginCancelled: 'Login cancelled',
        modelCurrent: 'In effect: ',
        modelDefault: 'CLI default',
        detailName: 'Used for the provider name and the subagent_acp_<name> tool; must be unique.',
        detailCommand: 'The command that starts this ACP agent. Use Browse… to pick the executable.',
        detailArgs: 'Launch arguments, space separated. A {model} placeholder is expanded.',
        detailModel: 'Global fixed model: every delegation uses it after save. Opening the dialog runs one handshake to list models. If the launch arguments/env have no {model} placeholder yet, saving adds the CLI model delivery (by default --model {model}).',
        detailPermission: 'Auto-answer the child session/request_permission: allow permits, reject refuses (the official default). The request is answered in place and never bubbles up to the main session.',
        detailEnabled: 'When off, the target registers no provider or tool but keeps its configuration.',
        phName: 'my-agent', phCommand: 'agent-cli', phArgs: 'acp',
        test: 'Test', testing: 'Testing…',
        testHint: 'Test sends one real prompt (a few tokens)',
        testPassedTitle: 'Test passed', testFailedTitle: 'Test failed',
        testEmptyName: 'Fill in the instance name before testing',
        testRequestFailed: 'Test request failed: ',
        testDiag: 'Diagnostic',
        testStderr: 'CLI stderr (tail)',
        testAskAgent: 'Send this error to the conversation so the main agent can analyse the raw error and stderr.',
        noticeTitle: 'Notice',
        invalidEmpty: 'Fill in the instance name',
        invalidDup: 'Duplicate instance name: {name}',
        invalidCommand: 'Fill in the launch command',
        empty: 'No targets configured yet. Click "Add" to start.',
        loading: 'Reading configuration…',
        unavailable: 'Configuration unavailable: namespace not exposed.',
        missingService: 'Configuration unavailable: this deployment does not expose the plugin configuration namespace.',
        unnamed: 'Unnamed target', badgeOn: 'Enabled', badgeOff: 'Disabled',
        enabledLabel: 'Enabled state',
        toggleEnable: 'Click to enable', toggleDisable: 'Click to disable',
        optionOn: 'Enable', optionOff: 'Disable',
        reachYes: 'reachable', reachNo: 'unreachable', reachChecking: 'connecting', reachUnknown: 'connecting', reachDisabled: '—',
        introLimit: 'This is an experience layer over the official ACP provider: no per-call model selection, no multi-turn continuation, and every delegation starts a fresh process.',
        compatTitle: 'Compatibility', compatDsh: 'Current DSH version', compatPlugin: 'Plugin verified against',
        compatAcp: 'ACP backend', compatAcpValue: '@deepseek-ai/dsh-subagent-acp (official provider)',
        compatLinks: 'Official entry points of the verified agents',
        registryOpen: 'Browse ACP registry',
        registryTitle: 'ACP registry',
        registryHint: 'Pick an agent from the online ACP registry to fill in its launch command, arguments, and environment; you can still edit them.',
        registrySearch: 'Search ACP agents…',
        registryEmpty: 'No matching ACP agents.',
        registryLoading: 'Reading the ACP registry…',
        registryRefresh: 'Refresh registry', registryRefreshing: 'Refreshing…',
        registryRefreshed: 'Registry refreshed: {count} entries',
        registryRefreshFailed: 'Registry refresh failed: ',
        registryLoadFailed: 'Failed to read the ACP registry: ',
        registryPick: 'Use',
        registryNoLaunch: 'No usable distribution',
        registryUpdated: 'Updated online at {time}',
        registryBuiltin: 'Built-in snapshot',
        registryVersion: 'Version',
        registryAuthors: 'Authors',
        registryDistribution: 'Distribution',
      },
    }

    const MUTED = 'var(--dsw-alias-text-tertiary, rgba(128,128,128,0.8))'
    const BORDER = '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.25))'
    const DANGER = 'var(--dsw-alias-state-danger, #c2413b)'
    const style = {
      root: { display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 },
      // Sidebar panel page: match the host plugin manager's page insets
      // (--plugin-page-inset = clamp(24px, 4vw, 48px) inline, 28px top,
      // 48px bottom) so the plugin's own route is not glued to the edges.
      sidebarPage: {
        height: '100%', width: '100%', boxSizing: 'border-box',
        overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center',
        padding: '28px clamp(24px, 4vw, 48px) 48px',
      },
      sidebarColumn: { width: '100%', maxWidth: 960, display: 'flex', flexDirection: 'column' },
      // Entry points box: same frame as the target cards below, a title header
      // and one live switch per placement. No save button: every flip writes
      // through and re-mounts the affected surface immediately.
      surfaces: {
        border: BORDER, borderRadius: 10, padding: 14,
        background: 'var(--dsw-alias-bg-l1, transparent)',
        display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12,
      },
      surfaceHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
      surfaceTitle: { fontWeight: 600, fontSize: 13 },
      surfaceList: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 },
      surfaceItem: { display: 'inline-flex', alignItems: 'center', minWidth: 0 },
      flagRow: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 },
      flagLabel: { fontSize: 12, color: 'inherit', minWidth: 0 },
      surfaceHint: { fontSize: 11, color: MUTED },
      header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
      title: { fontWeight: 600, fontSize: 14 },
      intro: { fontSize: 12, color: MUTED, marginTop: 4, lineHeight: 1.5, maxWidth: 620 },
      limit: { fontSize: 12, color: MUTED, lineHeight: 1.5, maxWidth: 620 },
      card: {
        border: BORDER, borderRadius: 10, padding: 14,
        background: 'var(--dsw-alias-bg-l1, transparent)',
      },
      cardHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
      cardTitle: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 },
      name: { fontWeight: 600, fontSize: 13 },
      typeBadge: {
        fontSize: 11, padding: '1px 7px', borderRadius: 999, border: BORDER,
        color: MUTED, whiteSpace: 'nowrap',
      },
      toggleBadge: {
        fontSize: 11, padding: '1px 7px', borderRadius: 999, border: BORDER,
        whiteSpace: 'nowrap', font: 'inherit', cursor: 'pointer',
        background: 'transparent', lineHeight: 1.6,
      },
      switchSlot: { marginLeft: 2 },
      summary: {
        display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10,
        marginTop: 12, fontSize: 12,
      },
      summaryItem: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 },
      summaryLabel: { color: MUTED, fontSize: 11 },
      summaryValue: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      editor: { display: 'flex', flexDirection: 'column', gap: 12, width: '100%', boxSizing: 'border-box' },
      field: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 },
      row: { display: 'flex', gap: 6, alignItems: 'center' },
      label: { fontSize: 12, color: MUTED },
      select: {
        width: '100%', boxSizing: 'border-box', height: 30, padding: '0 8px',
        border: BORDER, borderRadius: 6,
        background: 'var(--dsw-alias-bg-l2, transparent)', color: 'inherit', fontSize: 13,
      },
      empty: {
        border: '1px dashed var(--dsw-alias-border-l2, rgba(128,128,128,0.4))',
        borderRadius: 10, padding: '18px 14px', textAlign: 'center', color: MUTED, fontSize: 12,
      },
      footer: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      testBox: {
        border: BORDER, borderRadius: 8, padding: 10, fontSize: 12,
        display: 'flex', flexDirection: 'column', gap: 6,
      },
      pre: {
        margin: 0, padding: 8, background: 'rgba(128,128,128,0.12)', borderRadius: 6,
        fontSize: 11, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        maxHeight: 160, overflow: 'auto',
      },
      ok: { fontSize: 12, color: 'var(--dsw-alias-state-positive, #2f8f4e)' },
      error: { fontSize: 12, color: DANGER },
      muted: { fontSize: 12, color: MUTED },
      presetInfo: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11, lineHeight: 1.6, color: MUTED },
      // Detail-page facts, mirroring the plugin manager's own source section.
      detailSection: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 32 },
      sectionTitle: { margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 500 },
      facts: { margin: 0 },
      factRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        minHeight: 44, padding: '8px 2px',
        borderBottom: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.25))',
      },
      factLabel: { flex: 'none', fontSize: 13, lineHeight: '20px', color: MUTED },
      factValue: { minWidth: 0, margin: 0, fontSize: 13, lineHeight: '20px', textAlign: 'end', overflowWrap: 'anywhere' },
      factCode: {
        padding: '2px 6px', borderRadius: 4,
        background: 'var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1))',
        fontFamily: 'var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
        fontSize: 12,
      },
    }

    /** A brand-new target with nothing filled in. */
    function emptyTarget() {
      return { name: '', command: '', args: ['acp'], model: '', permission: 'reject', env: {}, authMethod: '', enabled: true }
    }

    /**
     * Make sure a selected model actually reaches the CLI.
     *
     * The target's launch contract carries the delivery method as a `{model}`
     * placeholder in `args` or `env`. A user who picks a model in the form but
     * never adds that placeholder would silently run the CLI's default model,
     * so saving fills it in: rewrite an existing literal `--model`/`-m` value
     * to `{model}`, apply a known CLI template, or append `--model {model}`.
     * This mirrors the host-side helper in `lib/model-args.js`.
     */
    function withModelDelivery(target) {
      const model = typeof target?.model === 'string' ? target.model.trim() : ''
      if (model === '') return target
      const args = Array.isArray(target.args) ? target.args.map(String) : ['acp']
      const env = target.env !== null && typeof target.env === 'object' ? { ...target.env } : {}
      if (args.some(arg => String(arg).includes('{model}')) || Object.values(env).some(value => String(value).includes('{model}'))) {
        return target
      }
      // A literal model flag value becomes the placeholder so the configured model wins.
      const replaced = [...args]
      let changed = false
      for (let index = 0; index < replaced.length; index += 1) {
        const arg = String(replaced[index])
        if (arg === '--model' || arg === '-m') {
          const next = index + 1 < replaced.length ? String(replaced[index + 1]) : undefined
          if (next !== undefined && next !== '' && !next.startsWith('-') && next !== '{model}') {
            replaced[index + 1] = '{model}'
            changed = true
          }
        } else if (arg.startsWith('--model=') || arg.startsWith('-m=')) {
          const at = arg.indexOf('=')
          if (arg.slice(at + 1) !== '' && arg.slice(at + 1) !== '{model}') {
            replaced[index] = `${arg.slice(0, at + 1)}{model}`
            changed = true
          }
        }
      }
      if (changed) return { ...target, args: replaced, env }
      const text = `${target.command ?? ''} ${args.join(' ')}`.toLowerCase()
      const mergeEnv = (template) => {
        const next = { ...env }
        let touched = false
        for (const [key, value] of Object.entries(template)) {
          if (next[key] === undefined) { next[key] = value; touched = true; continue }
          const current = String(next[key])
          if (current.includes('{model}')) continue
          try {
            const parsed = JSON.parse(current)
            if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.model === 'string') {
              parsed.model = '{model}'
              next[key] = JSON.stringify(parsed)
              touched = true
              continue
            }
          } catch { /* not a JSON config value */ }
          next[key] = value
          touched = true
        }
        return touched ? next : undefined
      }
      const insertBefore = (template, before) => {
        const out = [...args]
        const index = out.findIndex(arg => String(arg) === before)
        if (index >= 0) { out.splice(index, 0, ...template); return out }
        out.push(...template)
        return out
      }
      const rules = [
        { match: text.includes('opencode'), env: { OPENCODE_CONFIG_CONTENT: '{"model":"{model}"}' } },
        { match: text.includes('mimo'), env: { MIMOCODE_CONFIG_CONTENT: '{"model":"{model}"}' } },
        { match: text.includes('claude'), env: { ANTHROPIC_MODEL: '{model}' } },
        { match: text.includes('codex'), env: { CODEX_CONFIG: '{"model":"{model}"}' } },
        { match: text.includes('kimi'), args: ['-m', '{model}'], before: 'acp' },
        { match: text.includes('minimax') || text.includes('mcode'), args: ['-m', '{model}'], before: 'acp' },
      ]
      const rule = rules.find(item => item.match)
      if (rule?.env !== undefined) {
        const nextEnv = mergeEnv(rule.env)
        if (nextEnv !== undefined) return { ...target, args, env: nextEnv }
      }
      if (rule?.args !== undefined) return { ...target, args: insertBefore(rule.args, rule.before), env }
      return { ...target, args: [...args, '--model', '{model}'], env }
    }

    /** Turn a registry id into a loader-safe instance suffix. */
    function sanitizeName(value) {
      return String(value ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+/, '')
        .replace(/_+$/, '')
    }

    /** Build a target draft from one registry agent's host-derived launch spec. */
    function registryTargetOf(agent) {
      const launch = agent?.launch
      if (launch === null || typeof launch !== 'object' || typeof launch.command !== 'string' || launch.command === '') return undefined
      const id = String(agent.id ?? '').trim()
      return {
        ...emptyTarget(),
        name: sanitizeName(id) || id || 'agent',
        command: launch.command,
        args: Array.isArray(launch.args) ? [...launch.args] : [],
        env: launch.env !== null && typeof launch.env === 'object' ? { ...launch.env } : {},
      }
    }

    /** Find one preset by id, falling back to the custom entry. */
    function presetOf(id, presets) {
      return presets.find(item => item.id === id) ?? CUSTOM_PRESET
    }

    /**
     * Shells and switches that carry no identity: a preset launched through one
     * of them says nothing about which agent runs behind it. CodeBuddy and
     * MiniMax both start via `cmd /c` on Windows, and matching the raw
     * `command` field alone mapped both to whichever preset came first.
     */
    const GENERIC_WORDS = new Set([
      'cmd', 'cmd.exe', 'powershell', 'powershell.exe', 'pwsh', 'pwsh.exe',
      'sh', 'bash', 'node', 'node.exe', 'npx',
    ])

    /** The word that names the agent behind a launch spec: command + args, shell prefix stripped. */
    function launchWord(command, args) {
      for (const part of [command, ...(Array.isArray(args) ? args : [])]) {
        const text = String(part ?? '').trim()
        // Skip model placeholders (`{model}`), flags (`--acp`, `-m`) and cmd switches (`/c`).
        if (text === '' || text.startsWith('{') || text.startsWith('-') || /^\/[A-Za-z]{1,2}$/.test(text)) continue
        const file = text.replace(/^["']+|["']+$/g, '')
        const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'))
        const word = (cut >= 0 ? file.slice(cut + 1) : file)
          .replace(/\.(exe|cmd|bat|ps1|com|js|cjs|mjs)$/i, '')
          .toLowerCase()
        if (word !== '' && !GENERIC_WORDS.has(word)) return word
      }
      return ''
    }

    /** Package name carried by an `npx -y <pkg>` launch, version stripped. */
    function npxPackageOf(args) {
      const list = Array.isArray(args) ? args.map(String) : []
      const idx = list.findIndex(part => part === '-y' || part === '--yes')
      if (idx < 0 || idx + 1 >= list.length) return ''
      const spec = list[idx + 1].trim()
      if (spec === '') return ''
      if (spec.startsWith('@')) {
        const slash = spec.indexOf('/')
        if (slash < 0) return spec
        const at = spec.indexOf('@', slash)
        return at < 0 ? spec : spec.slice(0, at)
      }
      const at = spec.indexOf('@')
      return at < 0 ? spec : spec.slice(0, at)
    }

    /** Identity words of one preset: launch word, aliases, and its npx package. */
    function presetIdentity(preset) {
      const words = new Set()
      const word = launchWord(preset.command, preset.args)
      if (word !== '') words.add(word)
      for (const alias of Array.isArray(preset.aliases) ? preset.aliases : []) {
        const normalized = launchWord(alias, [])
        if (normalized !== '') words.add(normalized)
      }
      const winWord = launchWord(preset.winCommand, preset.winArgs)
      if (winWord !== '') words.add(winWord)
      const packages = new Set()
      const npxPackage = preset.npx !== null && typeof preset.npx === 'object' ? npxPackageOf(['-y', preset.npx.package]) : ''
      if (npxPackage !== '') packages.add(npxPackage)
      const targetPackage = npxPackageOf(preset.args)
      if (targetPackage !== '') packages.add(targetPackage)
      return { words, packages }
    }

    /** Guess which preset a saved target came from, for the locked edit field. */
    function detectPreset(target, presets) {
      const candidates = presets.filter(item => item.id !== 'custom')
      const targetPackage = npxPackageOf(target.args)
      if (targetPackage !== '') {
        const byPackage = candidates.filter(item => presetIdentity(item).packages.has(targetPackage))
        if (byPackage.length === 1) return byPackage[0].id
      }
      const word = launchWord(target.command, target.args)
      if (word === '') return 'custom'
      const found = candidates.filter(item => presetIdentity(item).words.has(word))
      return found.length === 1 ? found[0].id : 'custom'
    }

    /** The round `!` mark whose hover tooltip carries an explanation. */
    function hintMark(detail) {
      return h(Tooltip, { label: detail, delayMs: 200, side: 'top' },
        h('span', {
          style: {
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 14, height: 14, borderRadius: 999, border: BORDER,
            fontSize: 10, color: MUTED, lineHeight: 1, flexShrink: 0,
          },
        }, '!'))
    }

    /** Field label; `detail` rides a hover tooltip. */
    function fieldLabel(label, detail) {
      if (detail === undefined) return h('span', { style: style.label }, label)
      return h('span', { style: { ...style.label, display: 'inline-flex', alignItems: 'center', gap: 4 } },
        label,
        hintMark(detail))
    }

    /** Labeled text field: the detail rides the label tooltip. */
    function textField(key, label, value, onChange, placeholder, detail) {
      return h('label', { key, style: style.field },
        fieldLabel(label, detail),
        h(Input, {
          value: value ?? '',
          placeholder: placeholder ?? '',
          onChange: event => onChange(event.target.value),
        }))
    }

    /** Labeled select field: the detail rides the label tooltip. */
    function selectField(key, label, value, choices, display, onChange, detail, disabled) {
      return h('label', { key, style: style.field },
        fieldLabel(label, detail),
        h('select', {
          value: value ?? choices[0], style: style.select, disabled: disabled === true,
          onChange: event => onChange(event.target.value),
        }, choices.map(choice => h('option', { key: choice, value: choice }, display(choice)))))
    }

    /** One label/value row in the detail-page facts list. */
    function factRow(key, label, value, asCode) {
      return h('div', { key, style: style.factRow },
        h('dt', { style: style.factLabel }, label),
        h('dd', { style: style.factValue },
          asCode === true ? h('code', { style: style.factCode }, String(value)) : value))
    }

    /** One read-only summary cell. */
    function summaryItem(label, value) {
      return h('div', { style: style.summaryItem },
        h('span', { style: style.summaryLabel }, label),
        h('span', { style: style.summaryValue, title: String(value ?? '') }, String(value ?? '')))
    }

    /** Availability state for the dot, from the last handshake and the manual switch. */
    function availabilityOf(target, status) {
      if (target.enabled === false) return 'warning'
      if (status === 'checking') return 'ongoing'
      if (status === 'auth') return 'warning'
      if (status === 'error') return 'error'
      if (status === 'ok') return 'done'
      return 'idle'
    }

    /** Display label of the ACP service type this target points at. */
    function kindLabelOf(target, presets, t) {
      const preset = presets.find(item => item.id === detectPreset(target, presets))
      return preset === undefined || preset.id === 'custom' ? t('agentKindCustom') : preset.label
    }

    /** One read-only target row with edit and remove actions. */
    function TargetRow(props) {
      const { t, target, probe, presets, toggling, onEdit, onLogin, onRemove, onToggle } = props
      const status = probe?.status
      const enabled = target.enabled !== false
      // Show "display name (id)". The label is stored on the target when a
      // model is chosen; the probe name is only a fallback for older targets.
      const model = (() => {
        const configured = typeof target.model === 'string' ? target.model.trim() : ''
        const id = typeof probe?.currentValue === 'string' && probe.currentValue !== '' ? probe.currentValue : configured
        if (id === '') return t('modelDefault')
        const stored = typeof target.modelLabel === 'string' ? target.modelLabel.trim() : ''
        const probed = Array.isArray(probe?.models)
          ? probe.models.find(item => item.id === id || item.name === id)?.name
          : undefined
        const label = stored !== '' ? stored : (probed ?? '')
        return label !== '' && label !== id ? `${label}（${id}）` : id
      })()
      const kind = kindLabelOf(target, presets, t)
      const reachability = target.enabled === false
        ? t('reachDisabled')
        : status === 'checking'
          ? t('reachChecking')
          : status === 'auth'
            ? t('authNeeded')
            : status === 'error'
              ? t('reachNo')
              : status === 'ok' ? t('reachYes') : t('reachUnknown')
      const tooltip = [kind, reachability, enabled ? t('badgeOn') : t('badgeOff')].join('\n')
      return h('section', { style: style.card },
        h('div', { style: style.cardHead },
          h(Tooltip, { label: tooltip, delayMs: 200, side: 'top' },
            h('div', { style: style.cardTitle },
              h(StateDot, { state: availabilityOf(target, status) }),
              h('span', { style: style.name }, kind),
              h(Switch, {
                checked: enabled,
                onChange: next => onToggle(next),
                label: t('enabledLabel'),
                disabled: toggling === true,
                title: toggling ? t('saving') : (enabled ? t('toggleDisable') : t('toggleEnable')),
              }))),
          h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
            h(Button, { variant: 'outline', size: 'sm', onClick: () => onLogin() }, t('login')),
            h(Button, { variant: 'outline', size: 'sm', onClick: () => onEdit() }, t('edit')),
            h(Button, {
              variant: 'outline', size: 'sm',
              style: { color: DANGER, borderColor: DANGER },
              onClick: () => onRemove(),
            }, t('remove')))),
        h('div', { style: style.summary },
          summaryItem(t('nameLabel'), target.name),
          summaryItem(t('modelLabel'), model),
          summaryItem(t('permissionLabel'), target.permission)))
    }

    /** One confirmation window for a test result or any failure. */
    function NoticeDialog(props) {
      const { t, notice, onClose } = props
      if (notice === null) return null
      const hasStderr = typeof notice.stderr === 'string' && notice.stderr !== ''
      return h(Modal, {
        open: true,
        onClose,
        title: notice.title,
        closeLabel: t('close'),
      },
        h('p', { style: { margin: 0, lineHeight: 1.6 } }, String(notice.body ?? '')),
        notice.stage === undefined
          ? null
          : h('p', { style: { margin: '8px 0 0', color: MUTED, fontSize: 12 } },
              `${t('testDiag')}: ${String(notice.stage)} · ${String(notice.ms ?? '')}ms`),
        hasStderr ? h('pre', { style: style.pre }, `${t('testStderr')}\n${notice.stderr}`) : null,
        notice.error && (notice.stage !== undefined || hasStderr)
          ? h('p', { style: { margin: '10px 0 0', color: MUTED } }, t('testAskAgent'))
          : null)
    }

    /** Modal that proactively drives one saved target's login flow. */
    function LoginDialog(props) {
      const { t, target, onClose, onAuthMethod, onDone } = props
      const [state, setState] = React.useState({ status: 'running', methods: [], method: '', url: undefined, prompt: undefined, message: '' })
      const [selected, setSelected] = React.useState('')
      const [envValues, setEnvValues] = React.useState({})
      const pollRef = React.useRef(null)
      const aliveRef = React.useRef(true)
      const startedRef = React.useRef(false)
      const forceRef = React.useRef(false)
      const loginIdRef = React.useRef('')
      const tokenRef = React.useRef('')
      const targetRef = React.useRef(target)
      targetRef.current = target

      /** Stop polling and cancel the host-side pending login (closes its children). */
      const stopPoll = (cancel = true) => {
        if (pollRef.current !== null) clearInterval(pollRef.current)
        pollRef.current = null
        const loginId = loginIdRef.current
        const token = tokenRef.current
        loginIdRef.current = ''
        if (cancel && (loginId !== '' || token !== '')) {
          // Send both: `loginId` covers a reported pending login, `token` also
          // covers a login request whose response has not arrived yet.
          void fetch('/acp-ui-login-cancel', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ loginId, token }),
          }).catch(() => { /* the login expires on its own */ })
        }
        if (cancel) tokenRef.current = ''
      }

      /** Poll the host-side login entry until it settles. */
      const startPoll = loginId => {
        stopPoll(false)
        loginIdRef.current = loginId
        const tick = async () => {
          try {
            const response = await fetch(`/acp-ui-login-state?loginId=${encodeURIComponent(loginId)}`)
            const entry = await response.json()
            if (!aliveRef.current) return
            if (entry?.status === 'pending') {
              setState(prev => ({
                ...prev,
                status: 'pending',
                url: entry.url ?? prev.url,
                prompt: typeof entry.message === 'string' && entry.message !== '' ? entry.message : prev.prompt,
              }))
              return
            }
            loginIdRef.current = ''
            tokenRef.current = ''
            stopPoll(false)
            if (entry?.status === 'done') {
              setState(prev => ({ ...prev, status: 'done', message: t('loginDone') }))
              onDone()
            } else if (entry?.status === 'cancelled') {
              setState(prev => ({ ...prev, status: 'cancelled', message: t('loginCancelled') }))
            } else if (entry?.status === 'expired') {
              setState(prev => ({ ...prev, status: 'error', message: t('authLoginExpired') }))
            } else {
              setState(prev => ({ ...prev, status: 'error', message: entry?.message ?? t('authLoginFailed') }))
            }
          } catch {
            // Transient network failure: keep polling.
          }
        }
        pollRef.current = setInterval(() => { void tick() }, 1_500)
        void tick()
      }

      /** Apply one /acp-ui-test login result to the dialog state. */
      const applyResult = (result, method) => {
        // The in-flight request finished; its token must not be reused for a
        // later cancel (a pending result is cancelled by loginId instead).
        if (result?.needsAuth !== true || result?.pending !== true) tokenRef.current = ''
        if (result?.ok === true) {
          setState({
            status: result.alreadyLoggedIn === true ? 'already' : 'done',
            methods: Array.isArray(result.authMethods) ? result.authMethods : [],
            method: method ?? '',
            message: result.message ?? '',
          })
          onDone()
          return
        }
        const methods = Array.isArray(result?.authMethods) ? result.authMethods : []
        if (result?.needsAuth === true && result?.needsChoice === true) {
          setState({ status: 'choice', methods, method: '', message: result.message ?? '' })
          return
        }
        if (result?.needsAuth === true && result?.needsEnv === true) {
          setState({
            status: 'env',
            methods,
            method: result.authMethod ?? '',
            authVars: Array.isArray(result.authVars) ? result.authVars : [],
            message: result.message ?? '',
          })
          return
        }
        if (result?.needsAuth === true && result?.pending === true) {
          setState({
            status: 'pending',
            methods,
            method: result.authMethod ?? method ?? '',
            url: typeof result.authUrl === 'string' ? result.authUrl : undefined,
            prompt: typeof result.authMessage === 'string' ? result.authMessage : undefined,
            message: result.message ?? '',
          })
          if (typeof result.loginId === 'string' && result.loginId !== '') startPoll(result.loginId)
          return
        }
        if (result?.needsAuth === true) {
          // Auth is required but no interactive flow started (e.g. no method).
          setState({
            status: 'needed',
            methods,
            method: result.authMethod ?? method ?? '',
            message: result.message ?? t('loginNoMethods'),
          })
          return
        }
        setState({ status: 'error', methods, method: method ?? '', message: result?.message ?? t('authLoginFailed') })
      }

      /** Trigger the login flow, optionally with an explicit method. */
      const start = async (method, force = false) => {
        stopPoll(true)
        forceRef.current = force
        const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
        tokenRef.current = token
        setState(prev => ({ ...prev, status: 'running', message: '', url: undefined, prompt: undefined }))
        try {
          const current = targetRef.current
          const payload = method === undefined || method === '' ? current : { ...current, authMethod: method }
          const envPayload = Object.fromEntries(Object.entries(envValues).filter(([, value]) => typeof value === 'string' && value !== ''))
          const response = await fetch('/acp-ui-test', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              mode: 'login', name: current.name, target: payload, token,
              ...(force ? { force: true } : {}),
              ...(Object.keys(envPayload).length > 0 ? { loginEnv: envPayload } : {}),
            }),
          })
          const result = await response.json()
          if (!aliveRef.current || tokenRef.current !== token) return
          applyResult(result, method)
        } catch (error) {
          if (!aliveRef.current || tokenRef.current !== token) return
          setState({ status: 'error', methods: [], method: method ?? '', message: error instanceof Error ? error.message : String(error) })
        }
      }

      React.useEffect(() => {
        aliveRef.current = true
        // StrictMode replays mount effects; start the login round only once so
        // two ACP children are never spawned for one dialog.
        if (!startedRef.current) {
          startedRef.current = true
          void start()
        }
        return () => {
          aliveRef.current = false
          // Closing the dialog tears down any still-pending ACP / login child.
          stopPoll(true)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [])

      /** Confirm a manually picked login method: persist it, then log in. */
      const confirmChoice = () => {
        if (selected === '') return
        onAuthMethod(target.name, selected)
        void start(selected, forceRef.current)
      }

      const heading = state.status === 'choice'
        ? t('loginChoose')
        : state.status === 'env'
          ? t('loginEnvTitle')
          : state.status === 'pending'
            ? t('loginWaiting')
            : state.status === 'done' || state.status === 'already'
              ? t('loginDone')
              : state.status === 'cancelled'
                ? t('loginCancelled')
                : state.status === 'error'
                  ? t('authLoginFailed')
                  : state.status === 'needed'
                    ? t('authNeeded')
                    : t('loggingIn')

      return h(Modal, {
        open: true,
        onClose,
        title: t('loginTitle'),
        closeLabel: t('cancel'),
      }, h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10, width: '100%', boxSizing: 'border-box', fontSize: 12 } },
        h('p', { style: { margin: 0, color: MUTED, lineHeight: 1.5 } }, t('loginHint')),
        h('p', { style: { margin: 0, color: MUTED } }, `${t('loginForTarget')}${target.name}`),
        state.status === 'choice'
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('span', { style: { color: MUTED } }, t('loginChoiceHint')),
              h('select', {
                value: selected,
                style: style.select,
                onChange: event => setSelected(event.target.value),
              },
                h('option', { value: '' }, t('authMethodAuto')),
                state.methods.map(method => h('option', { key: method.id, value: method.id }, authMethodLabel(method, t)))),
              h('div', { style: { display: 'flex', gap: 8 } },
                h(Button, { variant: 'primary', size: 'sm', disabled: selected === '', onClick: confirmChoice }, t('login'))))
          : state.status === 'env'
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, border: BORDER, borderRadius: 8, padding: 10 } },
                h('span', { style: { fontWeight: 600 } }, heading),
                h('span', { style: { color: MUTED } }, t('loginEnvHint')),
                (state.authVars ?? []).map(variable => h('div', { key: variable.name, style: { display: 'flex', flexDirection: 'column', gap: 2 } },
                  h('span', { style: { color: MUTED } }, `${variable.label}（${variable.name}）`),
                  h(Input, {
                    value: envValues[variable.name] ?? '',
                    type: variable.secret === true ? 'password' : 'text',
                    placeholder: variable.name,
                    onChange: event => setEnvValues(current => ({ ...current, [variable.name]: event.target.value })),
                  }))),
                h('div', { style: { display: 'flex', gap: 8 } },
                  h(Button, {
                    variant: 'primary', size: 'sm',
                    disabled: (state.authVars ?? []).some(variable => (envValues[variable.name] ?? '') === ''),
                    onClick: () => { void start(state.method) },
                  }, t('loginEnvSubmit'))))
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, border: BORDER, borderRadius: 8, padding: 10 } },
              h('span', { style: { fontWeight: 600 } }, heading),
              state.status === 'already'
                ? h('span', { style: { color: MUTED } }, t('loginAlready'))
                : null,
              state.status === 'error' || state.status === 'needed'
                ? h('span', { style: style.error, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }, String(state.message ?? ''))
                : null,
              typeof state.prompt === 'string' && state.prompt !== ''
                ? h('span', { style: { color: MUTED, whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, state.prompt)
                : null,
              typeof state.url === 'string' && state.url !== ''
                ? h('a', { href: state.url, target: '_blank', rel: 'noreferrer', style: { color: 'inherit' } }, t('authOpenLogin'))
                : null,
              state.status === 'pending'
                ? h('div', { style: { display: 'flex', gap: 8 } },
                    h(Button, {
                      variant: 'outline', size: 'sm',
                      onClick: () => {
                        stopPoll(true)
                        setState(prev => ({ ...prev, status: 'cancelled', message: t('loginCancelled') }))
                      },
                    }, t('loginCancel')))
                : state.status === 'error' || state.status === 'needed'
                  ? h('div', { style: { display: 'flex', gap: 8 } },
                      h(Button, {
                        variant: 'outline', size: 'sm',
                        onClick: () => { void start(state.method === '' ? undefined : state.method) },
                      }, t('loginRetry')))
                  : state.status === 'done' || state.status === 'already' || state.status === 'cancelled'
                    ? h('div', { style: { display: 'flex', gap: 8 } },
                        h(Button, {
                          variant: 'outline', size: 'sm',
                          onClick: () => { void start(state.method === '' ? undefined : state.method, state.status !== 'cancelled') },
                        }, t('relogin')))
                    : null),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } },
          h(Button, { variant: 'ghost', size: 'sm', onClick: onClose }, t('cancel')))))
    }

    /** Modal editor: one field per row, preset picker, test / save / cancel. */
    function TargetEditor(props) {
      const { t, mode, initial, names, presets, onSave, onCancel } = props
      const [draft, setDraft] = React.useState(() => ({ ...emptyTarget(), ...initial }))
      const [kind, setKind] = React.useState(() => mode === 'edit' ? detectPreset(initial, presets) : 'custom')
      const [models, setModels] = React.useState(null)
      const [currentModel, setCurrentModel] = React.useState(null)
      const [fetching, setFetching] = React.useState(false)
      const [loggingIn, setLoggingIn] = React.useState(false)
      const [authState, setAuthState] = React.useState(null)
      const [loginEnv, setLoginEnv] = React.useState({})
      const authForceRef = React.useRef(false)
      const loginEnvRef = React.useRef({})
      const loginIdRef = React.useRef('')
      const loginTokenRef = React.useRef('')
      loginEnvRef.current = loginEnv
      const [browsing, setBrowsing] = React.useState(false)
      const [testing, setTesting] = React.useState(false)
      const [saving, setSaving] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const authPollRef = React.useRef(null)
      const draftRef = React.useRef(draft)
      draftRef.current = draft

      const update = patch => setDraft(current => ({ ...current, ...patch }))
      const locked = mode === 'edit'

      /** Stop polling any pending login when the editor unmounts. */
      React.useEffect(() => () => {
        stopAuthPoll(true)
      }, [])

      /** Report one failure in a confirmation window; the form never grows. */
      const reportError = (title, body) => setNotice({ error: true, title, body: String(body ?? '') })

      /** Stop polling a pending login and tear down its host-side children. */
      const stopAuthPoll = (cancel = true) => {
        if (authPollRef.current !== null) clearInterval(authPollRef.current)
        authPollRef.current = null
        const loginId = loginIdRef.current
        const token = loginTokenRef.current
        loginIdRef.current = ''
        if (cancel && (loginId !== '' || token !== '')) {
          void fetch('/acp-ui-login-cancel', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ loginId, token }),
          }).catch(() => { /* the login expires on its own */ })
        }
        if (cancel) loginTokenRef.current = ''
      }

      /** Apply a successful probe result to the model list. */
      const applyModels = result => {
        const list = Array.isArray(result.models) ? result.models : []
        setModels(list)
        setCurrentModel(typeof result.currentValue === 'string' ? result.currentValue : null)
        // Persist the display name beside the id so the list can show
        // "name (id)" without probing again.
        const currentDraft = draftRef.current
        const current = typeof currentDraft.model === 'string' && currentDraft.model.trim() !== ''
          ? currentDraft.model.trim()
          : (typeof result.currentValue === 'string' ? result.currentValue : '')
        const match = list.find(item => item.id === current || item.name === current)
        if (match !== undefined && match.name !== '') update({ modelLabel: match.name })
      }

      /** Poll one pending interactive login until it completes or expires. */
      const startAuthPoll = (loginId, purpose) => {
        stopAuthPoll(false)
        loginIdRef.current = loginId
        const tick = async () => {
          try {
            const response = await fetch(`/acp-ui-login-state?loginId=${encodeURIComponent(loginId)}`)
            const state = await response.json()
            if (state?.status === 'pending') {
              setAuthState(prev => ({
                ...(prev ?? {}),
                status: 'pending',
                url: state.url ?? prev?.url,
                prompt: typeof state.message === 'string' && state.message !== '' ? state.message : prev?.prompt,
              }))
              return
            }
            loginIdRef.current = ''
            loginTokenRef.current = ''
            stopAuthPoll(false)
            if (state?.status === 'done') {
              setAuthState(prev => ({ ...(prev ?? {}), status: 'done', purpose }))
              // After login the model list can be discovered; a login-only
              // round still ends by refreshing models so the dropdown fills.
              void runProbe({ purpose: 'models', keepAuth: purpose === 'login' })
            } else if (state?.status === 'cancelled') {
              setAuthState({ status: 'cancelled', purpose, methods: [], method: '', message: t('loginCancelled') })
            } else if (state?.status === 'expired') {
              setAuthState({ status: 'expired', purpose, methods: [], method: '', message: t('authLoginExpired') })
            } else {
              setAuthState(prev => ({ ...(prev ?? {}), status: 'error', purpose, message: state?.message ?? t('authLoginFailed') }))
            }
          } catch {
            // Transient network failure: keep polling.
          }
        }
        authPollRef.current = setInterval(() => { void tick() }, 1_500)
        void tick()
      }

      /**
       * Run one handshake against the draft. `purpose: 'models'` fetches the
       * model list (passive auth on `authRequired`); `purpose: 'login'` drives
       * the login flow proactively and also refreshes models on success.
       */
      const runProbe = async (options = {}) => {
        const purpose = options.purpose === 'login' ? 'login' : 'models'
        const force = options.force === true
        const keepAuth = options.keepAuth === true
        const isLogin = purpose === 'login'
        if (isLogin) authForceRef.current = force
        if (isLogin) setLoggingIn(true)
        else setFetching(true)
        stopAuthPoll(true)
        const token = isLogin ? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` : ''
        if (isLogin) loginTokenRef.current = token
        try {
          const currentDraft = draftRef.current
          const nextDraft = typeof options.authMethod === 'string' && options.authMethod !== ''
            ? { ...currentDraft, authMethod: options.authMethod }
            : currentDraft
          const envValues = loginEnvRef.current
          const payload = isLogin
            ? {
                mode: 'login',
                name: nextDraft.name,
                target: nextDraft,
                token,
                ...(force ? { force: true } : {}),
                ...(Object.keys(envValues).length > 0 ? { loginEnv: envValues } : {}),
              }
            : { name: nextDraft.name, target: nextDraft }
          const response = await fetch('/acp-ui-test', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          })
          const result = await response.json()
          // A cancel or a newer round superseded this response.
          if (isLogin && loginTokenRef.current !== token) return
          // Only a still-pending login keeps its token for later cancellation.
          if (isLogin && !(result?.needsAuth === true && result?.pending === true)) loginTokenRef.current = ''
          if (result?.ok === true) {
            if (isLogin) loginTokenRef.current = ''
            applyModels(result)
            if (isLogin) {
              setAuthState({
                status: result.alreadyLoggedIn === true ? 'already' : 'done',
                purpose: 'login',
                methods: Array.isArray(result.authMethods) ? result.authMethods : [],
                method: typeof nextDraft.authMethod === 'string' ? nextDraft.authMethod : '',
                message: result.message,
              })
            } else if (keepAuth) {
              // Keep the completed-login notice on screen while the model list
              // refreshes behind it.
            } else {
              setAuthState(null)
            }
          } else if (result?.cancelled === true) {
            // The login round was cancelled by the UI; the cancel button already
            // set the inline state, so only clear the busy flag here.
            if (isLogin) loginTokenRef.current = ''
          } else if (result?.needsAuth === true) {
            // The ACP must log in before it can list models. Do not surface a
            // blocking error dialog: show the login action inline and poll.
            if (!isLogin) {
              setModels(null)
              setCurrentModel(null)
            }
            setAuthState({
              status: result.pending === true ? 'pending' : 'needed',
              purpose,
              url: typeof result.authUrl === 'string' ? result.authUrl : undefined,
              prompt: typeof result.authMessage === 'string' ? result.authMessage : undefined,
              methods: Array.isArray(result.authMethods) ? result.authMethods : [],
              needsChoice: result.needsChoice === true,
              needsEnv: result.needsEnv === true,
              authVars: Array.isArray(result.authVars) ? result.authVars : [],
              method: typeof result.authMethod === 'string' ? result.authMethod : (typeof nextDraft.authMethod === 'string' ? nextDraft.authMethod : ''),
              loginId: typeof result.loginId === 'string' ? result.loginId : undefined,
              message: result.message,
            })
            if (typeof result.loginId === 'string' && result.loginId !== '') startAuthPoll(result.loginId, purpose)
          } else {
            if (!isLogin) {
              setModels(null)
              setCurrentModel(null)
              setAuthState(null)
              reportError(t('modelFetchFailed'), result?.message)
            } else {
              // Login failures stay inline with a retry action; no blocking dialog.
              setAuthState({
                status: 'error', purpose: 'login', methods: [], method: '', message: result?.message,
              })
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          if (!isLogin) {
            setModels(null)
            setCurrentModel(null)
            setAuthState(null)
            reportError(t('modelFetchFailed'), message)
          } else {
            setAuthState({ status: 'error', purpose: 'login', methods: [], method: '', message })
          }
        } finally {
          if (isLogin) setLoggingIn(false)
          else setFetching(false)
        }
      }

      /** Probe this draft; fills the model list and the effective model. */
      const fetchModels = () => runProbe({ purpose: 'models' })

      /** Proactively trigger this draft's login flow (no model prompt sent). */
      const login = (force = false) => {
        if (String(draftRef.current.command ?? '').trim() === '') {
          reportError(t('noticeTitle'), t('invalidCommand'))
          return
        }
        void runProbe({ purpose: 'login', force })
      }

      /** Save the chosen login method and retry the current round with it. */
      const chooseAuthMethod = method => {
        update({ authMethod: method })
        // A terminal/env_var method only makes sense as an explicit login round;
        // fetching models stays passive so no login child starts by surprise.
        const chosen = (authState?.methods ?? []).find(item => item.id === method)
        const interactive = chosen !== undefined && (chosen.type === 'terminal' || chosen.type === 'env_var')
        const purpose = authState?.purpose === 'login' || interactive ? 'login' : 'models'
        setAuthState(prev => (prev === null ? prev : { ...prev, method }))
        void runProbe({ purpose, authMethod: method, force: purpose === 'login' && authForceRef.current })
      }

      /** Submit the env_var credentials for an env_var login method. */
      const submitLoginEnv = () => {
        const purpose = authState?.purpose === 'login' ? 'login' : 'models'
        void runProbe({ purpose, authMethod: authState?.method, force: purpose === 'login' && authForceRef.current })
      }

      // Only an existing target auto-probes on open. A draft being added has no
      // complete launch contract yet, so an automatic handshake would fail and
      // just interrupt the form; there the model list loads on demand.
      const lastProbed = React.useRef('')
      React.useEffect(() => {
        // A changed launch contract invalidates any previous login state.
        stopAuthPoll()
        setAuthState(null)
        setModels(null)
        setCurrentModel(null)
        if (mode !== 'edit') return undefined
        const command = String(draft.command ?? '').trim()
        if (command === '' || command === lastProbed.current) return undefined
        lastProbed.current = command
        const timer = setTimeout(() => { void fetchModels() }, 200)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [draft.command, mode])

      /** The model dropdown: fetched models plus the saved value. */
      const modelOptions = (() => {
        const list = Array.isArray(models) ? models.map(model => ({ id: model.id, name: model.name })) : []
        const current = typeof draft.model === 'string' ? draft.model.trim() : ''
        if (current !== '' && !list.some(model => model.id === current)) list.unshift({ id: current, name: current })
        return list
      })()

      // The CLI reports the effective model as an id; show its display name.
      const currentModelName = currentModel === null
        ? null
        : (modelOptions.find(model => model.id === currentModel || model.name === currentModel)?.name ?? currentModel)

      /** Pick a preset: fill the launch contract for verified agents. */
      const chooseKind = id => {
        if (locked) return
        setKind(id)
        const preset = presetOf(id, presets)
        if (id === 'custom') return
        setDraft(current => ({
          ...current,
          name: current.name === '' ? preset.name : current.name,
          command: preset.command,
          args: [...preset.args],
          env: { ...preset.env },
        }))
      }

      /** Native file picker on the host; the browser cannot read local paths. */
      const browse = async () => {
        setBrowsing(true)
        try {
          const response = await fetch('/acp-ui-browse', { method: 'POST' })
          const result = await response.json()
          if (result?.cancelled === true) return
          if (result?.ok === true && typeof result.path === 'string') update({ command: result.path })
          else reportError(t('browseFailed'), result?.message)
        } catch (error) {
          reportError(t('browseFailed'), error instanceof Error ? error.message : String(error))
        } finally {
          setBrowsing(false)
        }
      }

      /** Real end-to-end test against the draft; costs model tokens. */
      const test = async () => {
        if (String(draft.command ?? '').trim() === '') {
          reportError(t('noticeTitle'), t('invalidCommand'))
          return
        }
        setTesting(true)
        try {
          const response = await fetch('/acp-ui-test', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ mode: 'verify', name: draft.name, target: draft }),
          })
          const result = await response.json()
          setNotice({
            error: result?.ok !== true,
            title: result?.ok === true ? t('testPassedTitle') : t('testFailedTitle'),
            body: String(result?.message ?? ''),
            stage: result?.stage,
            stderr: result?.stderr,
            ms: result?.ms,
          })
        } catch (error) {
          reportError(t('testFailedTitle'), `${t('testRequestFailed')}${error instanceof Error ? error.message : String(error)}`)
        } finally {
          setTesting(false)
        }
      }

      /** Validate and hand the draft to the page for persistence. */
      const save = async () => {
        const name = String(draft.name ?? '').trim()
        if (name === '') { reportError(t('noticeTitle'), t('invalidEmpty')); return }
        if (names.includes(name)) { reportError(t('noticeTitle'), t('invalidDup').replace('{name}', name)); return }
        if (String(draft.command ?? '').trim() === '') { reportError(t('noticeTitle'), t('invalidCommand')); return }
        setSaving(true)
        try {
          const accepted = await onSave({ ...draft, name })
          if (accepted !== true) reportError(t('noticeTitle'), t('saveRejected'))
        } catch (error) {
          reportError(t('saveFailed'), error instanceof Error ? error.message : String(error))
        } finally {
          setSaving(false)
        }
      }

      const kindChoices = presets.map(preset => preset.id)
      // The preset carries how it was verified: install method plus a short
      // adapter summary. Both ride the field label's hover tooltip so the form
      // itself stays quiet (no inline hint blocks).
      const selectedPreset = presets.find(preset => preset.id === kind && preset.id !== 'custom')
      const presetDetail = selectedPreset === undefined
        ? undefined
        : [
            `${t('installMethod')}：${selectedPreset.installLabel ?? selectedPreset.install ?? ''}`,
            selectedPreset.installNote,
            selectedPreset.summary === undefined || selectedPreset.summary === ''
              ? undefined
              : `${t('adaptSummary')}：${selectedPreset.summary}`,
          ].filter(item => item !== undefined && item !== '').join('\n')

      return h(Modal, {
        open: true,
        onClose: onCancel,
        title: mode === 'edit' ? t('editorEditTitle') : t('editorAddTitle'),
        closeLabel: t('cancel'),
      },
        h('div', { style: style.editor },
          h('div', { key: 'kind', style: style.field },
            fieldLabel(t('agentKindLabel'), [locked ? t('agentKindLocked') : t('agentKindHint'), presetDetail].filter(item => item !== undefined).join('\n')),
            h('select', {
              value: kind, style: style.select, disabled: locked,
              onChange: event => chooseKind(event.target.value),
            }, kindChoices.map(id => h('option', { key: id, value: id }, id === 'custom' ? t('agentKindCustom') : (presets.find(preset => preset.id === id)?.label ?? id))))),
          textField('name', t('nameLabel'), draft.name, v => update({ name: v }), t('phName'), t('detailName')),
          h('div', { key: 'command', style: style.field },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              fieldLabel(t('commandLabel'), t('detailCommand')),
              h(Button, {
                variant: 'ghost', size: 'sm', disabled: browsing,
                style: { whiteSpace: 'nowrap', flexShrink: 0, padding: '0 4px', height: 18, fontSize: 11 },
                onClick: browse,
              }, browsing ? t('browsing') : t('browse'))),
            h(Input, {
              value: draft.command ?? '',
              placeholder: t('phCommand'),
              onChange: event => update({ command: event.target.value }),
            })),
          textField('args', t('argsLabel'),
            Array.isArray(draft.args) ? draft.args.join(' ') : '',
            v => update({ args: v.trim() === '' ? [] : v.trim().split(/\s+/) }),
            t('phArgs'), t('detailArgs')),
          h('div', { key: 'model', style: style.field },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              fieldLabel(t('modelLabel'), currentModelName === null
                ? t('detailModel')
                : `${t('detailModel')}\n${t('modelCurrent')}${currentModelName}`),
              h(Button, {
                variant: 'ghost', size: 'sm', disabled: fetching || loggingIn,
                style: { whiteSpace: 'nowrap', flexShrink: 0, padding: '0 4px', height: 18, fontSize: 11 },
                onClick: fetchModels,
              }, fetching ? t('fetchingModels') : t('fetchModels'))),
            authState === null ? null : h('div', {
              style: {
                border: BORDER, borderRadius: 8, padding: 8, fontSize: 12,
                display: 'flex', flexDirection: 'column', gap: 6,
              },
            },
              h('span', { style: { fontWeight: 600 } }, authState.purpose === 'login' ? t('loginTitle') : t('authNeeded')),
              authState.methods.length > 1 && authState.needsChoice === true
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
                    h('span', { style: { color: MUTED } }, authState.purpose === 'login' ? t('loginChoiceHint') : t('authChooseFirst')),
                    h('select', {
                      value: authState.method ?? '',
                      style: style.select,
                      disabled: fetching || loggingIn,
                      onChange: event => { void chooseAuthMethod(event.target.value) },
                    },
                      h('option', { value: '' }, t('authMethodAuto')),
                      authState.methods.map(method => h('option', { key: method.id, value: method.id }, authMethodLabel(method, t)))))
                : null,
              authState.needsEnv === true
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
                    h('span', { style: { color: MUTED } }, t('loginEnvHint')),
                    (authState.authVars ?? []).map(variable => h('div', { key: variable.name, style: { display: 'flex', flexDirection: 'column', gap: 2 } },
                      h('span', { style: { color: MUTED } }, `${variable.label}（${variable.name}）`),
                      h(Input, {
                        value: loginEnv[variable.name] ?? '',
                        type: variable.secret === true ? 'password' : 'text',
                        placeholder: variable.name,
                        onChange: event => setLoginEnv(current => ({ ...current, [variable.name]: event.target.value })),
                      }))),
                    h(Button, { variant: 'primary', size: 'sm', disabled: loggingIn || fetching, onClick: submitLoginEnv },
                      loggingIn ? t('loggingIn') : t('loginEnvSubmit')))
                : null,
              authState.status === 'pending'
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
                    h('span', { style: { color: MUTED } }, authState.purpose === 'login' ? t('loginHint') : t('authNeededHint')),
                    h('span', { style: { color: MUTED } }, t('loginWaiting')),
                    h('div', { style: { display: 'flex', gap: 8 } },
                      h(Button, {
                        variant: 'outline', size: 'sm',
                        onClick: () => {
                          stopAuthPoll(true)
                          setAuthState(prev => (prev === null ? prev : { ...prev, status: 'cancelled', url: undefined, prompt: undefined, loginId: undefined }))
                          if (authState.purpose === 'login') setLoggingIn(false)
                          else setFetching(false)
                        },
                      }, t('loginCancel'))))
                : authState.status === 'done'
                  ? h('span', { style: { color: MUTED } }, authState.purpose === 'login' ? t('loginDone') : t('authLoginDone'))
                  : authState.status === 'already'
                    ? h('span', { style: { color: MUTED } }, t('loginAlready'))
                    : authState.status === 'cancelled'
                      ? h('span', { style: { color: MUTED } }, t('loginCancelled'))
                      : authState.status === 'expired'
                      ? h('span', { style: style.error }, t('authLoginExpired'))
                      : authState.status === 'error'
                        ? h('span', { style: style.error }, `${t('authLoginFailed')}${authState.message ?? ''}`)
                        : authState.status === 'needed' && authState.purpose === 'login' && authState.needsChoice !== true && authState.needsEnv !== true
                          ? h('span', { style: style.error }, String(authState.message ?? t('loginNoMethods')))
                          : h('span', { style: { color: MUTED } }, authState.purpose === 'login' ? t('loginHint') : t('authNeededHint')),
              typeof authState.prompt === 'string' && authState.prompt !== ''
                ? h('span', { style: { color: MUTED, whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, authState.prompt)
                : null,
              typeof authState.url === 'string' && authState.url !== ''
                ? h('a', { href: authState.url, target: '_blank', rel: 'noreferrer', style: { color: 'inherit' } }, t('authOpenLogin'))
                : null,
              authState.purpose === 'login'
                ? (authState.status === 'pending' || (authState.status === 'needed' && (authState.needsChoice === true || authState.needsEnv === true))
                    ? null
                    : h(Button, {
                        variant: 'outline', size: 'sm', disabled: loggingIn,
                        // Retrying a failure must not force a fresh authenticate
                        // (that would log an already-logged-in CLI out first).
                        onClick: () => login(authState.status === 'done' || authState.status === 'already'),
                      },
                        loggingIn
                          ? t('loggingIn')
                          : (authState.status === 'done' || authState.status === 'already' ? t('relogin') : t('loginRetry'))))
                : authState.status === 'needed' || authState.status === 'expired' || authState.status === 'error'
                  ? (() => {
                      const selectedMethod = (authState.methods ?? []).find(item => item.id === authState.method)
                      const needsInteractiveLogin = authState.status === 'needed' && selectedMethod !== undefined
                        && (selectedMethod.type === 'terminal' || selectedMethod.type === 'env_var')
                      return needsInteractiveLogin
                        ? h(Button, { variant: 'outline', size: 'sm', disabled: loggingIn, onClick: () => login(false) },
                            loggingIn ? t('loggingIn') : t('login'))
                        : h(Button, { variant: 'outline', size: 'sm', disabled: fetching, onClick: () => { void fetchModels() } },
                            fetching ? t('fetchingModels') : t('fetchModels'))
                    })()
                  : null),
            h('select', {
              value: typeof draft.model === 'string' ? draft.model : '',
              style: style.select,
              disabled: authState !== null && authState.status === 'pending',
              onChange: event => {
                const selected = event.target.value
                const match = modelOptions.find(item => item.id === selected)
                update({ model: selected, modelLabel: selected === '' ? '' : (match?.name ?? selected) })
              },
            },
              h('option', { value: '' }, t('modelPlaceholder')),
              modelOptions.map(model => h('option', { key: model.id, value: model.id }, model.name)))),
          selectField('permission', t('permissionLabel'), draft.permission, ['allow', 'reject'], v => v,
            v => update({ permission: v }), t('detailPermission')),
          selectField('enabled', t('enabledLabel'), draft.enabled === false ? 'off' : 'on', ['on', 'off'],
            v => v === 'on' ? t('optionOn') : t('optionOff'),
            v => update({ enabled: v === 'on' }), t('detailEnabled')),
          h('div', { style: style.footer },
            h(Tooltip, { label: t('loginHint'), delayMs: 200, side: 'top' },
              h(Button, { variant: 'outline', size: 'sm', disabled: loggingIn || testing, onClick: () => login(false) },
                loggingIn ? t('loggingIn') : t('login'))),
            h(Tooltip, { label: t('testHint'), delayMs: 200, side: 'top' },
              h(Button, { variant: 'outline', size: 'sm', disabled: testing, onClick: test }, testing ? t('testing') : t('test'))),
            h('div', { style: { flex: 1 } }),
            h(Button, { variant: 'ghost', size: 'sm', disabled: saving, onClick: onCancel }, t('cancel')),
            h(Button, { variant: 'primary', size: 'sm', disabled: saving, onClick: save }, saving ? t('saving') : t('save')))),
        h(NoticeDialog, { t, notice, onClose: () => setNotice(null) }))
    }

    /** Pick the first settings form the Host actually serves. */
    function pickForm(forms) {
      if (!Array.isArray(forms)) return undefined
      return forms.find(form => form !== undefined && form.getSnapshot().status !== 'unavailable') ?? forms[0]
    }

    /** Modal browser over the online ACP registry. */
    function RegistryBrowser(props) {
      const { t, registry, registryLoading, registryBusy, registryError, registrySearch, agents, onSearch, onRefresh, onPick, onClose } = props
      const updatedLabel = registry === null
        ? ''
        : typeof registry.updatedAt === 'string'
          ? fill(t('registryUpdated'), { time: registry.updatedAt })
          : t('registryBuiltin')
      return h(Modal, {
        open: true,
        onClose,
        title: t('registryTitle'),
        closeLabel: t('cancel'),
      }, h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10, width: '100%', boxSizing: 'border-box' } },
        h('p', { style: { margin: 0, fontSize: 12, color: MUTED, lineHeight: 1.5 } }, t('registryHint')),
        h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
          h(Input, {
            value: registrySearch,
            placeholder: t('registrySearch'),
            onChange: event => onSearch(event.target.value),
          }),
          h(Button, { variant: 'outline', size: 'sm', disabled: registryBusy || registryLoading, onClick: onRefresh },
            registryBusy ? t('registryRefreshing') : t('registryRefresh'))),
        updatedLabel !== '' ? h('div', { style: { fontSize: 11, color: MUTED } }, updatedLabel) : null,
        registryError !== '' ? h('p', { style: style.error }, registryError) : null,
        registryLoading && registry === null
          ? h('div', { style: style.empty }, t('registryLoading'))
          : agents.length === 0
            ? h('div', { style: style.empty }, t('registryEmpty'))
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' } },
                agents.map(agent => {
                  const dist = agent?.distributionType ?? 'unknown'
                  const authors = Array.isArray(agent?.authors) && agent.authors.length > 0 ? agent.authors.join(', ') : ''
                  const pickable = registryTargetOf(agent) !== undefined
                  return h('div', {
                    key: agent.id,
                    style: { border: BORDER, borderRadius: 8, padding: 10, display: 'flex', gap: 10, alignItems: 'flex-start', justifyContent: 'space-between' },
                  },
                    h('div', { style: { minWidth: 0, flex: 1 } },
                      h('div', { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
                        h('span', { style: { fontWeight: 600, fontSize: 13 } }, String(agent.name ?? agent.id)),
                        h('span', { style: style.typeBadge }, dist),
                        h('span', { style: { fontSize: 11, color: MUTED } }, `v${String(agent.version ?? '')}`)),
                      String(agent.description ?? '') !== ''
                        ? h('div', { style: { fontSize: 12, color: MUTED, marginTop: 4, lineHeight: 1.5 } }, String(agent.description))
                        : null,
                      authors !== ''
                        ? h('div', { style: { fontSize: 11, color: MUTED, marginTop: 4 } }, `${t('registryAuthors')}: ${authors}`)
                        : null),
                    h(Button, {
                      variant: 'primary', size: 'sm', disabled: !pickable,
                      style: { whiteSpace: 'nowrap', flexShrink: 0 },
                      onClick: () => onPick(agent),
                    }, pickable ? t('registryPick') : t('registryNoLaunch')))
                }))))
    }

    /** One placement switch: the host Switch followed by its label. */
    function FlagRow(props) {
      const { label, checked, disabled, onChange } = props
      return h('div', { style: style.flagRow },
        h(Switch, {
          checked: checked === true,
          disabled: disabled === true,
          label,
          onChange: next => onChange(next),
        }),
        h('span', { style: style.flagLabel }, label))
    }

    /** Human label for one auth method, including its transport type. */
    function authMethodLabel(method, t) {
      const base = method.name !== method.id ? `${method.name} (${method.id})` : method.id
      const kind = method.type === 'terminal'
        ? t('loginMethodTerminal')
        : method.type === 'env_var'
          ? t('loginMethodEnvVar')
          : t('loginMethodAgent')
      return `${base} · ${kind}`
    }

    /** Replace a {name} placeholder. */
    function fill(template, values) {
      let text = template
      for (const [key, value] of Object.entries(values)) text = text.split(`{${key}}`).join(String(value))
      return text
    }

    /** The page: read-only list, modal editor, live availability dots. */
    function ConfigPage(props) {
      const { view, forms, t, remote, rpcNamespaces, showSurfaces = true, saveFlag } = props
      const form = pickForm(forms)
      const [snapshot, setSnapshot] = React.useState(() => form === undefined ? undefined : form.getSnapshot())
      React.useEffect(() => {
        if (form === undefined) return undefined
        const sync = () => setSnapshot(form.getSnapshot())
        sync()
        return form.subscribe(sync)
      }, [form])
      const [probes, setProbes] = React.useState({})
      const [editing, setEditing] = React.useState(null)
      const [loginTarget, setLoginTarget] = React.useState(null)
      const [probeNonce, setProbeNonce] = React.useState(0)
      const [registryOpen, setRegistryOpen] = React.useState(false)
      const [registry, setRegistry] = React.useState(null)
      const [registryLoading, setRegistryLoading] = React.useState(false)
      const [registryBusy, setRegistryBusy] = React.useState(false)
      const [registrySearch, setRegistrySearch] = React.useState('')
      const [registryError, setRegistryError] = React.useState('')
      const [notice, setNotice] = React.useState(null)
      const [presets, setPresets] = React.useState(() => presetsOf(null))
      const [toggling, setToggling] = React.useState(null)
      const rootRef = React.useRef(null)
      // Where this page is reachable from. The flags come straight from the
      // resolved section and every switch writes through: no draft, no save
      // button, so an untouched page always shows the Host value exactly.
      // These hooks stay above the render gate so every render runs the same
      // hook order even while the form snapshot is still loading.
      const ready = snapshot !== undefined && snapshot.status === 'ready'
      const flagOn = field => {
        const value = snapshot?.value
        if (value === undefined) return false
        if (field === 'showSidebarEntry') return value.showSidebarEntry !== false
        if (field === 'showSettingsRow') return value.showSettingsRow !== false
        return value.showSettingsRow !== false
      }
      const [flagBusy, setFlagBusy] = React.useState('')
      // The Host keeps one scroll container per detail surface. Opening this
      // page after a taller plugin page left it scrolled past the top, which
      // made the list appear to start mid-way; park every scrollable ancestor
      // at the top once, on mount, when the page really renders.
      React.useEffect(() => {
        if (view !== 'page' || rootRef.current === null) return
        let node = rootRef.current.parentElement
        while (node !== null && node !== document.body) {
          if (node.scrollHeight > node.clientHeight + 4) node.scrollTop = 0
          node = node.parentElement
        }
      }, [view])
      // Verified-agent presets live in adapters/agents.json; load them once so
      // adding a preset stays a data edit.
      React.useEffect(() => {
        let cancelled = false
        const load = async () => {
          try {
            const response = await fetch('/acp-ui-presets')
            const document = await response.json()
            if (!cancelled) setPresets(presetsOf(document))
          } catch {
            // The custom entry remains usable when the preset file is missing.
          }
        }
        void load()
        return () => { cancelled = true }
      }, [])

      /** Load the ACP registry (built-in snapshot merged with the online cache). */
      const loadRegistry = async () => {
        setRegistryLoading(true)
        setRegistryError('')
        try {
          const response = await fetch('/acp-ui-registry')
          const document = await response.json()
          if (document === null || typeof document !== 'object' || !Array.isArray(document.agents)) {
            throw new Error('invalid registry document')
          }
          setRegistry(document)
        } catch (error) {
          setRegistryError(`${t('registryLoadFailed')}${error instanceof Error ? error.message : String(error)}`)
        } finally {
          setRegistryLoading(false)
        }
      }

      /** Re-fetch the online ACP registry on the host, then reload it. */
      const refreshRegistry = async () => {
        setRegistryBusy(true)
        setRegistryError('')
        try {
          const response = await fetch('/acp-ui-registry-refresh', { method: 'POST' })
          const result = await response.json()
          if (result?.ok !== true) {
            setRegistryError(`${t('registryRefreshFailed')}${result?.message ?? ''}`)
            return
          }
          await loadRegistry()
          setNotice({ title: t('noticeTitle'), body: fill(t('registryRefreshed'), { count: result.count ?? 0 }) })
        } catch (error) {
          setRegistryError(`${t('registryRefreshFailed')}${error instanceof Error ? error.message : String(error)}`)
        } finally {
          setRegistryBusy(false)
        }
      }

      /** Open the registry browser and load its data once. */
      const openRegistry = () => {
        setRegistryOpen(true)
        if (registry === null && !registryLoading) void loadRegistry()
      }

      /** Pick one registry agent: open the add editor prefilled from its launch spec. */
      const pickRegistryAgent = agent => {
        const draft = registryTargetOf(agent)
        if (draft === undefined) {
          setNotice({ error: true, title: t('noticeTitle'), body: t('registryNoLaunch') })
          return
        }
        setEditing({ index: -1, initial: draft })
      }

      const targets = Array.isArray(snapshot?.value?.targets) ? snapshot.value.targets : []
      const signature = JSON.stringify(targets)

      // One handshake per saved target when the page opens (or the list
      // changes): free, and it feeds both the availability dot and the model
      // display name, so the row never shows a raw model id. Probes run in
      // parallel so six targets finish in one slow handshake, not the sum.
      React.useEffect(() => {
        let cancelled = false
        // Every row starts grey ("checking") and flips as its handshake lands.
        setProbes(Object.fromEntries(targets.map(item => [item.name, { status: 'checking' }])))
        const probeOne = async (target) => {
          let entry = { status: 'error' }
          try {
            const response = await fetch('/acp-ui-test', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ name: target.name, target }),
            })
            const result = await response.json()
            entry = result?.ok === true
              ? {
                  status: 'ok',
                  models: Array.isArray(result.models) ? result.models : [],
                  currentValue: typeof result.currentValue === 'string' ? result.currentValue : undefined,
                }
              : result?.needsAuth === true
                ? { status: 'auth' }
                : { status: 'error' }
          } catch {
            entry = { status: 'error' }
          }
          if (cancelled) return
          setProbes(current => ({ ...current, [target.name]: entry }))
        }
        if (targets.length > 0) void Promise.all(targets.map(probeOne))
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [signature, probeNonce])

      if (view === 'summary') return t('summary')
      if (view !== 'page') return null
      if (form === undefined) return h('p', { style: style.muted }, t('missingService'))
      // Never render the placement checkboxes from guessed defaults: until the
      // form holds a resolved section the page cannot know the real flags, and a
      // stale "looks checked" state is exactly what the checkboxes must not show.
      if (snapshot === undefined || snapshot.status === 'loading') return h('p', { style: style.muted }, t('loading'))
      if (snapshot.status === 'unavailable') return h('p', { style: style.muted }, t('unavailable'))

      /**
       * Write through the form first: `ConfigForm.mutate` owns the revision
       * fence, updates the describe mirror from the Host's answer, and therefore
       * refreshes this component's snapshot and every `subscribe` in `apply()`.
       * A direct `remote.settings.mutate` call would land the value but leave
       * the mirror stale, so the checkbox and the registered slots would keep
       * their old state. The RPC stays as a fallback when no form is mounted.
       */
      const submit = async ops => {
        if (form !== undefined) {
          try {
            if (await form.mutate(ops)) return { ok: true }
          } catch { /* fall through to the RPC and report its reason */ }
        }
        const candidates = Array.isArray(rpcNamespaces) ? rpcNamespaces : []
        if (remote === undefined || candidates.length === 0) return { ok: false, reason: t('missingService') }
        let reason = t('missingService')
        for (const namespace of candidates) {
          try {
            const response = await remote.settings.mutate(namespace, ops, undefined)
            if (response?.ok === false) {
              reason = response.error?.message ?? 'rejected'
              continue
            }
            return { ok: true }
          } catch (error) {
            reason = error?.message ?? error?.error?.message ?? String(error)
          }
        }
        return { ok: false, reason }
      }

      /** Show one failed write and answer whether it landed. */
      const report = result => {
        if (result.ok !== true) {
          setNotice({ error: true, title: t('noticeTitle'), body: `${t('saveRejected')}［${result.reason}］` })
        }
        return result.ok === true
      }

      /** Write the whole list. */
      const persist = async next => report(await submit([{ op: 'set', path: ['targets'], value: next }]))

      /** Save a target's chosen login method (so the next probe/login reuses it). */
      const setTargetAuthMethod = async (name, method) => {
        const next = targets.map(item => item.name === name ? { ...item, authMethod: method } : item)
        await persist(next)
      }

      const saveDraft = async draft => {
        const normalized = withModelDelivery(draft)
        const index = editing?.index ?? -1
        const next = index < 0 ? [...targets, normalized] : targets.map((item, i) => i === index ? normalized : item)
        const accepted = await persist(next)
        if (accepted) setEditing(null)
        return accepted
      }

      const removeTarget = async index => {
        await persist(targets.filter((_, i) => i !== index))
      }

      /** Flip one target's enabled flag in place; the editor keeps its dropdown. */
      const toggleEnabled = async (index, next) => {
        const target = targets[index]
        if (target === undefined) return
        setToggling(target.name)
        try {
          const updated = targets.map((item, i) => i === index ? { ...item, enabled: next } : item)
          await persist(updated)
        } finally {
          setToggling(null)
        }
      }

      const editingTarget = editing === null
        ? null
        : (editing.index < 0 ? (editing.initial ?? emptyTarget()) : (targets[editing.index] ?? emptyTarget()))

      /** Registry agents filtered by the search box. */
      const registryAgents = (() => {
        const agents = Array.isArray(registry?.agents) ? registry.agents : []
        const q = registrySearch.trim().toLowerCase()
        if (q === '') return agents
        return agents.filter(agent =>
          String(agent?.name ?? '').toLowerCase().includes(q) ||
          String(agent?.id ?? '').toLowerCase().includes(q) ||
          String(agent?.description ?? '').toLowerCase().includes(q))
      })()

      /**
       * Flip one placement flag. The Host write refreshes the describe mirror,
       * which updates this snapshot and re-mounts the surfaces in `apply`, so
       * the page and the real navigation change together with no save step.
       */
      const toggleFlag = async (field, next) => {
        if (saveFlag === undefined) return
        setFlagBusy(field)
        try {
          const result = await saveFlag(field, next)
          if (result.ok !== true) {
            setNotice({ error: true, title: t('noticeTitle'), body: `${t('saveFailed')}［${result.reason ?? ''}］` })
          }
        } finally {
          setFlagBusy('')
        }
      }

      return h('div', { ref: rootRef, style: style.root },
        // Placement belongs to the plugin's own page only: a Settings mount or
        // the sidebar panel would let the user hide the surface they are on.
        // The card sits above the title, headed by the section name, with one
        // live switch per placement and no save button.
        showSurfaces === false ? null : h('div', { style: style.surfaces },
          h('div', { style: style.surfaceHead },
            h('div', { style: style.surfaceTitle }, t('surfaceTitle'))),
          h('div', { style: style.surfaceList },
            h(FlagRow, {
              label: t('surfaceSidebar'),
              checked: flagOn('showSidebarEntry'),
              disabled: !ready || flagBusy !== '',
              onChange: next => toggleFlag('showSidebarEntry', next),
            }),
            h(FlagRow, {
              label: t('surfaceRow'),
              checked: flagOn('showSettingsRow'),
              disabled: !ready || flagBusy !== '',
              onChange: next => toggleFlag('showSettingsRow', next),
            })),
          h('div', { style: style.surfaceHint }, ready ? t('surfaceLive') : t('surfacePending'))),
        h('div', { style: style.header },
          h('div', null,
            h('div', { style: style.title }, t('title'))),
          h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
            h(Button, { variant: 'outline', size: 'sm', onClick: openRegistry }, t('registryOpen')),
            h(Button, { variant: 'outline', size: 'sm', onClick: () => setEditing({ index: -1 }) }, t('add')))),
        registryOpen ? h(RegistryBrowser, {
          t, registry, registryLoading, registryBusy, registryError, registrySearch,
          agents: registryAgents,
          onSearch: value => setRegistrySearch(value),
          onRefresh: () => { void refreshRegistry() },
          onPick: agent => { setRegistryOpen(false); pickRegistryAgent(agent) },
          onClose: () => setRegistryOpen(false),
        }) : null,
        targets.length === 0
          ? h('div', { style: style.empty }, t('empty'))
          : targets.map((target, index) => h(TargetRow, {
              key: `${target.name}-${index}`,
              t, target,
              probe: probes[target.name],
              presets,
              toggling: toggling === target.name,
              onEdit: () => setEditing({ index }),
              onLogin: () => setLoginTarget(target.name),
              onRemove: () => removeTarget(index),
              onToggle: next => toggleEnabled(index, next),
            })),
        editingTarget === null ? null : h(TargetEditor, {
          t,
          mode: editing.index < 0 ? 'add' : 'edit',
          initial: editingTarget,
          names: targets.filter((_, i) => i !== editing.index).map(item => item.name),
          presets,
          onSave: saveDraft,
          onCancel: () => setEditing(null),
        }),
        loginTarget === null || targets.find(item => item.name === loginTarget) === undefined
          ? null
          : h(LoginDialog, {
              key: loginTarget,
              t,
              target: targets.find(item => item.name === loginTarget),
              onClose: () => setLoginTarget(null),
              onAuthMethod: (name, method) => { void setTargetAuthMethod(name, method) },
              onDone: () => setProbeNonce(current => current + 1),
            }),
        h(NoticeDialog, { t, notice, onClose: () => setNotice(null) }))
    }

    /**
     * Detail-page section: versions the plugin runs against, plus the official
     * entry points of the verified agents. Mirrors the plugin manager's own
     * facts list so the two sections read as one page.
     */
    function CompatibilitySection(props) {
      const { subject, t } = props
      const [agents, setAgents] = React.useState([])
      // The official entry points ride the same data file as the presets, so a
      // new verified agent updates both the picker and this list.
      React.useEffect(() => {
        let cancelled = false
        const load = async () => {
          try {
            const response = await fetch('/acp-ui-presets')
            const document = await response.json()
            if (!cancelled) setAgents(Array.isArray(document?.agents) ? document.agents : [])
          } catch {
            // The list stays empty; the compatibility facts still render.
          }
        }
        void load()
        return () => { cancelled = true }
      }, [])
      if (subject === undefined || subject.kind !== 'bundle' || subject.pkg?.name !== PACKAGE) return null
      const boot = typeof window === 'undefined' ? undefined : window.__DSH_BOOT__
      const version = boot?.release?.version ?? 'unknown'
      const commit = boot?.release?.commit
      const links = agents.filter(agent => typeof agent.homepage === 'string' && agent.homepage !== '')
      return h('section', { style: style.detailSection },
        h('h4', { style: style.sectionTitle }, t('compatTitle')),
        h('dl', { style: style.facts },
          factRow('dsh', t('compatDsh'), commit === undefined ? version : `${version} (${commit})`, true),
          factRow('plugin', t('compatPlugin'), 'dsh 0.3.0-rc.4', true),
          factRow('acp', t('compatAcp'), t('compatAcpValue')),
          links.map(link => factRow(link.id ?? link.homepage, link.label,
            h('a', {
              href: link.homepage,
              target: '_blank',
              rel: 'noreferrer',
              style: { color: 'inherit' },
            }, link.homepage)))))
    }

    /**
     * The page as a panel surface (Settings nav row and the sidebar panel
     * both render this): the placement card belongs to the plugin page only,
     * so panel mounts hide it.
     */
    function SettingsTab(props) {
      return h(ConfigPage, { ...props, view: 'page', showSurfaces: false })
    }

    /**
     * The plugin's own sidebar route. The host's plugin pages inset their
     * content from the frame; this page reproduces those page insets so the
     * left navigation entry lands on a properly padded page instead of text
     * touching both edges. The Settings mounts keep their own dialog padding.
     */
    function SidebarPage(props) {
      return h('div', { style: style.sidebarPage },
        h('div', { style: style.sidebarColumn },
          h(ConfigPage, { ...props, view: 'page', showSurfaces: false })))
    }

    /**
     * Sidebar row icon: the medium Agent-preset glyph (three agents), the same
     * glyph the Settings shell resolves for its built-in Agent-presets entry.
     * Props: host-sized size, currentColor.
     */
    function AcpIcon(props) {
      return h(IconAgentPresetOutlineMedium, { size: props.size ?? 16 })
    }

    /** Sprite symbol id of the medium Agent-preset glyph (ui-theme publishes it). */
    const NAV_ICON_SYMBOL = '#dsw-icon-agent-preset-outline-medium'
    /** Sprite symbol id the Settings shell uses for sections without a glyph. */
    const DEFAULT_NAV_SYMBOL = '#dsw-icon-settings-outline-medium'

    /** Original nav-row glyph markup, restored when the plugin disposes. */
    const NAV_ICON_RESTORE = new WeakMap()

    /**
     * The Settings shell picks each nav row's glyph from the section id
     * (ui-settings-general `navIcon`: known ids get their glyph, unknown ids
     * fall back to the settings gear) and the section contract carries no icon
     * option, so a plugin cannot style that row at registration time. This
     * swaps the glyph markup of only our own nav row — the button inside the
     * Settings dialog whose text is our title — for the Agent-preset glyph the
     * sidebar entry uses, so both surfaces share one icon. Scoped to the
     * dialog, re-applied after host re-renders (throttled), restored on
     * dispose.
     */
    function patchSettingsNavIcon(ctx, t) {
      return ctx.effect(() => {
        if (typeof document === 'undefined') return () => {}
        const label = () => t('title')
        const findNavSvg = () => {
          const dialog = document.querySelector('[role=dialog]')
          if (dialog === null) return undefined
          for (const button of dialog.querySelectorAll('button')) {
            if ((button.innerText || '').trim() !== label()) continue
            const svg = button.querySelector('svg')
            if (svg !== null) return svg
          }
          return undefined
        }
        /** Agent-preset glyph markup: clone our own sidebar glyph when visible. */
        const sourceInner = () => {
          for (const button of document.querySelectorAll('button')) {
            if ((button.getAttribute('aria-label') || '') !== label()) continue
            const svg = button.querySelector('svg')
            if (svg !== null && svg.innerHTML !== '') return svg.innerHTML
          }
          const symbol = document.getElementById('dsw-icon-agent-preset-outline-medium')
          return symbol === null ? '' : symbol.innerHTML
        }
        const patch = svg => {
          const source = sourceInner()
          if (source === '' || svg.innerHTML === source) return
          const use = svg.querySelector('use')
          const spriteSymbol = document.getElementById('dsw-icon-agent-preset-outline-medium')
          if (use !== null && spriteSymbol !== null) {
            if (use.getAttribute('href') !== NAV_ICON_SYMBOL) use.setAttribute('href', NAV_ICON_SYMBOL)
            if (use.getAttribute('xlink:href') !== null) use.setAttribute('xlink:href', NAV_ICON_SYMBOL)
            return
          }
          if (!NAV_ICON_RESTORE.has(svg)) NAV_ICON_RESTORE.set(svg, svg.innerHTML)
          svg.innerHTML = source
        }
        const apply = () => {
          const svg = findNavSvg()
          if (svg !== undefined) patch(svg)
        }
        apply()
        if (typeof MutationObserver === 'undefined') return () => {}
        let queued = 0
        const observer = new MutationObserver(() => {
          if (queued !== 0) return
          queued = setTimeout(() => {
            queued = 0
            apply()
          }, 50)
        })
        observer.observe(document.body, { childList: true, subtree: true })
        return () => {
          if (queued !== 0) clearTimeout(queued)
          observer.disconnect()
          const svg = findNavSvg()
          if (svg === undefined || !NAV_ICON_RESTORE.has(svg)) return
          svg.innerHTML = NAV_ICON_RESTORE.get(svg)
          NAV_ICON_RESTORE.delete(svg)
        }
      })
    }

    /** Cordis service dependencies of the browser half. */
    const inject = ['slots', 'configForms', 'locale', 'remote', 'remote.settings']

    /**
     * Register the plugin's configuration page and detail section.
     * @param ctx - the browser plugin context.
     */
    function apply(ctx) {
      let t = key => key
      if (ctx.locale !== undefined) {
        ctx.effect(() => ctx.locale.register(NS, LOCALE))
        t = ctx.locale.bind(NS)
      }
      const forms = NAMESPACES.map(namespace => ctx.configForms.get(namespace))
      /**
       * The config form may register after apply() runs, and the first
       * namespace (`include:<patch-id>`) resolves to a placeholder controller
       * that turns unavailable once the describe mirror is in. Re-pick on every
       * call: caching the first pick froze the surface bootstrap on the
       * placeholder, so the sidebar / settings entries never mounted.
       */
      const liveForm = () => pickForm(forms)
      /**
       * Namespaces differ by surface: the client's config forms are keyed by the
       * loader entry id (`include:<patch-id>`), while the Host settings service
       * resolves the profile entry id (no prefix, and possibly the package name).
       * Every RPC attempt walks this list until one entry exists.
       */
      const rpcNamespaces = [...new Set([
        ...NAMESPACES.map(namespace => namespace.replace(/^include:/, '')),
        PACKAGE,
        `dsh-${PACKAGE}`,
      ])]
      /**
       * One write path for both the target list and the surface flags: the form
       * controller owns the revision fence and refreshes the describe mirror,
       * and the Host RPC stays as a fallback when no form is mounted.
       */
      const writeConfig = async ops => {
        const current = liveForm()
        if (current !== undefined) {
          try {
            if (await current.mutate(ops)) return { ok: true }
          } catch { /* fall through and report the RPC's reason */ }
        }
        if (ctx.remote?.settings === undefined) return { ok: false, reason: 'settings service unavailable' }
        let reason = 'settings service unavailable'
        for (const namespace of rpcNamespaces) {
          try {
            const response = await ctx.remote.settings.mutate(namespace, ops, undefined)
            if (response?.ok === false) {
              reason = response.error?.message ?? 'rejected'
              continue
            }
            return { ok: true }
          } catch (error) {
            reason = String(error?.message ?? error)
          }
        }
        return { ok: false, reason }
      }
      /**
       * Two placement flags drive two surfaces: the sidebar row and the
       * Settings nav row (settings.section). At startup the config form can
       * register after apply() and its snapshot stays empty until the Host
       * describe lands, so nothing is mounted until the flags are actually
       * known: mounting on the schema default made entries appear even though
       * the profile had them off.
       */
      let surfaceSidebar = false
      let surfaceRow = false
      let flagsReady = false
      const readFlags = () => {
        const current = liveForm()
        const snapshot = current === undefined ? undefined : current.getSnapshot()
        const value = snapshot?.value
        if (value === undefined) return false
        surfaceSidebar = value.showSidebarEntry !== false
        surfaceRow = value.showSettingsRow !== false
        return true
      }
      /** Which flag drives a surface. */
      const flagWant = field => field === 'showSidebarEntry' ? surfaceSidebar : surfaceRow
      /** Live re-mount hooks, one per surface, keyed by surface name. */
      const slotSyncs = new Map()
      /**
       * Register one surface. The sidebar needs two slots (its row and the main
       * panel keyed by the same id) so both are created and disposed together;
       * every other placement is a single list slot.
       */
      const registerEntry = name => {
        if (name === 'sidebar') {
          const page = ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: pageFace,
          }, SidebarPage))
          const row = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: PANEL_ORDER,
            locale: NS,
            label: () => t('title'),
          }, AcpIcon))
          return () => {
            page()
            row()
          }
        }
        return ctx.slots.inject(name, () => ctx.slots.register({
          name,
          id: PACKAGE,
          order: PANEL_ORDER,
          label: () => t('settingsTab'),
          locale: NS,
          inject: pageFace,
        }, SettingsTab))
      }
      const mountEntry = (name, field) => {
        let dispose = null
        const sync = () => {
          const want = flagsReady && flagWant(field)
          if (want && dispose === null) {
            dispose = registerEntry(name)
          } else if (!want && dispose !== null) {
            dispose()
            dispose = null
          }
        }
        slotSyncs.set(name, sync)
        sync()
        return () => {
          slotSyncs.delete(name)
          if (dispose !== null) {
            dispose()
            dispose = null
          }
        }
      }
      /** Re-sync every placement after a write; flipping a switch re-mounts. */
      const refreshSurfaces = () => {
        for (const sync of slotSyncs.values()) sync()
      }
      /** Persist one placement flag, then re-mount so the real navigation follows. */
      const saveFlag = async (field, next) => {
        const result = await writeConfig([{ op: 'set', path: [field], value: next }])
        if (result.ok) {
          if (field === 'showSidebarEntry') surfaceSidebar = next
          else if (field === 'showSettingsRow') surfaceRow = next
          flagsReady = true
          refreshSurfaces()
        }
        return result
      }
      const pageFace = () => ({
        forms, t, namespaces: NAMESPACES, rpcNamespaces, remote: ctx.remote, saveFlag,
      })
      ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: PACKAGE,
        inject: pageFace,
      }, ConfigPage)))
      ctx.effect(() => ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
        name: 'plugins.detail.section',
        id: 'compatibility',
        order: 100,
        inject: () => ({ t }),
      }, CompatibilitySection)))
      ctx.effect(() => mountEntry('sidebar', 'showSidebarEntry'))
      ctx.effect(() => mountEntry('settings.section', 'showSettingsRow'))
      patchSettingsNavIcon(ctx, t)
      // Flags bootstrap: wait for the form and its first snapshot (poll, then a
      // subscription keeps the surfaces in step with later config changes).
      ctx.effect(() => {
        let unsubscribe
        const start = () => {
          if (flagsReady) return
          if (!readFlags()) return
          flagsReady = true
          refreshSurfaces()
          const current = liveForm()
          if (current !== undefined) {
            unsubscribe = current.subscribe(() => {
              readFlags()
              refreshSurfaces()
            })
          }
        }
        start()
        const timer = setInterval(start, 150)
        return () => {
          clearInterval(timer)
          if (unsubscribe !== undefined) unsubscribe()
        }
      })
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
