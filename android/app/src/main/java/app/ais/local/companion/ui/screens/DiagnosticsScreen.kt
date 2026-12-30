package app.ais.local.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.ais.local.companion.ui.*
import app.ais.local.companion.ui.components.*
import app.ais.local.companion.ui.theme.MineralMetrics
import app.ais.local.companion.ui.theme.MineralTheme
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun DiagnosticsScreen(
    ui: CompanionUiSnapshot,
    onRefreshDiagnostics: (probeNetwork: Boolean) -> Unit,
    onExportDiagnostics: () -> Unit,
    onClearHistory: () -> Unit,
    onExplainError: (code: String, (JSONObject?) -> Unit) -> Unit,
    onCheckUpdates: (channel: String) -> Unit,
    onDownloadUpdate: (url: String, assetName: String, sha256: String) -> Unit,
    onCancelUpdate: () -> Unit,
    onInstallDownloadedApk: (path: String, sha256: String) -> Unit,
) {
    val c = MineralTheme.colors
    var probeNetwork by remember { mutableStateOf(false) }
    var updateChannel by remember(ui.updateStatus) {
        mutableStateOf(ui.updateStatus?.optString("channel", "stable")?.ifBlank { "stable" } ?: "stable")
    }
    var explainedError by remember { mutableStateOf<JSONObject?>(null) }

    val diag = ui.diagnostics
    val health = ui.health ?: diag?.optJSONObject("health")
    val layers = listOf(
        Triple("本地接口", "接收酒馆请求的端口", health?.optString("local_listener") ?: if (ui.isRunningLike) "ok" else "stopped"),
        Triple("核心服务", "本地主程序运行状态", health?.optString("go_core") ?: if (ui.isRunningLike) "ok" else "stopped"),
        Triple("内部通信", "界面与后台的连接", health?.optString("control_channel") ?: if (ui.isRunningLike) "ok" else "stopped"),
        Triple("外部网络", "连接 Google 的网络", health?.optString("upstream_network") ?: "idle"),
        Triple("账号登录", "当前 Google 账号状态", health?.optString("active_account_auth") ?: ui.activeAccountState),
        Triple("对话引擎", "模型对话与回复状态", health?.optString("generation_runtime") ?: "idle"),
    )

    val timeFmt = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }
    val cardShape = RoundedCornerShape(MineralMetrics.RadiusMd)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = MineralMetrics.OuterPadding)
            .padding(bottom = 28.dp),
    ) {
        MonolithEditorialHeader(
            index = "",
            sectionName = "",
            subTag = "",
            title = "诊断与更新",
            subtitle = "查看各模块状态与近期对话统计，导出的排障报告会自动隐藏密码、Cookie 和聊天内容。",
            symbol = BionicSymbolId.Diagnostics,
            gleamKey = ui.gleamKey,
        )

        Spacer(Modifier.height(10.dp))

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            CeramicButton(
                text = "导出排障报告",
                onClick = onExportDiagnostics,
                style = CeramicButtonStyle.PRIMARY,
                modifier = Modifier.weight(1f),
            )
            CeramicButton(
                text = "重新检查",
                onClick = { onRefreshDiagnostics(probeNetwork) },
                style = CeramicButtonStyle.SECONDARY,
                modifier = Modifier.weight(1f),
            )
        }

        // Health Matrix
        MonolithSectionHeader(
            code = "",
            title = "各模块运行状态",
            trailing = {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("同时测网", fontSize = 12.sp, color = c.inkMuted)
                    MechanicalSwitch(checked = probeNetwork, onCheckedChange = { probeNetwork = it })
                }
            },
        )

        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            layers.chunked(2).forEach { pair ->
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    pair.forEach { (name, hint, rawVal) ->
                        val (lbl, tone) = healthStateUi(rawVal)
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(cardShape)
                                .background(c.surfaceCeramic)
                                .border(1.dp, c.groove, cardShape)
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(name, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = c.inkPrimary)
                                StatusDiamondBadge(label = lbl, tone = tone)
                            }
                            Text(hint, fontSize = 11.5.sp, color = c.inkMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        // Runtime Summary
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(cardShape)
                .border(1.dp, c.groove, cardShape)
                .background(c.bgChannel)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            val coreVer = diag?.optString("core_version")?.ifBlank { "待启动" } ?: "待启动"
            val sm = diag?.optString("spidermonkey")?.ifBlank { "—" } ?: "—"
            val envText = if (ui.envTimezone.isNotBlank()) "${ui.envTimezone} / ${ui.envLocale} (${envSourceCn(ui.envSource)})" else "待探测"
            val succ = diag?.optLong("successful", 0L) ?: 0L
            val fail = diag?.optLong("failed", 0L) ?: 0L
            val canc = diag?.optLong("cancelled", 0L) ?: 0L
            Text("核心：$coreVer · ABI ${diag?.optString("abi", "arm64-v8a") ?: "arm64-v8a"}", fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = c.inkSecondary)
            Text("出口环境：$envText", fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = c.brandHighlight)
            Text("SpiderMonkey：$sm", fontFamily = FontFamily.Monospace, fontSize = 11.5.sp, color = c.inkMuted)
            Text("请求统计：成功 $succ · 失败 $fail · 取消 $canc · 回收 ${diag?.optString("cleanup", "—") ?: "—"}", fontFamily = FontFamily.Monospace, fontSize = 11.5.sp, color = c.inkMuted)
        }

        // Request History
        MonolithSectionHeader(
            code = "",
            title = "近期对话记录（${ui.history.size}）",
            trailing = if (ui.history.isNotEmpty()) {
                { CeramicButton(text = "清空", onClick = onClearHistory, style = CeramicButtonStyle.GHOST, compact = true) }
            } else null,
        )

        if (ui.history.isEmpty()) {
            EngravedBanner(text = "还没有对话记录。发消息后会记录耗时和用量，绝不保存聊天内容。", tone = StatusTone.IDLE)
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(cardShape)
                    .border(1.dp, c.groove, cardShape)
                    .background(c.surfaceCeramic),
            ) {
                ui.history.take(20).forEachIndexed { idx, item ->
                    if (idx > 0) HorizontalDivider(thickness = 1.dp, color = c.groove)
                    val ok = item.status == "completed" || item.status == "ok"
                    val tone = when {
                        item.errorCode.isNotBlank() -> StatusTone.ERROR
                        ok -> StatusTone.OK
                        item.status == "cancelled" -> StatusTone.WARN
                        else -> StatusTone.IDLE
                    }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(enabled = item.errorCode.isNotBlank()) {
                                onExplainError(item.errorCode) { exp -> explainedError = exp }
                            }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = item.modelId,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.inkPrimary,
                                modifier = Modifier.weight(1f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            StatusDiamondBadge(
                                label = item.errorCode.ifBlank { item.finishReason.ifBlank { item.status } },
                                tone = tone,
                            )
                        }
                        val tStr = if (item.timestampMs > 0) timeFmt.format(Date(item.timestampMs)) else "—"
                        val retryStr = if (item.retried) " · 重试 ${item.attempts}次(${item.recoveryOutcome})" else ""
                        val tokStr = if (item.promptTokens + item.completionTokens > 0) " · ${item.promptTokens}+${item.completionTokens} tok" else ""
                        Text(
                            text = "$tStr · 首字 ${item.firstByteMs}ms / 总 ${item.totalMs}ms$tokStr$retryStr",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.5.sp,
                            color = c.inkMuted,
                        )
                    }
                }
            }
        }

        // In-App Updates
        MonolithSectionHeader(code = "", title = "版本更新")

        val upd = ui.updateStatus
        val updState = upd?.optString("state", "idle") ?: "idle"
        val updInfo = upd?.optJSONObject("info")

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(cardShape)
                .background(c.surfaceCeramic)
                .border(1.dp, c.groove, cardShape)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SegmentedMineralBar(
                options = listOf("stable" to "稳定版通道", "prerelease" to "测试版通道"),
                selected = updateChannel,
                onSelect = { updateChannel = it },
            )

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                CeramicButton(
                    text = if (updState == "checking") "检查中…" else "检查更新 (v${ui.versionName})",
                    onClick = { onCheckUpdates(updateChannel) },
                    enabled = ui.isRunningLike && updState != "checking",
                    modifier = Modifier.weight(1f),
                )
                if (updState == "downloading") {
                    CeramicButton(
                        text = "取消下载",
                        onClick = onCancelUpdate,
                        style = CeramicButtonStyle.DANGER,
                    )
                }
            }

            if (updState == "downloading") {
                val pct = upd?.optInt("progress_percent", 0) ?: 0
                Text("正在下载并准备 SHA-256 校验：$pct%", fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = c.brandHighlight)
                LinearProgressIndicator(
                    progress = { pct / 100f },
                    modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(99.dp)),
                    color = c.brandPrimary,
                    trackColor = c.groove,
                )
            }

            if (updInfo != null && updInfo.optBoolean("update_available", false)) {
                val latest = updInfo.optString("latest_version")
                val url = updInfo.optString("asset_url")
                val name = updInfo.optString("asset_name")
                val sha = updInfo.optString("asset_sha256")
                val downloadedPath = upd?.optString("downloaded_path") ?: ""

                EngravedBanner(
                    text = "发现新版本 v$latest（$name）。安装前强制校验同签名证书、包名与 SHA-256，并调用系统安装确认。",
                    tone = StatusTone.BRAND,
                )
                if (updState == "ready_to_install" && downloadedPath.isNotBlank()) {
                    CeramicButton(
                        text = "校验并安装 v$latest",
                        onClick = { onInstallDownloadedApk(downloadedPath, sha) },
                        style = CeramicButtonStyle.PRIMARY,
                        modifier = Modifier.fillMaxWidth(),
                    )
                } else if (url.isNotBlank() && updState != "downloading") {
                    CeramicButton(
                        text = "下载更新 APK (v$latest)",
                        onClick = { onDownloadUpdate(url, name, sha) },
                        style = CeramicButtonStyle.PRIMARY,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            } else if (updState == "up_to_date") {
                EngravedBanner(text = "当前已是最新版本（v${ui.versionName}）。", tone = StatusTone.OK)
            } else if (updState == "failed" && !upd?.optString("error").isNullOrBlank()) {
                EngravedBanner(text = upd!!.optString("error"), tone = StatusTone.ERROR)
            }
        }
    }

    explainedError?.let { exp ->
        AlertDialog(
            onDismissRequest = { explainedError = null },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text(exp.optString("title", "错误诊断说明")) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    TechnicalTag(exp.optString("code"), brand = true)
                    Text(exp.optString("message"), fontSize = 13.5.sp)
                    EngravedBanner(text = "建议：${exp.optString("suggestion")}", tone = StatusTone.BRAND)
                }
            },
            confirmButton = {
                CeramicButton(text = "知道了", onClick = { explainedError = null }, style = CeramicButtonStyle.PRIMARY, compact = true)
            },
        )
    }
}
