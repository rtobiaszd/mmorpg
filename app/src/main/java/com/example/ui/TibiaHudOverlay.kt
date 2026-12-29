package com.example.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CenterFocusStrong
import androidx.compose.material.icons.rounded.GridOff
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Map
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.model.SpellSpec
import com.example.model.ViewerHudState
import com.example.model.Vocation
import com.example.ui.theme.BrassGold
import com.example.ui.theme.BrassGoldMuted
import com.example.ui.theme.HealthCrimson
import com.example.ui.theme.HealthCrimsonDark
import com.example.ui.theme.ManaSapphire
import com.example.ui.theme.ManaSapphireDark
import com.example.ui.theme.ObsidianPanel
import com.example.ui.theme.ObsidianVoid
import com.example.ui.theme.ParchmentWhite
import com.example.ui.theme.SlateMuted

@Composable
fun TibiaHudOverlay(
    state: ViewerHudState,
    onSelectVocation: (Vocation) -> Unit,
    onCastSpell: (Int) -> Unit,
    onLoadPngClick: () -> Unit,
    onResetDefaultMapClick: () -> Unit,
    onToggleGridClick: () -> Unit,
    onResetCameraClick: () -> Unit,
    onZoomInClick: () -> Unit,
    onZoomOutClick: () -> Unit,
    onCycleGraphicsPresetClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 10.dp, vertical = 8.dp)
    ) {
        val isCompactPortrait = maxWidth < 600.dp

        if (isCompactPortrait) {
            PortraitHudLayout(
                state = state,
                onSelectVocation = onSelectVocation,
                onCastSpell = onCastSpell,
                onLoadPngClick = onLoadPngClick,
                onResetDefaultMapClick = onResetDefaultMapClick,
                onToggleGridClick = onToggleGridClick,
                onResetCameraClick = onResetCameraClick,
                onZoomInClick = onZoomInClick,
                onZoomOutClick = onZoomOutClick,
                onCycleGraphicsPresetClick = onCycleGraphicsPresetClick
            )
        } else {
            WideHudLayout(
                state = state,
                onSelectVocation = onSelectVocation,
                onCastSpell = onCastSpell,
                onLoadPngClick = onLoadPngClick,
                onResetDefaultMapClick = onResetDefaultMapClick,
                onToggleGridClick = onToggleGridClick,
                onResetCameraClick = onResetCameraClick,
                onZoomInClick = onZoomInClick,
                onZoomOutClick = onZoomOutClick,
                onCycleGraphicsPresetClick = onCycleGraphicsPresetClick
            )
        }
    }
}

