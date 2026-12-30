#!/usr/bin/env python3
"""
Generate platform design tokens, SVG symbol modules, Windows .ico, and Android vector drawables
from design-system/tokens.json and design-system/bionic-symbols.json.
Zero external dependencies (Python 3 stdlib only).
"""
from __future__ import annotations

import json
import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DS = ROOT / "design-system"


def load_tokens() -> dict:
    return json.loads((DS / "tokens.json").read_text(encoding="utf-8"))


def load_symbols() -> dict:
    return json.loads((DS / "bionic-symbols.json").read_text(encoding="utf-8"))


def resolve_ref(tokens: dict, value):
    if isinstance(value, str) and value.startswith("{") and value.endswith("}"):
        cur = tokens
        for part in value[1:-1].split("."):
            cur = cur[part]
        return cur
    return value


def camel_to_kebab(name: str) -> str:
    out = []
    for ch in name:
        if ch.isupper():
            out.append("-" + ch.lower())
        else:
            out.append(ch)
    return "".join(out)


def _emit_theme_css_vars(tokens: dict, theme_data: dict, indent: str = "  ") -> list[str]:
    lines: list[str] = []
    color_scheme = theme_data.get("colorScheme", "dark")
    lines.append(f"{indent}color-scheme: {color_scheme};")
    lines.append("")
    lines.append(f"{indent}/* Semantic Tokens */")
    for k, v in theme_data["semantic"].items():
        lines.append(f"{indent}--mb-{camel_to_kebab(k)}: {resolve_ref(tokens, v)};")
    lines.append("")
    lines.append(f"{indent}/* Surface & Interaction Tints */")
    for k, v in theme_data["surfaces"].items():
        lines.append(f"{indent}--mb-{camel_to_kebab(k)}: {resolve_ref(tokens, v)};")
    lines.append("")
    lines.append(f"{indent}/* Engraved Borders & Shallow Relief */")
    b = theme_data["border"]
    lines.append(f"{indent}--mb-border-groove: {b['groove']};")
    lines.append(f"{indent}--mb-border-etched: {b['etched']};")
    lines.append(f"{indent}--mb-border-etched-strong: {b['etchedStrong']};")
    lines.append(f"{indent}--mb-border-accent: {b['accent']};")
    lines.append(f"{indent}--mb-border-accent-strong: {b['accentStrong']};")
    lines.append(f"{indent}--mb-border-cavity: {b['cavityBottom']};")
    e = theme_data["elevation"]
    lines.append(f"{indent}--mb-relief-sm: {e['reliefSm']};")
    lines.append(f"{indent}--mb-relief-md: {e['reliefMd']};")
    lines.append(f"{indent}--mb-relief-sugilite: {e['reliefSugilite']};")
    lines.append(f"{indent}--mb-recessed: {e['recessed']};")
    lines.append(f"{indent}--mb-gleam-pulse: {e['gleamPulse']};")
    lines.append(f"{indent}--mb-modal-shadow: {e['modalShadow']};")
    return lines


