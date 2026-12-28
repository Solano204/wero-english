/**
 * Sin conexión y sin audio: el aviso al entrar a una actividad se entera por aquí. `media.hayArchivo` avisa cuando una
 * pantalla muestra un audio que no está en el teléfono y no hay red para bajarlo.
 */
const oyentes = new Set<() => void>();
let anotada = false;

export function alFaltarAudio(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Un aviso por tanda, fuera del dibujado: `hayArchivo` se pregunta mientras React pinta. */
export function avisarFalta(): void {
  if (anotada) return;
  anotada = true;
  setTimeout(() => {
    anotada = false;
    oyentes.forEach((o) => o());
  }, 0);
}
