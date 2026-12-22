package expo.modules.reader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.graphics.Point
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import kotlin.math.max

/** Small print needs some 16 points a letter; more than this only takes longer. */
private const val LONGEST = 2800
private const val QUALITY = 84

/**
 * The letters of a paper and where each word stands on it, with the photo they were read from: upright and no larger than
 * needed, so the places fit what is shown.
 */
internal fun readPaper(context: Context, photo: Uri): Map<String, Any> {
  val picture = upright(context, photo)
  val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
  val found = recognizer.use { Tasks.await(it.process(InputImage.fromBitmap(picture, 0))) }
  val file = File(context.cacheDir, "papel-${System.currentTimeMillis()}.jpg")
  file.outputStream().use { picture.compress(Bitmap.CompressFormat.JPEG, QUALITY, it) }
  return mapOf(
    "uri" to Uri.fromFile(file).toString(), "width" to picture.width, "height" to picture.height, "language" to languageOf(found.text),
    "blocks" to found.textBlocks.map { block -> mapOf("lines" to block.lines.map(::lineOf)) },
  )
}

private fun lineOf(line: Text.Line) = mapOf(
  "text" to line.text, "at" to corners(line.cornerPoints), "sure" to line.confidence.toDouble(),
  "words" to line.elements.map { mapOf("text" to it.text, "at" to corners(it.cornerPoints)) },
)

/** The four corners, clockwise from the top left of the letters: x, y, x, y… */
private fun corners(points: Array<Point>?): List<Int> = points.orEmpty().flatMap { listOf(it.x, it.y) }

private fun languageOf(text: String): String {
  if (text.isBlank()) return "und"
  return LanguageIdentification.getClient().use { Tasks.await(it.identifyLanguage(text)) }
}

private fun upright(context: Context, photo: Uri): Bitmap {
  val resolver = context.contentResolver
  val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  resolver.openInputStream(photo).use { BitmapFactory.decodeStream(it, null, size) }
  val longest = max(size.outWidth, size.outHeight)
  // By halves while it is read, so a large photo never fills the memory; then to its exact size.
  var half = 1
  while (longest / (half * 2) >= LONGEST) half *= 2
  val read = resolver.openInputStream(photo).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = half }) }
    ?: throw IllegalArgumentException("the photo could not be opened")
  val turn = resolver.openInputStream(photo).use { stream -> stream?.let { ExifInterface(it).rotationDegrees } ?: 0 }
  val scale = (LONGEST.toFloat() / max(read.width, read.height)).coerceAtMost(1f)
  if (turn == 0 && scale == 1f) return read
  val change = Matrix().apply { postScale(scale, scale); postRotate(turn.toFloat()) }
  return Bitmap.createBitmap(read, 0, 0, read.width, read.height, change, true)
}