def generate_desktop_css(tokens: dict) -> str:
    f = tokens["foundation"]
    c = tokens["components"]
    p = tokens["platformOverrides"]["desktop"]
    dark_theme = tokens["themes"]["dark"]
    light_theme = tokens["themes"]["light"]

    lines = [
        "/* AUTO-GENERATED from design-system/tokens.json — DO NOT EDIT MANUALLY */",
        ":root,",
        ':root[data-theme="dark"] {',
        "  /* Foundation: Color */",
    ]
    for k, v in f["color"].items():
        lines.append(f"  --mb-f-{camel_to_kebab(k)}: {v};")
    lines.append("")
    lines.extend(_emit_theme_css_vars(tokens, dark_theme, indent="  "))
    lines.append("")
    lines.append("  /* Typography */")
    t = f["typography"]
    lines.append(f"  --mb-font-display: {t['familyDisplay']};")
    lines.append(f"  --mb-font-body: {t['familyBody']};")
    lines.append(f"  --mb-font-mono: {t['familyMono']};")
    lines.append(f"  --mb-text-editorial-xl: {t['sizeEditorialXl']}px;")
    lines.append(f"  --mb-text-editorial-lg: {t['sizeEditorialLg']}px;")
    lines.append(f"  --mb-text-section: {t['sizeSection']}px;")
    lines.append(f"  --mb-text-body: {p['bodySize']}px;")
    lines.append(f"  --mb-text-caption: {t['sizeCaption']}px;")
    lines.append(f"  --mb-text-micro: {t['sizeMicro']}px;")
    lines.append(f"  --mb-leading-tight: {t['lineHeightTight']};")
    lines.append(f"  --mb-leading-normal: {t['lineHeightNormal']};")
    lines.append(f"  --mb-leading-relaxed: {t['lineHeightRelaxed']};")
    lines.append(f"  --mb-tracking-editorial: {t['trackingEditorial']};")
    lines.append(f"  --mb-tracking-index: {t['trackingIndex']};")
    lines.append("")
    lines.append("  /* Spacing & Geometry */")
    for k, v in f["spacing"].items():
        lines.append(f"  --mb-space-{k}: {v}px;")
    for k, v in f["radius"].items():
        lines.append(f"  --mb-radius-{k}: {v}px;")
    lines.append("")
    lines.append("  /* Mechanical Rhythm Motion */")
    m = f["motion"]
    lines.append(f"  --mb-dur-snap: {m['durationSnapMs']}ms;")
    lines.append(f"  --mb-dur-transition: {m['durationTransitionMs']}ms;")
    lines.append(f"  --mb-dur-gleam: {m['durationGleamMs']}ms;")
    lines.append(f"  --mb-ease-mechanical: {m['easingMechanical']};")
    lines.append(f"  --mb-ease-decel: {m['easingDecel']};")
    lines.append("")
    lines.append("  /* Desktop Component Metrics */")
    lines.append(f"  --mb-rail-width: {c['navRailWidth']}px;")
    lines.append(f"  --mb-rail-compact-width: {c['navRailCompactWidth']}px;")
    lines.append(f"  --mb-control-height: {c['controlHeightDesktop']}px;")
    lines.append(f"  --mb-input-height: {c['inputHeightDesktop']}px;")
    lines.append(f"  --mb-outer-pad: {p['outerPadding']}px;")
    lines.append("}")
    lines.append("")
    lines.append('/* Light Theme: Google Material 3 Light */')
    lines.append(':root[data-theme="light"] {')
    lines.extend(_emit_theme_css_vars(tokens, light_theme, indent="  "))
    lines.append("}")
    lines.append("")
    lines.append("/* Pre-hydration OS light preference fallback when data-theme is unset */")
    lines.append("@media (prefers-color-scheme: light) {")
    lines.append("  :root:not([data-theme]) {")
    lines.extend(_emit_theme_css_vars(tokens, light_theme, indent="    "))
    lines.append("  }")
    lines.append("}")
    lines.append("")
    return "\n".join(lines)


def generate_desktop_symbols_ts(symbols: dict) -> str:
    payload = json.dumps(symbols["symbols"], ensure_ascii=False, indent=2)
    return (
        "// AUTO-GENERATED from design-system/bionic-symbols.json — DO NOT EDIT MANUALLY\n"
        "export interface BionicElement {\n"
        "  tag: 'path' | 'circle' | 'line' | 'polygon' | 'rect';\n"
        "  attrs: Record<string, string>;\n"
        "}\n\n"
        "export interface BionicSymbolSpec {\n"
        "  id: string;\n"
        "  index?: string;\n"
        "  title: string;\n"
        "  motif?: string;\n"
        "  viewBox: string;\n"
        "  elements: BionicElement[];\n"
        "}\n\n"
        f"export const BIONIC_SYMBOLS: Record<string, BionicSymbolSpec> = {payload};\n"
    )


def hex_to_kotlin_color(hex_str: str) -> str:
    h = hex_str.lstrip("#")
    if len(h) == 6:
        return f"Color(0xFF{h.upper()})"
    if len(h) == 8:
        return f"Color(0x{h.upper()})"
    raise ValueError(f"Unsupported color: {hex_str}")


def _kotlin_argb(val: str) -> str:
    if val.startswith("0x") or val.startswith("0X"):
        return f"Color({val})"
    return hex_to_kotlin_color(val)


