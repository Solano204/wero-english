# Pendientes

El código no tiene TODO/FIXME vivos: las coincidencias de «TODO» en `src/` son la palabra en español («corta TODO el
audio»). Lo pendiente de verdad:

## Arte

- La pantalla de arranque (splash) muestra el perro blanco viejo, no el personaje congelado: el bulldog panzón de
  cejas canosas y collar azul. Visto en el APK del 22 dic (versionCode 7). Pendiente, sin tocar.

## Limitaciones conocidas

- **Clips y Modo Limpio:** el filtro busca groserías en las líneas en inglés (`scripts/lib/groserias.mjs`), no temas. Con
  Modo Limpio prendido siguen saliendo clips de tema adulto sin groserías, como 7 de Breaking Bad que hablan de drogas.

## Sin probar en el teléfono

- **Botón «Descargar» de los packs (Ajustes › Administrar packs). SIN PROBAR.** Se prendió el 23 dic 2026: hasta entonces
  todos los packs salían como incluidos y nadie había corrido ese camino en un teléfono. Al instalar el APK, revisar:
  - bajar un pack completo con wifi: el avance sube y al final sale la palomita;
  - modo avión después de bajarlo: sus frases suenan (normal, lento y español) y se ve la imagen;
  - cancelar a la mitad y volver a tocar «Descargar»: sigue donde iba;
  - con datos móviles y «Solo con wifi» prendido: avisa, no se queda pegado;
  - decir «Ahora no» al permiso de descargas: no baja nada;
  - «Borrar lo descargado» en Ajustes: la palomita se quita.

## Legal

- **El aviso de privacidad publicado y el de la app son textos distintos.** El publicado (`Solano204/wero-legal`,
  `privacidad/index.html`) es del 28 sep 2026; el de la app sale de `docs/PRIVACIDAD.md` (23 dic 2026), con otra
  estructura y otro contenido. Hay que igualarlos completos **antes de publicar**: la app enlaza a esa página
  (`URL_PRIVACIDAD`). Cambiar solo las líneas de descargas y fecha no los iguala. Falta comparar también términos y
  borrar cuenta.

## Medición (serie de rendimiento)

- Llenar en `docs/RENDIMIENTO.md` lo que necesita el teléfono: APK/AAB, `am start -W`, cronómetro `[medir]`,
  Flashlight y Profiler.

## Scripts rotos en `package.json`

- `lint` (eslint), `format` (prettier) y `test` (jest) llaman binarios que no están instalados. Decidir si se instalan
  o se quitan los scripts.

## Configuración

- `app.json` pide `userInterfaceStyle: "light"`; en Android eso solo se aplica con `expo-system-ui`, que no está
  instalado (lo señala knip). Hoy la app se ve bien porque todos los fondos son explícitos.
- `assetBundlePatterns` en `app.json` ya no tiene efecto en builds de desarrollo ni de EAS (solo se empaqueta lo que se
  `require`).
- `.claude/skills/` está en `.gitignore`, pero hay archivos suyos ya versionados.
