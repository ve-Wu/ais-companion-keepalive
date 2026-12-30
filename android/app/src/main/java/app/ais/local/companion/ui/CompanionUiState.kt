package app.ais.local.companion.ui

import app.ais.local.companion.ConfigVault
import app.ais.local.companion.ManagedAccountVault
import app.ais.local.companion.ui.components.StatusTone
import org.json.JSONArray
import org.json.JSONObject

enum class MobileTab(val index: String, val label: String) {
    Overview("01", "首页"),
    Accounts("02", "账号"),
    Models("03", "模型"),
    Network("04", "设置"),
    Diagnostics("05", "诊断"),
}

data class CompanionUiSnapshot(
    val versionName: String = "",
    val runtimeLabel: String = "",
    val serviceState: String = "stopped",
    val serviceMessage: String = "服务已停止",
    val listenPort: Int = 41891,
    val baseUrl: String = "http://127.0.0.1:41891/v1",
    val uptimeMs: Long = 0L,
    val queueRunning: Int = 0,
    val queueQueued: Int = 0,
    val queueMaxSize: Int = 4,
    val queueTimeoutSec: Int = 60,
    val currentModel: String = "",
    val accounts: List<ManagedAccountVault.AccountRecord> = emptyList(),
    val activeAccountState: String = "empty",
    val activeAccountModels: Int = 0,
    val activeDeviceBound: Boolean = false,
    val indexUnreadable: Boolean = false,
    val offlineState: String = "signed_out",
    val offlineExpiresAtMs: Long = 0L,
    val proxy: ConfigVault.ProxySettings = ConfigVault.ProxySettings(),
    val models: List<ModelItem> = emptyList(),
    val history: List<HistoryItem> = emptyList(),
    val health: JSONObject? = null,
    val diagnostics: JSONObject? = null,
    val updateStatus: JSONObject? = null,
    val envTimezone: String = "",
    val envLocale: String = "",
    val envSource: String = "",
    val gleamKey: Int = 0,
    val clipboardCountdownSec: Int = 0,
) {
    val isRunningLike: Boolean
        get() = serviceState == "running" ||
            serviceState == "network_recovering" ||
            serviceState == "runtime_recovering" ||
            serviceState == "reauth_required"

    val isBusyTransition: Boolean
        get() = serviceState == "starting" || serviceState == "stopping"
}

data class ModelItem(
    val id: String,
    val displayName: String,
    val accountId: String,
    val status: String,
    val hidden: Boolean,
    val cooldownUntilMs: Long,
    val lastError: String,
    val tools: Boolean,
    val thinking: Boolean,
    val vision: Boolean,
    val jsonMode: Boolean,
)

data class HistoryItem(
    val requestId: String,
    val timestampMs: Long,
    val modelId: String,
    val status: String,
    val finishReason: String,
    val errorCode: String,
    val firstByteMs: Long,
    val totalMs: Long,
    val promptTokens: Long,
    val completionTokens: Long,
    val retried: Boolean,
    val attempts: Int,
    val recoveryOutcome: String,
    val rawErrorCategory: String,
)

fun parseModelItems(arr: JSONArray?): List<ModelItem> {
    if (arr == null) return emptyList()
    val out = ArrayList<ModelItem>(arr.length())
    for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        val caps = o.optJSONObject("capabilities")
        out.add(
            ModelItem(
                id = o.optString("id"),
                displayName = o.optString("display_name", o.optString("id")),
                accountId = o.optString("account_id"),
                status = o.optString("status", "unverified"),
                hidden = o.optBoolean("hidden", false),
                cooldownUntilMs = o.optLong("cooldown_until_ms", 0L),
                lastError = o.optString("last_error"),
                tools = caps?.optBoolean("tools", false) ?: false,
                thinking = caps?.optBoolean("thinking", false) ?: false,
                vision = caps?.optBoolean("vision", false) ?: false,
                jsonMode = (caps?.optBoolean("structured_output", false) ?: false) ||
                    (caps?.optBoolean("json_mode", false) ?: false),
            )
        )
    }
    return out
}

fun parseHistoryItems(arr: JSONArray?): List<HistoryItem> {
    if (arr == null) return emptyList()
    val out = ArrayList<HistoryItem>(arr.length())
    for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        out.add(
            HistoryItem(
                requestId = o.optString("request_id"),
                timestampMs = o.optLong("timestamp_ms", 0L),
                modelId = o.optString("model_id"),
                status = o.optString("status"),
                finishReason = o.optString("finish_reason"),
                errorCode = o.optString("error_code"),
                firstByteMs = o.optLong("first_byte_ms", 0L),
                totalMs = o.optLong("total_ms", 0L),
                promptTokens = o.optLong("prompt_tokens", 0L),
                completionTokens = o.optLong("completion_tokens", 0L),
                retried = o.optBoolean("retried", false),
                attempts = o.optInt("attempts", 1),
                recoveryOutcome = o.optString("recovery_outcome"),
                rawErrorCategory = o.optString("raw_error_category"),
            )
        )
    }
    return out
}

fun serviceStateUi(state: String): Pair<String, StatusTone> = when (state) {
    "running" -> "运行中" to StatusTone.OK
    "starting" -> "启动中" to StatusTone.WARN
    "network_recovering" -> "重连中" to StatusTone.WARN
    "runtime_recovering" -> "恢复中" to StatusTone.WARN
    "stopping" -> "停止中" to StatusTone.WARN
    "reauth_required" -> "需重新登录" to StatusTone.ERROR
    "fatal_error", "failed" -> "启动失败" to StatusTone.ERROR
    "stopped" -> "已停止" to StatusTone.IDLE
    else -> "未启动" to StatusTone.IDLE
}

fun accountStateUi(state: String): Pair<String, StatusTone> = when (state) {
    "online_ready" -> "正常" to StatusTone.OK
    "mock_ready" -> "测试模式" to StatusTone.BRAND
    "verifying" -> "检查中" to StatusTone.WARN
    "saved", "stored_offline", "unverified" -> "已保存" to StatusTone.IDLE
    "expired" -> "登录过期" to StatusTone.ERROR
    "restricted" -> "账号受限" to StatusTone.ERROR
    "rate_limited" -> "请求频繁" to StatusTone.WARN
    "network_error" -> "网络异常" to StatusTone.WARN
    "runtime_error", "index_unreadable", "clear_failed", "unsynced" -> "状态异常" to StatusTone.ERROR
    else -> "未添加" to StatusTone.IDLE
}

fun healthStateUi(value: String): Pair<String, StatusTone> = when (value.lowercase()) {
    "ok", "healthy", "ready" -> "正常" to StatusTone.OK
    "online_ready" -> "已登录" to StatusTone.OK
    "assumed_ready" -> "待确认" to StatusTone.BRAND
    "verifying", "saved", "degraded", "rate_limited", "network_recovering", "runtime_recovering" -> "恢复中" to StatusTone.WARN
    "stopped", "not_started", "empty", "idle", "" -> "未开启" to StatusTone.IDLE
    else -> "异常" to StatusTone.ERROR
}

fun envSourceCn(src: String): String = when (src) {
    "egress" -> "自动识别"
    "host" -> "本机同步"
    "os" -> "跟随系统"
    "fallback" -> "默认地区"
    else -> src
}

fun proxyModeCn(mode: String): String = when (mode.lowercase()) {
    "system", "" -> "跟随系统"
    "direct" -> "直连网络"
    "http" -> "HTTP 代理"
    "socks5" -> "SOCKS5 代理"
    else -> mode
}
