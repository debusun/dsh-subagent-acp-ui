# agent 适配记录

本目录包含：

- `agents.json` —— 已验证 agent 的内置预设数据（「添加目标」下拉、在线更新）
- `registry.json` —— ACP 官方注册表内置快照（「浏览 ACP 注册表」、在线更新）
- `README.md` —— 本记录

## 一览

| agent | 原生命令（PATH） | 未安装时回退 | ACP 入口 | 模型传法 |
|---|---|---|---|---|
| OpenCode | `opencode` | `npx -y @opencode/cli@2.6.7` | `acp` 子命令 | `OPENCODE_CONFIG_CONTENT` 环境变量 |
| Qoder CLI | `qoderclicn`（别名 `qodercli` / `qoder`） | `npx -y @qoder-ai/qodercli@1.2.3` | `--acp` 开关 | `--model <id>` 参数 |
| MiMo Code | `mimo` | `npx -y @mimo-ai/cli@0.1.18` | `acp` 子命令 | `MIMOCODE_CONFIG_CONTENT` 环境变量 |
| CodeBuddy Code | `codebuddy`（别名 `codebuddy-code` / `cbc`） | `npx -y @tencent-ai/codebuddy-code@2.191.5` | `--acp` 开关 | `--model <id>` 参数 |
| Kimi Code | `kimi`（别名 `kimi-code`） | `npx -y @moonshot-ai/kimi-code@2.10.2` | `acp` 子命令 | `-m/--model <alias>` 全局参数 |
| MiniMax Code | `mcode`（别名 `code-acp`） | `npx -y @minimax-ai/code-acp@0.9.2` | `acp` 子命令 | `-m/--model <provider/model>` 全局参数 |

## 跨平台启动

预设不再写死某一平台的启动命令，宿主侧按当前环境解析（`resolvePresetLaunch`）：

1. 优先使用 PATH（含用户级安装目录）上已安装的原生 CLI；
2. 原生 CLI 不存在时回退到 `npx -y <包>`，任何平台都可直接添加，无需先全局安装；
3. Windows 上 npm 生成的 `.cmd`/`.bat` shim 自动经 `cmd /d /s /c` 启动；
4. 旧缓存清单的 `version` 低于内置预设时被忽略，避免旧格式覆盖新预设。

因此同一份 `agents.json` 在 Linux / macOS / Windows 上都能直接添加。`npx` 冷缓存首次下载较慢，探测/测试/登录的超时相应放宽到 180s。

---

## OpenCode

**简介**：开源的 AI 编程 agent，提供终端与桌面两种形态。

- 官方入口：<https://opencode.ai/>
- 安装方式：npm 全局安装（`npm i -g @opencode/cli`）或安装器；未安装时回退 `npx -y @opencode/cli@2.6.7`
- PATH 上：`.cmd` 型 shim，插件自动解析到内部 `opencode.exe`

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `opencode`（未安装时 `npx -y @opencode/cli@2.6.7`） |
| 启动参数 | `acp` |
| 模型传法 | `OPENCODE_CONFIG_CONTENT={"model":"{model}"}` |
| 模型列表 | 实测 19 个（2.6.7） |
| 当前模型 | `minimax-cn/DeepSeek-Flash`（CLI 默认） |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-24 |
| 验证版本 | 2.6.7（Linux） |
| 握手耗时 | 约 2.0 s |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. PATH 上是 `.cmd` 包装器，由插件解析到内部 exe 后启动。
2. 桌面版自带的可执行文件不在 PATH；npm 安装后命令名为 `opencode`。
3. `currentValue` 是模型 id，配置页会映射成显示名。

---

## Qoder CLI

**简介**：Qoder 的终端编程 agent。

- 官方入口：<https://qoder.cn/cli>
- 安装方式：官方安装器或 `npm i -g @qoder-ai/qodercli`；未安装时回退 `npx -y @qoder-ai/qodercli@1.2.3`
- PATH 上：真实 `.exe` 或 npm bin；命令名 `qoderclicn` / `qodercli` / `qoder` 均可识别

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `qoderclicn`（别名 `qodercli` / `qoder`；未安装时 `npx -y @qoder-ai/qodercli@1.2.3`） |
| 启动参数 | `--acp --model {model}` |
| 模型传法 | `--model <id>` 参数 |
| 模型列表 | 实测 12 个（1.1.78） |
| 当前模型 | `dfmodel`（DeepSeek-Flash） |
| 登录方式 | 终端登录 `qodercli login`（由插件临时拉起） |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-24 |
| 验证版本 | 1.1.78 |
| 握手耗时 | 约 1.5 s |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. ACP 入口为开关 `--acp`。
2. 模型通过 `--model <id>` 传入，无等价环境变量。
3. `currentValue` 是内部 id，与显示名不同，配置页做映射。

---

## MiMo Code

**简介**：小米的 AI 编程 agent，形态与 OpenCode 相近。

- 官方入口：<https://mimo.xiaomi.com/zh/mimocode>
- 安装方式：官方安装器或 `npm i -g @mimo-ai/cli`；未安装时回退 `npx -y @mimo-ai/cli@0.1.18`
- PATH 上：真实 `.exe`；npm 安装时是 `node` 脚本 shim

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `mimo`（未安装时 `npx -y @mimo-ai/cli@0.1.18`） |
| 启动参数 | `acp` |
| 模型传法 | `MIMOCODE_CONFIG_CONTENT={"model":"{model}"}` |
| 模型列表 | 实测 3 个（0.1.18） |
| 当前模型 | `xiaomi/mimo-v2.6-pro-ultraspeed`（CLI 默认） |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-24 |
| 验证版本 | 0.1.18（Linux） |
| 握手耗时 | 约 12.5 s（npx 冷启动约 54 s） |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. 冷启动约 4.4 s，探测超时预算需覆盖启动时间。
2. 模型配置另有 `~/.config/mimocode/mimocode.jsonc` 的 `model` 字段；适配采用环境变量注入。
3. `currentValue` 带 provider 前缀，配置页映射成显示名。

