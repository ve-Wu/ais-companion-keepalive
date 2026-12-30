# Material 3 / Material You — AIS Companion 统一设计系统规范

> 面向普通用户的跨平台设计规范，覆盖 **Web / Windows 桌面端控制台**、**SillyTavern 前端扩展** 与 **Android Jetpack Compose 应用**。
> 双主题方案：`浅色（Google Blue · Light）` · `深色（Google Blue · Dark）` · `跟随系统 / 自动`

## 1. 色彩体系（Material 3 Tonal Surface）

深浅两套主题共享同一套 Material 3 色阶与语义状态令牌（定义于 [tokens.json](tokens.json)，由 [generate_tokens.py](generate_tokens.py) 同步生成 CSS、Compose Kotlin 与应用图标）：

### 1.1 浅色主题（Light）

- **中性表面层级**：`#FFFFFF`（主页面背景 `surface`）→ `#F8FAFD`（导航栏 / 次级容器 `surfaceContainerLow`）→ `#F0F4F9`（内容卡片 / 分组底面 `surfaceContainer`）→ `#E9EEF6`（次级交互面 `surfaceContainerHigh`）→ `#DDE3EA`（输入槽 / 强调容器 `surfaceContainerHighest`）。
- **文字与线条**：`#1F1F1F`（主文字 `onSurface`）、`#444746`（次级正文 `onSurfaceVariant`）、`#5E6368`（辅助提示）、`#C4C7C5` / `#E0E3E7`（轮廓与分隔线）。
- **主色与容器**：`#0B57D0`（Google Blue 主色 `primary`）、`#D3E3FD`（主色浅底 `primaryContainer`，前景 `#041E49`）。
- **独立语义状态色**：
  - 正常 / 运行中：`#146C2E`（底面 `#E6F4EA`）
  - 警告 / 处理中：`#B06000`（底面 `#FEF7E0`）
  - 错误 / 需重登：`#B3261E`（底面 `#FCE8E6`）
  - 未启动 / 离线：`#5E6368`（底面 `#F1F3F4`）

### 1.2 深色主题（Dark）

- **中性表面层级**：`#131314`（主页面背景 `surface`）→ `#1B1B1D`（导航栏 `surfaceContainerLow`）→ `#1E1F20`（内容卡片 `surfaceContainer`）→ `#282A2C`（次级交互面 `surfaceContainerHigh`）→ `#333537`（强调容器 `surfaceContainerHighest`）。
- **文字与线条**：`#E3E3E3`（主文字 `onSurface`）、`#C4C7C5`（次级正文 `onSurfaceVariant`）、`#9AA0A6`（辅助提示）、`#444746` / `#3C4043`（轮廓与分隔线）。
- **主色与容器**：`#A8C7FA`（主色 `primary`，前景 `#062E6F`）、`#0842A0`（主色容器 `primaryContainer`，前景 `#D3E3FD`）。
- **独立语义状态色**：
  - 正常 / 运行中：`#81C995`（底面 `#173221`）
  - 警告 / 处理中：`#FDD663`（底面 `#332914`）
  - 错误 / 需重登：`#F28B82`（底面 `#3B1D1D`）
  - 未启动 / 离线：`#9AA0A6`（底面 `#282A2C`）

## 2. 布局、圆角与层级规则

- 使用 Material 3 **Tonal Elevation（色调阶梯）** 区分卡片与分组层级，保持简洁无装饰噪点，不使用厚重阴影或花哨渐变。
- 圆角规范：卡片 `16px–20px`，输入槽与列表项 `12px`，按钮 / 导航选中胶囊 / 状态标签使用 `full` 胶囊圆角。
- 严格采用面向大众的直白中文文案：一级导航统一为 **首页、账号、模型、网络、诊断**，避免晦涩术语。

## 3. 统一符号图标（[bionic-symbols.json](bionic-symbols.json)）

全部品牌与页面符号由 [bionic-symbols.json](bionic-symbols.json) 统一管理并生成至 Web SVG、Android Compose 与应用图标资源：

| 一级页面 | 符号标识 | 说明 |
|---|---|---|
| 品牌徽标 | `brandMark` | 圆角矩形徽标与 Gemini 风格星芒轮廓 |
| 首页（Overview） | `overview` | 仪表概览与一键启停/填入入口 |
| 账号（Accounts） | `accounts` | Google 账号登录、状态检查与切换 |
| 模型（Models） | `models` | 模型列表、搜索筛选与显示开关 |
| 网络（Network） | `network` | 端口、网络代理、队列与系统设置 |
| 诊断（Diagnostics） | `diagnostics` | 状态自检、最近日志与问题反馈包 |

## 4. 各端主题同步与适配要求

- **Web / Windows 桌面端控制台（`desktop-ui` + `windows/desktop` + `server-plugin`）**：
  - 支持 **浅色 / 深色 / 自动** 三态即时切换与 `localStorage['ais_companion_theme']` 持久化，配合内联首帧脚本防止冷启动闪屏。
  - Windows WebView2 宿主实时同步原生窗口背景色与 DWM 标题栏深浅模式（`#FFFFFF`/`#F0F4F9` 与 `#131314`/`#1E1F20`）。
  - 响应式断点覆盖桌面宽窗、平板中窗与 390px 手机窄屏（零水平溢出）。
- **Android 移动端（`android/app`，Jetpack Compose Material 3）**：
  - 由 `MineralTheme` + Material 3 `lightColorScheme` / `darkColorScheme` 驱动全部 5 个页面，配套 `values/themes.xml` 与 `values-night/themes.xml` 冷启动背景与 Edge-to-Edge 状态栏适配。
- **SillyTavern 前端扩展（`extension/`）**：
  - 样式严格限定在 `#ais-companion-settings` 与 `#ais_companion_port_input` 作用域内，零全局污染；支持 **浅色 / 深色 / 自动** 切换并在「自动」模式下自动感知酒馆宿主当前深浅主题亮度以保证文字与按钮高对比度。
