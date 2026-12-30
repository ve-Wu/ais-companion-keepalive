// AUTO-GENERATED from design-system/tokens.json — DO NOT EDIT MANUALLY
package app.ais.local.companion.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class MineralPalette(
    val isDark: Boolean,
    val bgRecessed: Color,
    val bgMonolith: Color,
    val bgChannel: Color,
    val surfaceCeramic: Color,
    val surfaceCeramicRaised: Color,
    val surfaceCeramicHover: Color,
    val inkPrimary: Color,
    val inkSecondary: Color,
    val inkMuted: Color,
    val inkDisabled: Color,
    val inkOnBrand: Color,
    val brandPrimary: Color,
    val brandHover: Color,
    val brandPressed: Color,
    val brandHighlight: Color,
    val brandPale: Color,
    val brandSurface: Color,
    val brandGleam: Color,
    val statusOk: Color,
    val statusOkText: Color,
    val statusOkSurface: Color,
    val statusWarn: Color,
    val statusWarnText: Color,
    val statusWarnSurface: Color,
    val statusError: Color,
    val statusErrorText: Color,
    val statusErrorSurface: Color,
    val statusIdle: Color,
    val statusIdleText: Color,
    val statusIdleSurface: Color,
    val groove: Color,
    val etched: Color,
    val reliefTopEdge: Color,
    val cavityEdge: Color,
    val accentRim: Color,
    val switchCheckedTrack: Color,
    val switchThumb: Color,
    val switchThumbChecked: Color,
    val glyphLine: Color,
    val glyphCore: Color,
)

val MineralDarkPalette = MineralPalette(
    isDark = true,
    bgRecessed = Color(0xFF131314),
    bgMonolith = Color(0xFF131314),
    bgChannel = Color(0xFF1E1F20),
    surfaceCeramic = Color(0xFF1E1F20),
    surfaceCeramicRaised = Color(0xFF282A2C),
    surfaceCeramicHover = Color(0xFF333537),
    inkPrimary = Color(0xFFE3E3E3),
    inkSecondary = Color(0xFFC4C7C5),
    inkMuted = Color(0xFF9AA0A6),
    inkDisabled = Color(0xFF6E7378),
    inkOnBrand = Color(0xFF062E6F),
    brandPrimary = Color(0xFFA8C7FA),
    brandHover = Color(0xFFC2D9FF),
    brandPressed = Color(0xFF8AB4F8),
    brandHighlight = Color(0xFFA8C7FA),
    brandPale = Color(0xFFD3E3FD),
    brandSurface = Color(0xFF004A77),
    brandGleam = Color(0x38A8C7FA),
    statusOk = Color(0xFF81C995),
    statusOkText = Color(0xFF81C995),
    statusOkSurface = Color(0xFF143322),
    statusWarn = Color(0xFFFDD663),
    statusWarnText = Color(0xFFFDD663),
    statusWarnSurface = Color(0xFF35280C),
    statusError = Color(0xFFF2B8B5),
    statusErrorText = Color(0xFFF2B8B5),
    statusErrorSurface = Color(0xFF411B19),
    statusIdle = Color(0xFF8E918F),
    statusIdleText = Color(0xFFC4C7C5),
    statusIdleSurface = Color(0xFF282A2C),
    groove = Color(0x1CE3E3E3),
    etched = Color(0xFF444746),
    reliefTopEdge = Color(0x14E3E3E3),
    cavityEdge = Color(0x40000000),
    accentRim = Color(0x73A8C7FA),
    switchCheckedTrack = Color(0xFFA8C7FA),
    switchThumb = Color(0xFF8E918F),
    switchThumbChecked = Color(0xFF062E6F),
    glyphLine = Color(0xFFC4C7C5),
    glyphCore = Color(0xFF062E6F),
)

val MineralLightPalette = MineralPalette(
    isDark = false,
    bgRecessed = Color(0xFFF0F4F9),
    bgMonolith = Color(0xFFFFFFFF),
    bgChannel = Color(0xFFF0F4F9),
    surfaceCeramic = Color(0xFFF8FAFD),
    surfaceCeramicRaised = Color(0xFFFFFFFF),
    surfaceCeramicHover = Color(0xFFE8EFFA),
    inkPrimary = Color(0xFF1F1F1F),
    inkSecondary = Color(0xFF444746),
    inkMuted = Color(0xFF5F6368),
    inkDisabled = Color(0xFF8E918F),
    inkOnBrand = Color(0xFFFFFFFF),
    brandPrimary = Color(0xFF0B57D0),
    brandHover = Color(0xFF0842A0),
    brandPressed = Color(0xFF062E6F),
    brandHighlight = Color(0xFF0B57D0),
    brandPale = Color(0xFF041E49),
    brandSurface = Color(0xFFD3E3FD),
    brandGleam = Color(0x240B57D0),
    statusOk = Color(0xFF1E8E3E),
    statusOkText = Color(0xFF137333),
    statusOkSurface = Color(0xFFE6F4EA),
    statusWarn = Color(0xFFE37400),
    statusWarnText = Color(0xFF8F4E00),
    statusWarnSurface = Color(0xFFFEF7E0),
    statusError = Color(0xFFD93025),
    statusErrorText = Color(0xFFB3261E),
    statusErrorSurface = Color(0xFFFCE8E6),
    statusIdle = Color(0xFF747775),
    statusIdleText = Color(0xFF444746),
    statusIdleSurface = Color(0xFFEEF2F6),
    groove = Color(0xFFE1E6EE),
    etched = Color(0xFFC4C7C5),
    reliefTopEdge = Color(0xFFFFFFFF),
    cavityEdge = Color(0xE0FFFFFF),
    accentRim = Color(0x590B57D0),
    switchCheckedTrack = Color(0xFF0B57D0),
    switchThumb = Color(0xFF747775),
    switchThumbChecked = Color(0xFFFFFFFF),
    glyphLine = Color(0xFF444746),
    glyphCore = Color(0xFFFFFFFF),
)

