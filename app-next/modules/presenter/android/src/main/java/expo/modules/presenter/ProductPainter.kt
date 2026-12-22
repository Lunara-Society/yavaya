package expo.modules.presenter

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.BlurMaskFilter
import android.graphics.Camera
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** What goes on the film: the words as they will be read, and the photo already in the phone's memory. */
internal class Sheet(val photo: Bitmap, val title: String, val price: String, val place: String, val foot: String)

/**
 * Puts a product into the film where Roxi's hand is, frame by frame: it flies in turning, she catches it and
 * holds it, and its name rises underneath. Only a Canvas is used, so the same drawing works on every phone.
 * Everything is measured on a picture of 1080 by 1920.
 */
internal class ProductPainter(context: Context, private val sheet: Sheet) {
  private val rate: Float
  private val lands: Float
  private val rest: FloatArray
  private val track: Array<FloatArray>
  private val serif = Typeface.createFromAsset(context.assets, "presenter/fraunces.ttf")
  private val plain = Typeface.createFromAsset(context.assets, "presenter/jakarta.ttf")
  private val card = cardOf(sheet.photo)
  private val shadow = shadowOf()
  private val picture = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
  private val dark = Paint().apply { shader = LinearGradient(0f, TALL, 0f, TALL - SHADE, intArrayOf(0xF5040508.toInt(), 0xE6040508.toInt(), 0x8C040508.toInt(), 0x00040508), floatArrayOf(0f, .34f, .62f, 1f), Shader.TileMode.CLAMP) }
  private val title = text(serif, 0xFFF7EBD3.toInt(), 136f)
  private val price = text(plain, 0xFFE8C784.toInt(), 74f)
  private val place = text(plain, 0xFFD8D2C6.toInt(), 44f)
  private val foot = text(plain, 0xFFE8C784.toInt(), 40f)
  private val rule = Paint().apply { color = 0xFFE8C784.toInt() }
  private val titleLines: List<String>

  init {
    val marks = JSONObject(context.assets.open("presenter/track.json").bufferedReader().use { it.readText() })
    rate = marks.getDouble("rate").toFloat()
    lands = marks.getDouble("lands").toFloat()
    val at = marks.getJSONArray("at")
    rest = floatArrayOf(at.getDouble(0).toFloat(), at.getDouble(1).toFloat())
    val points = marks.getJSONArray("track")
    track = Array(points.length()) { i -> points.getJSONArray(i).let { floatArrayOf(it.getDouble(0).toFloat(), it.getDouble(1).toFloat()) } }
    titleLines = fit(sheet.title.trim())
  }

