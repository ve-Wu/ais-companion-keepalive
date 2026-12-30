package app.ais.local.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.ais.local.companion.ui.theme.MineralMetrics
import app.ais.local.companion.ui.theme.MineralPalette
import app.ais.local.companion.ui.theme.MineralTheme
import app.ais.local.companion.ui.theme.MineralThemeMode

enum class StatusTone { OK, WARN, ERROR, IDLE, BRAND }

enum class CeramicButtonStyle { PRIMARY, SECONDARY, GHOST, DANGER }

fun statusToneColors(tone: StatusTone, c: MineralPalette): Triple<Color, Color, Color> = when (tone) {
    StatusTone.OK -> Triple(c.statusOkSurface, c.statusOkText, c.statusOk)
    StatusTone.WARN -> Triple(c.statusWarnSurface, c.statusWarnText, c.statusWarn)
    StatusTone.ERROR -> Triple(c.statusErrorSurface, c.statusErrorText, c.statusError)
    StatusTone.BRAND -> Triple(c.brandSurface, c.brandPale, c.brandHighlight)
    StatusTone.IDLE -> Triple(c.statusIdleSurface, c.statusIdleText, c.statusIdle)
}

@Composable
fun ThemeCycleChip(
    mode: MineralThemeMode,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
) {
    val c = MineralTheme.colors
    Row(
        modifier = modifier
            .defaultMinSize(minHeight = if (compact) 40.dp else 34.dp)
            .clip(CircleShape)
            .background(c.surfaceCeramicRaised)
            .border(1.dp, c.groove, CircleShape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = if (compact) 10.dp else 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        ThemeModeGlyph(mode = mode, size = 15.dp, color = c.inkSecondary)
        if (!compact) {
            Text(
                text = mode.shortLabel,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = c.inkPrimary,
                maxLines = 1,
            )
        }
    }
}

@Composable
fun StatusDiamondBadge(
    label: String,
    tone: StatusTone,
    modifier: Modifier = Modifier,
) {
    val c = MineralTheme.colors
    val (bg, fg, dot) = statusToneColors(tone, c)
    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(dot),
        )
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = fg,
            maxLines = 1,
        )
    }
}

@Composable
fun MonolithEditorialHeader(
    index: String,
    sectionName: String,
    subTag: String,
    title: String,
    subtitle: String,
    symbol: BionicSymbolId,
    gleamKey: Int = 0,
    nodeAccent: Color = MineralTheme.colors.statusOkText,
) {
    val c = MineralTheme.colors
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 18.dp, bottom = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = title,
                fontSize = 24.sp,
                fontWeight = FontWeight.Medium,
                letterSpacing = (-0.25).sp,
                color = c.inkPrimary,
            )
            if (subTag.isNotEmpty()) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(c.bgChannel)
                        .padding(horizontal = 10.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = subTag,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        color = c.inkMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
        Text(
            text = subtitle,
            fontSize = 13.5.sp,
            lineHeight = 20.sp,
            color = c.inkMuted,
        )
    }
}

@Composable
fun MonolithSectionHeader(
    code: String,
    title: String,
    trailing: (@Composable () -> Unit)? = null,
) {
    val c = MineralTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 20.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = title,
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
            color = c.inkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (trailing != null) trailing()
    }
}

