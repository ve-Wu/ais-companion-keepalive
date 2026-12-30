package app.ais.local.companion.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

enum class MineralThemeMode(val key: String, val shortLabel: String, val label: String) {
    SYSTEM("system", "自动", "跟随系统"),
    LIGHT("light", "浅色", "浅色模式"),
    DARK("dark", "深色", "深色模式");

    fun next(): MineralThemeMode = when (this) {
        DARK -> LIGHT
        LIGHT -> SYSTEM
        SYSTEM -> DARK
    }

    companion object {
        fun fromKey(raw: String?): MineralThemeMode = when (raw?.lowercase()) {
            "light" -> LIGHT
            "dark" -> DARK
            else -> SYSTEM
        }
    }
}

private val MineralDarkScheme = darkColorScheme(
    primary = MineralDarkPalette.brandPrimary,
    onPrimary = MineralDarkPalette.inkOnBrand,
    primaryContainer = MineralDarkPalette.brandSurface,
    onPrimaryContainer = MineralDarkPalette.brandPale,
    secondary = MineralDarkPalette.brandHighlight,
    onSecondary = MineralDarkPalette.inkOnBrand,
    secondaryContainer = MineralDarkPalette.brandSurface,
    onSecondaryContainer = MineralDarkPalette.brandPale,
    background = MineralDarkPalette.bgMonolith,
    onBackground = MineralDarkPalette.inkPrimary,
    surface = MineralDarkPalette.bgMonolith,
    onSurface = MineralDarkPalette.inkPrimary,
    surfaceVariant = MineralDarkPalette.bgChannel,
    onSurfaceVariant = MineralDarkPalette.inkSecondary,
    surfaceContainerLow = MineralDarkPalette.bgChannel,
    surfaceContainer = MineralDarkPalette.surfaceCeramic,
    surfaceContainerHigh = MineralDarkPalette.surfaceCeramicRaised,
    outline = MineralDarkPalette.etched,
    outlineVariant = MineralDarkPalette.groove,
    error = MineralDarkPalette.statusError,
    onError = MineralDarkPalette.inkOnBrand,
    errorContainer = MineralDarkPalette.statusErrorSurface,
    onErrorContainer = MineralDarkPalette.statusErrorText,
)

private val MineralLightScheme = lightColorScheme(
    primary = MineralLightPalette.brandPrimary,
    onPrimary = MineralLightPalette.inkOnBrand,
    primaryContainer = MineralLightPalette.brandSurface,
    onPrimaryContainer = MineralLightPalette.brandPale,
    secondary = MineralLightPalette.brandHighlight,
    onSecondary = MineralLightPalette.inkOnBrand,
    secondaryContainer = MineralLightPalette.brandSurface,
    onSecondaryContainer = MineralLightPalette.brandPale,
    background = MineralLightPalette.bgMonolith,
    onBackground = MineralLightPalette.inkPrimary,
    surface = MineralLightPalette.bgMonolith,
    onSurface = MineralLightPalette.inkPrimary,
    surfaceVariant = MineralLightPalette.bgChannel,
    onSurfaceVariant = MineralLightPalette.inkSecondary,
    surfaceContainerLow = MineralLightPalette.bgChannel,
    surfaceContainer = MineralLightPalette.surfaceCeramic,
    surfaceContainerHigh = MineralLightPalette.surfaceCeramicHover,
    outline = MineralLightPalette.etched,
    outlineVariant = MineralLightPalette.groove,
    error = MineralLightPalette.statusError,
    onError = MineralLightPalette.inkOnBrand,
    errorContainer = MineralLightPalette.statusErrorSurface,
    onErrorContainer = MineralLightPalette.statusErrorText,
)

private fun mineralTypography(p: MineralPalette) = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 24.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.25).sp,
        color = p.inkPrimary,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = p.inkPrimary,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 21.sp,
        color = p.inkSecondary,
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.5.sp,
        lineHeight = 18.sp,
        color = p.inkMuted,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        color = p.inkSecondary,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 15.sp,
        color = p.inkMuted,
    ),
)

@Composable
fun MineralBloomTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val palette = if (darkTheme) MineralDarkPalette else MineralLightPalette
    val colorScheme = if (darkTheme) MineralDarkScheme else MineralLightScheme
    CompositionLocalProvider(LocalMineralPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = mineralTypography(palette),
            content = content,
        )
    }
}
