(() => {
    'use strict';

    const DEFAULT_PORT = 41891;
    const PORT_STORAGE_KEY = 'ais_companion_port';
    const VERIFIED_PORT_KEY = 'ais_companion_verified_port';
    const CONFIGURED_PORT_KEY = 'ais_companion_configured_port';
    const THEME_STORAGE_KEY = 'ais_companion_theme';
    const PLUGIN_META_PATH = '/api/plugins/ais-companion/meta';
    const PLUGIN_RPC_PATH = '/api/plugins/ais-companion/rpc';
    const DEFAULT_PLUGIN_UI_PATH = '/api/plugins/ais-companion/ui';
    const PLUGIN_PROBE_TIMEOUT_MS = 2000;
    const PLUGIN_RPC_TIMEOUT_MS = 20000;
    const HEALTH_TIMEOUT_MS = 2500;
    let configuredPort = DEFAULT_PORT;
    const fallbackModel = 'ais-offline';
    const isLoopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function parseValidPort(raw) {
        if (typeof raw === 'number') {
            return Number.isInteger(raw) && raw >= 1024 && raw <= 65535 ? raw : null;
        }
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (/^\d{4,5}$/.test(trimmed)) {
                const parsed = Number(trimmed);
                if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535) return parsed;
            }
        }
        return null;
    }

    function readSavedPort() {
        try {
            const parsed = parseValidPort(localStorage.getItem(PORT_STORAGE_KEY));
            if (parsed !== null) return parsed;
        } catch { /* ignore storage errors */ }
        return DEFAULT_PORT;
    }

    function savePort(port) {
        try { localStorage.setItem(PORT_STORAGE_KEY, String(port)); } catch { /* ignore */ }
    }

    function readKnownPort(key) {
        const fallback = key === CONFIGURED_PORT_KEY ? configuredPort : DEFAULT_PORT;
        try {
            const parsed = parseValidPort(localStorage.getItem(key));
            if (parsed !== null) return parsed;
        } catch { /* ignore storage errors */ }
        return fallback;
    }

    function rememberPort(key, port) {
        if (key === CONFIGURED_PORT_KEY) configuredPort = port;
        try { localStorage.setItem(key, String(port)); } catch { /* ignore */ }
    }

    function currentEndpoint(port) {
        return 'http://127.0.0.1:' + port;
    }

    function currentApiURL(port) {
        return currentEndpoint(port) + '/v1';
    }

    function resolvePluginUiPath(meta) {
        const raw = typeof meta?.ui_path === 'string' ? meta.ui_path.trim() : '';
        if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) {
            return raw;
        }
        return DEFAULT_PLUGIN_UI_PATH;
    }

    function getStRequestHeaders(extra) {
        const headers = {};
        try {
            const raw = globalThis.SillyTavern?.getContext?.()?.getRequestHeaders?.();
            if (raw && typeof raw === 'object') {
                for (const [key, value] of Object.entries(raw)) {
                    if (typeof key === 'string' && typeof value === 'string') {
                        headers[key] = value;
                    }
                }
            }
        } catch { /* ignore context errors */ }
        if (extra && typeof extra === 'object') {
            for (const [key, value] of Object.entries(extra)) {
                const lower = key.toLowerCase();
                for (const existingKey of Object.keys(headers)) {
                    if (existingKey.toLowerCase() === lower) {
                        delete headers[existingKey];
                    }
                }
                if (typeof value === 'string') {
                    headers[key] = value;
                }
            }
        }
        return headers;
    }

    async function copyTextToClipboard(text) {
        if (globalThis.navigator?.clipboard?.writeText) {
            try {
                await globalThis.navigator.clipboard.writeText(text);
                return true;
            } catch {
                // Fall through to execCommand fallback on non-HTTPS origins (e.g. LAN/Tailscale).
            }
        }
        if (!document.body || typeof document.execCommand !== 'function') {
            return false;
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.width = '1px';
        ta.style.height = '1px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        try {
            ta.focus?.({ preventScroll: true });
            ta.select?.();
            ta.setSelectionRange?.(0, text.length);
            return Boolean(document.execCommand('copy'));
        } catch {
            return false;
        } finally {
            ta.value = '';
            ta.remove();
        }
    }

    function make(tag, text, parent, className) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        if (parent) parent.append(node);
        return node;
    }

    function readThemePreference() {
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
        } catch { /* ignore storage errors */ }
        return 'system';
    }

    function saveThemePreference(pref) {
        try { localStorage.setItem(THEME_STORAGE_KEY, pref); } catch { /* ignore */ }
    }

    function parseCssRgb(raw) {
        if (typeof raw !== 'string') return null;
        const m = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) return null;
        const alpha = m[4] === undefined ? 1 : Number(m[4]);
        if (!Number.isFinite(alpha) || alpha <= 0.05) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3])];
    }

    function relativeLuminance(rgb) {
        if (!rgb) return null;
        const [r, g, b] = rgb.map((v) => {
            const s = Math.max(0, Math.min(255, v)) / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function detectHostTheme(panel) {
        try {
            if (typeof globalThis.getComputedStyle === 'function') {
                const target = document.body || panel;
                const style = globalThis.getComputedStyle(target);
                const textLum = relativeLuminance(parseCssRgb(style?.color));
                if (textLum !== null) {
                    return textLum < 0.42 ? 'light' : 'dark';
                }
                const bgLum = relativeLuminance(parseCssRgb(style?.backgroundColor));
                if (bgLum !== null) {
                    return bgLum > 0.5 ? 'light' : 'dark';
                }
            }
        } catch { /* ignore computed style errors in headless/sandbox environments */ }
        try {
            if (globalThis.matchMedia?.('(prefers-color-scheme: light)')?.matches) {
                return 'light';
            }
        } catch { /* ignore matchMedia errors */ }
        return 'dark';
    }

    function createThemeIconSvg(mode) {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 20 20');
        svg.setAttribute('class', 'ais-mb-theme-icon');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.7');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        const specs =
            mode === 'light'
                ? [
                    ['circle', { cx: '10', cy: '10', r: '3.4' }],
                    ['path', { d: 'M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3' }],
                ]
                : mode === 'dark'
                    ? [['path', { d: 'M15.6 12.6A6.2 6.2 0 0 1 7.4 4.4A6.5 6.5 0 1 0 15.6 12.6Z' }]]
                    : [
                        ['circle', { cx: '10', cy: '10', r: '6.6' }],
                        ['path', { d: 'M10 3.4A6.6 6.6 0 0 1 10 16.6Z', fill: 'currentColor', stroke: 'none' }],
                    ];
        for (const [tag, attrs] of specs) {
            const el = document.createElementNS(SVG_NS, tag);
            for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
            svg.append(el);
        }
        return svg;
    }

    function createBrandMarkSvg() {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 48 48');
        svg.setAttribute('class', 'ais-mb-mark');
        svg.setAttribute('aria-hidden', 'true');
        const specs = [
            ['rect', { x: '2', y: '2', width: '44', height: '44', rx: '12', fill: 'var(--ais-primary, #0B57D0)' }],
            ['circle', { cx: '24', cy: '24', r: '13.5', fill: 'none', stroke: 'var(--ais-on-primary, #FFFFFF)', 'stroke-width': '1.8', opacity: '0.35' }],
            ['path', { d: 'M24 12 C24.6 18.8 29.2 23.4 36 24 C29.2 24.6 24.6 29.2 24 36 C23.4 29.2 18.8 24.6 12 24 C18.8 23.4 23.4 18.8 24 12 Z', fill: 'var(--ais-on-primary, #FFFFFF)' }],
            ['circle', { cx: '34.5', cy: '13.5', r: '2.6', fill: 'var(--ais-on-primary, #FFFFFF)', opacity: '0.88' }],
        ];
        for (const [tag, attrs] of specs) {
            const el = document.createElementNS(SVG_NS, tag);
            for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
            svg.append(el);
        }
        return svg;
    }

    function createChevronSvg() {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 20 20');
        svg.setAttribute('class', 'ais-mb-chevron');
        svg.setAttribute('aria-hidden', 'true');
        const poly = document.createElementNS(SVG_NS, 'polyline');
        poly.setAttribute('points', '5,7.8 10,12.8 15,7.8');
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', 'currentColor');
        poly.setAttribute('stroke-width', '1.8');
        poly.setAttribute('stroke-linecap', 'round');
        poly.setAttribute('stroke-linejoin', 'round');
        svg.append(poly);
        return svg;
    }

    function applyLocalConnection(port) {
        const apiURL = currentApiURL(port);
        const context = globalThis.SillyTavern?.getContext?.();
        const settings = context?.chatCompletionSettings;
        const controls = ['main_api', 'chat_completion_source', 'custom_api_url_text', 'custom_model_id', 'stream_toggle']
            .map(id => document.getElementById(id));
        const [api, source, url, modelInput, stream] = controls;
        const keyInput = document.getElementById('api_key_custom');
        const missingKey = document.getElementById('viewSecrets')?.getAttribute('missing_key_text');
        if (!settings || controls.some(control => !control) || !keyInput || !missingKey ||
            ![...api.options].some(option => option.value === 'openai') ||
            ![...source.options].some(option => option.value === 'custom')) {
            return { tone: 'warn', text: '此 ST 版本无法自动配置。请在 API 连接面板手动填写。' };
        }
        const hasSetting = value => typeof value === 'string' ? value.trim() !== '' : value != null;
        const existingUrl = typeof settings.custom_url === 'string' ? settings.custom_url.trim() : '';
        const isExistingAis = [DEFAULT_PORT, readKnownPort(VERIFIED_PORT_KEY), readKnownPort(CONFIGURED_PORT_KEY)]
            .some(known => currentApiURL(known) === existingUrl);
        if ((hasSetting(settings.custom_url) && existingUrl !== apiURL && !isExistingAis) ||
            ['custom_include_headers', 'custom_include_body', 'custom_exclude_body'].some(key => hasSetting(settings[key]))) {
            return { tone: 'warn', text: '当前 Custom 配置已有其他端点或自定义参数。请先保存原配置，再在 API 连接面板手动设置 AIS。' };
        }
        const switching = api.value !== 'openai' || source.value !== 'custom';
        if (keyInput.value || (switching || (url.value.trim() !== apiURL && !isExistingAis)) && keyInput.placeholder !== missingKey) {
            return { tone: 'warn', text: '当前 Custom 栏位已有密钥或正在编辑。请在 API 连接面板核对端点及配对密钥后手动连接。' };
        }

        // Stage the loopback URL before changing sources. ST may connect as soon as a source changes.
        url.value = apiURL;
        url.dispatchEvent(new Event('input', { bubbles: true }));
        if (source.value !== 'custom') {
            source.value = 'custom';
            source.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (api.value !== 'openai') {
            api.value = 'openai';
            api.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (!modelInput.value?.trim()) {
            modelInput.value = fallbackModel;
            modelInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        stream.checked = true;
        stream.dispatchEvent(new Event('change', { bubbles: true }));
        if (settings.custom_url !== apiURL || settings.chat_completion_source !== 'custom' ||
            !settings.stream_openai || globalThis.SillyTavern.getContext().mainApi !== 'openai') {
            return { tone: 'warn', text: 'ST 未确认全部设置。请在 API 连接面板核对。' };
        }
        rememberPort(CONFIGURED_PORT_KEY, port);
        return { tone: 'ok', text: '已填写本地连接（' + apiURL + '）。请在 API 连接面板粘贴伴侣配对密钥，点击连接后选择真实模型。' };
    }

    async function probeServerPlugin(timeoutMs = PLUGIN_PROBE_TIMEOUT_MS) {
        const controller = new AbortController();
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeoutMs);
        try {
            const response = await fetch(PLUGIN_META_PATH, {
                method: 'GET',
                headers: getStRequestHeaders({ Accept: 'application/json', 'Content-Type': null }),
                credentials: 'same-origin',
                cache: 'no-store',
                signal: controller.signal,
            });
            if (response.status === 403) {
                return { kind: 'forbidden', status: 403 };
            }
            if (!response.ok) {
                return { kind: 'unavailable', status: response.status };
            }
            const data = await response.json().catch(() => null);
            if (data && typeof data === 'object' && data.service === 'ais-companion-plugin') {
                return { kind: 'managed', meta: data };
            }
            return { kind: 'unavailable', status: response.status };
        } catch {
            return { kind: 'unavailable', timedOut };
        } finally {
            clearTimeout(timer);
        }
    }

    async function callPluginRpc(action, params = {}, timeoutMs = PLUGIN_RPC_TIMEOUT_MS) {
        const controller = new AbortController();
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeoutMs);
        try {
            const response = await fetch(PLUGIN_RPC_PATH, {
                method: 'POST',
                headers: getStRequestHeaders({
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                }),
                credentials: 'same-origin',
                cache: 'no-store',
                body: JSON.stringify({ action, params }),
                signal: controller.signal,
            });
            if (response.status === 403) {
                return {
                    ok: false,
                    status: 403,
                    error_code: 'forbidden',
                    error: '当前账号无权执行此操作或 CSRF 令牌已过期（HTTP 403），请刷新页面后重试。',
                };
            }
            const data = await response.json().catch(() => null);
            if (data && typeof data === 'object' && 'ok' in data) {
                return { ...data, status: response.status };
            }
            return {
                ok: false,
                status: response.status,
                error_code: 'http_error',
                error: '服务端插件返回异常响应（HTTP ' + response.status + '）。',
            };
        } catch {
            return {
                ok: false,
                error_code: timedOut ? 'timeout' : 'network_error',
                error: timedOut
                    ? '请求服务端插件超时，请稍后重试。'
                    : '无法连接到 SillyTavern 服务端插件。',
            };
        } finally {
            clearTimeout(timer);
        }
    }

    function formatManagedModeTag(meta) {
        const platform = (typeof meta?.platform_id === 'string' && meta.platform_id.trim())
            || (typeof meta?.os_label === 'string' && meta.os_label.trim())
            || '本机';
        return meta?.is_termux && !platform.toLowerCase().includes('termux')
            ? `插件模式 · ${platform} (Termux)`
            : `插件模式 · ${platform}`;
    }

    function isManagedServiceActive(meta) {
        if (!meta || meta.sleeping) return false;
        const state = meta.service_state;
        return state === 'running' ||
            state === 'starting' ||
            state === 'network_recovering' ||
            state === 'runtime_recovering' ||
            state === 'reauth_required';
    }

    function describeManagedMeta(meta, pluginPort) {
        const state = typeof meta?.service_state === 'string' ? meta.service_state : 'not_started';
        const accountState = typeof meta?.account_state === 'string' ? meta.account_state : 'empty';
        const onlineModels = typeof meta?.online_models === 'number' && Number.isFinite(meta.online_models)
            ? meta.online_models
            : 0;
        const sleeping = Boolean(meta?.sleeping) || state === 'sleeping';
        const engineInstalled = Boolean(meta?.engine_installed);
        const gatewayListening = meta?.gateway_listening !== false;

        if (!engineInstalled) {
            return {
                text: '插件已就绪，首次使用请点「打开管理界面」一键安装运行组件。',
                tone: 'warn',
                badge: '待安装',
            };
        }
        if (sleeping) {
            return {
                text: '后台服务已省电休眠，下次发消息时会自动唤醒（也可手动点「启动服务」）。',
                tone: 'brand',
                badge: '休眠中',
            };
        }
        if (state === 'reauth_required' || accountState === 'expired') {
            return {
                text: 'Google 账号登录已过期，请点「打开管理界面」重新导入 Cookie。',
                tone: 'error',
                badge: '需重登',
            };
        }
        if (state === 'failed' || state === 'fatal_error') {
            return {
                text: '服务启动失败或异常，请点「打开管理界面」查看原因。',
                tone: 'error',
                badge: '故障',
            };
        }
        if (state === 'starting') {
            return {
                text: '服务正在启动…',
                tone: 'warn',
                badge: '启动中',
            };
        }
        if (state === 'stopping') {
            return {
                text: '服务正在停止…',
                tone: 'warn',
                badge: '停止中',
            };
        }
        if (state === 'network_recovering' || state === 'runtime_recovering') {
            return {
                text: state === 'network_recovering' ? '网络变化，正在自动重连…' : '服务正在自动恢复…',
                tone: 'warn',
                badge: '恢复中',
            };
        }
        if (state === 'stopped' || state === 'not_started') {
            return {
                text: gatewayListening
                    ? '服务已停止。点击「启动服务」即可启动，或在聊天时自动唤醒。'
                    : '服务已停止，且本地端口 ' + pluginPort + ' 被占用。请打开管理界面更换端口。',
                tone: gatewayListening ? 'idle' : 'warn',
                badge: '已停止',
            };
        }
        if (!gatewayListening) {
            return {
                text: '本地端口 ' + pluginPort + ' 被占用，请点「打开管理界面」更换端口。',
                tone: 'warn',
                badge: '端口异常',
            };
        }
        if (onlineModels > 0) {
            return {
                text: `服务运行中（共 ${onlineModels} 个可用模型）。`,
                tone: 'ok',
                badge: `运行中 / ${onlineModels} 模型`,
            };
        }
        if (accountState === 'online_ready') {
            return {
                text: '服务运行中（当前没有勾选显示的模型，请在管理界面开启）。',
                tone: 'warn',
                badge: '运行中 / 0 模型',
            };
        }
        if (accountState === 'verifying') {
            return {
                text: '服务运行中，正在检查 Google 账号…',
                tone: 'warn',
                badge: '检查中',
            };
        }
        if (accountState === 'restricted') {
            return {
                text: '服务运行中，当前 Google 账号被 AI Studio 限制访问。',
                tone: 'error',
                badge: '受限',
            };
        }
        if (accountState === 'rate_limited') {
            return {
                text: '服务运行中，当前账号请求过于频繁，请稍后再试。',
                tone: 'warn',
                badge: '限流',
            };
        }
        if (accountState === 'network_error') {
            return {
                text: '服务运行中，网络异常，请在管理界面检查代理设置。',
                tone: 'warn',
                badge: '网络异常',
            };
        }
        if (accountState === 'runtime_error') {
            return {
                text: '后台服务运行异常，请点「打开管理界面」查看原因。',
                tone: 'error',
                badge: '故障',
            };
        }
        if (accountState === 'mock_ready') {
            return {
                text: '服务运行中（离线测试模式已就绪）。',
                tone: 'ok',
                badge: '运行中',
            };
        }
        return {
            text: '服务运行中，还没有添加 Google 账号，请点「打开管理界面」导入。',
            tone: 'brand',
            badge: '运行中',
        };
    }

    function mount() {
        const settings = document.getElementById('extensions_settings2');
        if (!settings || document.getElementById('ais-companion-settings')) return;

        const panel = make('details', '', settings);
        panel.id = 'ais-companion-settings';

        const summary = make('summary', '', panel);
        const sumLeft = make('span', '', summary, 'ais-mb-sum-left');
        sumLeft.append(createBrandMarkSvg());
        make('span', 'AIS 本地伴侣', sumLeft);

        const sumRight = make('span', '', summary, 'ais-mb-sum-right');
        const pill = make('span', '', sumRight, 'ais-mb-pill');
        pill.dataset.tone = 'idle';
        make('span', '', pill, 'ais-mb-dot');
        const pillLabel = make('span', isLoopback ? '待检测' : '检测中', pill);
        sumRight.append(createChevronSvg());

        const body = make('div', '', panel, 'ais-mb-body');

        const themeBar = make('div', '', panel, 'ais-mb-theme-bar');
        make('span', '外观主题', themeBar, 'ais-mb-theme-caption');
        const themeSeg = make('div', '', themeBar, 'ais-mb-theme-seg');
        themeSeg.setAttribute('role', 'group');
        themeSeg.setAttribute('aria-label', '外观主题切换');

        const themeDefs = [
            { value: 'light', label: '浅色', title: '浅色模式' },
            { value: 'dark', label: '深色', title: '深色模式' },
            { value: 'system', label: '自动', title: '跟随当前酒馆深浅主题' },
        ];
        const themeButtons = new Map();

        function applyPanelTheme(pref, persist = false) {
            const normalized = pref === 'light' || pref === 'dark' ? pref : 'system';
            if (persist) saveThemePreference(normalized);
            const resolved = normalized === 'system' ? detectHostTheme(panel) : normalized;
            panel.dataset.theme = normalized;
            panel.dataset.resolvedTheme = resolved;
            for (const [val, btn] of themeButtons.entries()) {
                btn.setAttribute('aria-pressed', val === normalized ? 'true' : 'false');
            }
        }

        for (const def of themeDefs) {
            const btn = make('button', '', themeSeg, 'ais-mb-theme-btn');
            btn.type = 'button';
            btn.setAttribute('title', def.title);
            btn.setAttribute('aria-pressed', 'false');
            btn.append(createThemeIconSvg(def.value));
            make('span', def.label, btn);
            btn.addEventListener('click', () => applyPanelTheme(def.value, true));
            themeButtons.set(def.value, btn);
        }

        applyPanelTheme(readThemePreference(), false);

        if (typeof globalThis.addEventListener === 'function') {
            globalThis.addEventListener('storage', (ev) => {
                if (ev?.key !== THEME_STORAGE_KEY) return;
                applyPanelTheme(ev.newValue || 'system', false);
            });
        }
        try {
            const mq = globalThis.matchMedia?.('(prefers-color-scheme: light)');
            mq?.addEventListener?.('change', () => {
                if (panel.dataset.theme === 'system') applyPanelTheme('system', false);
            });
        } catch { /* ignore matchMedia errors */ }
        try {
            if (typeof globalThis.MutationObserver === 'function' && document.body) {
                const observer = new globalThis.MutationObserver(() => {
                    if (panel.dataset.theme === 'system') applyPanelTheme('system', false);
                });
                observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
                if (document.documentElement) {
                    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
                }
            }
        } catch { /* ignore observer errors */ }

        let cleanupCurrentMode = null;

        function resetBody() {
            if (typeof cleanupCurrentMode === 'function') {
                try { cleanupCurrentMode(); } catch { /* ignore cleanup errors */ }
            }
            cleanupCurrentMode = null;
            body.replaceChildren();
        }

        function createStatusUpdater(stateEl) {
            return function setStatus(text, tone, shortBadge, flash = false) {
                stateEl.textContent = text;
                stateEl.dataset.tone = tone;
                pill.dataset.tone = tone;
                if (shortBadge) pillLabel.textContent = shortBadge;
                if (flash) {
                    stateEl.classList.remove('ais-mb-gleam');
                    void stateEl.offsetWidth;
                    stateEl.classList.add('ais-mb-gleam');
                }
            };
        }

        function bindCopyEndpoint(button, getPort, setStatus, isDisposed) {
            button.addEventListener('click', async () => {
                const copied = await copyTextToClipboard(currentApiURL(getPort()));
                if (isDisposed && isDisposed()) return;
                if (copied) {
                    setStatus('接口地址已复制', 'ok', undefined, true);
                } else {
                    setStatus('请手动复制上面显示的接口地址', 'warn');
                }
            });
        }

        function renderProbing() {
            resetBody();
            panel.dataset.mode = 'probing';
            pill.dataset.tone = 'idle';
            pillLabel.textContent = '检测中';
            const probing = make('p', '正在检测服务端插件…', body, 'ais-mb-status');
            probing.setAttribute('role', 'status');
            probing.dataset.tone = 'idle';
        }

        function renderForbidden() {
            resetBody();
            panel.dataset.mode = 'forbidden';
            pill.dataset.tone = 'warn';
            pillLabel.textContent = '仅管理员';
            const notice = make('p', '当前账号无权访问 AIS 服务端插件（仅 SillyTavern 管理员可用）。', body, 'ais-mb-status');
            notice.setAttribute('role', 'status');
            notice.dataset.tone = 'warn';
        }

        function renderStandalone() {
            resetBody();
            panel.dataset.mode = 'standalone';

            if (!isLoopback) {
                pill.dataset.tone = 'idle';
                pillLabel.textContent = '仅本机';
                const notice = make('p', '本扩展需要在本机环回地址打开 SillyTavern。远程酒馆无法使用设备上的本地端点。', body, 'ais-mb-status');
                notice.setAttribute('role', 'status');
                notice.dataset.tone = 'warn';
                return;
            }

            let port = readSavedPort();
            pill.dataset.tone = 'idle';
            pillLabel.textContent = '待检测';

            const state = make('p', '尚未检测服务', body, 'ais-mb-status');
            state.setAttribute('role', 'status');
            state.dataset.tone = 'idle';
            const setStatus = createStatusUpdater(state);

            const endpointBox = make('div', '', body, 'ais-mb-endpoint-box');
            const codeEl = make('code', currentApiURL(port), endpointBox, 'ais-mb-code');

            const portRow = make('div', '', endpointBox, 'ais-mb-port-row');
            const portLabel = make('label', '本地端口', portRow);
            portLabel.htmlFor = 'ais_companion_port_input';
            const portInput = make('input', '', portRow);
            portInput.id = 'ais_companion_port_input';
            portInput.type = 'number';
            portInput.min = '1024';
            portInput.max = '65535';
            portInput.value = String(port);
            const applyPort = make('button', '应用端口', portRow, 'ais-mb-btn--compact');
            applyPort.type = 'button';

            let standaloneDisposed = false;
            let checkGeneration = 0;
            let activeCheck;

            cleanupCurrentMode = () => {
                standaloneDisposed = true;
                checkGeneration++;
                activeCheck?.abort();
                activeCheck = undefined;
            };

            applyPort.addEventListener('click', () => {
                const parsed = parseValidPort(portInput.value);
                if (parsed === null) {
                    setStatus('端口无效：请填写 1024 到 65535 之间的整数。', 'error', '端口无效');
                    return;
                }
                checkGeneration++;
                activeCheck?.abort();
                check.disabled = false;
                port = parsed;
                savePort(port);
                codeEl.textContent = currentApiURL(port);
                setStatus('已切换目标端点为 ' + currentApiURL(port) + '，请点击「检测服务」或「配置本地连接」。', 'brand', '已切端口', true);
            });

            const actions = make('div', '', body, 'ais-mb-actions');
            const check = make('button', '刷新状态', actions, 'ais-mb-btn--primary');
            check.type = 'button';
            const configure = make('button', '一键填入连接', actions);
            configure.type = 'button';
            const copy = make('button', '复制地址', actions);
            copy.type = 'button';
            const open = make('a', '打开伴侣程序', actions, 'ais-mb-btn');
            open.href = 'ais-companion://open';

            configure.addEventListener('click', () => {
                const res = applyLocalConnection(port);
                setStatus(res.text, res.tone, res.tone === 'ok' ? '已配置' : undefined, true);
            });

            bindCopyEndpoint(copy, () => port, setStatus, () => standaloneDisposed);

            make(
                'p',
                '先点「一键填入连接」，再去酒馆 API 连接栏粘贴伴侣里的密钥并刷新模型。若在伴侣中修改过端口，请先在此应用新端口。',
                body,
                'ais-mb-hint'
            );

            async function detect() {
                const generation = ++checkGeneration;
                const targetPort = port;
                activeCheck?.abort();
                const request = new AbortController();
                activeCheck = request;
                let timedOut = false;
                const timeout = setTimeout(() => {
                    timedOut = true;
                    request.abort();
                }, HEALTH_TIMEOUT_MS);
                check.disabled = true;
                try {
                    const result = await fetch(currentEndpoint(targetPort) + '/health', {
                        credentials: 'omit', cache: 'no-store', redirect: 'error',
                        signal: request.signal,
                    });
                    if (generation !== checkGeneration) return;
                    if (!result.ok) {
                        setStatus('本地健康检查失败（HTTP ' + result.status + '）。', 'error', '异常');
                        return;
                    }
                    const health = await result.json().catch(error => {
                        if (request.signal.aborted) throw error;
                        return null;
                    });
                    if (generation !== checkGeneration) return;
                    if (!health || typeof health !== 'object' || health.service !== 'ais-companion' || health.protocol !== 1 ||
                        (health.mode !== 'online' && health.mode !== 'offline-fixture')) {
                        setStatus('发现其他服务或版本不匹配', 'error', '不匹配');
                        return;
                    }
                    rememberPort(VERIFIED_PORT_KEY, targetPort);
                    const engine = new Map([
                        ['mag-client-spidermonkey-fixture', 'Mag Client + SpiderMonkey'],
                        ['mag-receive-fixture', '接收侧夹具'],
                    ]).get(health.engine) || '本地伴侣';
                    const queueSuffix = typeof health.queue_waiting === 'number' && health.queue_waiting > 0
                        ? ` · 排队 ${health.queue_waiting}/${health.queue_capacity ?? 4}`
                        : '';
                    const lifecycleMessages = {
                        not_started: ['伴侣尚未启动。', 'idle', '未启动'],
                        starting: ['伴侣正在启动…', 'warn', '启动中'],
                        network_recovering: ['伴侣网络恢复中…', 'warn', '恢复中'],
                        runtime_recovering: ['伴侣核心恢复中…', 'warn', '恢复中'],
                        reauth_required: ['伴侣账户需要重新认证，请回伴侣重新导入。', 'error', '需重登'],
                        stopping: ['伴侣正在停止…', 'warn', '停止中'],
                        stopped: ['伴侣已停止。', 'idle', '已停止'],
                        failed: ['伴侣启动失败，请回伴侣检查诊断。', 'error', '故障'],
                        fatal_error: ['伴侣核心发生严重错误，请回伴侣检查诊断。', 'error', '故障'],
                    };
                    if (Object.prototype.hasOwnProperty.call(lifecycleMessages, health.service_state)) {
                        const [msg, tone, badge] = lifecycleMessages[health.service_state];
                        setStatus(msg, tone, badge, true);
                    } else if (health.mode === 'online' && health.online_models > 0) {
                        setStatus(`伴侣已在线就绪（${engine}，共 ${health.online_models} 个真实模型${queueSuffix}）`, 'ok', `${health.online_models} 模型`, true);
                    } else if (health.account_state === 'online_ready') {
                        setStatus(`伴侣已在线就绪（${engine}，当前可见模型数为 0，请在伴侣检查模型显示设置${queueSuffix}）`, 'warn', '0 可见', true);
                    } else if (health.account_state === 'verifying') {
                        setStatus(`伴侣已运行（${engine}），正在验证本机 Google 账户…`, 'warn', '验证中');
                    } else if (health.account_state === 'expired') {
                        setStatus(`伴侣已运行（${engine}），本机账户登录已失效，请回伴侣重新导入。`, 'error', '已失效');
                    } else if (health.account_state === 'restricted') {
                        setStatus(`伴侣已运行（${engine}），本机账户被 AI Studio 限制访问。`, 'error', '受限');
                    } else if (health.account_state === 'rate_limited') {
                        setStatus(`伴侣已运行（${engine}），当前账户触发上游临时限流（429），请稍后重试。`, 'warn', '限流');
                    } else if (health.account_state === 'network_error') {
                        setStatus(`伴侣已运行（${engine}），在线验证网络异常，请在伴侣重试。`, 'warn', '网络异常');
                    } else if (health.account_state === 'runtime_error') {
                        setStatus(`伴侣已运行（${engine}），核心运行时异常，请回伴侣检查诊断。`, 'error', '运行异常');
                    } else {
                        setStatus(`伴侣已运行（${engine}，尚未连接在线账户${queueSuffix}）`, 'brand', '离线就绪', true);
                    }
                } catch {
                    if (generation !== checkGeneration) return;
                    setStatus(
                        timedOut
                            ? '连接超时。请确认伴侣服务已启动，并检查本地端口与浏览器本地网络权限。'
                            : '伴侣不可达（端口 ' + targetPort + '）。请检查服务、监听端口和浏览器本地网络权限。',
                        'idle',
                        '不可达'
                    );
                } finally {
                    clearTimeout(timeout);
                    if (generation === checkGeneration) {
                        activeCheck = undefined;
                        check.disabled = false;
                    }
                }
            }
            check.addEventListener('click', detect);
        }

        function renderManaged(initialMeta) {
            resetBody();
            panel.dataset.mode = 'server-plugin';

            let latestMeta = initialMeta;
            let pluginPort = parseValidPort(initialMeta?.listen_port) ?? DEFAULT_PORT;
            rememberPort(VERIFIED_PORT_KEY, pluginPort);
            let disposed = false;
            let busy = false;
            let copyBusy = false;

            cleanupCurrentMode = () => {
                disposed = true;
            };

            const state = make('p', '', body, 'ais-mb-status');
            state.setAttribute('role', 'status');
            state.dataset.tone = 'idle';
            const setStatus = createStatusUpdater(state);

            const endpointBox = make('div', '', body, 'ais-mb-endpoint-box');
            const modeStrip = make('div', '', endpointBox, 'ais-mb-mode-strip');
            const modeTag = make('span', formatManagedModeTag(latestMeta), modeStrip, 'ais-mb-mode-tag');
            const codeEl = make('code', currentApiURL(pluginPort), endpointBox, 'ais-mb-code');

            const actions = make('div', '', body, 'ais-mb-actions');
            const openConsole = make('a', '打开管理界面', actions, 'ais-mb-btn ais-mb-btn--primary');
            openConsole.href = resolvePluginUiPath(latestMeta);
            openConsole.target = '_blank';
            openConsole.rel = 'noopener noreferrer';

            const toggleService = make('button', '启动服务', actions);
            toggleService.type = 'button';

            const check = make('button', '刷新状态', actions);
            check.type = 'button';

            const configure = make('button', '一键填入连接', actions);
            configure.type = 'button';

            const copyKey = make('button', '复制密钥', actions);
            copyKey.type = 'button';

            const copyEndpoint = make('button', '复制地址', actions);
            copyEndpoint.type = 'button';

            make(
                'p',
                '已接入服务端插件，手机和局域网设备也能直接使用。先点「一键填入连接」，再「复制密钥」去酒馆 API 连接栏粘贴即可。',
                body,
                'ais-mb-hint'
            );

            function syncToggleButton() {
                if (latestMeta?.service_state === 'stopping') {
                    toggleService.textContent = '停止中…';
                    toggleService.disabled = true;
                    return;
                }
                toggleService.textContent = isManagedServiceActive(latestMeta) ? '停止服务' : '启动服务';
                toggleService.disabled = busy;
            }

            function applyMetaSnapshot(meta, { updateStatus = true, flash = false } = {}) {
                latestMeta = meta;
                const nextPort = parseValidPort(meta?.listen_port);
                if (nextPort !== null) {
                    pluginPort = nextPort;
                    rememberPort(VERIFIED_PORT_KEY, pluginPort);
                }
                modeTag.textContent = formatManagedModeTag(meta);
                codeEl.textContent = currentApiURL(pluginPort);
                openConsole.href = resolvePluginUiPath(meta);
                syncToggleButton();
                if (updateStatus) {
                    const desc = describeManagedMeta(meta, pluginPort);
                    setStatus(desc.text, desc.tone, desc.badge, flash);
                }
            }

            async function refreshMeta({ updateStatus = true, flash = false } = {}) {
                const probe = await probeServerPlugin();
                if (disposed) return false;
                if (probe.kind === 'managed') {
                    applyMetaSnapshot(probe.meta, { updateStatus, flash });
                    return true;
                }
                if (probe.kind === 'forbidden') {
                    renderForbidden();
                    return false;
                }
                if (updateStatus) {
                    setStatus('无法获取服务端插件状态，请确认 SillyTavern 服务运行正常。', 'error', '异常', flash);
                }
                return false;
            }

            check.addEventListener('click', async () => {
                if (busy) return;
                busy = true;
                check.disabled = true;
                toggleService.disabled = true;
                try {
                    await refreshMeta({ updateStatus: true, flash: true });
                } finally {
                    if (!disposed) {
                        busy = false;
                        check.disabled = false;
                        syncToggleButton();
                    }
                }
            });

            toggleService.addEventListener('click', async () => {
                if (busy) return;
                const stopping = isManagedServiceActive(latestMeta);
                busy = true;
                check.disabled = true;
                toggleService.disabled = true;
                setStatus(
                    stopping ? '正在停止服务端核心…' : '正在启动服务端核心…',
                    'warn',
                    stopping ? '停止中' : '启动中'
                );
                try {
                    const rpcRes = await callPluginRpc(stopping ? 'service.stop' : 'service.start', {});
                    if (disposed) return;
                    if (rpcRes.ok) {
                        await refreshMeta({ updateStatus: true, flash: true });
                    } else {
                        if (rpcRes.status === 403 || rpcRes.error_code === 'forbidden') {
                            setStatus('当前账号无权执行此操作或 CSRF 令牌已过期（HTTP 403），请刷新页面后重试。', 'error', '无权限', true);
                        } else if (rpcRes.error_code === 'engine_not_installed') {
                            setStatus('尚未安装运行组件。请点击「打开管理界面」一键下载安装后再启动服务。', 'warn', '待安装', true);
                        } else {
                            setStatus(
                                rpcRes.error || (stopping ? '停止服务失败。' : '启动服务失败，请打开管理界面查看诊断。'),
                                'error',
                                '异常',
                                true
                            );
                        }
                        await refreshMeta({ updateStatus: false, flash: false });
                    }
                } finally {
                    if (!disposed) {
                        busy = false;
                        check.disabled = false;
                        syncToggleButton();
                    }
                }
            });

            configure.addEventListener('click', () => {
                const res = applyLocalConnection(pluginPort);
                setStatus(res.text, res.tone, res.tone === 'ok' ? '已配置' : undefined, true);
            });

            copyKey.addEventListener('click', async () => {
                if (copyBusy) return;
                copyBusy = true;
                copyKey.disabled = true;
                try {
                    const rpcRes = await callPluginRpc('pairing.get', {}, 5000);
                    if (disposed) return;
                    if (!rpcRes.ok || typeof rpcRes.result?.key !== 'string' || !rpcRes.result.key) {
                        setStatus(rpcRes.error || '获取配对密钥失败，请刷新页面后重试。', 'error', undefined, true);
                        return;
                    }
                    const copied = await copyTextToClipboard(rpcRes.result.key);
                    if (disposed) return;
                    if (copied) {
                        setStatus('连接密钥已复制到剪贴板，请前往酒馆 API 连接栏粘贴。', 'ok', undefined, true);
                    } else {
                        setStatus('浏览器限制了剪贴板写入，请点「打开管理界面」在页面中手动复制密钥。', 'warn', undefined, true);
                    }
                } finally {
                    if (!disposed) {
                        copyBusy = false;
                        copyKey.disabled = false;
                    }
                }
            });

            bindCopyEndpoint(copyEndpoint, () => pluginPort, setStatus, () => disposed);

            applyMetaSnapshot(initialMeta, { updateStatus: true, flash: false });
        }

        // Non-blocking initial mount: keep standalone ready immediately on loopback, probe plugin asynchronously.
        if (isLoopback) {
            renderStandalone();
        } else {
            renderProbing();
        }

        probeServerPlugin().then(result => {
            if (result.kind === 'managed') {
                renderManaged(result.meta);
            } else if (result.kind === 'forbidden') {
                renderForbidden();
            } else if (!isLoopback) {
                renderStandalone();
            }
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})();
