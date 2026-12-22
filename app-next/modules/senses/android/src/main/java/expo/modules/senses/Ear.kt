package expo.modules.senses

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

/**
 * The phone's own voice typing, the one behind its keyboard's microphone. It writes down one thing that is said, telling
 * the screen as it goes. Nothing is recorded or kept by the app.
 */
internal class Ear(private val context: Context, private val languages: List<String>, private val say: (String, Map<String, Any?>) -> Unit) : RecognitionListener {
  private var recognizer: SpeechRecognizer? = null
  private var turn = 0
  private var heard = ""

  fun open() {
    recognizer = SpeechRecognizer.createSpeechRecognizer(context).also { it.setRecognitionListener(this) }
    begin()
  }

  private fun begin() {
    val ask = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
      .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      .putExtra(RecognizerIntent.EXTRA_LANGUAGE, languages.getOrElse(turn) { "es-US" })
      .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
    recognizer?.startListening(ask)
  }

  fun enough() { recognizer?.stopListening() }

  /** Nobody is looking at the app any more: what was heard so far is what was said. */
  fun leave() { if (recognizer != null) end(null) }

  fun close() {
    recognizer?.cancel()
    recognizer?.destroy()
    recognizer = null
  }

  private fun end(why: String?) {
    say("ended", mapOf("text" to heard, "why" to why))
    close()
  }

  private fun read(results: Bundle?) { results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }?.let { heard = it } }

  override fun onPartialResults(results: Bundle?) {
    read(results)
    if (heard.isNotEmpty()) say("heard", mapOf("text" to heard))
  }

  override fun onResults(results: Bundle?) {
    read(results)
    end(if (heard.isEmpty()) "silence" else null)
  }

  override fun onError(error: Int) {
    // A phone that does not have this country's Spanish may have another one.
    if (error in NO_LANGUAGE && turn < languages.size - 1) { turn += 1; begin(); return }
    if (heard.isNotEmpty()) { end(null); return }
    end(when (error) {
      SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "silence"
      SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission"
      SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> "network"
      else -> "other"
    })
  }

  override fun onRmsChanged(rmsdB: Float) = say("level", mapOf("level" to ((rmsdB - QUIET_DB) / LOUD_DB).coerceIn(0f, 1f).toDouble()))
  override fun onReadyForSpeech(params: Bundle?) = Unit
  override fun onBeginningOfSpeech() = Unit
  override fun onBufferReceived(buffer: ByteArray?) = Unit
  override fun onEndOfSpeech() = Unit
  override fun onEvent(eventType: Int, params: Bundle?) = Unit

  companion object {
    /** ERROR_LANGUAGE_NOT_SUPPORTED and ERROR_LANGUAGE_UNAVAILABLE, named only from Android 12 on. */
    private val NO_LANGUAGE = listOf(12, 13)
    private const val QUIET_DB = -1f
    private const val LOUD_DB = 10f
    fun exists(context: Context): Boolean = SpeechRecognizer.isRecognitionAvailable(context)
  }
}
