package expo.modules.presencia

import android.content.Context
import android.graphics.Color
import android.os.Build
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.ByteArrayInputStream
import org.json.JSONObject

class PresenciaModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Presencia")
    View(PresenciaView::class) {
      Events("onSignal")
      Prop("stateJson") { view: PresenciaView, value: String -> view.configure(value) }
      OnViewDestroys { view: PresenciaView -> view.dispose() }
    }
  }
}

/**
 * Local-only stage. The browser can signal a finite set of intentions. Navigation,
 * member data, purchases, the app session and the microphone stay outside it.
 */
class PresenciaView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private val onSignal by EventDispatcher()
  private var loaded = false
  private var closed = false
  private var last = "{}"
  private var canvas: WebView? = null
  private val origin = "https://presencia.invalid/"
  private val actions = setOf("ready", "failed", "live", "hit", "choose", "show", "exit", "audio", "atlas", "studio")
  private val safe = Regex("[a-z]{0,18}")
  private val asset = Regex("(mundos/)?[a-z]+[.](js|css|html|mp3|webp|json|bin)")
  private val source = context.applicationContext.assets

  init {
    setBackgroundColor(Color.BLACK)
    // Wait for props and the host view before initializing the system WebView provider.
    post {
      if (!closed) runCatching { start() }.onFailure { signal("failed") }
    }
  }

  private fun signal(name: String, key: String = "") {
    if (!closed && name in actions && safe.matches(key)) onSignal(mapOf("name" to name, "key" to key))
  }

  private fun empty() = WebResourceResponse("text/plain", "UTF-8", ByteArrayInputStream(ByteArray(0)))

  private fun serve(request: WebResourceRequest): WebResourceResponse {
    val uri = request.url
    if (request.method != "GET" || uri.scheme != "https" || uri.encodedAuthority != "presencia.invalid") return empty()
    val relative = uri.path?.removePrefix("/") ?: return empty()
    if (relative == "event") {
      val name = uri.getQueryParameter("name").orEmpty()
      val key = uri.getQueryParameter("key").orEmpty()
      post { signal(name, key) }
      return empty()
    }
    if (!asset.matches(relative)) return empty()
    val mime = when (relative.substringAfterLast('.')) {
      "html" -> "text/html"
      "js" -> "application/javascript"
      "css" -> "text/css"
      "webp" -> "image/webp"
      "mp3" -> "audio/mpeg"
      "json" -> "application/json"
      else -> "application/octet-stream"
    }
    return runCatching {
      WebResourceResponse(mime, if (mime.startsWith("text/")) "UTF-8" else null, source.open("presencia/$relative"))
    }.getOrElse { empty() }
  }

  @android.annotation.SuppressLint("SetJavaScriptEnabled")
  private fun start() {
    val browser = WebView(context)
    canvas = browser
    browser.setBackgroundColor(Color.BLACK)
    browser.settings.apply {
      javaScriptEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      domStorageEnabled = false
      setGeolocationEnabled(false)
      mediaPlaybackRequiresUserGesture = false
      javaScriptCanOpenWindowsAutomatically = false
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      cacheMode = WebSettings.LOAD_NO_CACHE
    }
    browser.isHorizontalScrollBarEnabled = false
    browser.isVerticalScrollBarEnabled = false
    browser.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
      override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse = serve(request)
      override fun onPageFinished(view: WebView, url: String) {
        if (!closed && url == origin + "index.html") {
          loaded = true
          applyState()
        }
      }
      override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        if (Build.VERSION.SDK_INT >= 26 && view === canvas) {
          canvas = null
          removeView(view)
          view.destroy()
          signal("failed")
        }
        return true
      }
    }
    addView(browser, android.widget.LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    browser.loadUrl(origin + "index.html")
  }

  fun configure(input: String) {
    if (closed || input == last) return
    last = runCatching { JSONObject(input).toString() }.getOrElse { "{}" }
    if (loaded) applyState()
  }

  private fun applyState() {
    val escaped = JSONObject.quote(last)
    canvas?.evaluateJavascript("window.pending=JSON.parse($escaped);if(window.receive)window.receive(window.pending);", null)
  }

  fun dispose() {
    if (closed) return
    closed = true
    canvas?.let { view ->
      removeView(view)
      view.stopLoading()
      view.destroy()
    }
    canvas = null
  }
}
