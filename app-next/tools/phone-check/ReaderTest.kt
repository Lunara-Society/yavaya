package expo.modules.reader

import android.content.Context
import android.net.Uri
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/** On a real Android: the sample papers (tools/reading) are read as they are written. What was read is kept to be looked at. */
@RunWith(AndroidJUnit4::class)
class ReaderTest {
  private val context: Context = InstrumentationRegistry.getInstrumentation().targetContext

  @Test
  fun aPrescriptionIsRead() {
    val page = read("receta")
    assertEquals("es", page.getString("language"))
    has(page, "CENTRO DE SALUD", "Amoxicilina 500 mg", "cada 8 horas", "Losartán 50 mg", "15 de enero", "2222-0000")
  }

  @Test
  fun aLetterInEnglishIsReadAndPutIntoSpanish() {
    val page = read("carta")
    assertEquals("en", page.getString("language"))
    has(page, "APPOINTMENT NOTICE", "January 15", "passport")
    val said = intoSpanish(blocks(page), "en")
    keep("carta-en-espanol.txt", said.joinToString("\n\n"))
    assertTrue("this is not Spanish: $said", said.joinToString(" ").contains("enero"))
    assertTrue("the dictionary did not stay", isKnown("en"))
  }

  private fun read(name: String): JSONObject {
    val photo = File(context.cacheDir, "$name.jpg")
    InstrumentationRegistry.getInstrumentation().context.assets.open("$name.jpg").use { from -> photo.outputStream().use { from.copyTo(it) } }
    val began = System.currentTimeMillis()
    val page = JSONObject(readPaper(context, Uri.fromFile(photo)))
    keep("$name-read.json", page.put("ms", System.currentTimeMillis() - began).toString(1))
    return page
  }

  private fun blocks(page: JSONObject): List<String> = page.getJSONArray("blocks").let { all ->
    (0 until all.length()).map { i -> all.getJSONObject(i).getJSONArray("lines").let { lines -> (0 until lines.length()).joinToString(" ") { lines.getJSONObject(it).getString("text") } } }
  }

  private fun has(page: JSONObject, vararg expected: String) {
    val text = blocks(page).joinToString("\n")
    expected.forEach { assertTrue("«$it» is missing in:\n$text", text.contains(it)) }
  }

  private fun keep(name: String, text: String) = File(context.getExternalFilesDir(null)!!, name).writeText(text)
}
