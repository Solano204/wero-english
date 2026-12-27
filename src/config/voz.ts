/**
 * Los planes de paga (26 dic 2026), del más barato al más caro. Es el ÚNICO lugar de la app con sus precios y minutos.
 * Todavía no se pueden comprar.
 */
const PLANES = [
  { id: 'basico', producto: 'wero_basico', nombre: 'Básico', precioMxn: 199, minutosMes: 120, recomendado: false },
  { id: 'plus', producto: 'wero_plus', nombre: 'Plus', precioMxn: 349, minutosMes: 210, recomendado: true },
  { id: 'pro', producto: 'wero_pro', nombre: 'Pro', precioMxn: 499, minutosMes: 300, recomendado: false },
] as const;

/**
 * La conversación de voz con Wero. Todos sus números viven aquí; el Worker intermediario
 * (wero-voz-worker/src/config.ts) lleva sus propios límites y es quien de verdad cobra y corta.
 * La app solo los usa para mostrar y para no abrir una sesión que ya se sabe sin minutos.
 */
export const VOZ = {
  modelo: 'gemini-live-1',
  planes: PLANES,
  /** Los de un suscriptor mientras el Worker no diga cuál de los planes tiene: los del Básico. */
  minutosIncluidosMes: PLANES[0].minutosMes,
  /** Prueba gratis: UNA SOLA VEZ por cuenta, no diaria ni mensual. */
  minutosPrueba: 5,
  /** «Practica una palabra» tiene su propia prueba gratis, aparte de la de arriba. Los planes de paga comparten sus minutos. */
  minutosPruebaPalabra: 5,
  /**
   * Tope del mes, en USD, solo para las PRUEBAS GRATIS de todos juntos (topePruebasUsdMes en el Worker). Lo que habla un
   * suscriptor no sale de aquí: su bolsa crece con cada uno.
   */
  topePruebasUsd: 50,
  /** El mes de la cuenta se reinicia en la hora de la Ciudad de México (UTC−6, sin horario de verano). */
  zonaHorariaMinutos: -6 * 60,
  /** Cada cuánto se descuenta del saldo local mientras se habla (segundos). */
  descuentoCadaSegundos: 10,
  /** Con menos de esto se avisa que se están acabando los minutos (segundos). */
  avisoPocosSeg: 60,
  /** URL del Worker de voz. Vacía: la pantalla muestra que la voz aún no está disponible. La llave del modelo vive allá, nunca aquí. */
  workerUrl: 'https://wero-voz.carlosjosuelopezsolano98.workers.dev' as string,
  /** El micrófono sale a 16 kHz y la voz del modelo llega a 24 kHz: PCM de 16 bits, mono. */
  tasaMicrofonoHz: 16000,
  tasaVozHz: 24000,
  /** Cuánto se espera a que el modelo diga que está listo antes de rendirse (segundos). */
  esperaConexionSeg: 12,
} as const;
