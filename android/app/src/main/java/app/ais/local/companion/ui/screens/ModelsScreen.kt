package app.ais.local.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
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
import app.ais.local.companion.ui.CompanionUiSnapshot
import app.ais.local.companion.ui.ModelItem
import app.ais.local.companion.ui.components.*
import app.ais.local.companion.ui.theme.MineralMetrics
import app.ais.local.companion.ui.theme.MineralTheme
import kotlinx.coroutines.delay

private enum class ModelFilter { ALL, VISIBLE, HIDDEN }

@Composable
fun ModelsScreen(
    ui: CompanionUiSnapshot,
    onRefreshCatalog: () -> Unit,
    onToggleHidden: (model: ModelItem, hidden: Boolean) -> Unit,
    onResetStates: (includeHidden: Boolean) -> Unit,
) {
    val c = MineralTheme.colors
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf(ModelFilter.ALL) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(ui.models) {
        while (ui.models.any { it.cooldownUntilMs > System.currentTimeMillis() }) {
            delay(1000L)
            nowMs = System.currentTimeMillis()
        }
    }

    val visibleCount = ui.models.count { !it.hidden }
    val hiddenCount = ui.models.size - visibleCount
    val filtered = remember(ui.models, query, filter) {
        val q = query.trim().lowercase()
        ui.models.filter { m ->
            val passFilter = when (filter) {
                ModelFilter.ALL -> true
                ModelFilter.VISIBLE -> !m.hidden
                ModelFilter.HIDDEN -> m.hidden
            }
            passFilter && (q.isEmpty() || m.id.lowercase().contains(q) || m.displayName.lowercase().contains(q))
        }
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
            subTag = "显示 $visibleCount / ${ui.models.size}",
            title = "模型列表",
            subtitle = "开关控制酒馆里显示的模型，查看是否支持识图、思考等功能。",
            symbol = BionicSymbolId.Models,
            gleamKey = ui.gleamKey,
        )

        Spacer(Modifier.height(10.dp))

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            CeramicButton(
                text = "刷新列表",
                onClick = onRefreshCatalog,
                style = CeramicButtonStyle.PRIMARY,
                enabled = ui.isRunningLike,
                modifier = Modifier.weight(1f),
            )
            CeramicButton(
                text = if (hiddenCount > 0) "全部显示" else "解除冷却",
                onClick = { onResetStates(hiddenCount > 0) },
                style = CeramicButtonStyle.GHOST,
                enabled = ui.isRunningLike && ui.models.isNotEmpty(),
                modifier = Modifier.weight(1f),
            )
        }

        Spacer(Modifier.height(12.dp))

        MineralTextField(
            value = query,
            onValueChange = { query = it },
            label = "搜索模型",
            placeholder = "输入模型名称…",
            monospace = false,
        )

        Spacer(Modifier.height(12.dp))

        SegmentedMineralBar(
            options = listOf(
                ModelFilter.ALL to "全部 (${ui.models.size})",
                ModelFilter.VISIBLE to "已显示 ($visibleCount)",
                ModelFilter.HIDDEN to "已隐藏 ($hiddenCount)",
            ),
            selected = filter,
            onSelect = { filter = it },
        )

        Spacer(Modifier.height(14.dp))

        if (!ui.isRunningLike) {
            EngravedBanner(text = "请先在「首页」启动服务，账号连接后会自动加载模型列表。", tone = StatusTone.IDLE)
        } else if (filtered.isEmpty()) {
            EngravedBanner(
                text = if (ui.models.isEmpty()) "暂无可用模型，请先在「账号」页导入登录信息。" else "没有找到匹配的模型。",
                tone = StatusTone.IDLE,
            )
        } else {
            val listShape = RoundedCornerShape(MineralMetrics.RadiusMd)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(listShape)
                    .border(1.dp, c.groove, listShape)
                    .background(c.surfaceCeramic),
            ) {
                filtered.forEachIndexed { idx, m ->
                    if (idx > 0) HorizontalDivider(thickness = 1.dp, color = c.groove)
                    val cooldownSec = if (m.cooldownUntilMs > nowMs) ((m.cooldownUntilMs - nowMs + 999) / 1000).toInt() else 0
                    val (stLabel, stTone) = when {
                        m.hidden || m.status == "hidden" -> "已隐藏" to StatusTone.IDLE
                        m.status == "available" -> "可用" to StatusTone.OK
                        m.status == "unverified" -> "待验证" to StatusTone.BRAND
                        m.status == "rate_limited" -> (if (cooldownSec > 0) "限流 ${cooldownSec}s" else "限流") to StatusTone.WARN
                        m.status == "temporarily_unavailable" -> "暂不可用" to StatusTone.WARN
                        m.status == "permission_denied" -> "无权限" to StatusTone.ERROR
                        else -> m.status to StatusTone.IDLE
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = m.displayName.ifBlank { m.id },
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.inkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (m.displayName.isNotBlank() && m.displayName != m.id) {
                                Text(m.id, fontFamily = FontFamily.Monospace, fontSize = 11.5.sp, color = c.inkMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                StatusDiamondBadge(label = stLabel, tone = stTone)
                                if (m.vision) TechnicalTag("识图")
                                if (m.thinking) TechnicalTag("思考", brand = true)
                                if (m.tools) TechnicalTag("工具")
                                if (m.jsonMode) TechnicalTag("JSON")
                            }
                        }
                        MechanicalSwitch(
                            checked = !m.hidden,
                            onCheckedChange = { visible -> onToggleHidden(m, !visible) },
                        )
                    }
                }
            }
        }
    }
}
