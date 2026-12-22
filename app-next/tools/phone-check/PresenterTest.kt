package expo.modules.presenter

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** On a real Android: Roxi's film and a product become one video, and it is the film it should be. Frames of it are kept to be looked at. */
@RunWith(AndroidJUnit4::class)
class PresenterTest {
  @Test
  fun theProductIsJoinedIntoTheFilm() {
    val context: Context = InstrumentationRegistry.getInstrumentation().targetContext
    var made: Result<String>? = null
    val ended = CountDownLatch(1)
    val painter = ProductPainter(context, Sheet(bread(), "Pan de coco", "C$ 25", "Masaya, Nicaragua", "Miralo en yavaya.lat · Roxi es virtual"))
    InstrumentationRegistry.getInstrumentation().runOnMainSync { joinFilm(context, painter) { made = it; ended.countDown() } }
    assertTrue("it did not end in time", ended.await(8, TimeUnit.MINUTES))
    val film = File(Uri.parse(made!!.getOrThrow()).path!!)
    val reader = MediaMetadataRetriever().apply { setDataSource(film.path) }
    val length = reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
    assertTrue("it lasts $length ms", length in 8_000..10_000)
    assertEquals("its music is missing", "yes", reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO))
    val kept = context.getExternalFilesDir(null)!!
    film.copyTo(File(kept, "roxi-presenta.mp4"), overwrite = true)
    listOf(500L, 2_000L, 4_000L, 7_500L).forEach { at ->
      reader.getFrameAtTime(at * 1_000, MediaMetadataRetriever.OPTION_CLOSEST)?.let { frame -> File(kept, "film-$at.png").outputStream().use { frame.compress(Bitmap.CompressFormat.PNG, 90, it) } }
    }
  }

  /** A loaf on a cloth, drawn here: no photo of anybody's is needed. */
  private fun bread(): Bitmap = Bitmap.createBitmap(720, 720, Bitmap.Config.ARGB_8888).also { picture ->
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    Canvas(picture).apply {
      drawColor(Color.rgb(58, 92, 104))
      paint.color = Color.rgb(214, 146, 74); drawRoundRect(110f, 240f, 610f, 520f, 140f, 140f, paint)
      paint.color = Color.rgb(240, 190, 120); (0..3).forEach { i -> drawRoundRect(190f + i * 100, 285f, 220f + i * 100, 430f, 15f, 15f, paint) }
    }
  }
}
