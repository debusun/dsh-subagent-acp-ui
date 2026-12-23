# dsh-subagent-acp-ui

DeepSeek Harness 的 ACP 子智能体体验层：基于官方 [`@deepseek-ai/dsh-subagent-acp`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/subagent/subagent-acp) 接入多个 ACP agent，提供配置页、连通性检测和路由 skill。

它**不实现任何 ACP 客户端**：每个目标挂载一个官方 provider 和一个官方 `dsh-tool-subagent` 实例，协议行为与官方一致。

## 安装

```powershell
# 锁定版本（推荐）
dsh plugin --profile <profile> add github:NewSpringWei/dsh-subagent-acp-ui#v0.1.4

# 或跟随 main
dsh plugin --profile <profile> add github:NewSpringWei/dsh-subagent-acp-ui
```

装好后重启实例，在「插件 → ACP 子智能体」里配置目标。

> **兼容性**：`0.1.4` 要求 DSH `^0.3.0-rc.4`（见 `engines.dsh`；6 个 `@deepseek-ai/dsh-*` peer 依赖与 `dsh.compatibility.dsh` 同为 `^0.3.0-rc.4`，运行时依赖 `@deepseek-ai/dsh-subagent-acp` 固定 `0.3.0-rc.4`）。本次 `0.1.4` 仅为适配 DSH 新版本、未新增功能。仍在 DSH `0.2.x` 的宿主可继续使用 `#v0.1.1`（面向 DSH `0.2.2-rc.5` 区间，`engines.dsh` 为 `>=0.2.2-rc.5 <0.3.0`）；仍在 `0.3.0-rc.2` 的宿主可继续使用 `#v0.1.2`（面向 `^0.3.0-rc.2`）；仍在 `0.3.0-rc.3` 的宿主可继续使用 `#v0.1.3`。宿主升级到 `0.3.0-rc.4+` 后请安装本版本 `0.1.4`。

本地开发时用 `file:` 指向 checkout：

```powershell
dsh plugin --profile <profile> add file:<path-to-plugin>/code
```

## 配置

在「插件 → ACP 子智能体」里添加目标（选已验证的 agent 会自动填好启动命令与模型传法），或直接写配置：

```yaml
- id: subagent-acp-ui
  name: dsh-subagent-acp-ui
  config:
    targets:
      - name: opencode
        command: opencode
        args: ['acp']
        model: opencode/glm-5.3-flash-free
        env:
          OPENCODE_CONFIG_CONTENT: '{"model":"{model}"}'
```

每个目标需要：可执行文件、ACP 启动参数、该 CLI 已完成登录。`args` / `env` 里可写 `{model}` 占位符，保存时用 `model` 字段展开；`model` 留空则省略该参数。若选了模型但 `args` / `env` 里还没有 `{model}` 占位符，保存时会自动补上该 CLI 的模型传法（已有的字面量 `--model <id>` 会改写为 `--model {model}`；已知 CLI 用其模板，其余默认追加 `--model {model}`）。

插件页另有一张入口显示卡片：每个入口（左侧边栏、设置导航）一个实时开关，翻转即生效，没有保存按钮。

## 提供什么

对每个启用的目标：

| 产物 | 名称 |
|---|---|
| 子代理 provider | `acp_<目标>` |
| 委派工具 | `subagent_acp_<目标>` |
| 精确命令 | `/acp-<目标> <任务>` |

另外注册：

- `acp_targets` 工具 —— 对话里增删改查目标；`test` 免费握手，`test mode="verify"` 花少量 token 真实验证
- `acp-subagent-routing` skill —— 何时委派、怎么切任务、失败时怎么分析

## 已验证的 agent

OpenCode、Qoder CLI、MiMo Code、CodeBuddy Code、Kimi Code、MiniMax Code。

适配记录见 [`adapters/README.md`](adapters/README.md)，内置已验证预设数据在 [`adapters/agents.json`](adapters/agents.json)。

内置预设按**当前宿主**解析启动命令（不再写死 Windows 的 `cmd /c`）：

- 优先使用 PATH 上已安装的原生 CLI（含 `~/.opencode/bin`、`~/.kimi-code/bin`、`~/.mimocode/bin`、`~/.codebuddy/bin` 等用户级安装目录）；
- 未安装时自动回退到 `npx -y <包>` 启动（跨平台，无需先全局安装）；
- Windows 上 npm 生成的 `.cmd` shim 会自动经 `cmd /d /s /c` 启动；
- 预设识别同时按命令名、别名与 `npx` 包名匹配，已保存目标即使换了启动形式也能认回对应预设。

