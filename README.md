# AIS 本地伴侣 v1.2.1（Windows 桌面端扩展保活与多账号增强版）

`v1.2.1` 基于上游 `v1.2.0` 正式版基线扩展，严格聚焦于 **Windows (x64) 独立桌面端**，新增**纯本机浏览器扩展无感保活（Firefox / Chrome / Edge）**、**同浏览器 Google 多账号槽位（`u/0..u/N`）自动探测拆分与按邮箱匹配防错位**、**单账号独立 `Enabled` 参与开关**，以及**在线请求首字节前 401/429 单飞自愈接力机制**。

本版本严格遵循 `docs/ui-contract.md` 既有宿主契约、纯内存 `StorageState` 零明文落盘不变量、`requestScheduler` 单执行槽位 FIFO 语义及 `scripts/build.py audit-release` 发行审计门禁，对 **SillyTavern 服务端插件（`server-plugin/`）、SillyTavern 双模前端扩展（`extension/`）与 Android ARM64 客户端（`android/`、`cmd/android/`）保持零侵入**。

---

## 一、v1.2.1 核心新增能力

1. **纯本机真实浏览器扩展无感保活（排除无头自动化与独立直连轮换风控）**
   - 摒弃易触发 BotGuard / WAA 环境异常拦截的无头浏览器方案，以及易因独立 TLS/JA3 指纹并发抢占 `__Secure-1PSIDTS` 触发会话重放风控的后端直连 `RotateCookies` 方案。
   - 所有 Google 会话续期网络请求 100% 留驻于用户本机已打开的真实浏览器 MV3 扩展后台（提供 Firefox `.xpi` 签名配置版与固定 RSA-2048 公钥的 Chrome / Edge 版），利用浏览器原生网络栈与真实 CookieJar 发起无标签页同源静默请求（`fetch('/prompts/new_chat?temporary=true', { credentials: 'include', cache: 'no-store' })`），新下发的滚动凭据经 `127.0.0.1` 回环接口同步至本地伴侣并原地热更新内存态，不中断在飞 SSE 流与多轮思维签名。

2. **同浏览器 Google 多账号槽位（`u/0..u/N`）拆分与按邮箱自动匹配**
   - 打通底层 Mag `AccountConfig.AuthUser`（驱动 `X-Goog-Authuser: {N}` 请求头）与 `camoufoxnative.Options.AuthUser`（驱动页面运行时加载 `/u/{N}/prompts/new_chat` 签发对应槽位 WAA 证明）。
   - 全导入入口（扩展一键导入、粘贴 Cookie 文本、导入文件，含服务未启动时的 `--probe-subaccounts` 离线 CLI 模式）统一通过应用层代理拨号探测 `ogs.google.com/u/0/widget/account`、`MakerSuiteService/ListModels` 与 `GetAiStudioBenefitTier`，自动拆出同会话下所有已开通 AI Studio 的子账号、真实邮箱与订阅权益（`Free / Plus / Pro / Ultra` 及试用标记），自动跳过返回 `HTTP 403` 的受限/组织子号。
   - `ManagedAccountVault` 优先按规范化邮箱匹配既有账号并原地更新最新 `AuthUser` 与 `SessionAnchor`（解决浏览器重登后 `u/0` ↔ `u/1` 顺序互换导致的账号错位或重复建号，同时保留用户手动修改的备注名）；同 `SessionAnchor` 拆出的兄弟子账号共享一次扩展静默刷新即可批量续期全部 `.dpapi` 密文。

3. **单账号独立 `Enabled` 调度开关与首字节前 401/429 单飞自愈**
   - **单账号 / 批量启停隔离**：维持单活跃 SpiderMonkey 运行时的低内存占用；每个账号拥有独立 `Enabled` 开关（停用当前活跃账号时自动顺延激活下一已启用账号，全部停用时调用 `account.clear_active` 安全卸载运行时；处于停用态的同锚点账号仍正常接收扩展后台保活续期，避免闲置过期）。
   - **401 两级无感自愈**：在线请求首字节写出前（`firstByteMs < 0 && !sw.started`）捕获 `core.ErrAccountExpired` 时进入 `recoveryMu` 单飞锁——Stage 1 先零流量比对扩展本地最新 Cookie 指纹（2 分钟冷却），未恢复则进入 Stage 2 触发扩展后台同源静默 `fetch` 续期重载重试（5 分钟冷却；若扩展确认浏览器已退出登录则写入 5 分钟熔断并回退标准 `expireAccount`）。
   - **429 会话粘性自动切换账号**：在线请求首字节前捕获 `core.ErrQuota` 且开启自动切换时，仅在 `Enabled == true` 且非失效/受限的账号集中选取下一候选，记录会话级 `quotaExhausted` 集合防止在同一进程会话内反复切回已限额账号，由 C# 宿主即时解密供给目标 `.dpapi` 凭据并通过 `RebindActiveAccount` 无损迁移执行槽位与排队请求后原地重发。

