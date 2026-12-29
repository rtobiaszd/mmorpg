package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val TibiaDarkColorScheme = darkColorScheme(
    primary = BrassGold,
    onPrimary = ObsidianVoid,
    secondary = ManaSapphire,
    onSecondary = ParchmentWhite,
    tertiary = DruidTeal,
    background = ObsidianVoid,
    onBackground = ParchmentWhite,
    surface = ObsidianSurface,
    onSurface = ParchmentWhite,
    surfaceVariant = ObsidianPanel,
    onSurfaceVariant = SlateMuted,
    outline = BrassGoldMuted,
    error = HealthCrimson
)

@Composable
fun TibiaMap3DTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = TibiaDarkColorScheme,
        typography = Typography,
        content = content
    )
}
