/**
 * El contenido coincide con el cuestionario de clasificación que se mandó a Google Play (30 dic 2026):
 *
 *   npm run check:clasificacion
 *
 * Declarado: sin violencia ni sangre, miedo, sexo, drogas, alcohol, tabaco, humor crudo ni discriminación; y de
 * lenguaje, nada más fuerte que «damn / hell / vete al diablo». Si algo de eso vuelve a entrar, falla.
 *
 * ponytail: es una lista de palabras, no entiende el sentido ni ve las imágenes. Lo figurado que se revisó y se queda
 * va en PERMITIDO, con la expresión completa; las imágenes y los clips que se quitaron van por nombre.
 */
import assert from 'node:assert/strict';
import { jsonDeDatos } from './lib/hogarMedios.mjs';
import { RETIRADOS } from './lib/groserias.mjs';

const palabra = (s) => new RegExp(String.raw`(?<![\p{L}\p{N}_])(${s})(?![\p{L}\p{N}_])`, 'iu');

const PROHIBIDO = {
  violencia: palabra(
    String.raw`kill\w*|murder\w*|shoot(s|ing)?|gun(s|ned|fire|shot)?|rifles?|pistols?|bullets?|stab(bed|bing)?|weapon\w*|bomb(s|ed|ing)?|blood\w*|bleed\w*|punch(es|ed|ing)?|slap(s|ped|ping)?|strangl\w*|chok(e|es|ed|ing)|tortur\w*|kidnap\w*|hostages?|corpses?|assault\w*|beat (him|her|them|you|me) up|beat(ing)? up|kick(s|ed|ing)? (your|his|her|their|my) (butt|face|teeth)|fist ?fights?|brawls?|fight cha|war|soldiers?|suicid\w*|massacre\w*|slaughter\w*|stitches|matar\w*|matarte|mat[oóé]|mataron|matad[oa]s?|asesin\w*|sangr(e|ar|ando|ient[oa])|apuñal\w*|dispar(ar|o|os|ó|aron)|balazos?|balas?|pistolas?|puñetazos?|cachetad\w*|golpiza\w*|a golpes|te golpe\w*|ahorc\w*|estrangul\w*|secuestr\w*|cadáver\w*|guerra|soldados?|te parto|partirte|partir(le|te)? la (cara|madre)|trompadas?|madriza\w*`,
  ),
  miedo: palabra(
    String.raw`horror|ghosts?|zombi\w*|demons?|demonic|devils?|haunt\w*|creepy|nightmar\w*|satan\w*|fantasmas?|demonios?|embruj\w*|pesadillas?|satán\w*|terror\w*|poseíd[oa]s?|cadáveres`,
  ),
  sexual: palabra(
    String.raw`sex(y|ist|ual\w*)?|naked|nudes?|nudity|strippers?|horny|hook(ed|ing|s)? up|hookups?|(make|making|made) out with|sle(ep|eps|pt|eping) (with|around)|get laid|one.night stand|boobs?|tits?|breasts?|booty|caked( up)?|curvy|virgins?|orgasm\w*|condoms?|knocked up|porn\w*|prostitut\w*|hookers?|whor\w*|sluts?|fetish\w*|friends? with benefits|turn(s|ed)? (me|you|him|her) on|smash(ed)? (her|him)|lingerie|panties|thirst trap|sexo|desnud[oa]s?|encuerad\w*|cachond\w*|nalg\w*|chich(i|is)|bubis|pechos|acost(ar|arse|arte|arme|ó|aste|aron) con|se acost(ó|aron)|condón|condones|erótic\w*|prostitu\w*|amantes?|besuque\w*|faje|embarazó`,
  ),
  drogas: palabra(
    String.raw`drugs?|druggie|weed|marijuana|cannabis|stoned|stoners?|get(ting)? high|got high|cocaine|heroin|meth|overdos\w*|junkies?|dope|lsd|ecstasy|xanax|rehab|sober|drog(a|as|ad[oa]s?|arse|adict\w*)|mota|mari[hg]uan\w*|cocaína|heroína|sobredosis|pachec[oa]s?|sustancias|adict[oa]s?|vap(e|es|ing|ear)|jeringas?|syringes?`,
  ),
  alcohol: palabra(
    String.raw`alcohol\w*|beers?|wines?|vodka|tequila|whisk(y|ey)|rum|gin|booz\w*|drunk(en)?|tipsy|hung ?over|hangovers?|bartenders?|pubs?|cocktails?|liquors?|champagne|margaritas?|smok(e|es|ed|er|ers|ing|in)|cigar\w*|tobacco|nicotine?|ashtrays?|bottoms up|happy hour|cervez\w*|cervecit\w*|chelas?|(copas?|botellas?|tom(ar|o|a)|beb(er|o|e)|del?|un|el) vinos?|vino (tinto|blanco)|borrach\w*|ebri[oa]s?|(estás?|estoy|está|ando|anda) crud[oa]|resacas?|tragos?|cantinas?|bares|emborrach\w*|pistear|briag\w*|mezcal|brindis|copa de|fum(a|ar|as|o|an|é|ó|aba|ando|ador\w*)|cigarr\w*|tabaco|nicotina`,
  ),
  crudo: palabra(
    String.raw`fart(s|ed|er|ing|y)?|burp\w*|puk(e|es|ed|ing)|vomit\w*|barf\w*|throw(ing|s)? up|threw up|poop\w*|pee|peed|peeing|turds?|boogers?|diarrhea|piss\w*|crap\w*|shit\w*|pedos?|pedorr\w*|eruct\w*|vómito\w*|vomit\w*|guácara\w*|caca|popó|mear\w*|orinar\w*|diarrea|cag(ar|ado|ada|ué|ó)\w*`,
  ),
  // «damn», «hell» y «vete al diablo» sí se declararon; todo lo que está aquí es más fuerte.
  lenguaje: palabra(
    String.raw`\w*fuck\w*|frick(ing|in|en)?|effing|\w*shit\w*|bull ?crap|bitch\w*|\w*asshole\w*|(bad|dumb|jack|smart)?ass(es)?|dicks?|dickhead\w*|cunts?|bastards?|pricks?|douche\w*|jerks?|idiot\w*|morons?|retard\w*|imbecil\w*|dumb|losers?|pathetic|scum(bag)?s?|stupid|wtf|stfu|lmfao|screw you|mierd\w*|chinga\w*|chingón\w*|pendej\w*|cabr[oó]n\w*|pinches?|put[oa]s?|vergas?|culer[oa]s?|culos?|jod(er|ete|id[oa]s?|a|e)|carajo|idiotas?|imbécil\w*|estúpid\w*|tarad[oa]s?|menso|mensa|baboso|patétic[oa]s?|perdedor(es|a)?|mam(ón|ada|adas)|hocico|cretin[oa]s?|huev(ón|ona|ones)`,
  ),
  discriminación: palabra(
    String.raw`nigg\w*|fag\w*|chinks?|spics?|beaners?|gring[oa]s?|wetbacks?|cripples?|trann(y|ies)|gays?|dykes?|rednecks?|hillbill\w*|white trash|racis\w*|psychos?|midgets?|jews?|judí[oa]s?|muslims?|musulm\w*|indi[oa]s?|jotos?|maric\w*|nac[oa]s?|retrasad[oa]s? mental(es)?|enan[oa]s?|mongol\w*|sexis\w*|prietos?|feminazi\w*`,
  ),
};

