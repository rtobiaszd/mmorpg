package com.example.viewmodel

import androidx.lifecycle.ViewModel
import com.example.model.ViewerHudState
import com.example.model.Vocation
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import org.json.JSONObject

class TibiaViewerViewModel : ViewModel() {

    private val _uiState = MutableStateFlow(ViewerHudState())
    val uiState: StateFlow<ViewerHudState> = _uiState.asStateFlow()

    fun updateFromBridgeJson(rawJson: String) {
        runCatching {
            val json = JSONObject(rawJson)
            val voc = Vocation.fromCode(json.optString("vocation", _uiState.value.vocation.code))
            val preset = com.example.model.GraphicsPreset.fromCode(
                json.optString("graphicsPreset", _uiState.value.graphicsPreset.code)
            )
            _uiState.update { current ->
                current.copy(
                    vocation = voc,
                    hp = json.optInt("hp", current.hp),
                    maxHp = json.optInt("maxHp", voc.maxHp),
                    mp = json.optInt("mp", current.mp),
                    maxMp = json.optInt("maxMp", voc.maxMp),
                    x = json.optInt("x", current.x),
                    y = json.optInt("y", current.y),
                    z = json.optInt("z", current.z),
                    lastTileType = json.optString("lastTileType", current.lastTileType),
                    lastTileX = json.optInt("lastTileX", current.lastTileX),
                    lastTileY = json.optInt("lastTileY", current.lastTileY),
                    mapWidth = json.optInt("mapWidth", current.mapWidth),
                    mapHeight = json.optInt("mapHeight", current.mapHeight),
                    gridVisible = json.optBoolean("gridVisible", current.gridVisible),
                    targetName = json.optString("targetName", ""),
                    graphicsPreset = preset
                )
            }
        }
    }

    fun markViewerReady() {
        _uiState.update { it.copy(isViewerReady = true) }
    }

    fun setCustomMapLoaded(isCustom: Boolean) {
        _uiState.update { it.copy(isCustomMapLoaded = isCustom) }
    }
}
