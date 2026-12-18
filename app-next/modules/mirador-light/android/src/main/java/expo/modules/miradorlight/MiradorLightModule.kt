package expo.modules.miradorlight

import android.graphics.Color
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Only the tagged player's texture. No screen capture, files, permissions or pixel data across the bridge. */
class MiradorLightModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MiradorLight")
    AsyncFunction("sample") {
      val surface = appContext.currentActivity?.window?.decorView?.findViewWithTag<View>("mirador-film")
      runCatching { sample(texture(surface)) }.getOrNull()
    }.runOnQueue(Queues.MAIN)
  }

  private fun texture(view: View?): TextureView? {
    if (view is TextureView) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        texture(view.getChildAt(index))?.let { return it }
      }
    }
    return null
  }

  private fun sample(view: TextureView?): List<Int>? {
    if (view == null || !view.isAvailable || !view.isShown) return null
    val frame = view.getBitmap(6, 6) ?: return null
    try {
      val rgb = IntArray(6)
      val weights = IntArray(2)
      for (y in 0..5) for (x in 0..5) {
        val c = frame.getPixel(x, y)
        val r = Color.red(c)
        val g = Color.green(c)
        val b = Color.blue(c)
        val saturation = maxOf(r,g,b) - minOf(r,g,b)
        for (region in 0..1) {
          val weight = (20 + saturation) * (if (region == 0) 1+x else 1+y)
          weights[region] += weight
          rgb[3 * region] += r * weight
          rgb[3 * region + 1] += g * weight
          rgb[3 * region + 2] += b * weight
        }
      }
      return rgb.mapIndexed { index, value -> value / weights[index / 3] }
    } finally {
      frame.recycle()
    }
  }
}
