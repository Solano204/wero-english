/**
 * En la plática, la voz de Wero sale por los audífonos conectados: npm run check:ruta-voz
 *
 * El módulo es Kotlin y aquí no hay teléfono: se revisa que el código pida los audífonos en vez de solo preguntar por
 * la salida actual (así salía por la bocina, 31 dic 2026), y en qué orden. Cómo se oye solo se sabe en el teléfono.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const kt = fs.readFileSync(new URL('../modules/wero-voz-audio/android/src/main/java/app/wero/mobile/vozaudio/WeroVozAudioModule.kt', import.meta.url), 'utf8');
const orden = /PREFERENCIA_SALIDA = listOf\(([\s\S]*?)\n {2}\}/.exec(kt)?.[1] ?? '';
const lugares = ['TYPE_BLUETOOTH_SCO', 'TYPE_BLE_HEADSET', 'TYPE_HEARING_AID', 'CON_CABLE', 'TYPE_BUILTIN_SPEAKER'].map((t) => orden.indexOf(t));
assert.ok(lugares.every((i, k) => i >= 0 && (k === 0 || i > lugares[k - 1])), 'primero Bluetooth, luego cable y al final el altavoz');
assert.match(kt, /setCommunicationDevice\(preferida\)/, 'los audífonos se piden');
assert.match(kt, /MODE_IN_COMMUNICATION\n\s+elegirSalida\(am\)\n\s+vigilarSalidas\(am\)/, 'se elige al empezar y se vigila si cambian');
assert.match(kt, /onAudioDevicesAdded[^\n]*cambio\(\)[\s\S]*onAudioDevicesRemoved[^\n]*cambio\(\)/, 'al conectarlos o quitarlos se vuelve a elegir');
assert.match(kt, /fun restaurar[\s\S]*unregisterAudioDeviceCallback[\s\S]*clearCommunicationDevice/, 'al terminar se suelta todo');
console.log('check:ruta-voz: 5 pruebas ok');