@Composable
private fun PortraitHudLayout(
    state: ViewerHudState,
    onSelectVocation: (Vocation) -> Unit,
    onCastSpell: (Int) -> Unit,
    onLoadPngClick: () -> Unit,
    onResetDefaultMapClick: () -> Unit,
    onToggleGridClick: () -> Unit,
    onResetCameraClick: () -> Unit,
    onZoomInClick: () -> Unit,
    onZoomOutClick: () -> Unit,
    onCycleGraphicsPresetClick: () -> Unit
) {
    Box(modifier = Modifier.fillMaxSize()) {
        // TOP STACK: Vocation & HP/MP Card + Map Controls
        Column(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Vocation + HP/MP Card
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = ObsidianPanel,
                border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.65f)),
                shadowElevation = 6.dp
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Row 1: Vocation Selector Pills (EK, RP, MS, ED)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Vocation.entries.forEach { voc ->
                            VocationPill(
                                voc = voc,
                                selected = voc == state.vocation,
                                onClick = { onSelectVocation(voc) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    // Row 2: Active Vocation + Target + Coordinates
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(
                                text = state.vocation.displayName,
                                style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp),
                                color = state.vocation.accentColor,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            AnimatedVisibility(
                                visible = state.targetName.isNotEmpty(),
                                enter = fadeIn(),
                                exit = fadeOut()
                            ) {
                                Text(
                                    text = state.targetName,
                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                    color = HealthCrimson,
                                    modifier = Modifier
                                        .background(HealthCrimsonDark.copy(alpha = 0.78f), RoundedCornerShape(6.dp))
                                        .padding(horizontal = 6.dp, vertical = 2.dp),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Text(
                            text = "XYZ (${state.x},${state.y},${state.z})",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                            color = BrassGold,
                            modifier = Modifier.testTag("coords_text")
                        )
                    }

                    // Row 3: HP & MP Bars side-by-side for vertical compactness
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        ResourceMeterBar(
                            label = stringResource(R.string.label_hp),
                            current = state.hp,
                            max = state.maxHp,
                            fillColor = HealthCrimson,
                            trackColor = HealthCrimsonDark,
                            modifier = Modifier.weight(1f)
                        )
                        ResourceMeterBar(
                            label = stringResource(R.string.label_mp),
                            current = state.mp,
                            max = state.maxMp,
                            fillColor = ManaSapphire,
                            trackColor = ManaSapphireDark,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Control Row: Load PNG, Default Map (optional), Grid, Zoom - / +
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    HudActionPill(
                        icon = Icons.Rounded.Image,
                        label = stringResource(R.string.action_load_png),
                        contentDescription = stringResource(R.string.cd_load_minimap),
                        active = false,
                        testTag = "btn_load_png",
                        compact = true,
                        onClick = onLoadPngClick
                    )

                    if (state.isCustomMapLoaded) {
                        HudIconButton(
                            icon = Icons.Rounded.Map,
                            contentDescription = stringResource(R.string.cd_default_map),
                            active = false,
                            testTag = "btn_default_map",
                            onClick = onResetDefaultMapClick
                        )
                    }

                    HudActionPill(
                        icon = if (state.gridVisible) Icons.Rounded.GridOn else Icons.Rounded.GridOff,
                        label = stringResource(R.string.action_grid),
                        contentDescription = stringResource(R.string.cd_toggle_grid),
                        active = state.gridVisible,
                        testTag = "btn_toggle_grid",
                        compact = true,
                        onClick = onToggleGridClick
                    )
                }

                ZoomControlPair(
                    onZoomInClick = onZoomInClick,
                    onZoomOutClick = onZoomOutClick
                )
            }

            // SQM Info Chip + Graphics Preset Pill
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    modifier = Modifier.weight(1f, fill = false),
                    shape = RoundedCornerShape(8.dp),
                    color = ObsidianPanel,
                    border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.45f))
                ) {
                    Text(
                        text = "${state.lastTileType} (${state.lastTileX}, ${state.lastTileY})",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                        color = ParchmentWhite,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier
                            .padding(horizontal = 8.dp, vertical = 6.dp)
                            .testTag("sqm_info_text")
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                HudActionPill(
                    icon = Icons.Rounded.Tune,
                    label = state.graphicsPreset.label,
                    contentDescription = stringResource(R.string.cd_graphics_preset),
                    active = true,
                    testTag = "btn_graphics_preset",
                    compact = true,
                    onClick = onCycleGraphicsPresetClick
                )
            }
        }

        // BOTTOM: Portrait Full-Width Spell Hotbar + Reset Camera
        PortraitBottomHotbar(
            vocation = state.vocation,
            currentMp = state.mp,
            onCastSpell = onCastSpell,
            onResetCameraClick = onResetCameraClick,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
        )
    }
}

@Composable
private fun WideHudLayout(
    state: ViewerHudState,
    onSelectVocation: (Vocation) -> Unit,
    onCastSpell: (Int) -> Unit,
    onLoadPngClick: () -> Unit,
    onResetDefaultMapClick: () -> Unit,
    onToggleGridClick: () -> Unit,
    onResetCameraClick: () -> Unit,
    onZoomInClick: () -> Unit,
    onZoomOutClick: () -> Unit,
    onCycleGraphicsPresetClick: () -> Unit
) {
    Box(modifier = Modifier.fillMaxSize()) {
        TopLeftVocationPanel(
            state = state,
            onSelectVocation = onSelectVocation,
            modifier = Modifier.align(Alignment.TopStart)
        )

        TopRightControlPanel(
            state = state,
            onLoadPngClick = onLoadPngClick,
            onResetDefaultMapClick = onResetDefaultMapClick,
            onToggleGridClick = onToggleGridClick,
            onZoomInClick = onZoomInClick,
            onZoomOutClick = onZoomOutClick,
            onCycleGraphicsPresetClick = onCycleGraphicsPresetClick,
            modifier = Modifier.align(Alignment.TopEnd)
        )

        WideBottomHotbar(
            vocation = state.vocation,
            currentMp = state.mp,
            onCastSpell = onCastSpell,
            onResetCameraClick = onResetCameraClick,
            modifier = Modifier.align(Alignment.BottomCenter)
        )
    }
}

