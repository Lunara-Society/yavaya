package expo.modules.reader

import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.TranslatorOptions

/** Whether a language can be put into Spanish without bringing a dictionary first. English is always there. */
internal fun isKnown(language: String): Boolean =
  listOfNotNull(TranslateLanguage.fromLanguageTag(language), TranslateLanguage.SPANISH)
    .filter { it != TranslateLanguage.ENGLISH }
    .all { Tasks.await(RemoteModelManager.getInstance().isModelDownloaded(TranslateRemoteModel.Builder(it).build())) }

/** The first time it brings the dictionary, some 30 MB; the screen says so before it is asked for. */
internal fun intoSpanish(texts: List<String>, language: String): List<String> {
  val from = TranslateLanguage.fromLanguageTag(language) ?: throw IllegalArgumentException("no dictionary for $language")
  return Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(TranslateLanguage.SPANISH).build()).use { translator ->
    Tasks.await(translator.downloadModelIfNeeded(DownloadConditions.Builder().build()))
    texts.map { Tasks.await(translator.translate(it)) }
  }
}
