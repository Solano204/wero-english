/**
 * La voz de Polly de cada personaje de los escenarios (su `voz` en el JSON). Matthew no entra: es la voz de Wero.
 * Generative en en-US a dic 2026 (DescribeVoices): mujeres Joanna, Ruth, Salli, Tiffany, Danielle; hombres Stephen,
 * Kenneth, Nate. El niño va con Kevin, que solo existe en neural.
 */
const MUJERES = ["Joanna", "Ruth", "Salli", "Tiffany", "Danielle"];
const HOMBRES = ["Stephen", "Kenneth", "Nate"];

export function vozPolly(voz) {
  const m = /^voz_(femenina|masculina|nino)_(\d+)$/.exec(voz);
  if (!m) throw new Error(`voz de escenario desconocida: ${voz}`);
  if (m[1] === "nino") return { VoiceId: "Kevin", LanguageCode: "en-US", Engine: "neural" };
  const lista = m[1] === "femenina" ? MUJERES : HOMBRES;
  return { VoiceId: lista[(Number(m[2]) - 1) % lista.length], LanguageCode: "en-US", Engine: "generative" };
}
