package expo.modules.senses

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * How the phone is held, and what is said to it. The first makes gold and glass catch the light as they would in a hand;
 * the second lets somebody who does not write say what they need. Both stop when nobody is looking at the app.
 */
class SensesModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var tilt: Tilt? = null
  private var ear: Ear? = null
  private var feeling = false

  override fun definition() = ModuleDefinition {
    Name("Senses")
    Events("tilt", "heard", "level", "ended")

    Function("feel") { on: Boolean ->
      feeling = on
      if (on) feel() else rest()
    }

    Function("canListen") { Ear.exists(context) }
    AsyncFunction("listen") { languages: List<String> ->
      ear?.close()
      ear = Ear(context, languages, ::sendEvent).also { it.open() }
    }.runOnQueue(Queues.MAIN)
    /** What was heard so far is still answered. */
    AsyncFunction("enough") { ear?.enough() }.runOnQueue(Queues.MAIN)
    AsyncFunction("hush") { hush() }.runOnQueue(Queues.MAIN)

    OnActivityEntersForeground { if (feeling) feel() }
    OnActivityEntersBackground { rest(); ear?.leave() }
    OnDestroy { rest(); hush() }
  }

  private fun feel() {
    if (tilt == null) tilt = Tilt(context) { x, y -> sendEvent("tilt", mapOf("x" to x, "y" to y)) }.also { it.start() }
  }

  private fun rest() {
    tilt?.stop()
    tilt = null
  }

  private fun hush() {
    ear?.close()
    ear = null
  }
}
