package expo.modules.reader

import android.content.Context
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.concurrent.thread

/**
 * "Leeme este papel": finds the letters in a photo of a paper, says what language they are in, and puts them into Spanish.
 * It all happens on the phone: neither the photo nor its words go anywhere.
 */
class ReaderModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Reader")
    AsyncFunction("read") { photo: String, promise: Promise -> answer(promise, "ERR_READER_READ") { readPaper(context, Uri.parse(photo)) } }
    AsyncFunction("knows") { language: String, promise: Promise -> answer(promise, "ERR_READER_KNOWS") { isKnown(language) } }
    AsyncFunction("translate") { texts: List<String>, language: String, promise: Promise -> answer(promise, "ERR_READER_TRANSLATE") { intoSpanish(texts, language) } }
  }

  /** Reading takes a second or two, and a dictionary longer: the rest of the app does not wait for it. */
  private fun answer(promise: Promise, code: String, work: () -> Any?) {
    thread {
      runCatching(work).fold({ promise.resolve(it) }, { promise.reject(CodedException(code, it.message ?: it.javaClass.simpleName, it)) })
    }
  }
}