@Composable
fun CeramicButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    style: CeramicButtonStyle = CeramicButtonStyle.SECONDARY,
    enabled: Boolean = true,
    compact: Boolean = false,
) {
    val c = MineralTheme.colors
    val bg = when (style) {
        CeramicButtonStyle.PRIMARY -> c.brandPrimary
        CeramicButtonStyle.SECONDARY -> if (c.isDark) c.surfaceCeramicRaised else c.surfaceCeramicRaised
        CeramicButtonStyle.GHOST -> Color.Transparent
        CeramicButtonStyle.DANGER -> c.statusErrorSurface
    }
    val fg = when (style) {
        CeramicButtonStyle.PRIMARY -> c.inkOnBrand
        CeramicButtonStyle.SECONDARY -> c.inkPrimary
        CeramicButtonStyle.GHOST -> c.inkSecondary
        CeramicButtonStyle.DANGER -> c.statusErrorText
    }
    val border = when (style) {
        CeramicButtonStyle.PRIMARY -> null
        CeramicButtonStyle.SECONDARY -> BorderStroke(1.dp, if (enabled) c.etched else c.etched.copy(alpha = 0.4f))
        CeramicButtonStyle.GHOST -> BorderStroke(1.dp, if (enabled) c.etched else c.etched.copy(alpha = 0.4f))
        CeramicButtonStyle.DANGER -> null
    }

    Surface(
        modifier = modifier
            .defaultMinSize(minHeight = if (compact) 38.dp else 44.dp)
            .clip(CircleShape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        color = if (enabled) bg else bg.copy(alpha = 0.42f),
        shape = CircleShape,
        border = border,
    ) {
        Box(
            modifier = Modifier.padding(horizontal = if (compact) 14.dp else 20.dp, vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = text,
                fontSize = if (compact) 12.5.sp else 13.5.sp,
                fontWeight = FontWeight.Medium,
                color = if (enabled) fg else fg.copy(alpha = 0.45f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun RecessedSlot(
    value: String,
    modifier: Modifier = Modifier,
    monospace: Boolean = true,
    muted: Boolean = false,
    trailing: (@Composable RowScope.() -> Unit)? = null,
) {
    val c = MineralTheme.colors
    val shape = RoundedCornerShape(MineralMetrics.RadiusSm)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .clip(shape)
            .background(if (c.isDark) c.bgRecessed else c.surfaceCeramicRaised)
            .border(1.dp, c.etched, shape)
            .padding(start = 14.dp, end = 6.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(
            text = value,
            modifier = Modifier.weight(1f),
            fontFamily = if (monospace) FontFamily.Monospace else FontFamily.SansSerif,
            fontSize = 13.sp,
            color = if (muted) c.inkMuted else c.inkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (trailing != null) trailing()
    }
}

@Composable
fun EngravedBanner(
    text: String,
    tone: StatusTone = StatusTone.IDLE,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    val c = MineralTheme.colors
    val (bg, fg, _) = statusToneColors(tone, c)
    val shape = RoundedCornerShape(MineralMetrics.RadiusMd)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bg)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            text = text,
            modifier = Modifier.weight(1f),
            fontSize = 13.sp,
            lineHeight = 19.sp,
            color = fg,
        )
        if (actionLabel != null && onAction != null) {
            CeramicButton(
                text = actionLabel,
                onClick = onAction,
                style = CeramicButtonStyle.SECONDARY,
                compact = true,
            )
        }
    }
}

@Composable
fun MechanicalSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    enabled: Boolean = true,
) {
    val c = MineralTheme.colors
    Switch(
        checked = checked,
        onCheckedChange = onCheckedChange,
        enabled = enabled,
        colors = SwitchDefaults.colors(
            checkedThumbColor = c.switchThumbChecked,
            checkedTrackColor = c.switchCheckedTrack,
            checkedBorderColor = Color.Transparent,
            uncheckedThumbColor = c.switchThumb,
            uncheckedTrackColor = c.bgChannel,
            uncheckedBorderColor = c.etched,
        ),
    )
}

@Composable
fun <T> SegmentedMineralBar(
    options: List<Pair<T, String>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = MineralTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(CircleShape)
            .background(if (c.isDark) c.bgChannel else c.bgChannel)
            .border(1.dp, c.groove, CircleShape)
            .padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        options.forEach { (value, label) ->
            val active = value == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 38.dp)
                    .clip(CircleShape)
                    .background(if (active) c.brandSurface else Color.Transparent)
                    .clickable(role = Role.Tab) { onSelect(value) }
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label,
                    fontSize = 12.5.sp,
                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                    color = if (active) c.brandPale else c.inkSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun MineralTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    singleLine: Boolean = true,
    monospace: Boolean = false,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    enabled: Boolean = true,
) {
    val c = MineralTheme.colors
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            text = label,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.Medium,
            color = c.inkSecondary,
        )
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            enabled = enabled,
            singleLine = singleLine,
            placeholder = if (placeholder.isNotEmpty()) {
                { Text(placeholder, fontSize = 13.5.sp, color = c.inkMuted) }
            } else null,
            textStyle = androidx.compose.ui.text.TextStyle(
                fontFamily = if (monospace) FontFamily.Monospace else FontFamily.SansSerif,
                fontSize = 14.sp,
                color = c.inkPrimary,
            ),
            keyboardOptions = keyboardOptions,
            visualTransformation = visualTransformation,
            shape = RoundedCornerShape(MineralMetrics.RadiusSm),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = if (c.isDark) c.bgRecessed else c.surfaceCeramicRaised,
                unfocusedContainerColor = if (c.isDark) c.bgRecessed else c.surfaceCeramicRaised,
                disabledContainerColor = c.bgChannel.copy(alpha = 0.5f),
                focusedBorderColor = c.brandHighlight,
                unfocusedBorderColor = c.etched,
                disabledBorderColor = c.groove,
                cursorColor = c.brandHighlight,
            ),
        )
    }
}

@Composable
fun TechnicalTag(
    text: String,
    brand: Boolean = false,
    warn: Boolean = false,
) {
    val c = MineralTheme.colors
    val bg = when {
        warn -> c.statusWarnSurface
        brand -> c.brandSurface
        else -> c.bgChannel
    }
    val fg = when {
        warn -> c.statusWarnText
        brand -> c.brandPale
        else -> c.inkSecondary
    }
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(MineralMetrics.RadiusXs))
            .background(bg)
            .padding(horizontal = 8.dp, vertical = 3.dp),
    ) {
        Text(
            text = text,
            fontFamily = FontFamily.Monospace,
            fontSize = 11.sp,
            fontWeight = FontWeight.Medium,
            color = fg,
            maxLines = 1,
        )
    }
}