/** Lo figurado o neutro que se leyó y se queda. La expresión completa: la palabra sola sigue prohibida. */
const PERMITIDO = [
  // modismos
  /curiosity (is killing|killed)/gi, /if it kills me/gi, /would kill for a nice cappuccino/gi, /date that's killing me/gi, /it'd kill her/gi,
  /sweating bullets/gi, /dodged a bullet/gi, /stick to your guns/gi, /blood, sweat and tears/gi, /blood is thicker than water/gi,
  /lo traigo en la sangre/gi, /sangre, sudor y lágrimas/gi, /la sangre es más espesa/gi, /la curiosidad mató al gato/gi, /nadie va a matar a nadie/gi, /slap on the wrist/gi, /shoot my shot/gi, /rock, paper, scissors[.,] shoot/gi, /^choke$/gi, /sobre mi cadáver/gi,
  /(as a|the whole|a better) weapon/gi, /without a bomb in the house/gi, /segunda guerra mundial/gi,
  /speak of the devil/gi, /that'll haunt you/gi, /la vocal fantasma/gi, /finders keepers, losers weepers/gi, /tom, dick and harry/gi, /play dumb/gi,
  /trago amargo/gi, /me lo trago/gi, /tu brindis/gi, /drink([ ,/]+)drank\1drunk/gi,
  // conectar aparatos, y humo que no es de tabaco
  /hook(ed|ing)? up/gi, /smoke (alarm|inhalation)/gi, /(smells like|the) smoke/gi, /^smoke sets off/gi,
  // «stupid» y «dumb» de una cosa o de uno mismo, nunca contra alguien
  /(sound|was|something|anything|feels?|feel so|kids do|am i|not) stupid/gi, /just a dumb voice in your head/gi,
];

