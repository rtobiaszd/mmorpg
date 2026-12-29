package com.example.model

enum class GraphicsPreset(val code: String, val label: String) {
    LOW("LOW", "Baixo"),
    MEDIUM("MEDIUM", "Médio"),
    HIGH("HIGH", "Alto");

    fun next(): GraphicsPreset = when (this) {
        LOW -> MEDIUM
        MEDIUM -> HIGH
        HIGH -> LOW
    }

    companion object {
        fun fromCode(code: String): GraphicsPreset =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: MEDIUM
    }
}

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
    val graphicsPreset: GraphicsPreset = GraphicsPreset.MEDIUM,
    val isCustomMapLoaded: Boolean = false,
    val isViewerReady: Boolean = false
)
