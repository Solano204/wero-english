package app.wero.mobile.vozaudio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/**
 * Micrófono y altavoz en PCM de 16 bits, mono, para la conversación de voz con Wero.
 *
 * El micrófono sale como eventos `audio` ({ datos: base64 }) cada ~100 ms; lo que hay que decir
 * entra con `reproducir(base64)` y suena en orden. `vaciar()` calla lo pendiente cuando la persona
 * interrumpe. Se usa el modo de llamada (VOICE_COMMUNICATION) para que el teléfono cancele el eco:
 * sin eso Wero se oiría a sí mismo por el micrófono y se interrumpiría solo.
 *
 * Errores con código fijo: ERR_MICROFONO (sin permiso o micrófono ocupado) y ERR_NO_DISPONIBLE.
 */
class WeroVozAudioModule : Module() {
  @Volatile private var activo = false
  @Volatile private var generacion = 0
  private var grabadora: AudioRecord? = null
  private var pista: AudioTrack? = null
  private var eco: AcousticEchoCanceler? = null
  private var ruido: NoiseSuppressor? = null
  private var hiloMicrofono: Thread? = null
  private var hiloPista: Thread? = null
  private val cola = LinkedBlockingQueue<ByteArray>()
  private var modoAnterior = AudioManager.MODE_NORMAL
  private var altavozAnterior = false

  override fun definition() = ModuleDefinition {
    Name("WeroVozAudio")
    Events("audio")

    AsyncFunction("iniciar") { tasaMicrofono: Int, tasaVoz: Int ->
      iniciar(tasaMicrofono, tasaVoz)
    }
    AsyncFunction("reproducir") { base64: String ->
      if (activo) cola.offer(Base64.decode(base64, Base64.DEFAULT))
      Unit
    }
    AsyncFunction("vaciar") {
      vaciar()
    }
    AsyncFunction("detener") {
      detener()
    }
    OnDestroy {
      detener()
    }
  }

  private fun administrador(): AudioManager {
    val contexto = appContext.reactContext
      ?: throw CodedException("ERR_NO_DISPONIBLE", "No hay contexto de la app", null)
    return contexto.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  }

  @Synchronized
  private fun iniciar(tasaMicrofono: Int, tasaVoz: Int) {
    if (activo) return
    val am = administrador()
    val canalEntrada = AudioFormat.CHANNEL_IN_MONO
    val canalSalida = AudioFormat.CHANNEL_OUT_MONO
    val pcm = AudioFormat.ENCODING_PCM_16BIT
    // 100 ms de micrófono por evento: 2 bytes por muestra.
    val trozo = tasaMicrofono / 10 * 2

    val g = try {
      AudioRecord(
        MediaRecorder.AudioSource.VOICE_COMMUNICATION, tasaMicrofono, canalEntrada, pcm,
        maxOf(AudioRecord.getMinBufferSize(tasaMicrofono, canalEntrada, pcm), trozo * 4)
      )
    } catch (e: Exception) {
      throw CodedException("ERR_MICROFONO", e.message, e)
    }
    if (g.state != AudioRecord.STATE_INITIALIZED) {
      g.release()
      throw CodedException("ERR_MICROFONO", "No se pudo abrir el micrófono", null)
    }

    val p = try {
      AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder().setSampleRate(tasaVoz).setEncoding(pcm).setChannelMask(canalSalida).build()
        )
        .setBufferSizeInBytes(maxOf(AudioTrack.getMinBufferSize(tasaVoz, canalSalida, pcm), tasaVoz))
        .setTransferMode(AudioTrack.MODE_STREAM)
        .build()
    } catch (e: Exception) {
      g.release()
      throw CodedException("ERR_NO_DISPONIBLE", e.message, e)
    }

    modoAnterior = am.mode
    am.mode = AudioManager.MODE_IN_COMMUNICATION
    ponerAltavoz(am)
    if (AcousticEchoCanceler.isAvailable()) eco = AcousticEchoCanceler.create(g.audioSessionId)?.also { it.enabled = true }
    if (NoiseSuppressor.isAvailable()) ruido = NoiseSuppressor.create(g.audioSessionId)?.also { it.enabled = true }

    try {
      g.startRecording()
      p.play()
    } catch (e: Exception) {
      g.release()
      p.release()
      restaurar(am)
      throw CodedException("ERR_MICROFONO", e.message, e)
    }

    cola.clear()
    grabadora = g
    pista = p
    activo = true

    hiloMicrofono = thread(name = "wero-voz-microfono") {
      val buffer = ByteArray(trozo)
      while (activo) {
        val n = g.read(buffer, 0, buffer.size)
        if (n < 0) break
        if (n > 0 && activo) sendEvent("audio", mapOf("datos" to Base64.encodeToString(buffer, 0, n, Base64.NO_WRAP)))
      }
    }
    hiloPista = thread(name = "wero-voz-pista") {
      while (activo) {
        val datos = cola.poll(100, TimeUnit.MILLISECONDS) ?: continue
        val mia = generacion
        var escrito = 0
        // Si llega un vaciar() a medio trozo, lo que falta de ese trozo ya no se dice.
        while (activo && mia == generacion && escrito < datos.size) {
          val n = p.write(datos, escrito, datos.size - escrito)
          if (n <= 0) break
          escrito += n
        }
      }
    }
  }

  /** Con audífonos (cable o Bluetooth) se respeta la salida; sin ellos se pasa del auricular al altavoz. */
  @Suppress("DEPRECATION")
  private fun ponerAltavoz(am: AudioManager) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val actual = am.communicationDevice?.type
      if (actual == null || actual == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) {
        am.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
          ?.let { am.setCommunicationDevice(it) }
      }
    } else {
      altavozAnterior = am.isSpeakerphoneOn
      if (!am.isWiredHeadsetOn && !am.isBluetoothScoOn) am.isSpeakerphoneOn = true
    }
  }

  @Suppress("DEPRECATION")
  private fun restaurar(am: AudioManager) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      am.clearCommunicationDevice()
    } else {
      am.isSpeakerphoneOn = altavozAnterior
    }
    am.mode = modoAnterior
  }

  private fun vaciar() {
    generacion++
    cola.clear()
    val p = pista ?: return
    try {
      p.pause()
      p.flush()
      p.play()
    } catch (ignorada: IllegalStateException) {
      // La pista ya se soltó: no hay nada que callar.
    }
  }

  @Synchronized
  private fun detener() {
    if (!activo) return
    activo = false
    generacion++
    cola.clear()
    val g = grabadora
    val p = pista
    try { g?.stop() } catch (ignorada: IllegalStateException) { }
    try { p?.pause(); p?.flush() } catch (ignorada: IllegalStateException) { }
    try { hiloMicrofono?.join(500) } catch (ignorada: InterruptedException) { }
    try { hiloPista?.join(500) } catch (ignorada: InterruptedException) { }
    eco?.release()
    ruido?.release()
    g?.release()
    p?.release()
    eco = null
    ruido = null
    grabadora = null
    pista = null
    hiloMicrofono = null
    hiloPista = null
    try { restaurar(administrador()) } catch (ignorada: CodedException) { }
  }
}
