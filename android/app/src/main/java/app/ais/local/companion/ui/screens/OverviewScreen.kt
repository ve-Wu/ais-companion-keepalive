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
import java.text.DateFormat
import java.util.Date

@Composable
fun OverviewScreen(
    ui: CompanionUiSnapshot,
    onStartService: () -> Unit,
    onStopService: () -> Unit,
    onRecoverService: () -> Unit,
    onCopyEndpoint: () -> Unit,
    onCopyPairingKey: () -> Unit,
    onFetchPairingKey: ((String?) -> Unit) -> Unit,
    onForgetPairing: () -> Unit,
    onCancelActive: () -> Unit,
    onSignInOffline: () -> Unit,
    onClearOffline: () -> Unit,
    onNavigate: (MobileTab) -> Unit,
) {
    val c = MineralTheme.colors
    val (stateLabel, stateTone) = serviceStateUi(ui.serviceState)
    val (acctLabel, _) = accountStateUi(ui.activeAccountState)
    val activeAcct = ui.accounts.firstOrNull { it.active } ?: ui.accounts.firstOrNull()

    var revealKey by remember { mutableStateOf(false) }
    var secretText by remember { mutableStateOf("") }
    var showForgetConfirm by remember { mutableStateOf(false) }
    var offlineExpanded by remember { mutableStateOf(false) }
    var showClearOfflineConfirm by remember { mutableStateOf(false) }

    val heroBg = when (stateTone) {
        StatusTone.OK -> c.statusOkSurface
        StatusTone.WARN -> c.statusWarnSurface
        StatusTone.ERROR -> c.statusErrorSurface
        StatusTone.BRAND -> c.brandSurface
        StatusTone.IDLE -> c.bgChannel
    }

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
            subTag = "v${ui.versionName}",
            title = "首页",
            subtitle = "在手机本地为酒馆提供 Google AI Studio 聊天接口，所有登录信息仅加密保存在本机。",
            symbol = BionicSymbolId.Overview,
            gleamKey = ui.gleamKey,
        )

        Spacer(Modifier.height(10.dp))

        // Material 3 Tonal Hero Service Card
        val heroShape = RoundedCornerShape(MineralMetrics.RadiusLg)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(heroShape)
                .background(heroBg)
                .border(1.dp, c.groove, heroShape)
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                StatusDiamondBadge(label = stateLabel, tone = stateTone)
                Text(
                    text = if (ui.isRunningLike) "端口 ${ui.listenPort}" else ui.runtimeLabel,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.5.sp,
                    color = c.inkMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            Text(
                text = ui.serviceMessage.ifBlank { stateLabel },
                fontSize = 14.5.sp,
                lineHeight = 21.sp,
                color = c.inkPrimary,
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (!ui.isRunningLike) {
                    CeramicButton(
                        text = if (ui.serviceState == "starting") "正在启动…" else "启动服务",
                        onClick = onStartService,
                        style = CeramicButtonStyle.PRIMARY,
                        enabled = !ui.isBusyTransition,
                        modifier = Modifier.weight(1f),
                    )
                } else {
                    CeramicButton(
                        text = if (ui.serviceState == "stopping") "正在停止…" else "停止服务",
                        onClick = onStopService,
                        style = CeramicButtonStyle.SECONDARY,
                        enabled = !ui.isBusyTransition,
                        modifier = Modifier.weight(1f),
                    )
                }
                if (ui.serviceState == "network_recovering" || ui.serviceState == "runtime_recovering" || ui.serviceState == "fatal_error") {
                    CeramicButton(
                        text = "立即恢复",
                        onClick = onRecoverService,
                        style = CeramicButtonStyle.GHOST,
                    )
                } else if (ui.serviceState == "reauth_required") {
                    CeramicButton(
                        text = "重导凭据",
                        onClick = { onNavigate(MobileTab.Accounts) },
                        style = CeramicButtonStyle.PRIMARY,
                    )
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // 2x2 Material 3 Tonal Metric Cards
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricCard(
                    label = "当前账号",
                    value = activeAcct?.displayName ?: "未添加",
                    sub = "$acctLabel · ${ui.activeAccountModels} 个模型",
                    monoValue = false,
                    modifier = Modifier.weight(1f),
                )
                MetricCard(
                    label = "网络地区",
                    value = ui.envTimezone.ifBlank { "待检测" },
                    sub = if (ui.envLocale.isNotBlank()) "${ui.envLocale} · ${envSourceCn(ui.envSource)}" else "登录后自动识别",
                    monoValue = true,
                    modifier = Modifier.weight(1f),
                )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricCard(
                    label = "对话任务",
                    value = "${ui.queueRunning} 进行中 · ${ui.queueQueued} 等待",
                    sub = if (ui.currentModel.isNotBlank()) ui.currentModel else "当前没有排队",
                    monoValue = false,
                    modifier = Modifier.weight(1f),
                )
                MetricCard(
                    label = "网络代理",
                    value = proxyModeCn(ui.proxy.mode),
                    sub = if (ui.proxy.host.isNotBlank()) "${ui.proxy.host}:${ui.proxy.port}" else "自动跟随系统网络",
                    monoValue = false,
                    modifier = Modifier.weight(1f),
                )
            }
        }

        if (ui.activeDeviceBound) {
            Spacer(Modifier.height(12.dp))
            EngravedBanner(
                text = "当前为短期登录，大约 2 小时后可能会失效，失效后重新导入即可。",
                tone = StatusTone.WARN,
                actionLabel = "账号",
                onAction = { onNavigate(MobileTab.Accounts) },
            )
        }

        if (ui.queueRunning > 0) {
            Spacer(Modifier.height(12.dp))
            EngravedBanner(
                text = "正在生成 ${ui.currentModel.ifBlank { "活跃请求" }}${if (ui.queueQueued > 0) "（排队 ${ui.queueQueued}）" else ""}",
                tone = StatusTone.BRAND,
                actionLabel = "中止",
                onAction = onCancelActive,
            )
        }

        MonolithSectionHeader(code = "", title = "连接酒馆")

        val cardShape = RoundedCornerShape(MineralMetrics.RadiusMd)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(cardShape)
                .background(c.surfaceCeramic)
                .border(1.dp, c.groove, cardShape)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("接口地址（API URL）", fontSize = 12.5.sp, color = c.inkMuted)
            RecessedSlot(
                value = ui.baseUrl,
                trailing = {
                    CeramicButton(text = "复制", onClick = onCopyEndpoint, compact = true)
                },
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("连接密钥（API Key）", fontSize = 12.5.sp, color = c.inkMuted)
                Text(
                    text = if (ui.clipboardCountdownSec > 0) "${ui.clipboardCountdownSec} 秒后自动清空剪贴板" else "仅本机加密保存",
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                    color = if (ui.clipboardCountdownSec > 0) c.brandHighlight else c.inkMuted,
                )
            }
            RecessedSlot(
                value = if (revealKey && secretText.isNotEmpty()) secretText else "••••••••••••••••••••••••••••••••",
                muted = !revealKey,
                trailing = {
                    CeramicButton(
                        text = if (revealKey) "隐藏" else "查看",
                        onClick = {
                            if (revealKey) {
                                revealKey = false
                                secretText = ""
                            } else {
                                onFetchPairingKey { k ->
                                    if (!k.isNullOrBlank()) {
                                        secretText = k
                                        revealKey = true
                                    }
                                }
                            }
                        },
                        style = CeramicButtonStyle.GHOST,
                        compact = true,
                    )
                    CeramicButton(
                        text = "复制",
                        onClick = onCopyPairingKey,
                        style = CeramicButtonStyle.PRIMARY,
                        compact = true,
                    )
                },
            )
            if (ui.clipboardCountdownSec > 0) {
                LinearProgressIndicator(
                    progress = { ui.clipboardCountdownSec / 60f },
                    modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(99.dp)),
                    color = c.brandPrimary,
                    trackColor = c.groove,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                CeramicButton(
                    text = "端口与代理",
                    onClick = { onNavigate(MobileTab.Network) },
                    style = CeramicButtonStyle.GHOST,
                    modifier = Modifier.weight(1f),
                )
                CeramicButton(
                    text = "重置密钥并停止",
                    onClick = { showForgetConfirm = true },
                    style = CeramicButtonStyle.DANGER,
                    modifier = Modifier.weight(1f),
                )
            }
        }

        Spacer(Modifier.height(16.dp))

        // Collapsible Offline Self-Test Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(cardShape)
                .background(c.surfaceCeramic)
                .border(1.dp, c.groove, cardShape),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 56.dp)
                    .clickable { offlineExpanded = !offlineExpanded }
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("离线测试模式", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = c.inkPrimary)
                    Text(
                        text = if (ui.offlineState == "active") "已开启离线模拟回复" else "不联网也能测试酒馆是否连上",
                        fontSize = 12.sp,
                        color = c.inkMuted,
                    )
                }
                Text(
                    text = if (offlineExpanded) "收起" else "展开",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = c.brandHighlight,
                )
            }
            if (offlineExpanded) {
                HorizontalDivider(thickness = 1.dp, color = c.groove)
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    val info = when (ui.offlineState) {
                        "active" -> "测试会话有效至 ${DateFormat.getDateTimeInstance().format(Date(ui.offlineExpiresAtMs))}。在酒馆选择 ais-session-fixture。"
                        "expired" -> "测试会话已失效，可重新创建。"
                        "unavailable" -> "无法读取或保存测试会话，请清除后重试。"
                        else -> "未登录测试账户。离线模型 ais-offline 可独立用于连通性自检。"
                    }
                    Text(info, fontSize = 13.sp, color = c.inkSecondary)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                        CeramicButton(
                            text = "登录测试账户",
                            onClick = onSignInOffline,
                            compact = true,
                            modifier = Modifier.weight(1f),
                        )
                        CeramicButton(
                            text = "退出并清除",
                            onClick = { showClearOfflineConfirm = true },
                            style = CeramicButtonStyle.DANGER,
                            enabled = ui.offlineState != "signed_out",
                            compact = true,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }
    }

    if (showForgetConfirm) {
        AlertDialog(
            onDismissRequest = { showForgetConfirm = false },
            containerColor = if (c.isDark) c.surfaceCeramicRaised else c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("撤销现有的酒馆配对？") },
            text = { Text("将立即停止本地服务并删除当前配对密钥，下次连接需在酒馆中重新填写新密钥。") },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { showForgetConfirm = false }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "确认撤销",
                    onClick = {
                        showForgetConfirm = false
                        revealKey = false
                        secretText = ""
                        onForgetPairing()
                    },
                    style = CeramicButtonStyle.DANGER,
                    compact = true,
                )
            },
        )
    }

    if (showClearOfflineConfirm) {
        AlertDialog(
            onDismissRequest = { showClearOfflineConfirm = false },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("清除测试账户？") },
            text = { Text("此设备上的 24 小时离线测试会话将失效。") },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { showClearOfflineConfirm = false }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "退出并清除",
                    onClick = {
                        showClearOfflineConfirm = false
                        onClearOffline()
                    },
                    style = CeramicButtonStyle.DANGER,
                    compact = true,
                )
            },
        )
    }
}

@Composable
private fun MetricCard(
    label: String,
    value: String,
    sub: String,
    monoValue: Boolean,
    modifier: Modifier = Modifier,
) {
    val c = MineralTheme.colors
    val shape = RoundedCornerShape(MineralMetrics.RadiusMd)
    Column(
        modifier = modifier
            .clip(shape)
            .background(c.surfaceCeramic)
            .border(1.dp, c.groove, shape)
            .padding(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(label, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = c.inkMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(
            text = value,
            fontFamily = if (monoValue) FontFamily.Monospace else FontFamily.SansSerif,
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
            color = c.inkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(sub, fontSize = 11.5.sp, color = c.inkMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