def _format_android_palette(tokens: dict, name: str, is_dark: bool, theme_data: dict) -> str:
    s = theme_data["semantic"]
    a = theme_data["android"]

    def sc(key: str) -> str:
        return hex_to_kotlin_color(resolve_ref(tokens, s[key]))

    def ac(key: str) -> str:
        return _kotlin_argb(a[key])

    return f"""val {name} = MineralPalette(
    isDark = {"true" if is_dark else "false"},
    bgRecessed = {sc('bgRecessed')},
    bgMonolith = {sc('bgMonolith')},
    bgChannel = {sc('bgChannel')},
    surfaceCeramic = {sc('surfaceCeramic')},
    surfaceCeramicRaised = {sc('surfaceCeramicRaised')},
    surfaceCeramicHover = {sc('surfaceCeramicHover')},
    inkPrimary = {sc('inkPrimary')},
    inkSecondary = {sc('inkSecondary')},
    inkMuted = {sc('inkMuted')},
    inkDisabled = {sc('inkDisabled')},
    inkOnBrand = {sc('inkOnBrand')},
    brandPrimary = {sc('brandPrimary')},
    brandHover = {sc('brandHover')},
    brandPressed = {sc('brandPressed')},
    brandHighlight = {sc('brandHighlight')},
    brandPale = {sc('brandPale')},
    brandSurface = {ac('brandSurface')},
    brandGleam = {ac('brandGleam')},
    statusOk = {sc('statusOk')},
    statusOkText = {sc('statusOkText')},
    statusOkSurface = {sc('statusOkSurface')},
    statusWarn = {sc('statusWarn')},
    statusWarnText = {sc('statusWarnText')},
    statusWarnSurface = {sc('statusWarnSurface')},
    statusError = {sc('statusError')},
    statusErrorText = {sc('statusErrorText')},
    statusErrorSurface = {sc('statusErrorSurface')},
    statusIdle = {sc('statusIdle')},
    statusIdleText = {sc('statusIdleText')},
    statusIdleSurface = {sc('statusIdleSurface')},
    groove = {ac('groove')},
    etched = {ac('etched')},
    reliefTopEdge = {ac('reliefTopEdge')},
    cavityEdge = {ac('cavityEdge')},
    accentRim = {ac('accentRim')},
    switchCheckedTrack = {ac('switchCheckedTrack')},
    switchThumb = {ac('switchThumb')},
    switchThumbChecked = {ac('switchThumbChecked')},
    glyphLine = {ac('glyphLine')},
    glyphCore = {ac('glyphCore')},
)"""


