package app.ais.local.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.ais.local.companion.ManagedAccountVault
import app.ais.local.companion.ui.CompanionUiSnapshot
import app.ais.local.companion.ui.accountStateUi
import app.ais.local.companion.ui.components.*
import app.ais.local.companion.ui.theme.MineralMetrics
import app.ais.local.companion.ui.theme.MineralTheme

@Composable
fun AccountsScreen(
    ui: CompanionUiSnapshot,
    onOpenAiStudio: () -> Unit,
    onPickSessionFile: (addAsNew: Boolean, displayName: String) -> Unit,
    onOpenSecurePasteDialog: (hasExisting: Boolean) -> Unit,
    onSwitchAccount: (accountId: String, forceCancel: Boolean) -> Unit,
    onVerifyAccount: (accountId: String, isActive: Boolean) -> Unit,
    onRenameAccount: (accountId: String, newName: String) -> Unit,
    onClearCache: (accountId: String) -> Unit,
    onDeleteAccount: (accountId: String) -> Unit,
    onClearAllAccounts: () -> Unit,
) {
    val c = MineralTheme.colors
    var showFileImportMode by remember { mutableStateOf(false) }
    var fileModeAddNew by remember { mutableStateOf(true) }
    var fileDisplayName by remember { mutableStateOf("") }

    var renameTarget by remember { mutableStateOf<ManagedAccountVault.AccountRecord?>(null) }
    var renameText by remember { mutableStateOf("") }
    var deleteTarget by remember { mutableStateOf<ManagedAccountVault.AccountRecord?>(null) }
    var showClearAllConfirm by remember { mutableStateOf(false) }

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
            subTag = "仅保存在本机",
            title = "账号管理",
            subtitle = "支持导入浏览器导出的 Google AI Studio 登录文件（JSON / cookies.txt），或直接粘贴 Cookie。",
            symbol = BionicSymbolId.Accounts,
            gleamKey = ui.gleamKey,
        )

        Spacer(Modifier.height(10.dp))

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            CeramicButton(
                text = "从文件导入",
                onClick = {
                    if (ui.accounts.isEmpty()) {
                        onPickSessionFile(true, "")
                    } else {
                        fileModeAddNew = true
                        fileDisplayName = ""
                        showFileImportMode = true
                    }
                },
                style = CeramicButtonStyle.PRIMARY,
                modifier = Modifier.weight(1f),
            )
            CeramicButton(
                text = "粘贴 Cookie",
                onClick = { onOpenSecurePasteDialog(ui.accounts.isNotEmpty()) },
                style = CeramicButtonStyle.SECONDARY,
                modifier = Modifier.weight(1f),
            )
        }

        Spacer(Modifier.height(10.dp))

        CeramicButton(
            text = "打开 Google AI Studio 登录",
            onClick = onOpenAiStudio,
            style = CeramicButtonStyle.GHOST,
            modifier = Modifier.fillMaxWidth(),
        )

        if (ui.indexUnreadable) {
            Spacer(Modifier.height(12.dp))
            EngravedBanner(
                text = "本地账号列表读取异常，可点下方「清空全部账号」重置后重新导入。",
                tone = StatusTone.ERROR,
            )
        }

        MonolithSectionHeader(code = "", title = "已添加的账号（${ui.accounts.size}）")

        if (ui.accounts.isEmpty()) {
            val emptyShape = RoundedCornerShape(MineralMetrics.RadiusMd)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(emptyShape)
                    .border(1.dp, c.groove, emptyShape)
                    .background(c.surfaceCeramic)
                    .padding(24.dp),
                contentAlignment = Alignment.Center,
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("尚未导入任何账户", fontSize = 14.5.sp, fontWeight = FontWeight.Medium, color = c.inkPrimary)
                    Text(
                        "凭据仅在本机加密保存，绝不上传第三方或写入诊断报告。",
                        fontSize = 12.5.sp,
                        color = c.inkMuted,
                    )
                }
            }
        } else {
            val listShape = RoundedCornerShape(MineralMetrics.RadiusMd)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(listShape)
                    .border(1.dp, c.groove, listShape)
                    .background(c.surfaceCeramic),
            ) {
                ui.accounts.forEachIndexed { idx, acct ->
                    if (idx > 0) HorizontalDivider(thickness = 1.dp, color = c.groove)
                    val liveState = if (acct.active) ui.activeAccountState else acct.state
                    val liveModels = if (acct.active) ui.activeAccountModels else acct.modelCount
                    val (stLabel, stTone) = accountStateUi(liveState)

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(if (acct.active) c.brandSurface.copy(alpha = if (c.isDark) 0.35f else 0.45f) else c.surfaceCeramic)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = acct.displayName,
                                fontSize = 15.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.inkPrimary,
                                modifier = Modifier.weight(1f),
                            )
                            StatusDiamondBadge(label = stLabel, tone = stTone)
                        }

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            if (acct.active) TechnicalTag("使用中", brand = true)
                            TechnicalTag("$liveModels 个模型")
                            if (acct.deviceBound) TechnicalTag("短期有效 (~2h)", warn = true)
                        }

                        if (acct.lastError.isNotBlank()) {
                            Text(
                                text = "错误：${acct.lastError}",
                                fontSize = 12.sp,
                                color = c.statusErrorText,
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            if (!acct.active) {
                                CeramicButton(
                                    text = "切换使用",
                                    onClick = { onSwitchAccount(acct.id, false) },
                                    style = CeramicButtonStyle.PRIMARY,
                                    compact = true,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                            CeramicButton(
                                text = if (acct.active) "刷新模型" else "检查",
                                onClick = { onVerifyAccount(acct.id, acct.active) },
                                enabled = ui.isRunningLike,
                                compact = true,
                                modifier = Modifier.weight(1f),
                            )
                            CeramicButton(
                                text = "改名",
                                onClick = {
                                    renameTarget = acct
                                    renameText = acct.displayName
                                },
                                style = CeramicButtonStyle.GHOST,
                                compact = true,
                            )
                            CeramicButton(
                                text = "删除",
                                onClick = { deleteTarget = acct },
                                style = CeramicButtonStyle.DANGER,
                                compact = true,
                            )
                        }

                        if (acct.active && ui.isRunningLike) {
                            CeramicButton(
                                text = "清理当前账号缓存",
                                onClick = { onClearCache(acct.id) },
                                style = CeramicButtonStyle.GHOST,
                                compact = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(16.dp))
            CeramicButton(
                text = "清空全部账号",
                onClick = { showClearAllConfirm = true },
                style = CeramicButtonStyle.DANGER,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }

    if (showFileImportMode) {
        AlertDialog(
            onDismissRequest = { showFileImportMode = false },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("导入会话文件") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    SegmentedMineralBar(
                        options = listOf(true to "添加新账户", false to "更新当前账户"),
                        selected = fileModeAddNew,
                        onSelect = { fileModeAddNew = it },
                    )
                    if (fileModeAddNew) {
                        MineralTextField(
                            value = fileDisplayName,
                            onValueChange = { fileDisplayName = it.take(64) },
                            label = "账户名称（可选）",
                            placeholder = "留空自动编号",
                        )
                    }
                }
            },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { showFileImportMode = false }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "选择文件",
                    onClick = {
                        showFileImportMode = false
                        onPickSessionFile(fileModeAddNew, fileDisplayName.trim())
                    },
                    style = CeramicButtonStyle.PRIMARY,
                    compact = true,
                )
            },
        )
    }

    renameTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("修改账户名称") },
            text = {
                MineralTextField(
                    value = renameText,
                    onValueChange = { renameText = it.take(64) },
                    label = "新名称",
                )
            },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { renameTarget = null }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "保存",
                    onClick = {
                        val trimmed = renameText.trim()
                        if (trimmed.isNotEmpty()) onRenameAccount(target.id, trimmed)
                        renameTarget = null
                    },
                    style = CeramicButtonStyle.PRIMARY,
                    enabled = renameText.trim().isNotEmpty(),
                    compact = true,
                )
            },
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("删除账户「${target.displayName}」？") },
            text = { Text("将删除该账户在本机的 Keystore 加密凭据。若为活动账户将自动切换至其他已保存账户。") },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { deleteTarget = null }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "确认删除",
                    onClick = {
                        val id = target.id
                        deleteTarget = null
                        onDeleteAccount(id)
                    },
                    style = CeramicButtonStyle.DANGER,
                    compact = true,
                )
            },
        )
    }

    if (showClearAllConfirm) {
        AlertDialog(
            onDismissRequest = { showClearAllConfirm = false },
            containerColor = c.surfaceCeramicRaised,
            shape = RoundedCornerShape(28.dp),
            titleContentColor = c.inkPrimary,
            textContentColor = c.inkSecondary,
            title = { Text("退出并清除全部本机账户？") },
            text = { Text("原始导入文件仍由你管理。所有本机加密凭据与运行时缓存将被移除。") },
            dismissButton = {
                CeramicButton(text = "取消", onClick = { showClearAllConfirm = false }, style = CeramicButtonStyle.GHOST, compact = true)
            },
            confirmButton = {
                CeramicButton(
                    text = "确认全部清除",
                    onClick = {
                        showClearAllConfirm = false
                        onClearAllAccounts()
                    },
                    style = CeramicButtonStyle.DANGER,
                    compact = true,
                )
            },
        )
    }
}