`npx` 启动冷缓存需要下载，探测/测试/登录的默认超时相应放宽（探测 180s、测试 180s、登录 180s），并会在进程启动失败或握手前退出时给出可读的启动诊断（含 stderr 尾部）。

## ACP 注册表

除了已验证预设，配置页还提供 **ACP 注册表** 浏览器，数据来自 ACP 官方注册表（[agentclientprotocol.com](https://agentclientprotocol.com/get-started/registry)），按 `npx` / `uvx` / `binary` 分发方式推导启动命令与参数：

- 内置快照在 [`adapters/registry.json`](adapters/registry.json)（39 项，来自 ACP 官方注册表）
- 插件启动时从 `registryUrl`（默认 `https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json`）拉取最新注册表并按 `id` 合并
- 缓存位置：`~/.dsh/subagent-acp-ui/registry-cache.json`
- 页面「浏览 ACP 注册表」可按名称/描述搜索、选用某个 agent 自动填入启动命令与参数，也可手动刷新
- 手动刷新路由：`POST /acp-ui-registry-refresh`
- `acp_targets` 工具 `list` 支持 `mode: "registry"` 列出注册表条目

`binary` 分发取注册表 `cmd` 的 basename（如 `./bin/devin` → `devin`），已安装到 PATH 的二进制可直接启动；`npx -y <pkg>` 形式在启动前会探测 PATH，已安装的包直接走本地 bin。

## ACP 登录状态

不少 ACP（如 CodeBuddy 等）依赖本机登录状态。未登录时 `session/new` 会返回 `authRequired`，无法获取模型列表。插件提供**主动登录入口**，不必等到执行任务时才发现未登录：

- 目标行「修改」按钮旁有「登录」按钮：点击后直接触发该目标的登录流程，并弹出登录窗口
- 添加 / 修改弹窗底部「测试」旁也有「登录」按钮：未保存的草稿也能主动登录
- 该 ACP 公布多种登录方式时，弹窗会列出方式供选择，并把选中的 `authMethod` 随目标配置保存；仅一种方式时自动使用
- 支持 ACP 的三种登录方式：
  - `agent`（网页/设备码）：调用 `authenticate`，捕获扩展通知（如 `_codebuddy.ai/authUrl`）或 URL elicitation 给出的登录地址与提示
  - `terminal`（终端登录，如 MiniMax Code 的 `mcode login`）：登录时**临时拉起该 ACP 的登录子进程**（在目标启动参数后追加登录方式自带的 args），捕获它打印的登录链接与 `Code: ...` 设备码，登录完成后自动关闭该临时子进程与 ACP 进程
  - `env_var`（环境变量凭据）：弹窗内填写所需环境变量后发起登录；凭据仅用于本次登录，不写入目标配置
- 探测会向 ACP 声明 `auth.terminal` 能力，使 MiniMax 这类仅在客户端支持终端登录时才公布登录方式的 ACP 也能列出登录入口
- 登录进行中弹窗会显示「取消登录」，取消后立即关闭临时登录子进程与 ACP 进程；关闭弹窗 / 编辑器也会取消进行中的登录
- 登录完成后弹窗提示完成并刷新目标探测 / 模型列表；已登录的 ACP 会提示「当前已登录，无需登录」，也可点「重新登录」强制重新认证
- 获取模型 / 探测遇到 `authRequired` 时仍会自动发起登录流程（被动兜底）；其中 `terminal` / `env_var` 方式只在显式点「登录」时启动，避免打开页面就常驻登录子进程
- 未公布登录方式的 ACP 会提示先在终端完成登录
- 目标行在需要登录时显示「需要登录」状态；`authMethod` 字段会随目标配置一并保存
- 底层路由：`POST /acp-ui-test` 支持 `mode: "login"`（可选 `force: true` 强制重新认证），登录状态由 `GET /acp-ui-login-state?loginId=...` 轮询，`POST /acp-ui-login-cancel` 可取消进行中的登录并回收子进程

## 适配清单在线更新

内置已验证预设同样支持在线更新，加/改已验证 agent **不需要发版**：

- 插件启动时从 `adaptersUrl` 拉取清单（默认 jsDelivr 镜像），按 `id` 合并到内置预设
- 缓存位置：`~/.dsh/subagent-acp-ui/adapters-cache.json`，升级插件不会丢
- 缓存清单的 `version` 低于内置预设时会被忽略，避免旧缓存覆盖新的启动格式
- 手动触发刷新：`POST /acp-ui-refresh`
- 需要即时生效时，把 `adaptersUrl` 换成带 commit 的地址（绕过 jsDelivr 缓存）

只有**源码改动**才需要更新插件版本。

## 限制

- 不能在调用时选模型：模型按目标全局固定
- 不能续跑：每次委派都是一次性运行
- 没有进程池：每次委派都要付进程启动 + 握手成本

这些是官方 provider 的既定行为，本插件不绕过。

## 许可证

[MIT](LICENSE)

---

## English

The ACP subagent UX layer for DeepSeek Harness: builds on the official [`@deepseek-ai/dsh-subagent-acp`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/subagent/subagent-acp) provider to connect several ACP agents, with a configuration page, a connectivity probe, and a routing skill.

It does **not** implement any ACP client: each target mounts one official provider and one official `dsh-tool-subagent` instance, so protocol behavior is identical to the official one.

### Installation

```powershell
# pinned version (recommended)
dsh plugin --profile <profile> add github:NewSpringWei/dsh-subagent-acp-ui#v0.1.4

# or follow main
dsh plugin --profile <profile> add github:NewSpringWei/dsh-subagent-acp-ui
```

Restart the instance after installing, then configure targets under "Plugins → ACP Subagents".

> **Compatibility**: `0.1.4` requires DSH `^0.3.0-rc.4` (`engines.dsh`; the six `@deepseek-ai/dsh-*` peer dependencies and `dsh.compatibility.dsh` are `^0.3.0-rc.4` as well, and the runtime dependency `@deepseek-ai/dsh-subagent-acp` is pinned to `0.3.0-rc.4`). This `0.1.4` release is only a compatibility adaptation for the new DSH version, with no new features. Hosts still on DSH `0.2.x` can continue using `#v0.1.1` (targets the DSH `0.2.2-rc.5` range; `engines.dsh`: `>=0.2.2-rc.5 <0.3.0`), hosts still on `0.3.0-rc.2` can continue using `#v0.1.2` (targets `^0.3.0-rc.2`), and hosts still on `0.3.0-rc.3` can continue using `#v0.1.3`. After upgrading the host to `0.3.0-rc.4+`, install this `0.1.4` version.

For local development, point `file:` at the checkout:

```powershell
dsh plugin --profile <profile> add file:<path-to-plugin>/code
```

### Configuration

Add targets under "Plugins → ACP Subagents" (picking a verified agent auto-fills the launch command and model passing), or write the config directly:

```yaml
- id: subagent-acp-ui
  name: dsh-subagent-acp-ui
  config:
    targets:
      - name: opencode
        command: opencode
        args: ['acp']
        model: opencode/glm-5.3-flash-free
        env:
          OPENCODE_CONFIG_CONTENT: '{"model":"{model}"}'
```

Each target needs an executable, ACP launch arguments, and a logged-in CLI. `args` / `env` may contain a `{model}` placeholder that is expanded from the `model` field on save; leave `model` empty to omit that argument. If a model is selected but no `{model}` placeholder exists yet, saving adds the CLI's model delivery automatically (a literal `--model <id>` is rewritten to `--model {model}`; known CLIs use their own template, everything else gets `--model {model}` appended).

The plugin also ships an entry-placement card with one live switch per surface (left sidebar, Settings navigation), so where the plugin appears is configurable without a save button.

### What it provides

For each enabled target:

| Artifact | Name |
|---|---|
| Subagent provider | `acp_<target>` |
| Delegation tool | `subagent_acp_<target>` |
| Exact command | `/acp-<target> <task>` |

It also registers:

- the `acp_targets` tool — add, edit, inspect, or remove targets in-session; `test` performs a free handshake, `test mode="verify"` spends a few tokens on a real check
- the `acp-subagent-routing` skill — when to delegate, how to split tasks, how to analyze failures

### Verified agents

OpenCode, Qoder CLI, MiMo Code, CodeBuddy Code, Kimi Code, MiniMax Code.

See [`adapters/README.md`](adapters/README.md) for adaptation notes and [`adapters/agents.json`](adapters/agents.json) for the built-in verified preset data.

Built-in presets resolve their launch command **for the current host** (no longer hardcoded to Windows `cmd /c`):

- use the native CLI on PATH when installed (including user-level dirs such as `~/.opencode/bin`, `~/.kimi-code/bin`, `~/.mimocode/bin`, `~/.codebuddy/bin`);
- otherwise fall back to `npx -y <package>`, which works cross-platform without a global install;
- on Windows, npm's `.cmd` shims are started through `cmd /d /s /c` automatically;
- preset detection matches command names, aliases, and `npx` package names, so a saved target keeps its preset even if its launch form changes.

A cold `npx` launch downloads the package, so probe / test / login budgets are widened accordingly (180s each) and a spawn failure or an exit before the handshake reports a readable launch diagnostic including the stderr tail.

### ACP registry

Besides the verified presets, the configuration page provides an **ACP registry** browser backed by the official ACP registry ([agentclientprotocol.com](https://agentclientprotocol.com/get-started/registry)); it derives the launch command and arguments from each entry's `npx` / `uvx` / `binary` distribution:

- built-in snapshot: [`adapters/registry.json`](adapters/registry.json) (39 entries from the official ACP registry)
- on startup the plugin fetches the latest registry from `registryUrl` (default `https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json`) and merges it by `id`
- cache: `~/.dsh/subagent-acp-ui/registry-cache.json`
- "Browse ACP registry" on the page lets you search by name/description, pick an agent to prefill its launch command and arguments, and refresh manually
- manual refresh route: `POST /acp-ui-registry-refresh`
- the `acp_targets` tool supports `list` with `mode: "registry"` to list registry entries

For a `binary` distribution the basename of the registry `cmd` is used (e.g. `./bin/devin` → `devin`), so an installed binary on PATH starts directly; for `npx -y <pkg>` the plugin probes PATH before spawning and uses the local bin when present.

### ACP login state

Many ACPs (e.g. CodeBuddy) depend on a local login session. When not logged in, `session/new` returns `authRequired` and no model list can be fetched. The plugin offers **proactive login**, so a missing login is not discovered only when a task runs:

- each target row has a "Log in" button next to "Edit" that triggers that target's login flow and opens a login dialog
- the add/edit dialog also has a "Log in" button next to "Test", so an unsaved draft can log in proactively
- when the ACP advertises several login methods the dialog lists them; the chosen `authMethod` is saved with the target config (a single method is used automatically)
- all three ACP login method kinds are supported:
  - `agent` (browser/device code): calls `authenticate` and captures the login URL and prompt from extension notifications (e.g. `_codebuddy.ai/authUrl`) or URL elicitation
  - `terminal` (e.g. MiniMax Code's `mcode login`): on login, **temporarily spawns the ACP's login child** (the target invocation plus the method's extra args), captures the printed login URL and `Code: ...` device code, then closes both the temporary login child and the ACP process once login completes
  - `env_var`: the dialog asks for the required environment variables; they are used only for this login round and are not written to the target config
- probing advertises the `auth.terminal` capability so ACPs such as MiniMax that only publish login methods when the client supports terminal auth still show their login entry points
- while a login is pending the dialog offers "Cancel login", which immediately closes the temporary login child and the ACP process; closing the dialog/editor also cancels an in-flight login
- after login completes the dialog reports success and refreshes target probing / the model list; an already logged-in ACP reports "already logged in; no login needed" and offers "Log in again" to force re-authentication
- the passive fallback still runs the login flow on `authRequired` during model fetching / probing; `terminal` / `env_var` methods only start on an explicit "Log in", so opening the page never leaves login children running
- an ACP that advertises no login method is told to log in from a terminal first
- a target needing login shows a "Login required" status; `authMethod` is saved with the target config
- underlying routes: `POST /acp-ui-test` accepts `mode: "login"` (optional `force: true` to force re-authentication); login state is polled via `GET /acp-ui-login-state?loginId=...`, and `POST /acp-ui-login-cancel` cancels an in-flight login and reaps its children

### Online adapter updates

The built-in verified presets also support online updates, so adding or changing a verified agent does **not** require a release:

- on startup the plugin fetches the adapter list from `adaptersUrl` (jsDelivr by default) and merges it into the built-in presets by `id`
- cache: `~/.dsh/subagent-acp-ui/adapters-cache.json`, preserved across upgrades
- a cached list whose `version` is lower than the built-in presets is ignored, so an old cache never overrides a newer launch format
- manual refresh: `POST /acp-ui-refresh`
- to apply immediately, use a commit-pinned URL for `adaptersUrl` (bypasses the jsDelivr cache)

Only **source changes** require a plugin version bump.

### Limitations

- no per-call model selection: the model is fixed per target
- no resume: every delegation is a one-shot run
- no process pool: each delegation pays process startup and handshake cost

These are established behaviors of the official provider and are not worked around by this plugin.

### License

[MIT](LICENSE)
