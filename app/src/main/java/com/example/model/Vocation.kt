package com.example.model

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AcUnit
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Hardware
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.NearMe
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Storm
import androidx.compose.material.icons.rounded.Whatshot
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.example.ui.theme.BrassGold
import com.example.ui.theme.DruidTeal
import com.example.ui.theme.HealthCrimson
import com.example.ui.theme.KnightSteel
import com.example.ui.theme.ManaSapphire
import com.example.ui.theme.PaladinEmerald
import com.example.ui.theme.SorcererCrimson

data class SpellSpec(
    val name: String,
    val manaCost: Int,
    val accentColor: Color,
    val icon: ImageVector
)

enum class Vocation(
    val code: String,
    val displayName: String,
    val accentColor: Color,
    val maxHp: Int,
    val maxMp: Int,
    val rangeSqm: Int,
    val spells: List<SpellSpec>
) {
    EK(
        code = "EK",
        displayName = "Elite Knight",
        accentColor = KnightSteel,
        maxHp = 1500,
        maxMp = 400,
        rangeSqm = 1,
        spells = listOf(
            SpellSpec("Exori", 115, HealthCrimson, Icons.Rounded.Shield),
            SpellSpec("Exori Gran", 340, BrassGold, Icons.Rounded.Hardware),
            SpellSpec("Exura Ico", 40, PaladinEmerald, Icons.Rounded.Favorite)
        )
    ),
    RP(
        code = "RP",
        displayName = "Royal Paladin",
        accentColor = PaladinEmerald,
        maxHp = 1000,
        maxMp = 900,
        rangeSqm = 5,
        spells = listOf(
            SpellSpec("Diamond Arrow", 60, Color(0xFF38BDF8), Icons.Rounded.NearMe),
            SpellSpec("Exevo Mas San", 160, BrassGold, Icons.Rounded.AutoAwesome),
            SpellSpec("Exura Gran San", 210, Color(0xFFFDE047), Icons.Rounded.Favorite)
        )
    ),
    MS(
        code = "MS",
        displayName = "Master Sorcerer",
        accentColor = SorcererCrimson,
        maxHp = 650,
        maxMp = 2200,
        rangeSqm = 5,
        spells = listOf(
            SpellSpec("GFB", 120, SorcererCrimson, Icons.Rounded.LocalFireDepartment),
            SpellSpec("Exevo Vis Hur", 170, Color(0xFFA855F7), Icons.Rounded.Bolt),
            SpellSpec("Mas Flam", 600, HealthCrimson, Icons.Rounded.Whatshot)
        )
    ),
    ED(
        code = "ED",
        displayName = "Elder Druid",
        accentColor = DruidTeal,
        maxHp = 650,
        maxMp = 2200,
        rangeSqm = 5,
        spells = listOf(
            SpellSpec("Avalanche", 120, ManaSapphire, Icons.Rounded.AcUnit),
            SpellSpec("Exevo Tera Hur", 170, PaladinEmerald, Icons.Rounded.Eco),
            SpellSpec("Mas Frigo", 600, Color(0xFF7DD3FC), Icons.Rounded.Storm)
        )
    );

    companion object {
        fun fromCode(code: String): Vocation =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: EK
    }
}