def generate_android_tokens_kt(tokens: dict) -> str:
    f = tokens["foundation"]["color"]
    s = tokens["semantic"]
    r = tokens["foundation"]["radius"]
    m = tokens["foundation"]["motion"]
    p = tokens["platformOverrides"]["mobile"]
    dark_t = tokens["themes"]["dark"]
    light_t = tokens["themes"]["light"]

    def sem_color(key: str) -> str:
        val = resolve_ref(tokens, s[key])
        if val.startswith("#"):
            return hex_to_kotlin_color(val)
        return val

    dark_palette_block = _format_android_palette(tokens, "MineralDarkPalette", True, dark_t)
    light_palette_block = _format_android_palette(tokens, "MineralLightPalette", False, light_t)

    return f"""// AUTO-GENERATED from design-system/tokens.json — DO NOT EDIT MANUALLY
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

{dark_palette_block}

{light_palette_block}

val LocalMineralPalette = staticCompositionLocalOf {{ MineralDarkPalette }}

object MineralTheme {{
    val colors: MineralPalette
        @Composable
        @ReadOnlyComposable
        get() = LocalMineralPalette.current
}}

object MineralColors {{
    // Dark Foundation Matte Ceramic Scale (70%)
    val Charcoal950 = {hex_to_kotlin_color(f['charcoal950'])}
    val Charcoal900 = {hex_to_kotlin_color(f['charcoal900'])}
    val Charcoal850 = {hex_to_kotlin_color(f['charcoal850'])}
    val Ceramic800 = {hex_to_kotlin_color(f['ceramic800'])}
    val Ceramic700 = {hex_to_kotlin_color(f['ceramic700'])}
    val Ceramic600 = {hex_to_kotlin_color(f['ceramic600'])}
    val Ceramic500 = {hex_to_kotlin_color(f['ceramic500'])}

    // Light Foundation Porcelain Quartzite Scale (70%)
    val Porcelain000 = {hex_to_kotlin_color(f['porcelain000'])}
    val Porcelain050 = {hex_to_kotlin_color(f['porcelain050'])}
    val Porcelain100 = {hex_to_kotlin_color(f['porcelain100'])}
    val Porcelain150 = {hex_to_kotlin_color(f['porcelain150'])}
    val Porcelain200 = {hex_to_kotlin_color(f['porcelain200'])}
    val Porcelain250 = {hex_to_kotlin_color(f['porcelain250'])}
    val Porcelain300 = {hex_to_kotlin_color(f['porcelain300'])}

    // Brand Sugilite Mineral Scale (10%)
    val Sugilite800 = {hex_to_kotlin_color(f['sugilite800'])}
    val Sugilite750 = {hex_to_kotlin_color(f['sugilite750'])}
    val Sugilite700 = {hex_to_kotlin_color(f['sugilite700'])}
    val Sugilite650 = {hex_to_kotlin_color(f['sugilite650'])}
    val Sugilite600 = {hex_to_kotlin_color(f['sugilite600'])}
    val Sugilite500 = {hex_to_kotlin_color(f['sugilite500'])}
    val Sugilite400 = {hex_to_kotlin_color(f['sugilite400'])}
    val MistViolet300 = {hex_to_kotlin_color(f['mistViolet300'])}
    val MistViolet200 = {hex_to_kotlin_color(f['mistViolet200'])}
    val BrandSurface = {_kotlin_argb(dark_t['android']['brandSurface'])}
    val BrandGleam = {_kotlin_argb(dark_t['android']['brandGleam'])}

    // Bone White & Obsidian Mineral Ink (20%)
    val Bone100 = {hex_to_kotlin_color(f['bone100'])}
    val Bone200 = {hex_to_kotlin_color(f['bone200'])}
    val Ash400 = {hex_to_kotlin_color(f['ash400'])}
    val Ash500 = {hex_to_kotlin_color(f['ash500'])}
    val Obsidian900 = {hex_to_kotlin_color(f['obsidian900'])}
    val Obsidian700 = {hex_to_kotlin_color(f['obsidian700'])}
    val Obsidian500 = {hex_to_kotlin_color(f['obsidian500'])}
    val Obsidian300 = {hex_to_kotlin_color(f['obsidian300'])}

    // Independent Semantic Status Colors (Dark Defaults)
    val StatusOk = {sem_color('statusOk')}
    val StatusOkText = {sem_color('statusOkText')}
    val StatusOkSurface = {sem_color('statusOkSurface')}

    val StatusWarn = {sem_color('statusWarn')}
    val StatusWarnText = {sem_color('statusWarnText')}
    val StatusWarnSurface = {sem_color('statusWarnSurface')}

    val StatusError = {sem_color('statusError')}
    val StatusErrorText = {sem_color('statusErrorText')}
    val StatusErrorSurface = {sem_color('statusErrorSurface')}

    val StatusIdle = {sem_color('statusIdle')}
    val StatusIdleText = {sem_color('statusIdleText')}
    val StatusIdleSurface = {sem_color('statusIdleSurface')}

    // Engraved Grooves & Chamfer Highlights (Dark Defaults)
    val Groove = {_kotlin_argb(dark_t['android']['groove'])}
    val Etched = {_kotlin_argb(dark_t['android']['etched'])}
    val ReliefTopEdge = {_kotlin_argb(dark_t['android']['reliefTopEdge'])}
    val CavityEdge = {_kotlin_argb(dark_t['android']['cavityEdge'])}
    val AccentRim = {_kotlin_argb(dark_t['android']['accentRim'])}
}}

object MineralMetrics {{
    val RadiusXs = {r['xs']}.dp
    val RadiusSm = {r['sm']}.dp
    val RadiusMd = {r['md']}.dp
    val RadiusLg = {r['lg']}.dp

    val OuterPadding = {p['outerPadding']}.dp
    val SectionGap = {p['sectionGap']}.dp
    val MinTouchTarget = {p['minTouchTargetDp']}.dp
    val BottomBarHeight = {p['bottomBarHeightDp']}.dp
    val NavRailThreshold = {p['navRailThresholdDp']}.dp

    const val DurationSnapMs = {m['durationSnapMs']}
    const val DurationTransitionMs = {m['durationTransitionMs']}
    const val DurationGleamMs = {m['durationGleamMs']}
}}
"""


# --- Pure-Python PNG-in-ICO Brand Icon Renderer (AIS Monolith Bloom) ---

def _blend(buf: bytearray, w: int, h: int, x: int, y: int, rgba: tuple[int, int, int, float]):
    if x < 0 or y < 0 or x >= w or y >= h:
        return
    r, g, b, a = rgba
    if a <= 0.0:
        return
    idx = (y * w + x) * 4
    dr, dg, db, da = buf[idx], buf[idx + 1], buf[idx + 2], buf[idx + 3] / 255.0
    out_a = a + da * (1.0 - a)
    if out_a <= 1e-6:
        return
    buf[idx] = int(min(255, (r * a + dr * da * (1.0 - a)) / out_a))
    buf[idx + 1] = int(min(255, (g * a + dg * da * (1.0 - a)) / out_a))
    buf[idx + 2] = int(min(255, (b * a + db * da * (1.0 - a)) / out_a))
    buf[idx + 3] = int(min(255, out_a * 255.0))


