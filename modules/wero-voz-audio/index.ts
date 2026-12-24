import { requireNativeModule } from 'expo-modules-core';

interface Suscripcion {
  remove: () => void;
}

interface WeroVozAudioNativeModule {
  iniciar(tasaMicrofono: number, tasaVoz: number): Promise<void>;
  reproducir(base64: string): Promise<void>;
  vaciar(): Promise<void>;
  detener(): Promise<void>;
  addListener(evento: 'audio', oyente: (e: { datos: string }) => void): Suscripcion;
}

/** En Expo Go o en un APK anterior a este módulo no existe: `disponible` lo dice antes de llamar a nada. */
let nativo: WeroVozAudioNativeModule | null = null;
try {
  nativo = requireNativeModule<WeroVozAudioNativeModule>('WeroVozAudio');
} catch {
  nativo = null;
}

export const disponible = nativo !== null;

const sinModulo = (): Promise<never> =>
  Promise.reject(Object.assign(new Error('ERR_NO_DISPONIBLE'), { code: 'ERR_NO_DISPONIBLE' }));

/** Abre el micrófono y el altavoz. Rechaza con `code` ERR_MICROFONO si no hay permiso o está ocupado. */
export function iniciar(tasaMicrofono: number, tasaVoz: number): Promise<void> {
  return nativo ? nativo.iniciar(tasaMicrofono, tasaVoz) : sinModulo();
}

/** Encola PCM (base64) para que suene después de lo que ya está en cola. */
export function reproducir(base64: string): void {
  void nativo?.reproducir(base64).catch(() => undefined);
}

/** Calla lo que falta por sonar: la persona interrumpió. */
export function vaciar(): void {
  void nativo?.vaciar().catch(() => undefined);
}

export function detener(): void {
  void nativo?.detener().catch(() => undefined);
}

/** El micrófono, en trozos de PCM (base64). Devuelve cómo dejar de escuchar. */
export function alAudio(oyente: (base64: string) => void): () => void {
  if (!nativo) return () => undefined;
  const s = nativo.addListener('audio', (e) => oyente(e.datos));
  return () => s.remove();
}