@Composable
private fun VocationPill(
    voc: Vocation,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .testTag("voc_${voc.code.lowercase()}")
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(8.dp),
        color = if (selected) voc.accentColor.copy(alpha = 0.24f) else ObsidianVoid.copy(alpha = 0.72f),
        border = BorderStroke(
            width = if (selected) 1.5.dp else 1.dp,
            color = if (selected) voc.accentColor else SlateMuted.copy(alpha = 0.3f)
        )
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = voc.code,
                style = MaterialTheme.typography.labelLarge,
                color = if (selected) voc.accentColor else SlateMuted,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
private fun TopLeftVocationPanel(
    state: ViewerHudState,
    onSelectVocation: (Vocation) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.widthIn(min = 240.dp, max = 300.dp),
        shape = RoundedCornerShape(12.dp),
        color = ObsidianPanel,
        border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.65f)),
        shadowElevation = 6.dp
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Vocation.entries.forEach { voc ->
                    VocationPill(
                        voc = voc,
                        selected = voc == state.vocation,
                        onClick = { onSelectVocation(voc) }
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = state.vocation.displayName,
                    style = MaterialTheme.typography.titleMedium,
                    color = state.vocation.accentColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                AnimatedVisibility(
                    visible = state.targetName.isNotEmpty(),
                    enter = fadeIn(),
                    exit = fadeOut()
                ) {
                    Text(
                        text = state.targetName,
                        style = MaterialTheme.typography.labelSmall,
                        color = HealthCrimson,
                        modifier = Modifier
                            .background(HealthCrimsonDark.copy(alpha = 0.75f), RoundedCornerShape(6.dp))
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            ResourceMeterBar(
                label = stringResource(R.string.label_hp),
                current = state.hp,
                max = state.maxHp,
                fillColor = HealthCrimson,
                trackColor = HealthCrimsonDark
            )

            ResourceMeterBar(
                label = stringResource(R.string.label_mp),
                current = state.mp,
                max = state.maxMp,
                fillColor = ManaSapphire,
                trackColor = ManaSapphireDark
            )
        }
    }
}

@Composable
private fun ResourceMeterBar(
    label: String,
    current: Int,
    max: Int,
    fillColor: Color,
    trackColor: Color,
    modifier: Modifier = Modifier
) {
    val ratio = (current.toFloat() / max.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    val animatedRatio by animateFloatAsState(
        targetValue = ratio,
        animationSpec = spring(stiffness = 380f),
        label = "bar_$label"
    )

    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
            color = ParchmentWhite,
            modifier = Modifier.width(20.dp)
        )
        Box(
            modifier = Modifier
                .weight(1f)
                .height(14.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(trackColor.copy(alpha = 0.85f))
                .border(1.dp, Color.White.copy(alpha = 0.16f), RoundedCornerShape(4.dp))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(animatedRatio)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(fillColor.copy(alpha = 0.85f), fillColor)
                        )
                    )
            )
            Text(
                text = "$current/$max",
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                color = ParchmentWhite,
                modifier = Modifier.align(Alignment.Center)
            )
        }
    }
}