4. **按需无打扰浏览器启动联动**
   - 自动发现本机 Firefox（优先 Developer Edition / Nightly / ESR 以支持 `xpinstall.signatures.required=false` 持久化加载 `.xpi`）及 Edge / Chrome 多配置文件；伴侣服务就绪 5 秒后及导入/续期时按需检查窗口与连接状态，仅在目标浏览器未打开窗口时按归属隔离拉起空白页停留 3.5 秒后自动收起至任务栏（浏览器已开启时绝不重复新开窗口）。

---

## 二、控制与数据平面交互时序

```mermaid
sequenceDiagram
    participant Ext as "Browser MV3 Worker (Firefox / Chromium)"
    participant Guard as "localapi /companion/extension/* (Loopback + Origin Guard)"
    participant Core as "Mag Online Runtime (MemoryStorage + SpiderMonkey)"
    participant Host as "Windows C# Host (ManagedAccountVault DPAPI)"
    participant Upstream as "Google AI Studio (MakerSuite / WAA)"

    Ext->>Guard: GET /companion/extension/wait (25s Long-Poll)
    Note over Guard,Core: 定时续期周期到达 / 或在线请求首字节前捕获 HTTP 401
    Guard-->>Ext: { refresh_requested: true, silent_fetch: true, force_tab: false }
    Ext->>Upstream: 同源静默 fetch /prompts/new_chat?temporary=true (原生 TLS + CookieJar)
    Upstream-->>Ext: 200 OK + Set-Cookie (__Secure-1PSIDTS / SIDCC)
    Ext->>Guard: POST /companion/extension/sync (剥离遥测噪声 Cookie)
    Guard->>Core: CompanionUpdateAccountCookies (原地热替换内存态与 goWAARuntime.session)
    Guard->>Host: ctrl_event extension_cookies_synced (匹配同 SessionAnchor 全组兄弟账号)
    Host->>Host: ProtectedData.Protect(AccountPurpose(id)) 原子覆写 accounts/<id>.dpapi
```

---

## 三、代码变更清单（相对于上游 `v1.2.0` 动了哪些地方）

为便于代码审查与上游合入评估，以下按**「纯新增独立模块」**与**「对既有 `v1.2.0` 文件的增量改动点」**两部分完整列出所有涉及文件：

### 1. 纯新增独立模块（零历史冲突）

| 新增路径 | 模块职责 |
| :--- | :--- |
| `extensions/firefox/*`<br/>`extensions/chrome-edge/*`<br/>`scripts/pack_keepalive_extensions.py` | 纯本机环回 MV3 保活扩展源码与确定性打包脚本。Firefox 版支持多容器 `cookieStoreId` 遍历并打包为 `ais-companion-keepalive.xpi`（Gecko ID `keepalive@ais-companion.local`）；Chrome / Edge 版内置固定 RSA-2048 公钥（派生恒定扩展 ID `fcfaijebhjnofkikoamkedmabfmmfgam`）。 |
| `internal/core/keepalive_cookies.go`<br/>`internal/core/keepalive_cookies_test.go` | 扩展上报 Cookie 的遥测项剥离、核心登录态校验、跨格式一致的 16 位非敏感 `SessionAnchor`（`SAPISID` SHA-256 截断摘要）与滚动凭据指纹计算，以及对应单元测试。 |
| `internal/core/multi_account_probe.go` | 同会话 Google 多账号槽位（`u/0..u/N`）并发安全探活器：复用伴侣统一代理拨号器（直连 / 系统 / HTTP / HTTPS / SOCKS5）解析 `OGS` 邮箱映射并校验 `MakerSuiteService/ListModels` 与 `GetAiStudioBenefitTier`，自动跳过 `HTTP 403` 无权限子号，断网时优雅降级保留 `u/0`。 |
| `internal/localapi/extension_bridge.go`<br/>`internal/localapi/extension_bridge_test.go` | `/companion/extension/{config,wait,sync,import-all,report}` 环回与 `Origin` 双重守卫、25s 长轮询指令分发、同 `SessionAnchor` 全组同步、首字节前 401 两级自愈、首字节前 429 限定 `Enabled` 候选集的会话粘性切号协调器，以及 `-race` 竞态单元测试。 |
| `windows/BrowserKeepAliveHost.cs` | Windows 本机 Firefox（Developer / Nightly / ESR / Release）`profiles.ini` 与 Edge / Chrome `Local State` 多配置共享句柄扫描、扩展安装目录定位、已开窗口防重检测与空白页 3.5s 温和收起唤醒。 |

