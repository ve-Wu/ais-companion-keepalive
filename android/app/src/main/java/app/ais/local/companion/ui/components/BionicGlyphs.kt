package app.ais.local.companion.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.ais.local.companion.ui.MobileTab
import app.ais.local.companion.ui.theme.MineralMetrics
import app.ais.local.companion.ui.theme.MineralTheme
import app.ais.local.companion.ui.theme.MineralThemeMode

enum class BionicSymbolId {
    BrandMark,
    Overview,
    Accounts,
    Models,
    Network,
    Diagnostics,
}

private val StandardEasing = CubicBezierEasing(0.2f, 0.0f, 0.0f, 1.0f)

@Composable
fun ThemeModeGlyph(
    mode: MineralThemeMode,
    modifier: Modifier = Modifier,
    size: Dp = 16.dp,
    color: Color = MineralTheme.colors.inkSecondary,
) {
    Canvas(modifier = modifier.size(size)) {
        val vb = 20f
        fun sc(v: Float) = (v / vb) * this.size.minDimension
        fun pt(x: Float, y: Float) = Offset(sc(x), sc(y))
        val st = Stroke(
            width = sc(1.7f).coerceAtLeast(1.4f),
            cap = StrokeCap.Round,
            join = StrokeJoin.Round,
        )

        when (mode) {
            MineralThemeMode.LIGHT -> {
                drawCircle(color, radius = sc(3.4f), center = pt(10f, 10f), style = st)
                drawLine(color, pt(10f, 2.5f), pt(10f, 4.2f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(10f, 15.8f), pt(10f, 17.5f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(2.5f, 10f), pt(4.2f, 10f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(15.8f, 10f), pt(17.5f, 10f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(4.7f, 4.7f), pt(5.9f, 5.9f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(14.1f, 14.1f), pt(15.3f, 15.3f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(15.3f, 4.7f), pt(14.1f, 5.9f), strokeWidth = st.width, cap = StrokeCap.Round)
                drawLine(color, pt(5.9f, 14.1f), pt(4.7f, 15.3f), strokeWidth = st.width, cap = StrokeCap.Round)
            }
            MineralThemeMode.DARK -> {
                val moon = Path().apply {
                    moveTo(sc(15.2f), sc(12.6f))
                    cubicTo(sc(11.1f), sc(13.3f), sc(7.4f), sc(9.6f), sc(8.1f), sc(5.1f))
                    cubicTo(sc(4.8f), sc(6.4f), sc(3.5f), sc(10.8f), sc(6.0f), sc(14.0f))
                    cubicTo(sc(8.6f), sc(17.0f), sc(13.6f), sc(16.2f), sc(15.2f), sc(12.6f))
                    close()
                }
                drawPath(moon, color = color, style = st)
            }
            MineralThemeMode.SYSTEM -> {
                val r = sc(6.6f)
                val c = pt(10f, 10f)
                drawCircle(color, radius = r, center = c, style = st)
                drawArc(
                    color = color,
                    startAngle = -90f,
                    sweepAngle = 180f,
                    useCenter = true,
                    topLeft = Offset(c.x - r, c.y - r),
                    size = Size(r * 2f, r * 2f),
                )
            }
        }
    }
}

@Composable
fun NavTabIcon(
    tab: MobileTab,
    modifier: Modifier = Modifier,
    size: Dp = 20.dp,
    color: Color = MineralTheme.colors.inkSecondary,
    selected: Boolean = false,
) {
    val bgFill = if (selected) MineralTheme.colors.brandSurface else MineralTheme.colors.bgChannel
    Canvas(modifier = modifier.size(size)) {
        val vb = 20f
        fun sc(v: Float) = (v / vb) * this.size.minDimension
        fun pt(x: Float, y: Float) = Offset(sc(x), sc(y))
        val strokeW = sc(if (selected) 1.95f else 1.65f).coerceAtLeast(1.4f)
        val st = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

        when (tab) {
            MobileTab.Overview -> {
                val roof = Path().apply {
                    moveTo(sc(3.2f), sc(9.4f))
                    lineTo(sc(10f), sc(3.6f))
                    lineTo(sc(16.8f), sc(9.4f))
                }
                drawPath(roof, color, style = st)
                val body = Path().apply {
                    moveTo(sc(5.2f), sc(8.2f))
                    lineTo(sc(5.2f), sc(15.6f))
                    quadraticTo(sc(5.2f), sc(16.7f), sc(6.3f), sc(16.7f))
                    lineTo(sc(13.7f), sc(16.7f))
                    quadraticTo(sc(14.8f), sc(16.7f), sc(14.8f), sc(15.6f))
                    lineTo(sc(14.8f), sc(8.2f))
                }
                drawPath(body, color, style = st)
                val door = Path().apply {
                    moveTo(sc(8.4f), sc(16.7f))
                    lineTo(sc(8.4f), sc(12.2f))
                    lineTo(sc(11.6f), sc(12.2f))
                    lineTo(sc(11.6f), sc(16.7f))
                }
                drawPath(door, color, style = st)
            }
            MobileTab.Accounts -> {
                drawCircle(color, radius = sc(3.1f), center = pt(10f, 6.8f), style = st)
                val shoulders = Path().apply {
                    moveTo(sc(4.2f), sc(16.4f))
                    cubicTo(sc(4.8f), sc(13.4f), sc(7.1f), sc(12f), sc(10f), sc(12f))
                    cubicTo(sc(12.9f), sc(12f), sc(15.2f), sc(13.4f), sc(15.8f), sc(16.4f))
                }
                drawPath(shoulders, color, style = st)
            }
            MobileTab.Models -> {
                val spark = Path().apply {
                    moveTo(sc(10f), sc(3f))
                    cubicTo(sc(10.5f), sc(6.8f), sc(13.2f), sc(9.5f), sc(17f), sc(10f))
                    cubicTo(sc(13.2f), sc(10.5f), sc(10.5f), sc(13.2f), sc(10f), sc(17f))
                    cubicTo(sc(9.5f), sc(13.2f), sc(6.8f), sc(10.5f), sc(3f), sc(10f))
                    cubicTo(sc(6.8f), sc(9.5f), sc(9.5f), sc(6.8f), sc(10f), sc(3f))
                    close()
                }
                if (selected) {
                    drawPath(spark, color = color.copy(alpha = 0.22f))
                }
                drawPath(spark, color = color, style = st)
            }
            MobileTab.Network -> {
                drawLine(color, pt(3.5f, 6f), pt(16.5f, 6f), strokeWidth = strokeW, cap = StrokeCap.Round)
                drawCircle(bgFill, radius = sc(2.2f), center = pt(7.5f, 6f))
                drawCircle(color, radius = sc(2.2f), center = pt(7.5f, 6f), style = st)
                drawLine(color, pt(3.5f, 14f), pt(16.5f, 14f), strokeWidth = strokeW, cap = StrokeCap.Round)
                drawCircle(bgFill, radius = sc(2.2f), center = pt(12.5f, 14f))
                drawCircle(color, radius = sc(2.2f), center = pt(12.5f, 14f), style = st)
            }
            MobileTab.Diagnostics -> {
                val pulse = Path().apply {
                    moveTo(sc(2.8f), sc(10.5f))
                    lineTo(sc(6.2f), sc(10.5f))
                    lineTo(sc(8.2f), sc(5.2f))
                    lineTo(sc(11.8f), sc(14.8f))
                    lineTo(sc(13.8f), sc(10.5f))
                    lineTo(sc(17.2f), sc(10.5f))
                }
                drawPath(pulse, color, style = st)
            }
        }
    }
}

@Composable
fun BionicSymbolGlyph(
    symbol: BionicSymbolId,
    modifier: Modifier = Modifier,
    size: Dp = 28.dp,
    gleamKey: Int = 0,
    nodeAccent: Color = MineralTheme.colors.statusOkText,
) {
    val palette = MineralTheme.colors
    val gleam = remember { Animatable(0f) }
    LaunchedEffect(gleamKey) {
        if (gleamKey > 0) {
            gleam.snapTo(0f)
            gleam.animateTo(1f, tween(MineralMetrics.DurationGleamMs / 3, easing = StandardEasing))
            gleam.animateTo(0f, tween((MineralMetrics.DurationGleamMs * 2) / 3, easing = StandardEasing))
        }
    }
    val g = gleam.value

    Canvas(modifier = modifier.size(size)) {
        val primary = palette.brandPrimary
        val onPrimary = palette.inkOnBrand
        drawBrandMark(primary, onPrimary, g)
    }
}

private fun DrawScope.drawBrandMark(primary: Color, onPrimary: Color, gleam: Float) {
    val vb = 48f
    fun sc(v: Float) = (v / vb) * size.minDimension
    fun pt(x: Float, y: Float) = Offset(sc(x), sc(y))

    val r = sc(12f)
    drawRoundRect(
        color = primary,
        topLeft = pt(2f, 2f),
        size = Size(sc(44f), sc(44f)),
        cornerRadius = CornerRadius(r, r),
    )
    if (gleam > 0.01f) {
        drawRoundRect(
            color = onPrimary.copy(alpha = 0.18f * gleam),
            topLeft = pt(2f, 2f),
            size = Size(sc(44f), sc(44f)),
            cornerRadius = CornerRadius(r, r),
        )
    }
    drawCircle(
        color = onPrimary.copy(alpha = 0.35f),
        radius = sc(13.5f),
        center = pt(24f, 24f),
        style = Stroke(width = sc(1.7f).coerceAtLeast(1.1f)),
    )
    val spark = Path().apply {
        moveTo(sc(24f), sc(12f))
        cubicTo(sc(24.6f), sc(18.8f), sc(29.2f), sc(23.4f), sc(36f), sc(24f))
        cubicTo(sc(29.2f), sc(24.6f), sc(24.6f), sc(29.2f), sc(24f), sc(36f))
        cubicTo(sc(23.4f), sc(29.2f), sc(18.8f), sc(24.6f), sc(12f), sc(24f))
        cubicTo(sc(18.8f), sc(23.4f), sc(23.4f), sc(18.8f), sc(24f), sc(12f))
        close()
    }
    drawPath(spark, color = onPrimary)
    drawCircle(color = onPrimary.copy(alpha = 0.88f), radius = sc(2.6f), center = pt(34.5f, 13.5f))
    drawCircle(color = onPrimary.copy(alpha = 0.74f), radius = sc(2.1f), center = pt(13.5f, 34.5f))
}
