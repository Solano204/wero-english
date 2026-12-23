/**
 * La conversación de voz con Wero. Todos sus números viven aquí; el Worker intermediario
 * (wero-voz-worker/src/config.ts) lleva los mismos valores y es quien de verdad cobra y corta.
 * La app solo los usa para mostrar y para no abrir una sesión que ya se sabe sin minutos.
 */
export const VOZ = {
  modelo: 'gemini-live-1',
  precioMensualMxn: 99,
  minutosIncluidosMes: 120,
  /** Prueba gratis: UNA SOLA VEZ por cuenta, no diaria ni mensual. */
  minutosPrueba: 5,
  /**
   * Tope del mes, en USD, solo para las PRUEBAS GRATIS de todos juntos (topePruebasUsdMes en el Worker). Lo que habla un
   * suscriptor no sale de aquí: su bolsa crece con cada uno.
   */
  topePruebasUsd: 20,
  /** El mes de la cuenta se reinicia en la hora de la Ciudad de México (UTC−6, sin horario de verano). */
  zonaHorariaMinutos: -6 * 60,
  /** Cada cuánto se descuenta del saldo local mientras se habla (segundos). */
  descuentoCadaSegundos: 10,
  /** Con menos de esto se avisa que se están acabando los minutos (segundos). */
  avisoPocosSeg: 60,
  /** URL del Worker de voz. Vacía: la pantalla muestra que la voz aún no está disponible. */
  workerUrl: '',
} as const;
