package com.example.model

data class ViewerHudState(
    val vocation: Vocation = Vocation.EK,
    val hp: Int = 1500,
    val maxHp: Int = 1500,
    val mp: Int = 400,
    val maxMp: Int = 400,
    val x: Int = 10,
    val y: Int = 36,
    val z: Int = 7,
    val lastTileType: String = "Chão de Pedra",
    val lastTileX: Int = 10,
    val lastTileY: Int = 36,
    val mapWidth: Int = 48,
    val mapHeight: Int = 48,
    val gridVisible: Boolean = true,
    val targetName: String = "",
    val isCustomMapLoaded: Boolean = false,
    val isViewerReady: Boolean = false
)
