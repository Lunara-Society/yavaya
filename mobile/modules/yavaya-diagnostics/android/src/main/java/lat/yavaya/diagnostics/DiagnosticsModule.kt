package lat.yavaya.diagnostics

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import android.util.Log
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Why did the app last close? Android keeps that record for every app
 * (ApplicationExitInfo, Android 11 and later). For a native crash it includes
 * the tombstone, which names the library and function that crashed. The app
 * shows it on the next launch so a crash can be reported without a cable
 * (AX-D053). It reads only this app's own record.
 *
 * Android keeps no stack trace for a Java/Kotlin crash, so the module also
 * keeps the last uncaught Java exception in the app's private files (AX-D056):
 * the exception, its causes and their first frames, written just before the
 * crash continues to the previous handler as before.
 */
class DiagnosticsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("YavayaDiagnostics")

    OnCreate {
      keepJavaCrashes()
    }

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
      "trace" to (trace?.let { readable(it) } ?: javaCrashNear(context, info))
    )
  }

  private fun keepJavaCrashes() {
    val context = appContext.reactContext?.applicationContext ?: return
    synchronized(Companion) {
      if (installed) return
      installed = true
    }
    val file = File(context.filesDir, JAVA_CRASH_FILE)
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        file.writeText("${System.currentTimeMillis()}\nThread: ${thread.name}\n${shortStack(Log.getStackTraceString(error))}")
      } catch (e: Throwable) {
        // Best effort: the crash still reaches the previous handler.
      }
      previous?.uncaughtException(thread, error)
    }
  }

  /** The kept Java exception, if it was written within a minute of this exit. */
  private fun javaCrashNear(context: Context, info: ApplicationExitInfo): String {
    if (info.reason != ApplicationExitInfo.REASON_CRASH) return ""
    return try {
      val file = File(context.filesDir, JAVA_CRASH_FILE)
      if (!file.exists()) return ""
      val text = file.readText()
      val at = text.substringBefore('\n').toLongOrNull() ?: return ""
      if (kotlin.math.abs(info.timestamp - at) > NEAR_MS) "" else text.substringAfter('\n').take(MAX_CHARS)
    } catch (e: Exception) {
      ""
    }
  }

  /** Each exception and cause line, with the first frames under it. */
  private fun shortStack(stack: String): String {
    val out = StringBuilder()
    var frames = 0
    for (line in stack.lineSequence()) {
      val frame = line.trimStart().startsWith("at ")
      if (!frame) {
        if (line.trimStart().startsWith("...")) continue
        frames = 0
        out.append(line.trim()).append('\n')
      } else if (frames < FRAMES_PER_CAUSE) {
        frames += 1
        out.append("  ").append(line.trim()).append('\n')
      }
    }
    return out.toString().take(MAX_CHARS)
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
    private const val JAVA_CRASH_FILE = "yavaya-java-crash.txt"
    private const val NEAR_MS = 60_000L
    private const val FRAMES_PER_CAUSE = 10
    @Volatile private var installed = false
  }
}
