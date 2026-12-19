package expo.modules.presencia

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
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
  private val ui = Handler(Looper.getMainLooper())
  private var result: Promise? = null
  private val request = 23817

  override fun definition() = ModuleDefinition {
    Name("Presencia")
    // The system recognizer owns microphone consent. Only a deliberate tap launches it.
    AsyncFunction("dictate") { promise: Promise ->
      ui.post {
        val host = appContext.currentActivity
        if (host == null || result != null) {
          promise.resolve("")
        } else {
          val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-NI")
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "¿Qué buscás en Mercadito?")
          }
          result = promise
          try {
            @Suppress("DEPRECATION")
            host.startActivityForResult(intent, request)
          } catch (_: Exception) {
            result = null
            promise.reject("ERR_VOICE_UNAVAILABLE", "No hay reconocimiento de voz disponible.", null)
          }
        }
      }
      Unit
    }
    OnActivityResult { _, response ->
      if (response.requestCode == request) {
        val value = if (response.resultCode == Activity.RESULT_OK)
          response.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() else null
        val current = result
        result = null
        current?.resolve(value.orEmpty().take(80))
      }
    }
    OnDestroy {
      result?.resolve("")
      result = null
    }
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
  private var speaker: TextToSpeech? = null
  private var spoken = false
  private var localVoice = false
  private var canvas: WebView? = null
  private val origin = "https://presencia.invalid/"
  private val actions = setOf("ready", "failed", "live", "hit", "choose", "show", "exit", "audio", "atlas", "studio", "find")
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
      post { if (name == "greet") greet() else signal(name, key) }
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

  private fun prepareVoice() {
    if (speaker != null || closed) return
    speaker = runCatching {
      TextToSpeech(context.applicationContext) { status ->
        post {
          val engine = speaker
          if (!closed && engine != null && status == TextToSpeech.SUCCESS) {
            runCatching {
              val best = engine.voices.orEmpty()
                .filter { !it.isNetworkConnectionRequired && it.locale.language == "es" &&
                  !it.features.orEmpty().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) }
                .maxByOrNull { it.quality + if (it.locale.country in listOf("NI", "MX", "US")) 120 else 0 }
              if (best != null && engine.setVoice(best) == TextToSpeech.SUCCESS) {
                engine.setSpeechRate(0.96f)
                localVoice = true
                if (loaded) applyState()
              }
            }
          }
        }
      }
    }.getOrNull()
  }

  private fun greet() {
    if (closed || spoken || !localVoice) return
    val state = JSONObject(last)
    val name = state.optString("first").trim().substringBefore(' ').filter { it.isLetter() || it == '-' }.take(18)
    if (!state.optBoolean("active") || !state.optBoolean("sound") || name.isBlank()) return
    spoken = true
    speaker?.speak("Hola, $name. ¿Qué hacemos hoy?", TextToSpeech.QUEUE_FLUSH, null, "alma")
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
    val state = JSONObject(last)
    if (state.optBoolean("active") && state.optBoolean("sound") && !state.optBoolean("inspect")) {
      if (state.optString("first").isNotBlank()) prepareVoice()
    } else speaker?.stop()
    if (loaded) applyState()
  }

  private fun applyState() {
    val escaped = JSONObject.quote(JSONObject(last).put("localVoice", localVoice).toString())
    canvas?.evaluateJavascript("window.pending=JSON.parse($escaped);if(window.receive)window.receive(window.pending);", null)
  }

  fun dispose() {
    if (closed) return
    closed = true
    speaker?.stop()
    speaker?.shutdown()
    speaker = null
    canvas?.let { view ->
      removeView(view)
      view.stopLoading()
      view.destroy()
    }
    canvas = null
  }
}