  fun draw(canvas: Canvas, timeUs: Long) {
    canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR)
    canvas.save()
    canvas.scale(canvas.width / WIDE, canvas.height / TALL)
    val i = timeUs * rate / 1_000_000f
    dark.alpha = (255 * settle((i - 128) / 40)).toInt()
    canvas.drawRect(0f, TALL - SHADE, WIDE, TALL, dark)
    drawCard(canvas, i)
    drawWords(canvas, i)
    canvas.restore()
  }

  private fun drawCard(canvas: Canvas, i: Float) {
    val step = min(max(i, 0f), track.size - 1f)
    val low = track[step.toInt()]
    val high = track[min(step.toInt() + 1, track.size - 1)]
    var x = mix(low[0], high[0], step % 1f)
    var y = mix(low[1], high[1], step % 1f)
    var turn = -7f
    var roll = 0f
    var size = 1f
    if (i < lands) {
      // It comes from the edge of the picture on a curve, turning on itself, and slows down into her hand.
      val u = clamp((i - 4) / (lands - 4))
      val t = u * u * (3 - 2 * u)
      x = curve(1230f, 1120f, rest[0], t)
      y = curve(1560f, 700f, rest[1], t)
      turn = mix(-78f, -7f, t)
      roll = mix(14f, 0f, t)
      size = mix(.62f, 1f, t)
    }
    val lens = Camera()
    val matrix = Matrix()
    lens.setLocation(0f, 0f, -DEPTH / 72f)
    lens.rotateY(-turn)
    lens.getMatrix(matrix)
    // The card is drawn at twice its size and brought down: its edges stay clean while it turns.
    matrix.preScale(size / SHARP, size / SHARP)
    matrix.preTranslate(-card.width / 2f, -card.height / 2f)
    matrix.postRotate(roll)
    matrix.postTranslate(x, y)
    val under = Matrix(matrix).apply { preTranslate(-MARGIN * SHARP, -MARGIN * SHARP); postTranslate(0f, 24f) }
    canvas.drawBitmap(shadow, under, picture)
    canvas.drawBitmap(card, matrix, picture)
  }

  private fun drawWords(canvas: Canvas, i: Float) {
    val leading = title.textSize * 1.04f
    var y = 1500f - (titleLines.size - 1) * leading
    titleLines.forEach { line -> write(canvas, line, y, title, i, 142f); y += leading }
    y += if (sheet.price.isBlank()) -30f else 0f
    if (sheet.price.isNotBlank()) { write(canvas, sheet.price, y - leading + 96f, price, i, 156f); y += 96f }
    if (sheet.place.isNotBlank()) { write(canvas, sheet.place, y - leading + 66f, place, i, 166f); y += 66f }
    val shown = settle((i - 178) / 30)
    rule.alpha = (255 * shown).toInt()
    canvas.drawRect(LEFT, y - leading + 34f, LEFT + 120f * shown, y - leading + 36f, rule)
    write(canvas, sheet.foot, y - leading + 90f, foot, i, 186f)
  }

  private fun write(canvas: Canvas, words: String, y: Float, paint: Paint, i: Float, from: Float) {
    val shown = settle((i - from) / 30)
    if (shown <= 0f) return
    paint.alpha = (255 * shown).toInt()
    canvas.drawText(words, LEFT, y + (1 - shown) * 22f, paint)
  }

  /** The name as large as it fits: on one line if it can be read there, else on two, and never cut in the middle of a word. */
  private fun fit(words: String): List<String> {
    val wide = WIDE - LEFT * 2
    title.textSize = 136f
    if (title.measureText(words) <= wide) return listOf(words)
    title.textSize = max(92f, 136f * wide / title.measureText(words))
    if (title.measureText(words) <= wide) return listOf(words)
    title.textSize = 92f
    val lines = words.split(" ").fold(listOf<String>()) { all, word ->
      val longer = all.lastOrNull()?.let { "$it $word" }
      if (longer != null && title.measureText(longer) <= wide) all.dropLast(1) + longer else all + word
    }
    if (lines.size <= 2) return lines
    val second = lines[1]
    return listOf(lines[0], second.take(max(1, title.breakText("$second…", true, wide, null) - 1)).trimEnd() + "…")
  }

  /** The photo as a card: cut square from its middle, round corners, a line of gold, and light from the upper left. */
  private fun cardOf(photo: Bitmap): Bitmap {
    val side = (CARD * SHARP).toInt()
    val made = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(made)
    val scale = side.toFloat() / min(photo.width, photo.height)
    val cut = BitmapShader(photo, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    cut.setLocalMatrix(Matrix().apply { setScale(scale, scale); postTranslate((side - photo.width * scale) / 2, (side - photo.height * scale) / 2) })
    val box = RectF(0f, 0f, side.toFloat(), side.toFloat())
    val round = ROUND * SHARP
    canvas.drawRoundRect(box, round, round, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { shader = cut })
    canvas.drawRoundRect(box, round, round, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = LinearGradient(0f, 0f, side * .42f, side * .30f, 0x2EFFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP) })
    val line = 2.2f * SHARP
    box.inset(line / 2, line / 2)
    canvas.drawRoundRect(box, round - line / 2, round - line / 2, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = line; shader = LinearGradient(0f, 0f, side.toFloat(), side.toFloat(), intArrayOf(0xFFF6E3B4.toInt(), 0xFFB98F4C.toInt(), 0xFFE8C884.toInt()), null, Shader.TileMode.CLAMP) })
    return made
  }

  private fun shadowOf(): Bitmap {
    val side = ((CARD + MARGIN * 2) * SHARP).toInt()
    val made = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val edge = MARGIN * SHARP
    Canvas(made).drawRoundRect(RectF(edge, edge, side - edge, side - edge), ROUND * SHARP, ROUND * SHARP, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x9E000000.toInt(); maskFilter = BlurMaskFilter(24f * SHARP, BlurMaskFilter.Blur.NORMAL) })
    return made
  }

  private fun text(face: Typeface, tint: Int, height: Float) = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply { typeface = face; color = tint; textSize = height }

  companion object {
    const val WIDE = 1080f
    const val TALL = 1920f
    private const val SHADE = 960f
    private const val LEFT = 84f
    private const val CARD = 360f
    private const val ROUND = 30f
    private const val SHARP = 2f
    /** Room around the card for its shadow to fade out in. */
    private const val MARGIN = 64f
    private const val DEPTH = 1500f

    private fun clamp(value: Float) = min(1f, max(0f, value))
    private fun settle(value: Float) = 1 - (1 - clamp(value)).pow(3)
    private fun mix(a: Float, b: Float, t: Float) = a + (b - a) * t
    private fun curve(a: Float, m: Float, b: Float, t: Float) = (1 - t) * (1 - t) * a + 2 * (1 - t) * t * m + t * t * b
  }
}
