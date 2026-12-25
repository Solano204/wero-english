/**
 * Qué entra al respaldo de Android (Google Drive y el paso de un teléfono a otro).
 *
 * El avance (files/SQLite y AsyncStorage) sí. Fuera:
 *  - files/grabaciones: el aviso de privacidad promete que la voz nunca sale del teléfono;
 *  - files/media: los audios e imágenes descargados se vuelven a bajar solos, y con más de 25 MB Android no respalda
 *    NADA en la nube, tampoco el avance;
 *  - files/voz: la sesión de voz del Worker (no debe viajar a otro teléfono) y el texto de lo hablado con Wero;
 *  - app_webview: las cookies del reproductor de YouTube.
 *
 * Android 12+ lee `dataExtractionRules`; los anteriores, `fullBackupContent`. Lo verifica scripts/check-privacidad.mjs.
 */
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const EXCLUIDOS = [
  ['file', 'grabaciones'],
  ['file', 'media'],
  ['file', 'voz'],
  ['root', 'app_webview'],
];

const reglas = (sangria) => EXCLUIDOS.map(([dominio, ruta]) => `${sangria}<exclude domain="${dominio}" path="${ruta}"/>`).join('\n');

const ARCHIVOS = {
  'wero_respaldo.xml': `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${reglas('  ')}
</full-backup-content>
`,
  'wero_extraccion.xml': `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${reglas('    ')}
  </cloud-backup>
  <device-transfer>
${reglas('    ')}
  </device-transfer>
</data-extraction-rules>
`,
};

const ATRIBUTOS = {
  'android:allowBackup': 'true',
  'android:fullBackupContent': '@xml/wero_respaldo',
  'android:dataExtractionRules': '@xml/wero_extraccion',
};

module.exports = function withRespaldo(config) {
  const conManifiesto = withAndroidManifest(config, (c) => {
    Object.assign(AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults).$, ATRIBUTOS);
    return c;
  });
  return withDangerousMod(conManifiesto, [
    'android',
    (c) => {
      const carpeta = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(carpeta, { recursive: true });
      for (const [nombre, xml] of Object.entries(ARCHIVOS)) fs.writeFileSync(path.join(carpeta, nombre), xml);
      return c;
    },
  ]);
};

module.exports.ARCHIVOS = ARCHIVOS;
module.exports.ATRIBUTOS = ATRIBUTOS;