val LocalMineralPalette = staticCompositionLocalOf { MineralDarkPalette }

object MineralTheme {
    val colors: MineralPalette
        @Composable
        @ReadOnlyComposable
        get() = LocalMineralPalette.current
}

object MineralColors {
    // Dark Foundation Matte Ceramic Scale (70%)
    val Charcoal950 = Color(0xFF131314)
    val Charcoal900 = Color(0xFF131314)
    val Charcoal850 = Color(0xFF1E1F20)
    val Ceramic800 = Color(0xFF1E1F20)
    val Ceramic700 = Color(0xFF282A2C)
    val Ceramic600 = Color(0xFF333537)
    val Ceramic500 = Color(0xFF444746)

    // Light Foundation Porcelain Quartzite Scale (70%)
    val Porcelain000 = Color(0xFFFFFFFF)
    val Porcelain050 = Color(0xFFF8FAFD)
    val Porcelain100 = Color(0xFFFFFFFF)
    val Porcelain150 = Color(0xFFE8EFFA)
    val Porcelain200 = Color(0xFFF0F4F9)
    val Porcelain250 = Color(0xFFE9EEF6)
    val Porcelain300 = Color(0xFFC4C7C5)

    // Brand Sugilite Mineral Scale (10%)
    val Sugilite800 = Color(0xFF062E6F)
    val Sugilite750 = Color(0xFF0842A0)
    val Sugilite700 = Color(0xFF8AB4F8)
    val Sugilite650 = Color(0xFF0B57D0)
    val Sugilite600 = Color(0xFFA8C7FA)
    val Sugilite500 = Color(0xFFC2D9FF)
    val Sugilite400 = Color(0xFFD3E3FD)
    val MistViolet300 = Color(0xFFA8C7FA)
    val MistViolet200 = Color(0xFFD3E3FD)
    val BrandSurface = Color(0xFF004A77)
    val BrandGleam = Color(0x38A8C7FA)

    // Bone White & Obsidian Mineral Ink (20%)
    val Bone100 = Color(0xFFE3E3E3)
    val Bone200 = Color(0xFFC4C7C5)
    val Ash400 = Color(0xFF9AA0A6)
    val Ash500 = Color(0xFF6E7378)
    val Obsidian900 = Color(0xFF1F1F1F)
    val Obsidian700 = Color(0xFF444746)
    val Obsidian500 = Color(0xFF5F6368)
    val Obsidian300 = Color(0xFF8E918F)

    // Independent Semantic Status Colors (Dark Defaults)
    val StatusOk = Color(0xFF81C995)
    val StatusOkText = Color(0xFF81C995)
    val StatusOkSurface = Color(0xFF143322)

    val StatusWarn = Color(0xFFFDD663)
    val StatusWarnText = Color(0xFFFDD663)
    val StatusWarnSurface = Color(0xFF35280C)

    val StatusError = Color(0xFFF2B8B5)
    val StatusErrorText = Color(0xFFF2B8B5)
    val StatusErrorSurface = Color(0xFF411B19)

    val StatusIdle = Color(0xFF8E918F)
    val StatusIdleText = Color(0xFFC4C7C5)
    val StatusIdleSurface = Color(0xFF282A2C)

    // Engraved Grooves & Chamfer Highlights (Dark Defaults)
    val Groove = Color(0x1CE3E3E3)
    val Etched = Color(0xFF444746)
    val ReliefTopEdge = Color(0x14E3E3E3)
    val CavityEdge = Color(0x40000000)
    val AccentRim = Color(0x73A8C7FA)
}

object MineralMetrics {
    val RadiusXs = 8.dp
    val RadiusSm = 12.dp
    val RadiusMd = 16.dp
    val RadiusLg = 24.dp

    val OuterPadding = 16.dp
    val SectionGap = 20.dp
    val MinTouchTarget = 48.dp
    val BottomBarHeight = 72.dp
    val NavRailThreshold = 600.dp

    const val DurationSnapMs = 140
    const val DurationTransitionMs = 200
    const val DurationGleamMs = 360
}