def _dist_seg(px: float, py: float, x1: float, y1: float, x2: float, y2: float) -> float:
    dx, dy = x2 - x1, y2 - y1
    l2 = dx * dx + dy * dy
    if l2 == 0.0:
        return math.hypot(px - x1, py - y1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / l2))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


def _draw_line(buf: bytearray, size: int, p1, p2, width: float, rgb: tuple[int, int, int], alpha: float = 1.0):
    scale = size / 48.0
    x1, y1 = p1[0] * scale, p1[1] * scale
    x2, y2 = p2[0] * scale, p2[1] * scale
    half = max(0.65, (width * scale) / 2.0)
    min_x = max(0, int(min(x1, x2) - half - 2))
    max_x = min(size - 1, int(max(x1, x2) + half + 2))
    min_y = max(0, int(min(y1, y2) - half - 2))
    max_y = min(size - 1, int(max(y1, y2) + half + 2))
    for y in range(min_y, max_y + 1):
        for x in range(min_x, max_x + 1):
            d = _dist_seg(x + 0.5, y + 0.5, x1, y1, x2, y2)
            cov = max(0.0, min(1.0, half + 0.65 - d)) * alpha
            if cov > 0:
                _blend(buf, size, size, x, y, (rgb[0], rgb[1], rgb[2], cov))


def _draw_circle(buf: bytearray, size: int, cx: float, cy: float, r: float, rgb: tuple[int, int, int], fill: bool = True, stroke: float = 1.2, alpha: float = 1.0):
    scale = size / 48.0
    sx, sy, sr = cx * scale, cy * scale, r * scale
    half = max(0.6, (stroke * scale) / 2.0)
    pad = sr + half + 2
    for y in range(max(0, int(sy - pad)), min(size, int(sy + pad) + 1)):
        for x in range(max(0, int(sx - pad)), min(size, int(sx + pad) + 1)):
            d = math.hypot(x + 0.5 - sx, y + 0.5 - sy)
            if fill:
                cov = max(0.0, min(1.0, sr + 0.55 - d)) * alpha
            else:
                cov = max(0.0, min(1.0, half + 0.55 - abs(d - sr))) * alpha
            if cov > 0:
                _blend(buf, size, size, x, y, (rgb[0], rgb[1], rgb[2], cov))


def _sd_rounded_rect(px: float, py: float, cx: float, cy: float, hx: float, hy: float, r: float) -> float:
    dx = abs(px - cx) - (hx - r)
    dy = abs(py - cy) - (hy - r)
    return math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - r


def _sd_four_point_spark(px: float, py: float, cx: float, cy: float, radius: float) -> float:
    """Smooth astroid / Gemini-inspired 4-point star signed distance approximation."""
    ax = abs(px - cx) / radius
    ay = abs(py - cy) / radius
    # Superellipse with p = 0.58 gives a crisp, balanced Material spark silhouette.
    v = (ax ** 0.58 + ay ** 0.58) ** (1.0 / 0.58) - 1.0
    return v * radius * 0.45