@Composable
private fun TopRightControlPanel(
    state: ViewerHudState,
    onLoadPngClick: () -> Unit,
    onResetDefaultMapClick: () -> Unit,
    onToggleGridClick: () -> Unit,
    onZoomInClick: () -> Unit,
    onZoomOutClick: () -> Unit,
    onCycleGraphicsPresetClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.End,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = ObsidianPanel,
            border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.6f)),
            shadowElevation = 6.dp
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "XYZ (${state.x}, ${state.y}, ${state.z})",
                    style = MaterialTheme.typography.labelSmall,
                    color = BrassGold,
                    modifier = Modifier.testTag("coords_text")
                )
                Text(
                    text = "|",
                    style = MaterialTheme.typography.labelSmall,
                    color = SlateMuted.copy(alpha = 0.5f)
                )
                Text(
                    text = "${state.lastTileType} (${state.lastTileX}, ${state.lastTileY})",
                    style = MaterialTheme.typography.labelSmall,
                    color = ParchmentWhite,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .widthIn(max = 180.dp)
                        .testTag("sqm_info_text")
                )
            }
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (state.isCustomMapLoaded) {
                HudActionPill(
                    icon = Icons.Rounded.Map,
                    label = stringResource(R.string.action_default_map),
                    contentDescription = stringResource(R.string.cd_default_map),
                    active = false,
                    testTag = "btn_default_map",
                    compact = false,
                    onClick = onResetDefaultMapClick
                )
            }

            HudActionPill(
                icon = Icons.Rounded.Image,
                label = stringResource(R.string.action_load_png),
                contentDescription = stringResource(R.string.cd_load_minimap),
                active = false,
                testTag = "btn_load_png",
                compact = false,
                onClick = onLoadPngClick
            )

            HudActionPill(
                icon = if (state.gridVisible) Icons.Rounded.GridOn else Icons.Rounded.GridOff,
                label = stringResource(R.string.action_grid),
                contentDescription = stringResource(R.string.cd_toggle_grid),
                active = state.gridVisible,
                testTag = "btn_toggle_grid",
                compact = false,
                onClick = onToggleGridClick
            )

            HudActionPill(
                icon = Icons.Rounded.Tune,
                label = state.graphicsPreset.label,
                contentDescription = stringResource(R.string.cd_graphics_preset),
                active = true,
                testTag = "btn_graphics_preset",
                compact = false,
                onClick = onCycleGraphicsPresetClick
            )

            ZoomControlPair(
                onZoomInClick = onZoomInClick,
                onZoomOutClick = onZoomOutClick
            )
        }
    }
}

@Composable
private fun ZoomControlPair(
    onZoomInClick: () -> Unit,
    onZoomOutClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = ObsidianPanel,
        border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.5f))
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .testTag("btn_zoom_out")
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clickable(onClick = onZoomOutClick),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Remove,
                    contentDescription = stringResource(R.string.cd_zoom_out),
                    tint = ParchmentWhite,
                    modifier = Modifier.size(20.dp)
                )
            }
            Box(
                modifier = Modifier
                    .width(1.dp)
                    .height(24.dp)
                    .background(SlateMuted.copy(alpha = 0.3f))
            )
            Box(
                modifier = Modifier
                    .testTag("btn_zoom_in")
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clickable(onClick = onZoomInClick),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = stringResource(R.string.cd_zoom_in),
                    tint = ParchmentWhite,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}

