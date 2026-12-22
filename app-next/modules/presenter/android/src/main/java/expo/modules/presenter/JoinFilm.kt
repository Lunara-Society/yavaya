package expo.modules.presenter

import android.content.Context
import android.graphics.Canvas
import android.net.Uri
import androidx.annotation.OptIn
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
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import java.io.File

private const val NAME = "roxi-presenta-"
private const val BITRATE = 3_000_000

/**
 * Joins Roxi's film and the product into one video, and says where it is. Called on the main thread; `onEnd` comes
 * back on it. The videos made before are thrown away first: one at a time is all a full phone can keep.
 */
@OptIn(UnstableApi::class)
internal fun joinFilm(context: Context, painter: ProductPainter, onEnd: (Result<String>) -> Unit): Transformer {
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
      override fun onCompleted(composition: Composition, exportResult: ExportResult) = onEnd(Result.success(Uri.fromFile(out).toString()))
      override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) = onEnd(Result.failure(exportException))
    })
    .build()
  transformer.start(film, out.path)
  return transformer
}
