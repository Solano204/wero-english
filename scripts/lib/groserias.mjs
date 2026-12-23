/**
 * Qué clips esconde el Modo Limpio, por sus líneas en inglés.
 *
 * LISTA_BARRIDO es la del barrido del catálogo del 22 dic, tal cual (los patrones en español no estorban al inglés).
 * FUERTES_DEL_CATALOGO son las que ese barrido no traía porque ya venían marcadas en `vulgaridad`: el catálogo marca
 * todas sus frases con ellas. «Screw up» se queda fuera: el catálogo la trae también sin marcar.
 */
export const LISTA_BARRIDO = [
  // racial / étnico
  String.raw`nigg\w*`, 'negr[oa]s?', 'negrit[oa]s?', 'priet[oa]s?', String.raw`chink\w*`, 'gooks?', 'spics?',
  'wetbacks?', 'beaners?', 'kikes?', 'crackers?', 'honk(y|ies)', String.raw`redneck\w*`, 'white trash',
  'towelheads?', 'ragheads?', 'pakis?', 'japs?', 'coons?', String.raw`jigaboo\w*`, 'porch monkey', 'half[- ]breed',
  'gyp(sy|sies|ped)', 'injuns?', 'redskins?', 'ching chong', 'dagos?', 'wops?', 'krauts?', 'polacks?',
  'zipperheads?', 'indi[oa]s?', 'nac[oa]s?', 'mayates?', 'sudacas?', String.raw`gringo\w*`, String.raw`gabach\w*`,
  'chol[oa]s?', 'ghetto', String.raw`thug\w*`, String.raw`esclav\w*`, 'slaves?',
  'faggots?', 'fags?', 'dykes?', 'trann(y|ies)', 'homos?', 'no homo', String.raw`maric\w*`, 'jot[oa]s?',
  'put[oa]s?', String.raw`puñal\w*`, String.raw`retard\w*`, String.raw`retrasad\w*`, String.raw`mongol\w*`,
  String.raw`subnormal\w*`, String.raw`spaz\w*`, 'cripples?', 'tarad[oa]s?', 'chachas?', 'gatas?',
  // sexual
  String.raw`fuck\w*`, 'cocks?', 'puss(y|ies)', String.raw`cum\w*`, 'blow ?jobs?', 'hand ?jobs?', 'dicks?', 'tits?',
  'titties', 'boobs?', 'horny', 'jerk(ing)? off', 'bang(ing|ed)?', 'hookers?', 'sluts?', 'whores?',
  'hoes?', 'thots?', 'milfs?', 'dildos?', String.raw`porn\w*`, 'nudes?', String.raw`sext\w*`, 'booty ?call', 'hook ?up',
  String.raw`erect\w*`, String.raw`erecci\w*`, 'boners?', 'make ?out', 'making out', 'doggy', 'eat (her|him|me) out',
  'smash(ed|ing)?', 'dtf', 'netflix and chill', String.raw`orgasm\w*`, String.raw`sex\w*`, 'anal', 'nipples?', 'balls',
  'cog(er|ida|iendo|imos|ió|e)', 'vergas?', 'pitos?', 'chichis', 'nalgas?', String.raw`culo\w*`, String.raw`mamad\w*`,
  'pajas?', 'venirse', String.raw`calenturient\w*`, String.raw`cachond\w*`, 'faj(ar|e|ando)', 'zorras?', 'perras?',
  String.raw`cockblock\w*`, 'hickeys?', 'chupetones?', 'pechos?', 'condón|condones|condoms?', String.raw`virgin\w*|virgen`,
  // insulto fuerte
  String.raw`motherfuck\w*`, 'cunts?', String.raw`bitch\w*`, 'bastards?', 'assholes?', 'dickheads?', 'pricks?', 'twats?',
  'son of a bitch', String.raw`douche\w*`, 'hijos? de (su )?puta', 'hijo de su madre', String.raw`pendej\w*`,
  String.raw`cabr[oó]n\w*`, 'culer[oa]s?', 'pinches?', String.raw`chinga\w*`, String.raw`mam[oó]n\w*`, String.raw`ojete\w*`,
  String.raw`mierda\w*`, 'jódete|jodete', String.raw`idiot\w*`, String.raw`imbécil\w*|imbecil\w*`,
  String.raw`estúpid\w*|estupid\w*`, String.raw`moron\w*`, 'pathetic', String.raw`loser\w*`,
];

export const FUERTES_DEL_CATALOGO = [
  String.raw`\w*shit\w*`, String.raw`(jack|bad|dumb|smart)?ass(es)?`, String.raw`(god)?dam(n|m)\w*`, 'godamn', 'hell',
  String.raw`crap\w*`, String.raw`piss\w*`, String.raw`suck\w*`, String.raw`freakin(g|')?(?! out)`,
  'screw (you|it|him|her|them|this|that|off)',
];

const armar = (patrones) => new RegExp(String.raw`(?<![\p{L}\p{N}_])(${patrones.join('|')})(?![\p{L}\p{N}_])`, 'giu');
const BARRIDO = armar(LISTA_BARRIDO);
const TODAS = armar([...LISTA_BARRIDO, ...FUERTES_DEL_CATALOGO]);

/** Las groserías de un texto, en minúsculas. `soloBarrido` deja nada más las de la lista original. */
export const groseriasEn = (texto, soloBarrido = false) =>
  [...texto.matchAll(soloBarrido ? BARRIDO : TODAS)].map((m) => m[0].toLowerCase());

/** Las del clip completo; las líneas se unen porque una expresión puede quedar partida entre dos. */
export const groseriasDeClip = (clip, soloBarrido = false) =>
  groseriasEn(clip.lineas.map((l) => l.en).join(' '), soloBarrido);