def _render_brand_png(size: int) -> bytes:
    buf = bytearray(size * size * 4)
    scale = size / 48.0
    # 1. Google Material 3 rounded squircle badge (#0B57D0 -> #1A73E8)
    for y in range(size):
        for x in range(size):
            px, py = (x + 0.5) / scale, (y + 0.5) / scale
            sd = _sd_rounded_rect(px, py, 24.0, 24.0, 21.5, 21.5, 11.0) * scale
            cov = max(0.0, min(1.0, 0.55 - sd))
            if cov > 0:
                t = max(0.0, min(1.0, (px * 0.35 + py * 0.65) / 48.0))
                r = int(26 - t * 15)   # #1A73E8 -> #0B57D0
                g = int(115 - t * 28)
                b = int(232 - t * 24)
                _blend(buf, size, size, x, y, (r, g, b, cov))

    # 2. Subtle bridge ring connecting local client <-> AI Studio
    _draw_circle(buf, size, 24.0, 24.0, 13.0, (211, 227, 253), fill=False, stroke=1.6, alpha=0.45)

    # 3. Crisp centered 4-point Material spark in pure white
    for y in range(size):
        for x in range(size):
            px, py = (x + 0.5) / scale, (y + 0.5) / scale
            sd_spark = _sd_four_point_spark(px, py, 24.0, 24.0, 11.5) * scale
            cov = max(0.0, min(1.0, 0.6 - sd_spark))
            if cov > 0:
                _blend(buf, size, size, x, y, (255, 255, 255, cov))

    # 4. Pair of clean bridge nodes (top-right & bottom-left)
    _draw_circle(buf, size, 34.0, 14.0, 2.8, (211, 227, 253), fill=True, alpha=0.98)
    _draw_circle(buf, size, 14.0, 34.0, 2.4, (211, 227, 253), fill=True, alpha=0.88)

    # Encode PNG
    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw.append(0)
        raw.extend(buf[y * stride : (y + 1) * stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def write_windows_ico(dest: Path):
    sizes = [16, 24, 32, 48, 64, 256]
    pngs = [_render_brand_png(sz) for sz in sizes]
    header = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    entries = bytearray()
    for sz, png in zip(sizes, pngs):
        dim = 0 if sz == 256 else sz
        entries.extend(struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png), offset))
        offset += len(png)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(header + bytes(entries) + b"".join(pngs))


def write_android_drawables(res_dir: Path):
    drawable = res_dir / "drawable"
    mipmap = res_dir / "mipmap-anydpi-v26"
    drawable.mkdir(parents=True, exist_ok=True)
    mipmap.mkdir(parents=True, exist_ok=True)

    (drawable / "ic_launcher_background.xml").write_text(
        """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:fillColor="#0B57D0" android:pathData="M0,0h108v108h-108z" />
    <path android:fillColor="#1A73E8" android:pathData="M0,0 L108,0 L108,68 Q54,96 0,58 Z" />
</vector>
""",
        encoding="utf-8",
    )

    (drawable / "ic_launcher_foreground.xml").write_text(
        """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Subtle connection orbit -->
    <path
        android:fillColor="#00000000"
        android:strokeColor="#70D3E3FD"
        android:strokeWidth="2.4"
        android:pathData="M54,31 A23,23 0 1,1 53.99,31 Z" />
    <!-- Material 4-point spark -->
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M54,32 C54.8,44.5 63.5,53.2 76,54 C63.5,54.8 54.8,63.5 54,76 C53.2,63.5 44.5,54.8 32,54 C44.5,53.2 53.2,44.5 54,32 Z" />
    <!-- Bridge nodes -->
    <path android:fillColor="#D3E3FD" android:pathData="M71.5,33.5 A4,4 0 1,1 71.49,33.5 Z" />
    <path android:fillColor="#D3E3FD" android:pathData="M36.5,68.5 A3.5,3.5 0 1,1 36.49,68.5 Z" />
</vector>
""",
        encoding="utf-8",
    )

    (drawable / "ic_stat_ais_bloom.xml").write_text(
        """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,3 C12.4,8.6 15.4,11.6 21,12 C15.4,12.4 12.4,15.4 12,21 C11.6,15.4 8.6,12.4 3,12 C8.6,11.6 11.6,8.6 12,3 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M18.2,4.3 A1.6,1.6 0 1,1 18.19,4.3 Z" />
</vector>
""",
        encoding="utf-8",
    )

    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_stat_ais_bloom" />
</adaptive-icon>
"""
    (mipmap / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (mipmap / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")


def main():
    tokens = load_tokens()
    symbols = load_symbols()

    desktop_design = ROOT / "desktop-ui" / "src" / "design"
    desktop_design.mkdir(parents=True, exist_ok=True)
    (desktop_design / "tokens.css").write_text(generate_desktop_css(tokens), encoding="utf-8")
    (desktop_design / "symbols.ts").write_text(generate_desktop_symbols_ts(symbols), encoding="utf-8")

    android_theme = ROOT / "android" / "app" / "src" / "main" / "java" / "app" / "ais" / "local" / "companion" / "ui" / "theme"
    android_theme.mkdir(parents=True, exist_ok=True)
    (android_theme / "MineralTokens.kt").write_text(generate_android_tokens_kt(tokens), encoding="utf-8")

    write_windows_ico(ROOT / "windows" / "ais-companion.ico")
    write_android_drawables(ROOT / "android" / "app" / "src" / "main" / "res")
    print("Generated Material 3 design tokens, symbols, Windows .ico, and Android drawables.")


if __name__ == "__main__":
    main()
