package lat.yavaya.diagnostics

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Why did the app last close? Android keeps that record for every app
 * (ApplicationExitInfo, Android 11 and later). For a native crash it includes
 * the tombstone, which names the library and function that crashed. The app
 * shows it on the next launch so a crash can be reported without a cable
 * (AX-D053). It reads only this app's own record.
 */
class DiagnosticsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("YavayaDiagnostics")

    Function("lastExit") {
      lastExit()
    }
  }

  private fun lastExit(): Map<String, Any?>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
    val context = appContext.reactContext ?: return null
    val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return null
    val info = manager.getHistoricalProcessExitReasons(context.packageName, 0, 1).firstOrNull() ?: return null
    val trace = try {
      info.traceInputStream?.use { it.readBytes() }
    } catch (e: Exception) {
      null
    }
    return mapOf(
      "reason" to info.reason,
      "description" to (info.description ?: ""),
      "timestamp" to info.timestamp.toDouble(),
      "status" to info.status,
      "trace" to (trace?.let { readable(it) } ?: "")
    )
  }

  /** The printable runs of the record: library names, function names and the abort message of a tombstone. */
  private fun readable(bytes: ByteArray): String {
    val out = StringBuilder()
    val run = StringBuilder()
    for (b in bytes) {
      val c = b.toInt() and 0xff
      if (c in PRINTABLE_FIRST..PRINTABLE_LAST) {
        run.append(c.toChar())
        continue
      }
      if (run.length >= MIN_RUN) out.append(run).append('\n')
      run.setLength(0)
      if (out.length > MAX_CHARS) break
    }
    if (run.length >= MIN_RUN) out.append(run)
    return out.toString().take(MAX_CHARS)
  }

  companion object {
    private const val PRINTABLE_FIRST = 0x20
    private const val PRINTABLE_LAST = 0x7e
    private const val MIN_RUN = 6
    private const val MAX_CHARS = 20000
  }
}
