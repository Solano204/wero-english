import type { TipoConsentimiento } from '@/types/consentimiento';

/**
 * Lo que dice cada hoja de consentimiento: una pregunta, una frase y el verbo del botón. El detalle (qué se toma,
 * dónde se procesa, la IP de las descargas) vive en el Aviso de privacidad, al que la hoja enlaza.
 */
export interface TextoConsentimiento {
  titulo: string;
  texto: string;
  boton: string;
}

export const CONSENTIMIENTOS: Record<TipoConsentimiento, TextoConsentimiento> = {
  google: {
    titulo: '¿Usar tu cuenta de Google?',
    texto: 'Tu nombre, correo y foto sirven para reconocerte y guardar tu avance en este teléfono.',
    boton: 'Usar mi cuenta',
  },
  microfono: {
    titulo: '¿Usar el micrófono?',
    texto: 'Te escuchamos mientras hablas para saber si lo dijiste bien. Tu última grabación se guarda solo en este teléfono.',
    boton: 'Activar micrófono',
  },
  voz: {
    titulo: '¿Hablar con Wero?',
    texto: 'Tu voz va por internet a nuestro servidor y a Google, que le da la voz a Wero. No guardamos la grabación; el texto queda en este teléfono.',
    boton: 'Hablar con Wero',
  },
  notificaciones: {
    titulo: '¿Te mandamos frases durante el día?',
    texto: 'Frases cortas para repasar sin abrir la app. Lo cambias cuando quieras en Ajustes.',
    boton: 'Activar',
  },
  descargas: {
    titulo: '¿Descargar audio e imágenes?',
    texto: 'Wero baja el audio y las imágenes conforme los usas. Solo con wifi, para no gastar tus datos.',
    boton: 'Descargar',
  },
  youtube: {
    titulo: '¿Ver clips de YouTube?',
    texto: 'Los videos se cargan de YouTube, y Google recibe datos como tu dirección de internet y qué video ves.',
    boton: 'Ver clips',
  },
};
