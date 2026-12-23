/** El SQL de shadowing como módulo puro, para probarlo en Node (scripts/check-shadowing.mjs). */
export const SQL_ENTRADAS_SHADOWING =
  'SELECT id, phrase, spanish_main, audio_en, vulgaridad FROM entrada WHERE audio_en IS NOT NULL ORDER BY RANDOM();';