### 2. 对既有 `v1.2.0` 文件的增量改动点

| 所在分层 | 修改文件 | 具体改动位置与逻辑说明 |
| :--- | :--- | :--- |
| **Mag 内存覆盖层** | `native/mag/companion_online.go.txt` | 新增 `CompanionUpdateAccountCookies`：校验 `next.Validate()` 后依次原子更新 `companionMemoryStorage`、`Account.StorageState`（持 `acct.runtimeMu`）及活跃 `goWAARuntime.session.state`（持 `goRT.session.mu`，保留既有 LocalStorage `Origins`），清理空闲连接池而不重建 SpiderMonkey Worker。 |
| **Go 核心与入口** | `internal/core/core.go`<br/>`internal/core/account.go`<br/>`internal/core/account_mag.go`<br/>`cmd/service/main.go` | `core.go` 版本常量升级至 `1.2.1`；`RuntimeConfig` 新增 `AuthUser` 字段并定义 `CookieHotUpdater` 接口；`account_mag.go` 将 `AuthUser` 透传至 `AccountConfig.AuthUser` 与 `camoufoxnative.Options.AuthUser` 并实现 `UpdateCookies`；`cmd/service/main.go` 新增 `--probe-subaccounts` 一次性离线探活子命令（从 `stdin` 读入上限受控的 Base64 凭据并输出拆分结果）。 |
| **Go 本地网关与调度** | `internal/localapi/server.go`<br/>`internal/localapi/account.go`<br/>`internal/localapi/scheduler.go`<br/>`internal/localapi/control.go` | • `server.go`：注册 `/companion/extension/*` 路由（**公开 `/v1/*` 拒绝任意 `Origin` 的既有策略零改动**）；在 `chat()` 首字节写出前接入 `tryRecoverExpiredSession`（401）与 `tryFailoverOnQuota`（429），并在 429 切号前先注销 `stopOnSessionEnd`、释放 `bound.requests.Done()`，避免 `stopAccountLocked()` 排空等待自锁。<br/>• `account.go`：新增 `SetActiveAccountWithSlot`、`VerifyAccountWithSlot` 与不中断排队请求的 `activateQuotaFailoverAccount`；`Refresh()` 接入 401 扩展恢复。<br/>• `scheduler.go`：新增 `RebindActiveAccount`，在 429 切号后原子更新当前执行槽位与 FIFO 队列等待项的 `accountID`。<br/>• `control.go`：`account.set_active` / `account.verify` 支持可选 `auth_user`，新增 `account.probe_subaccounts` 与 `extension.*` 控制通道命令。 |
| **Windows C# 宿主** | `windows/ManagedAccount.cs`<br/>`windows/AppConfig.cs`<br/>`windows/Companion.cs`<br/>`windows/CompanionController.cs`<br/>`windows/desktop/DesktopShellForm.cs`<br/>`windows/desktop/AisCompanionDesktop.csproj`<br/>`windows/AISCompanion.manifest`<br/>`windows/Install.ps1` | • `ManagedAccount.cs`：`AccountRecord` 新增 `Email`、`AuthUser`、`BenefitTier`、`CustomNamed`、`Enabled`、`SessionAnchor` 等向后兼容字段；新增按邮箱优先匹配的 `UpsertImportedSubAccount` 与单号/批量 `SetEnabled`。<br/>• `AppConfig.cs`：新增扩展保活开关、续期间隔、自动拉起浏览器 Profile 列表与 `AutoSwitchOnQuota` 持久化项。<br/>• `Companion.cs`：全导入入口接入多账号探活拆分；处理扩展同步事件批量更新同锚点 `.dpapi`；处理 `quota_failover_requested` 即时解密投递目标账号凭据并清零临时字节；停用活跃号时自动顺延下一已启用账号；服务就绪 5 秒后按需静默拉起浏览器；版本号升至 `1.2.1`。<br/>• `CompanionController.cs` / `DesktopShellForm.cs`：向 WebView2 前端桥接保活与账号启停操作。<br/>• `AisCompanionDesktop.csproj` / `AISCompanion.manifest` / `Install.ps1`：构建发布与安装阶段同步打包 `extensions/` 目录并更新 `1.2.1` 清单版本。 |
| **桌面 UI 与构建脚本** | `desktop-ui/package.json`<br/>`desktop-ui/src/bridge/types.ts`<br/>`desktop-ui/src/bridge/host.ts`<br/>`desktop-ui/src/App.tsx`<br/>`desktop-ui/src/pages/AccountsPage.tsx`<br/>`scripts/build.py` | • `AccountsPage.tsx`：严格受 `!host.isServerPlugin && hostCapabilities.kind === 'windows-desktop'` 门控，在「账号」页顶部内嵌扩展保活与 429 自动切换配置卡片（「安装 Firefox 扩展」「安装 Chrome/Edge 扩展」引导弹窗），账号列表行新增 `u/N` 槽位与订阅等级徽章、单账号 `已启用 / 已停用` 胶囊开关及批量启停按钮。<br/>• `build.py`：`build_windows` 集成 `pack_keepalive_extensions` 产物；`audit_release` 纳入 `extensions/` 安全与版本一致性审计；桌面端与核心构建版本号同步至 `1.2.1`。 |