---

## CodeBuddy Code

**简介**：腾讯云代码助手 CodeBuddy 的命令行智能体，原生支持 ACP。

- 官方入口：<https://www.codebuddy.cn/cli/>
- ACP 文档：<https://www.codebuddy.cn/docs/cli/acp>
- 安装方式：npm 全局安装（`npm i -g @tencent-ai/codebuddy-code`）；未安装时回退 `npx -y @tencent-ai/codebuddy-code@2.191.5`
- PATH 上：`node "<pkg>/bin/codebuddy"` 型 shim；Windows 上自动经 `cmd /d /s /c` 启动

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `codebuddy`（别名 `codebuddy-code` / `cbc`；Windows 为 `cmd /d /s /c codebuddy`；未安装时 `npx -y @tencent-ai/codebuddy-code@2.191.5`） |
| 启动参数 | `--acp --model {model}` |
| 模型传法 | `--model <id>` 参数 |
| 模型列表 | 实测 20 个（2.191.5） |
| 当前模型 | `hy4std`（Hy4） |
| ACP 传输 | `--acp` 默认 stdio |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-26 |
| 验证版本 | 2.191.5（Linux） |
| 握手耗时 | 约 11.8 s |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. shim 为 `node <script>` 形式，经 `cmd /c` 启动。
2. `--permission-mode` 是 CLI 内部策略，与 ACP 的 `session/request_permission` 是两项独立配置。
3. 模型 id 与显示名不同（`hy4-preview` ↔ `Hy4 preview`），配置页做映射。

---

## Kimi Code

**简介**：Kimi 的终端编程 agent，提供 ACP 服务端。

- 官方入口：<https://www.kimi.com/>
- 安装方式：官方安装器或 `npm i -g @moonshot-ai/kimi-code`；未安装时回退 `npx -y @moonshot-ai/kimi-code@2.10.2`
- PATH 上：真实 `.exe` 或 npm bin

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `kimi`（别名 `kimi-code`；未安装时 `npx -y @moonshot-ai/kimi-code@2.10.2`） |
| 启动参数 | `-m {model} acp` |
| 模型传法 | `-m/--model <alias>` 全局参数 |
| 模型列表 | 实测 6 个（2.3.2） |
| 当前模型 | `kimi-code/kimi-for-coding`（K2.8 Preview） |
| 登录方式 | 终端登录 `kimi acp --login`，`--region mainland-cn\|global`（由插件临时拉起） |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-26 |
| 验证版本 | 2.3.2 |
| 握手耗时 | 约 1.0 s |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. ACP 入口为 `kimi acp`（stdio），模型选项 `-m` 位于子命令之前。
2. 新装后需重启 DSH，会话 PATH 才包含安装目录；未重启时可用绝对路径。
3. 模型列表来自 `session/new` 的 `configOptions`，与会话内可选模型一致。

---

## MiniMax Code

**简介**：MiniMax 的终端编程 agent，提供 ACP 服务端。

- 官方入口：<https://agent.minimax.cn/docs/cli/integrations>
- 安装方式：npm 全局安装（`npm i -g @minimax-ai/code`，命令 `mcode`）或 `npx -y @minimax-ai/code-acp@0.9.2`（ACP 零依赖启动器，未安装 `mcode` 时自动使用）
- PATH 上：`node ".../@minimax-ai/code/cli.js"` 型 shim；Windows 上自动经 `cmd /d /s /c` 启动

**适配参数**

| 项 | 值 |
|---|---|
| 启动命令 | `mcode`（别名 `code-acp`；Windows 为 `cmd /d /s /c mcode`；未安装时 `npx -y @minimax-ai/code-acp@0.9.2`） |
| 启动参数 | `acp`（`-m {model}` 作为全局参数由模型传法自动补在 `acp` 之前） |
| 模型传法 | `-m/--model <provider/model>` 全局参数 |
| 模型列表 | 实测 5 个（0.9.2） |
| 当前模型 | `minimax/MiniMax-M3.1-Flash`（CLI 默认） |
| 登录方式 | 终端登录 `mcode login --region cn\|global`，或环境变量 `MCODE_PROVIDER_API_KEY`（由插件主动拉起） |

**验证记录**

| 项 | 值 |
|---|---|
| 验证时间 | 2026-10-26 |
| 验证版本 | 0.9.2（Linux） |
| 握手耗时 | 约 13.1 s（npx 冷启动约 12 s） |
| 验证内容 | 握手、模型列表、真实调用 |

**说明**

1. `mcode acp` 本身不接受 `--model`，模型选项 `-m/--model <provider/model>` 必须位于 `acp` 子命令之前（由模型传法自动插入）。
2. 无 `mcode` 时 `npx @minimax-ai/code-acp` 会按需下载 `@minimax-ai/code` 到 `~/.minimax-code/acp-releases/`，首次较慢。
3. 该 ACP 只在客户端声明 `auth.terminal` 能力时才公布登录方式；插件已声明并支持终端登录 / API Key 两种方式。
