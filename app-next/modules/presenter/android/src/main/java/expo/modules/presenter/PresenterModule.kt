package expo.modules.presenter

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Matrix
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.exifinterface.media.ExifInterface
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.CanvasOverlay
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.TextureOverlay
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import kotlin.concurrent.thread
import kotlin.math.max

class Product : Record {
  @Field val photo: String = ""
  @Field val title: String = ""
  @Field val price: String = ""
  @Field val place: String = ""
  @Field val foot: String = ""
}

/**
 * "Roxi presenta tu producto": joins the film and the product into one video on the phone itself. Nothing is
 * uploaded and nothing is paid for; the photo never leaves the member's hands until they share the result.
 */
@OptIn(UnstableApi::class)
class PresenterModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var running: Transformer? = null
  private var waiting: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("Presenter")
    Events("progress")

    AsyncFunction("make") { product: Product, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      stop()
      waiting = promise
      // Reading and shrinking a photo takes a moment: not while the screen is waiting to be drawn.
      thread {
        val painter = runCatching { ProductPainter(context, Sheet(photoOf(context, product.photo), product.title, product.price, product.place, product.foot)) }
        main.post { painter.fold({ join(context, it) }, { finish(null, it) }) }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") { stop() }.runOnQueue(Queues.MAIN)
    OnDestroy { main.post { stop() } }
  }

  private fun join(context: Context, painter: ProductPainter) {
    if (waiting == null) return
    context.cacheDir.listFiles { file -> file.name.startsWith(NAME) }?.forEach { it.delete() }
    val out = File(context.cacheDir, "$NAME${System.currentTimeMillis()}.mp4")
    val overlay = object : CanvasOverlay(true) {
      override fun onDraw(canvas: Canvas, presentationTimeUs: Long) = painter.draw(canvas, presentationTimeUs)
    }
    val film = EditedMediaItem.Builder(MediaItem.fromUri("asset:///presenter/present.mp4"))
      .setEffects(Effects(emptyList(), listOf<Effect>(OverlayEffect(listOf<TextureOverlay>(overlay)))))
      .build()
    val encoder = DefaultEncoderFactory.Builder(context).setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(BITRATE).build()).build()
    val transformer = Transformer.Builder(context)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setEncoderFactory(encoder)
      .setPortraitEncodingEnabled(true)
      .addListener(object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) = finish(Uri.fromFile(out).toString(), null)
        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) = finish(null, exportException)
      })
      .build()
    running = transformer
    runCatching { transformer.start(film, out.path) }.onFailure { finish(null, it) }
    watch()
  }

  /** Tells the screen how far it is, a few times a second. */
  private fun watch() {
    val transformer = running ?: return
    val holder = ProgressHolder()
    if (transformer.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) sendEvent("progress", mapOf("part" to holder.progress / 100.0))
    main.postDelayed({ watch() }, WATCH_MS)
  }

  private fun finish(uri: String?, error: Throwable?) {
    running = null
    val promise = waiting ?: return
    waiting = null
    if (uri != null) promise.resolve(uri) else promise.reject(error as? CodedException ?: CodedException("ERR_PRESENTER", error?.message ?: "could not join the film", error))
  }

  /** Leaving the screen, or asking for another one, is not a failure: it has its own code. */
  private fun stop() {
    running?.cancel()
    finish(null, CodedException("ERR_PRESENTER_STOPPED", "stopped", null))
  }

  /** The photo, the right way up and no bigger than it will be seen. */
  private fun photoOf(context: Context, uri: String): Bitmap {
    val open = { context.contentResolver.openInputStream(Uri.parse(uri)) ?: throw CodedException("ERR_PRESENTER", "the photo cannot be read", null) }
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open().use { BitmapFactory.decodeStream(it, null, size) }
    val options = BitmapFactory.Options().apply { inSampleSize = max(1, minOf(size.outWidth, size.outHeight) / PHOTO_SIDE) }
    val photo = open().use { BitmapFactory.decodeStream(it, null, options) } ?: throw CodedException("ERR_PRESENTER", "the photo cannot be read", null)
    val turn = runCatching { open().use { ExifInterface(it).rotationDegrees } }.getOrDefault(0)
    if (turn == 0) return photo
    return Bitmap.createBitmap(photo, 0, 0, photo.width, photo.height, Matrix().apply { postRotate(turn.toFloat()) }, true)
  }

  private companion object {
    const val NAME = "roxi-presenta-"
    const val BITRATE = 3_000_000
    const val WATCH_MS = 250L
    const val PHOTO_SIDE = 720
  }
}