---

## 四、既有安全与架构不变量核对

- **环回与跨站防护边界未放宽**：公开 `/v1/models`、`/v1/chat/completions`、`/v1/diagnostics` 保持 `Origin != ""` 即 `403`；新增 `/companion/extension/*` 强制校验 `ip.IsLoopback()`、一旦携带任何反向代理转发头（`X-Forwarded-For` / `Forwarded` / `Cf-Connecting-Ip` 等）立即拒绝，且仅放行 `moz-extension://<uuid>` 与固定公钥派生的 `chrome-extension://fcfaijebhjnofkikoamkedmabfmmfgam`（每个 `instance_id` 首次握手绑定 `Origin` 防跨扩展伪造）。
- **零明文凭据落盘**：Go 侧仅在 `companionMemoryStorage` 内存中维护与热替换 `StorageState`；持久化全权经私有 `stdin/stdout` 控制通道交由 C# `ManagedAccountVault` 使用 `ProtectedData.Protect(..., AccountPurpose(accountId), CurrentUser)` 原子写入 `.dpapi`；所有单测夹具统一采用 `ais-canary-*` 合成前缀。
- **跨端宿主契约完全兼容**：前端新增控件仅在 `windows-desktop` 宿主能力下挂载，不改变一级导航结构，`server-plugin/ui/index.html` 与 `desktop-ui/dist/index.html` 保持字节级一致且在酒馆服务端插件模式下不渲染任何桌面专属保活控件。

---

## 五、构建与回归复验（1.2.1）

```powershell
# 1. 核心与扩展桥接竞态单测（覆盖多槽位探测、403 跳过、CSRF 拦截、同锚点同步、429 跨号接力与 Enabled 隔离）
go test -race -count=1 ./internal/... ./cmd/service

# 2. Windows x64 独立桌面端完整构建（含 Mag SpiderMonkey 离线生命周期回归、desktop-ui 单文件构建、.NET 10 发布与扩展打包）
python -X utf8 scripts/build.py windows --go <go.exe> --mingw <llvm-mingw-20261020-ucrt-x86_64>

# 3. SpiderMonkey 在线引擎初始化冒烟与发行审计门禁
python -X utf8 scripts/smoke.py --service dist/windows-1.2.1/ais-service.exe --port 41894
python -X utf8 scripts/build.py audit-release
```

---

## 六、项目原有文档与历史版本导航

- **使用与运维文档**：[使用教程](docs/GUIDE.md) · [独立 UI 业务接口契约](docs/ui-contract.md) · [Material 3 设计规范](design-system/mineral-bloom.md) · [宿主配置](docs/hosts.md) · [安装、更新和卸载](docs/updates.md) · [正式发行签名与迁移方案](docs/signing-and-migration.md) · [上游适配层与长期维护指南](docs/upstream-maintenance.md) · [Android 原生构建](docs/android-native.md)
- **历史版本报告**：[1.2.0 Vision 与 Material 3 重构](docs/1.2.0.md) · [1.1.0 全平台服务端插件](docs/1.1.0.md) · [1.0.0 三端统一 UI 重构](docs/1.0.0.md) · [0.5.5 出口环境自愈](docs/0.5.5.md) · [0.5.4 状态机与健康检查](docs/0.5.4.md) · [0.5.3 多账户与队列](docs/0.5.3.md) · [0.5.2 OpenAI 核心协议](docs/0.5.2.md) · [0.5.1 设备绑定 Cookie](docs/0.5.1.md) · [0.5.0 Mag 在线链路](docs/0.5.0.md)
