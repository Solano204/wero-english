# Dónde va cada archivo y cómo se llama

Los nombres NO los inventas: ya están escritos dentro de tus JSON. Lo
único que tienes que hacer es generar el archivo con ese nombre exacto.

> **Regla (desde la fase 2 de R2): un archivo de medios NUNCA cambia de
> contenido conservando su nombre.** Un teléfono que ya bajó un archivo no
> lo vuelve a pedir (`media.ts` revisa el disco antes que R2) y el Worker lo
> sirve con caché `immutable` de un año. Para corregir un audio o una imagen
> después del lanzamiento: súbelo con **nombre nuevo** y cambia la ruta en el
> JSON. Antes de la fase 2 no aplica porque todo viaja en el APK.

## Cambiar una imagen que ya está publicada

1. Sube la nueva a `img/v2/<nombre>.webp` en R2 (o `v3`, si ya iba en `v2`). La de antes no se toca.
2. Anótala en `IMAGENES_RENOVADAS` de `src/config/medios.ts` (y en `scripts/fase2.mjs`, que usa la misma regla):
   `'img/200.webp': 'v2'`.
3. Saca APK nuevo. Quien ya bajó todo solo baja esas imágenes; los zips no se vuelven a pedir.

Si la imagen viene **dentro del APK** (frases 1 a 150, `img/reg`, `img/sit`), R2 no cuenta: reemplaza el archivo en
`assets/img`. Esa carpeta no está en git: `check:perro` avisa si regresa una del golden.

## APK o R2: quién declara, quién separa, quién verifica

- **Declara:** `scripts/empaquetado.json`, por reglas (carpeta y rango de ids de
  frase): qué vive en el APK; lo demás vive solo en R2.
- **Separa:** un script mueve físicamente los archivos según esas reglas. Lo que
  vive solo en R2 no está en el repo. *(Fase 2: todavía no existe ni se corre.)*
- **Verifica:** `check:media` falla si un medio referenciado no está ni en disco
  ni en R2, o si uno declarado para el APK no está en disco.

`build:assets` **no lee** `empaquetado.json`: empaqueta lo que haya en disco. Si
lo usara como filtro, cualquier cambio futuro podría volver a meter todo al APK
sin que nadie lo note.

R2 se verifica sin red contra `scripts/r2-inventario.txt`, una foto del bucket.
Sácala de nuevo cada vez que subas algo (WSL, como root):

```
rclone copy <carpeta> r2:wero-medios/<ruta> --checksum --s3-no-check-bucket --transfers 16
rclone check <carpeta> r2:wero-medios/<ruta> --one-way --checksum --s3-no-check-bucket
rclone lsf -R --files-only --s3-no-check-bucket r2:wero-medios > scripts/r2-inventario.txt
```

`--s3-no-check-bucket` va siempre: el token solo tiene permiso sobre objetos, no
sobre el bucket, así que sin esa bandera rclone falla al revisarlo (subir un solo
archivo dio `AccessDenied` el 19 dic; con la bandera subió al primer intento).

El 501 `NotImplemented` del primer intento **no** lo causa la revisión del bucket:
el 20 dic salió igual con la bandera puesta. Tampoco depende de sobrescribir: el
20 dic salió en 32 archivos que ya estaban en R2 (prueba controlada, `--retries 1`,
`rclone check` dio 32 iguales), y el 22 dic salió en los 18,105 archivos **nuevos**
de la subida a `aud/v2/` (carpeta vacía); `rclone check` dio 0 diferencias y
18,105 iguales. Cuenta con el 501 en cualquier subida. **El contenido sí se
escribe; el 501 llega después.** Es ruido, no fallo: lo que manda es el `check`.
Qué operación exacta devuelve el 501, sin confirmar.

## «Descargar todo»: los paquetes

La descarga completa no pide archivo por archivo: baja zips por sección de hasta 50 MB (`paquetes/` en R2) y saca de ellos
solo lo que falta. Se arman aquí y se suben a mano:

```
npm run paquetes -- lista     # el comando para traer del bucket lo que hace falta a ../medios-r2
npm run paquetes -- pesos     # mide lo que pesa todo y actualiza packs.json; avisa si PESOS (medios.ts) no cuadra
npm run paquetes -- armar     # arma ../medios-paquetes e imprime los tres comandos para publicarlos
```

- **El manifest va al final.** Es lo que la app lee para saber qué zips hay; si llega antes que ellos, la descarga falla.
- **Cuándo repetirlo:** cuando cambien muchos medios. Lo que un zip no traiga baja suelto, así que unos pocos no lo justifican.
- **No borres un zip viejo de R2 el mismo día:** alguien puede llevarlo a medias. El nombre lleva la huella, así que no estorba.
- Los zips van sin comprimir a propósito: mp3 y webp ya vienen comprimidos, y así la app los abre sin librerías.

### Excepción conocida hasta la fase 2: 588 y 1806 (21 dic)