@Composable
private fun HudIconButton(
    icon: ImageVector,
    contentDescription: String,
    active: Boolean,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .testTag(testTag)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = if (active) BrassGold.copy(alpha = 0.22f) else ObsidianPanel,
        border = BorderStroke(
            width = 1.dp,
            color = if (active) BrassGold else BrassGoldMuted.copy(alpha = 0.5f)
        ),
        shadowElevation = 4.dp
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = if (active) BrassGold else ParchmentWhite,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@Composable
private fun HudActionPill(
    icon: ImageVector,
    label: String,
    contentDescription: String,
    active: Boolean,
    testTag: String,
    compact: Boolean,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .testTag(testTag)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = if (active) BrassGold.copy(alpha = 0.22f) else ObsidianPanel,
        border = BorderStroke(
            width = 1.dp,
            color = if (active) BrassGold else BrassGoldMuted.copy(alpha = 0.5f)
        ),
        shadowElevation = 4.dp
    ) {
        Row(
            modifier = Modifier.padding(horizontal = if (compact) 10.dp else 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = if (active) BrassGold else ParchmentWhite,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = if (active) BrassGold else ParchmentWhite,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun PortraitBottomHotbar(
    vocation: Vocation,
    currentMp: Int,
    onCastSpell: (Int) -> Unit,
    onResetCameraClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = ObsidianPanel,
        border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.7f)),
        shadowElevation = 8.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            vocation.spells.forEachIndexed { index, spell ->
                PortraitSpellHotbarButton(
                    spell = spell,
                    hasMana = currentMp >= spell.manaCost,
                    slotIndex = index,
                    onClick = { onCastSpell(index) },
                    modifier = Modifier.weight(1f)
                )
            }

            // Reset Camera Button
            Surface(
                modifier = Modifier
                    .testTag("btn_reset_camera")
                    .defaultMinSize(minWidth = 56.dp, minHeight = 58.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(onClick = onResetCameraClick),
                shape = RoundedCornerShape(10.dp),
                color = ObsidianVoid.copy(alpha = 0.85f),
                border = BorderStroke(1.dp, SlateMuted.copy(alpha = 0.45f))
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CenterFocusStrong,
                        contentDescription = stringResource(R.string.cd_reset_camera),
                        tint = BrassGold,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = stringResource(R.string.action_reset_cam),
                        style = MaterialTheme.typography.labelMedium.copy(fontSize = 10.sp),
                        color = ParchmentWhite,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
private fun PortraitSpellHotbarButton(
    spell: SpellSpec,
    hasMana: Boolean,
    slotIndex: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val borderColor = if (hasMana) spell.accentColor.copy(alpha = 0.85f) else SlateMuted.copy(alpha = 0.3f)
    val bgColor = if (hasMana) spell.accentColor.copy(alpha = 0.16f) else ObsidianVoid.copy(alpha = 0.65f)

    Surface(
        modifier = modifier
            .testTag("spell_slot_$slotIndex")
            .defaultMinSize(minWidth = 48.dp, minHeight = 58.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = bgColor,
        border = BorderStroke(1.2.dp, borderColor)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 4.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = spell.icon,
                contentDescription = spell.name,
                tint = if (hasMana) spell.accentColor else SlateMuted,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = spell.name,
                style = MaterialTheme.typography.labelMedium.copy(fontSize = 10.sp),
                color = if (hasMana) ParchmentWhite else SlateMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                textAlign = TextAlign.Center
            )
            Text(
                text = "${spell.manaCost} MP",
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                color = if (hasMana) ManaSapphire.copy(alpha = 0.95f) else SlateMuted,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun WideBottomHotbar(
    vocation: Vocation,
    currentMp: Int,
    onCastSpell: (Int) -> Unit,
    onResetCameraClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = ObsidianPanel,
        border = BorderStroke(1.dp, BrassGoldMuted.copy(alpha = 0.7f)),
        shadowElevation = 8.dp
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            vocation.spells.forEachIndexed { index, spell ->
                SpellHotbarButton(
                    spell = spell,
                    hasMana = currentMp >= spell.manaCost,
                    slotIndex = index,
                    onClick = { onCastSpell(index) }
                )
            }

            Spacer(
                modifier = Modifier
                    .width(1.dp)
                    .height(34.dp)
                    .background(SlateMuted.copy(alpha = 0.35f))
            )

            Surface(
                modifier = Modifier
                    .testTag("btn_reset_camera")
                    .defaultMinSize(minWidth = 72.dp, minHeight = 52.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(onClick = onResetCameraClick),
                shape = RoundedCornerShape(10.dp),
                color = ObsidianVoid.copy(alpha = 0.85f),
                border = BorderStroke(1.dp, SlateMuted.copy(alpha = 0.45f))
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CenterFocusStrong,
                        contentDescription = stringResource(R.string.cd_reset_camera),
                        tint = BrassGold,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = stringResource(R.string.action_reset_cam),
                        style = MaterialTheme.typography.labelMedium,
                        color = ParchmentWhite
                    )
                }
            }
        }
    }
}

@Composable
private fun SpellHotbarButton(
    spell: SpellSpec,
    hasMana: Boolean,
    slotIndex: Int,
    onClick: () -> Unit
) {
    val borderColor = if (hasMana) spell.accentColor.copy(alpha = 0.85f) else SlateMuted.copy(alpha = 0.3f)
    val bgColor = if (hasMana) spell.accentColor.copy(alpha = 0.16f) else ObsidianVoid.copy(alpha = 0.65f)

    Surface(
        modifier = Modifier
            .testTag("spell_slot_$slotIndex")
            .defaultMinSize(minWidth = 108.dp, minHeight = 52.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = bgColor,
        border = BorderStroke(1.2.dp, borderColor)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(7.dp))
                    .background(spell.accentColor.copy(alpha = if (hasMana) 0.25f else 0.1f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = spell.icon,
                    contentDescription = spell.name,
                    tint = if (hasMana) spell.accentColor else SlateMuted,
                    modifier = Modifier.size(18.dp)
                )
            }

            Column {
                Text(
                    text = spell.name,
                    style = MaterialTheme.typography.labelMedium,
                    color = if (hasMana) ParchmentWhite else SlateMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${spell.manaCost} MP",
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                    color = if (hasMana) ManaSapphire.copy(alpha = 0.95f) else SlateMuted
                )
            }
        }
    }
}
