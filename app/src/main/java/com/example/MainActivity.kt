package com.example

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.TibiaHudOverlay
import com.example.ui.theme.TibiaMap3DTheme
import com.example.viewmodel.TibiaViewerViewModel
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

class MainActivity : ComponentActivity() {

    private val viewModel: TibiaViewerViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        configureImmersivePortrait()

        setContent {
            TibiaMap3DTheme {
                TibiaViewerScreen(viewModel = viewModel)
            }
        }
    }

    private fun configureImmersivePortrait() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }
}

private class AndroidBridge(
    private val onStateJson: (String) -> Unit,
    private val onViewerReady: () -> Unit
) {
    @JavascriptInterface
    fun onStateChanged(jsonString: String) {
        onStateJson(jsonString)
    }

    @JavascriptInterface
    fun onReady() {
        onViewerReady()
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun TibiaViewerScreen(viewModel: TibiaViewerViewModel) {
    val context = LocalContext.current
    val hudState by viewModel.uiState.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    val webView = remember {
        WebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(android.graphics.Color.parseColor("#0D1118"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = true
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = true
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = true
                useWideViewPort = true
                loadWithOverviewMode = true
            }
            webChromeClient = WebChromeClient()
        }
    }

    DisposableEffect(webView) {
        val bridge = AndroidBridge(
            onStateJson = { json ->
                viewModel.updateFromBridgeJson(json)
            },
            onViewerReady = {
                viewModel.markViewerReady()
            }
        )
        webView.addJavascriptInterface(bridge, "AndroidBridge")
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                // Inject bundled minimap.png as Base64 so <canvas>.getImageData never taints on any WebView version
                scope.launch {
                    val dataUrl = loadAssetMinimapAsDataUrl(context)
                    if (dataUrl != null) {
                        val quoted = JSONObject.quote(dataUrl)
                        webView.evaluateJavascript("window.loadMinimapFromBase64($quoted);", null)
                    }
                }
            }
        }
        webView.loadUrl("file:///android_asset/viewer.html")

        onDispose {
            webView.removeJavascriptInterface("AndroidBridge")
            webView.destroy()
        }
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val dataUrl = decodeUriToMinimapDataUrl(context, uri)
                if (dataUrl != null) {
                    val quoted = JSONObject.quote(dataUrl)
                    webView.evaluateJavascript("window.loadMinimapFromBase64($quoted);", null)
                    viewModel.setCustomMapLoaded(true)
                }
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        AndroidView(
            factory = { webView },
            modifier = Modifier.fillMaxSize()
        )

        TibiaHudOverlay(
            state = hudState,
            onSelectVocation = { voc ->
                val quoted = JSONObject.quote(voc.code)
                webView.evaluateJavascript("window.setVocation($quoted);", null)
            },
            onCastSpell = { slot ->
                webView.evaluateJavascript("window.castSpell($slot);", null)
            },
            onLoadPngClick = {
                photoPickerLauncher.launch(
                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                )
            },
            onResetDefaultMapClick = {
                scope.launch {
                    val dataUrl = loadAssetMinimapAsDataUrl(context)
                    if (dataUrl != null) {
                        val quoted = JSONObject.quote(dataUrl)
                        webView.evaluateJavascript("window.loadMinimapFromBase64($quoted);", null)
                    } else {
                        webView.evaluateJavascript("window.loadDefaultMinimap();", null)
                    }
                    viewModel.setCustomMapLoaded(false)
                }
            },
            onToggleGridClick = {
                webView.evaluateJavascript("window.toggleGrid();", null)
            },
            onResetCameraClick = {
                webView.evaluateJavascript("window.resetCamera();", null)
            },
            onZoomInClick = {
                webView.evaluateJavascript("window.zoomCamera(0.83);", null)
            },
            onZoomOutClick = {
                webView.evaluateJavascript("window.zoomCamera(1.20);", null)
            },
            onCycleGraphicsPresetClick = {
                val next = hudState.graphicsPreset.next()
                val quoted = JSONObject.quote(next.code)
                webView.evaluateJavascript("window.setGraphicsPreset($quoted);", null)
            }
        )
    }
}

private suspend fun loadAssetMinimapAsDataUrl(context: android.content.Context): String? =
    withContext(Dispatchers.IO) {
        runCatching {
            context.assets.open("minimap.png").use { input ->
                val bytes = input.readBytes()
                "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
            }
        }.getOrNull()
    }

private suspend fun decodeUriToMinimapDataUrl(
    context: android.content.Context,
    uri: Uri
): String? = withContext(Dispatchers.IO) {
    runCatching {
        val rawBitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val source = ImageDecoder.createSource(context.contentResolver, uri)
            ImageDecoder.decodeBitmap(source) { decoder, _, _ ->
                decoder.isMutableRequired = false
            }
        } else {
            @Suppress("DEPRECATION")
            MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
        }

        // Preserve exact pixel art up to 96x96; scale larger images without filtering
        val maxDim = 96
        val bitmap = if (rawBitmap.width > maxDim || rawBitmap.height > maxDim) {
            val scale = maxDim.toFloat() / maxOf(rawBitmap.width, rawBitmap.height).toFloat()
            val w = (rawBitmap.width * scale).toInt().coerceAtLeast(16)
            val h = (rawBitmap.height * scale).toInt().coerceAtLeast(16)
            Bitmap.createScaledBitmap(rawBitmap, w, h, false)
        } else {
            rawBitmap
        }

        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        "data:image/png;base64,$b64"
    }.getOrNull()
}
