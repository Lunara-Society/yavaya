package expo.modules.senses

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import kotlin.math.abs

/**
 * How far the phone has been tipped from the way it is usually held, -1 to 1 to each side. What is usual follows
 * slowly, so lying in bed or sitting at a table are both the middle. It says nothing while the phone rests.
 */
internal class Tilt(context: Context, private val say: (Double, Double) -> Unit) : SensorEventListener {
  private val sensors = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
  private val sensor = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY) ?: sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
  private var smooth: FloatArray? = null
  private val usual = FloatArray(2)
  private val said = FloatArray(2)
  private var last = 0L

  fun start() { sensor?.let { sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) } }
  fun stop() = sensors.unregisterListener(this)

  override fun onSensorChanged(event: SensorEvent) {
    val now = floatArrayOf(-event.values[0] / SensorManager.GRAVITY_EARTH, event.values[1] / SensorManager.GRAVITY_EARTH)
    val held = smooth ?: now.copyOf().also { smooth = it; it.copyInto(usual) }
    for (axis in 0..1) {
      held[axis] += (now[axis] - held[axis]) * QUICK
      usual[axis] += (held[axis] - usual[axis]) * SLOW
    }
    if (event.timestamp - last < EVERY_NS) return
    val x = ((held[0] - usual[0]) * REACH).coerceIn(-1f, 1f)
    val y = ((held[1] - usual[1]) * REACH).coerceIn(-1f, 1f)
    if (abs(x - said[0]) + abs(y - said[1]) < LEAST) return
    last = event.timestamp
    said[0] = x
    said[1] = y
    say(x.toDouble(), y.toDouble())
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

  private companion object {
    const val QUICK = .16f
    const val SLOW = .006f
    /** A tip of about 25 degrees goes all the way. */
    const val REACH = 2.4f
    const val LEAST = .008f
    const val EVERY_NS = 32_000_000L
  }
}