/** Imágenes con botellas, cenicero, golpes o un gas: ningún texto lo dice, por eso van por nombre. */
const IMAGENES_FUERA = ['103', '192', '472', '509', '1023', '1028', '1603', '1751', '1868', '2054', '2113', '2902', 'err/err_170', 'fon/fon_043'].map((n) => `img/${n}.webp`);

/** Lo que la app no enseña: rutas, identificadores y la descripción con la que se dibujó la escena. `completar_palabra` ya viene en la frase. */
const NO_SE_VE = new Set(['id', 'audio', 'audio_en', 'audio_es', 'imagen', 'video', 'pack_id', 'pack_final', 'revisar_motivo', 'escena_imagen', 'palabras_practica', 'completar_palabra', 'ipa', 'ipa_correcto']);

const visibles = jsonDeDatos()
  .filter(([nombre]) => nombre !== 'marcas.json' && nombre !== 'catalogo.db.json')
  .map(([nombre, json]) => [nombre, nombre === 'catalogo.json' ? json.entries.filter((e) => e.is_canonical && !e.revisar) : json]);

function textos(nodo, ruta, out = []) {
  if (typeof nodo === 'string') out.push([ruta, nodo]);
  else if (nodo && typeof nodo === 'object') {
    for (const [k, v] of Object.entries(nodo)) if (!NO_SE_VE.has(k)) textos(v, `${ruta}.${Array.isArray(nodo) ? (v?.id ?? k) : k}`, out);
  }
  return out;
}

/** «palabra (categoría)» por cada categoría que toca el texto. */
export function hallazgos(texto) {
  const limpio = PERMITIDO.reduce((t, re) => t.replace(re, ' '), texto.replaceAll('*', ''));
  return Object.entries(PROHIBIDO).flatMap(([cat, re]) => {
    const m = limpio.match(re);
    return m ? [`${m[0]} (${cat})`] : [];
  });
}

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('la lista detecta un ejemplo de cada categoría y deja pasar lo declarado', () => {
  const casos = [
    ['He pulled out a gun', 'violencia'], ['Te voy a matar', 'violencia'], ['The house is haunted', 'miedo'], ['They slept with each other', 'sexual'],
    ['He smokes weed', 'drogas'], ['Two beers, please', 'alcohol'], ['Se fuma un cigarro', 'alcohol'], ['Who farted?', 'crudo'],
    ['What an idiot', 'lenguaje'], ['No seas pendejo', 'lenguaje'], ['Those rednecks', 'discriminación'],
  ];
  for (const [texto, cat] of casos) assert.ok(hallazgos(texto).some((h) => h.endsWith(`(${cat})`)), `no detecta «${texto}» como ${cat}`);
  for (const texto of ['Damn, that was close', 'What the hell?', 'Go to hell', 'Vete al diablo']) assert.deepEqual(hallazgos(texto), [], texto);
});

prueba('ningún texto que ve la persona trae algo que se declaró que no hay', () => {
  const fallas = visibles.flatMap(([nombre, nodo]) =>
    textos(nodo, nombre).flatMap(([ruta, t]) => hallazgos(t).map((h) => `${h} ${ruta}: ${t.slice(0, 110)}`)),
  );
  assert.equal(fallas.length, 0, `${fallas.length} textos no coinciden con la clasificación:\n${fallas.join('\n')}`);
});

prueba('no volvió ninguna imagen ni clip de los que se quitaron', () => {
  const datos = JSON.stringify(visibles);
  assert.deepEqual(IMAGENES_FUERA.filter((i) => datos.includes(`"${i}"`)), []);
  const clips = visibles.find(([n]) => n === 'clips.json')[1];
  assert.deepEqual(clips.filter((c) => RETIRADOS.has(c.id)).map((c) => c.id), []);
});

console.log(`\ncheck:clasificacion — ${total} pruebas, todas bien`);