Las frases 588 y 1806 se reescribieron el 21 dic (588: "I'd like some orange
juice" / "Quiero jugo de naranja"; 1806: "You done messed up this time" / "La
regaste esta vez"). En R2 (`aud/frases/`) ya están los audios nuevos con la voz
clonada. **En el repo, `assets/aud/588_en.mp3`, `588_es.mp3`, `1806_en.mp3` y
`1806_es.mp3` siguen siendo Polly con el texto VIEJO**: 4 clips mal en el APK.
No se corrigen en el repo a propósito: la fase 2 decide qué audio se queda en
el APK y lo copia desde la corrida de voz clonada (`voz-ia/salida_regen206_mp3`).
`check:media` no lo detecta porque solo revisa que el archivo exista.

### Pendiente antes de la fase 2: `img/568.webp` (21 dic)

`assets/img/568.webp` ("Your entrance exam") es la única imagen de frase que no
es cuadrada: 1408×768. Se va a regenerar a 1024×1024 y **reemplazar con el
mismo nombre**. Hoy es seguro porque todo sale del APK y nadie la tiene en
caché. Si la fase 2 llega antes de reemplazarla, ya no se puede: la nueva
lleva nombre nuevo (versionado) y se cambia la referencia en el JSON.

### Pendiente: campos `imagen` muertos en fonemas y errores (22 dic)

Desde el fix 17 ninguna pantalla muestra imagen en Pronunciación ni en el
detalle de un error. `img/fon/` (44) e `img/err/` (194) salieron de
`scripts/empaquetado.json` y viven solo en R2, pero los campos `imagen` de
`fonemas.json` y `errores.json` siguen apuntando a ellas y nadie los lee. Sin
arreglar todavía: decidir si se borran los campos (y `check:media` deja de
exigirlos) o si las imágenes vuelven a alguna pantalla.

---

## La estructura completa

```
assets/
├── aud/                          AUDIO
│   ├── 1.mp3 … 1524.mp3            catálogo, uno por entrada
│   ├── rules/
│   │   ├── contraccion_01.mp3 … _120.mp3
│   │   ├── flap_t_01.mp3 … _56.mp3
│   │   ├── fusion_01.mp3 … _44.mp3
│   │   ├── g_perdida_01.mp3 … _40.mp3
│   │   └── aave_01.mp3 … _40.mp3
│   ├── fon/
│   │   ├── fon_001.mp3 … fon_044.mp3        el sonido solo
│   │   ├── fon_001_ej1.mp3 … _ej5.mp3       las 5 palabras
│   │   ├── fon_001_par1a.mp3 / _par1b.mp3   los dos lados del par
│   │   └── …
│   ├── reg/
│   │   └── reg_001_c1_1.mp3 … reg_007_c3_3.mp3
│   ├── err/
│   │   ├── err_001.mp3 … err_194.mp3        la forma correcta
│   │   └── err_156_b.mp3 … err_177_b.mp3    el contraste (solo pronunciación)
│   └── caza/
│       ├── caza_01.mp3 … caza_20.mp3
│       └── caza_01_lento.mp3 … caza_20_lento.mp3
│
└── img/                          IMÁGENES
    ├── 1.webp … 1524.webp          catálogo (unas 1,416, no todas)
    ├── fon/  fon_001.webp … fon_044.webp
    ├── reg/  reg_001.webp … reg_007.webp
    ├── err/  err_001.webp … err_194.webp
    ├── sit/  bar_amigos.webp, chat_trabajo.webp, cena_familiar.webp,
    │         jefe.webp, suegros.webp, doctor.webp, entrevista.webp,
    │         policia.webp
    └── wero/ saludo.webp, pulgar.webp, vacio.webp, racha.webp,
               oido.webp, boca.webp, descarga.webp, sin_red.webp,
               error.webp, lectura.webp, candado.webp
```

---

## De dónde sale cada nombre

| Archivo | Campo del JSON | Lo usa |
|---|---|---|
| `aud/18.mp3` | `entry.audio` | Tarjeta de estudio, modo oído, listas |
| `img/18.webp` | `entry.imagen` | Tarjeta de estudio, ficha P-12 |
| `aud/rules/flap_t_01.mp3` | `entry.palabras_practica[].audio` | P-19 contracciones |
| `aud/fon/fon_002.mp3` | `fonema.audio` | P-10 laboratorio |
| `aud/fon/fon_002_ej1.mp3` | `fonema.ejemplos[].audio` | P-10 |
| `aud/fon/fon_002_par1a.mp3` | `fonema.pares_minimos[].audio_a` | P-10 |
| `img/fon/fon_002.webp` | `fonema.imagen` | P-10 |
| `aud/reg/reg_001_c1_1.mp3` | `regla.casos[].ejemplos[].audio` | P-10 reglas |
| `aud/err/err_001.mp3` | `error.audio` | P-22 detalle |
| `aud/err/err_156_b.mp3` | `error.audio_contraste_archivo` | P-22, solo pronunciación |
| `img/err/err_001.webp` | `error.imagen` | P-22 lista y detalle |
| `aud/caza/caza_01.mp3` | `cazala.audio` | Ejercicio Cázala |
| `aud/caza/caza_01_lento.mp3` | `cazala.audio_lento` | Cázala, tras fallar |
| `img/sit/jefe.webp` | `arquetipo.imagen` | P-08 el juego |

**Los 60 escenarios tienen `imagen: null`** a propósito: usan la del
arquetipo. Puedes lanzar con 8 imágenes de situación en vez de 68.

---

## El formato

**Audio.** mp3, mono, 22050 Hz, unos 48 kbps. Polly ya lo entrega así.
Si grabas tú los 44 fonemas sueltos, exporta con los mismos parámetros
para que no haya saltos de volumen entre uno generado y uno grabado.

**Imágenes.** webp, calidad 80, 640×640 para las de tarjeta y de error,
512×512 para las de fonema y mascota. Apunta a menos de 60 KB por
archivo: con 1,700 imágenes, cada 10 KB de más son 17 MB.

Para convertir un lote de png a webp:

```bash
for f in *.png; do
  cwebp -q 80 -resize 640 640 "$f" -o "${f%.png}.webp"
done
```

---

## Qué se empaqueta y qué se descarga

**En el APK** va lo que haya en `assets/aud` y `assets/img` al correr `npm run build:assets`. Ese script también
calcula qué packs vienen completos (`PACKS_INCLUIDOS` en `src/assets/bundled.ts`): un pack está incluido si y solo si
**todos** los medios de sus frases están en el mapa. No es un campo de packs.json; `check:packs-incluidos` lo revisa.

**Se descarga** todo lo demás, archivo por archivo, por un solo camino: `src/services/media.ts` contra
`MEDIOS_URL_BASE` (`src/config/medios.ts`). La app lo pide al abrir cada frase; el botón «Descargar» de un pack pide
los de todas sus frases por ese mismo camino. No hay manifests ni URLs por pack.

---

## Cuántos son

| Grupo | Audio | Imagen |
|---|---|---|
| Catálogo | 1,524 | ~1,416 |
| Palabras de práctica | 300 | — |
| Fonemas y sus ejemplos | 587 | 51 |
| Errores | 216 | 194 |
| Cázala | 40 | — |
| Situaciones | — | 8 |
| Mascota | — | 11 |
| **Total** | **2,667** | **1,680** |

De los 2,667 audios, **2,623 los genera Polly gratis**. Los 44 restantes
son los fonemas aislados, que Polly no puede pronunciar: esos los grabas
tú o los recortas de la palabra ancla.

---

## Probar con unos pocos, antes de generar los 2,667

No necesitas todo para ver si funciona. Elige cinco entradas y prueba.

**1.** Abre `assets/data/catalogo.json` y anota cinco ids. Estos cinco
cubren casos distintos y son buena prueba:

| id | Por qué sirve |
|---|---|
| 18 | frase normal con imagen |
| 8 | vulgaridad 2: comprueba el badge y el Modo Limpio |
| 1023 | regla fonética: sin imagen, con palabras de práctica |
| 1291 | frase larga: prueba el ejercicio de completar |
| 1068 | una sola palabra: no debe ofrecer completar |

**2.** Nombra los archivos con el id, sin ceros ni prefijos:

```
assets/aud/18.mp3      assets/img/18.webp
assets/aud/8.mp3       assets/img/8.webp
assets/aud/1023.mp3    (esta no lleva imagen)
```

**3.** Comprueba antes de compilar:

```bash
npm run check:media -- 18 8 1023 1291 1068
```

Te dice cuáles faltan, cuáles sobran por un nombre mal escrito, y cuáles
pesan menos de 3 KB, que casi siempre es un fallo silencioso de la API
que los generó.

**4.** Genera el mapa y arranca:

```bash
npm run build:assets
npx expo start -c
```

Las entradas con archivo suenan y muestran imagen. Las demás siguen
funcionando sin ellos: los botones de audio se ven apagados y donde iría
la imagen queda un rectángulo del mismo tamaño, para que la tarjeta no
salte de altura.

---

## Qué revisar en esa primera prueba

Esto es lo que solo se sabe con el teléfono en la mano:

- **Los glifos IPA.** Si `/ˈwɑːɾər/` sale como cuadritos, necesitas una
  fuente con cobertura fonética en `assets/fonts/`.
- **El volumen.** Si un audio suena más fuerte que otro, normaliza el
  lote antes de generar los 1,524.
- **La velocidad de Polly.** Escucha `y'all`, `finna`, `'em` y las
  contracciones. Ahí es donde suele leer raro.
- **El peso de las imágenes.** Si una webp de 640×640 te sale en 150 KB,
  baja la calidad: con 1,700 imágenes eso son 250 MB.
- **Cuánto tarda en cargar la tarjeta.** Si hay un parpadeo entre la
  imagen y el texto, hay que precargar.

---

## Comandos de medios

```bash
npm run check:media              qué falta y qué sobra
npm run check:media -- 18 22     solo esas entradas
npm run check:media -- --list    la lista completa de faltantes
npm run build:assets             regenera el mapa de empaquetados
```

El `build:assets` hay que correrlo **cada vez** que agregues o quites
archivos de `assets/aud` o `assets/img`. Si se te olvida, los medios
nuevos no se encuentran y parece que el audio no funciona.
