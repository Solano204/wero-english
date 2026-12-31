// GENERADO POR scripts/build-derivados.mjs — NO EDITAR A MANO
// Corre "npm run build:derivados" después de cambiar los JSON de assets/data (check:data avisa si quedó viejo).

/** Cuántos phrasal verbs trae phrasal_verbs.json: el dato del renglón de Phrasal en Practicar, sin cargar el JSON. */
export const PHRASAL_VERBOS: number = 204;

/** Cuántas entradas trae el catálogo (assets/data/catalogo.db). */
export const ENTRADAS_CATALOGO: number = 3784;

/** Cuántas de esas puede ver la persona: las mismas que cuenta la base (data/repos/cola.ts), sin duplicadas ni retiradas. */
export const FRASES_VISIBLES: number = 3587;

/** La huella del catálogo: si la base guardó otra, Boot vuelve a sembrar desde catalogo.db. */
export const HUELLA_CATALOGO: string = "13:3784:111508";
