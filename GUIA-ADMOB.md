# Anuncios con AdMob: paso a paso

El código ya está hecho y **apagado** (`ANUNCIOS_ACTIVOS = false` en `src/config/monetizacion.ts`), con las unidades de **prueba** de Google. Aquí está lo que haces tú: la cuenta, las unidades reales y encenderlo.

**La regla más importante:** nunca toques un anuncio real de tu propia app. Google cierra la cuenta por eso. Para probar se usan siempre las unidades de prueba.

## Cómo quedó hecho

| Formato | Dónde sale |
|---|---|
| Tarjeta | Al terminar una sesión de Estudiar o un juego |
| Banner | Listas: packs de un mundo, Gramática, Phrasal verbs y Errores |
| Pantalla completa | Al salir de una actividad terminada, a lo más uno cada 5 minutos |
| Con premio | Lo elige la persona desde la tarjeta: 30 minutos sin anuncios |

- **Nunca salen** en Hablar con Wero (ni en la prueba), los clips de YouTube, la entrada, Planes, Ajustes ni los textos legales.
- **Quien paga un plan** no ve anuncios: la app ni siquiera los pide.
- **Todo el contenido sigue abierto.** Los candados viejos de «ver anuncio y abrir» se quedan apagados aunque enciendas los anuncios (`MUROS_ACTIVOS` en `src/config/anuncios.ts`).
- Una diferencia con tu diseño: la pantalla completa la dibuja Google, así que no se le puede poner nuestro botón «Quitar anuncios». La tarjeta y el banner sí lo llevan.

## 1. Crear la cuenta

1. Entra a [admob.google.com](https://admob.google.com) con la cuenta de Google que quieras usar para cobrar.
2. Pon país, zona horaria y moneda. Revísalos bien: no siempre se pueden cambiar después.
3. Llena tus datos de pago. Cuando juntes cierta cantidad (la referencia es de 10 USD), Google manda un **PIN por correo postal** que tarda 2 o 3 semanas; tienes 4 meses para capturarlo ([verificación de domicilio](https://support.google.com/admob/answer/2772302?hl=en)).

## 2. Crear la app

1. **Apps** → **Agregar app** → Android.
2. Si ya está publicada en Google Play, búscala y enlázala. Si no, agrégala a mano y la enlazas después.
3. Copia el **ID de la app**. Lleva una `~` en medio: `ca-app-pub-…~…`

## 3. Crear las 4 unidades

En tu app → **Bloques de anuncios** → **Agregar**:

| Formato en AdMob | Nombre sugerido | Dónde va su id en `src/config/anuncios.ts` |
|---|---|---|
| [Nativo avanzado](https://support.google.com/admob/answer/7187428?hl=en) | Fin de actividad | `nativo` |
| [Banner](https://support.google.com/admob/answer/7311346?hl=en) | Listas | `banner` |
| [Intersticial](https://support.google.com/admob/answer/7311435?hl=en) | Entre actividades | `pantalla` |
| [Bonificado](https://support.google.com/admob/answer/7311747?hl=en) | 30 minutos sin anuncios | `premio` |

Los ids de las unidades llevan una `/` en medio: `ca-app-pub-…/…`

En la unidad con premio puedes dejar la recompensa en 1: la app no usa ese número, siempre da 30 minutos.

## 4. El mensaje de consentimiento

Solo es necesario si ofreces la app en Europa, Reino Unido o Suiza. Si solo la publicas en México, sáltalo.

AdMob → **Privacidad y mensajes** → **Normas europeas** → crear el mensaje, elegir la app y **publicarlo** ([ayuda](https://support.google.com/admob/answer/10113207?hl=en)). La app ya lo muestra sola donde toca, y ahí agrega en Ajustes la opción de cambiar la respuesta.

## 5. El archivo app-ads.txt

Google limita los anuncios de las apps nuevas que no verifican su sitio ([guía de inicio](https://support.google.com/admob/answer/15948559?hl=en)).

1. En AdMob, **Apps** → **Ver todas** → **app-ads.txt**: copia tu renglón.
2. Súbelo a la **raíz** de tu dominio: `https://tudominio/app-ads.txt` ([ayuda](https://support.google.com/admob/answer/9363762?hl=en)).
3. En Play Console, el sitio web del desarrollador tiene que ser ese mismo dominio.
4. Espera hasta 24 horas.

**Ojo:** tu página legal vive en `solano204.github.io/wero-legal/`, y AdMob busca en la raíz (`solano204.github.io/app-ads.txt`), que es otro repositorio. Además, en el foro hay reportes de que [GitHub Pages no se verifica](https://support.google.com/admob/thread/366283006/admob-app-ads-txt-verification-not-working-with-github-pages?hl=en). Lo más seguro es un dominio propio; Google también sugiere Firebase Hosting.

## 6. Encender los anuncios

Todo en la misma versión:

1. `src/config/anuncios.ts`: cambia las 4 unidades de prueba por las tuyas.
2. `app.json`: cambia `android_app_id` por el tuyo. **Si falta o está mal, la app se cierra al abrir.**
3. `app.json`, en `blockedPermissions`: quita los 4 renglones que tienen `AD_ID` o `ADSERVICES`. Quita los mismos 4 de `android/app/src/main/AndroidManifest.xml`.
4. `src/config/monetizacion.ts`: `ANUNCIOS_ACTIVOS = true`.
5. `npm run check:publicidad` avisa si mezclaste ids de prueba con reales o si olvidaste el paso 3. Dos pruebas (`check:publicidad` y `check:gramatica`) exigen hoy que la bandera esté apagada: van a fallar a propósito y se cambian en ese momento.
6. El plan gratis vuelve a decir «con anuncios» solo.
7. Actualiza el aviso de privacidad (los anuncios dejan de ser «próximamente») y las respuestas de Play Console (`DATOS-PLAY.md`, parte «Cuando enciendas los anuncios»).

Enciende también los cobros, antes o al mismo tiempo: «Quitar anuncios» lleva a Planes, y si ahí dice «Muy pronto» la persona no puede hacer nada.

## 7. Probar antes de publicar

Haz primero una versión con la bandera encendida y las unidades **de prueba** (salta los pasos 1 y 2). Los anuncios dicen «Test Ad» o «Anuncio de prueba».

- [ ] Terminar una sesión de Estudiar: sale la tarjeta y los botones no se mueven.
- [ ] Salir de ahí: sale la pantalla completa y, al cerrarla, llegas a donde ibas.
- [ ] Terminar otra actividad antes de 5 minutos: no sale otra vez.
- [ ] Ver el de premio completo: 30 minutos sin ninguno. Cerrarlo antes: no los da.
- [ ] Abrir un clip y Hablar con Wero: ningún anuncio.
- [ ] Sin internet: todo funciona, sin huecos.
- [ ] Con un plan de paga: ningún anuncio.

Con los ids reales, registra antes tu teléfono como **dispositivo de prueba** en AdMob ([anuncios de prueba](https://developers.google.com/admob/android/test-ads)).

## Políticas que revisé (27 dic 2026)

- **Pantalla completa:** no al abrir ni al salir de la app, solo en pausas naturales ([AdMob](https://support.google.com/admob/answer/6201362?hl=en)). Cumple.
- **Banner:** no pegado a botones ni flotando sobre el contenido ([AdMob](https://support.google.com/admob/answer/6275345?hl=en)). Cumple: solo va en listas sin botón abajo y se quita con el teclado abierto.
- **YouTube:** nada encima del reproductor y no cobrar por ver videos ([políticas](https://developers.google.com/youtube/terms/developer-policies), [funciones mínimas](https://developers.google.com/youtube/terms/required-minimum-functionality)). Cumple: las pantallas de clips no llevan anuncios.
- **Contenido:** la app tiene groserías y frases de la calle. Se piden anuncios de categoría PG, pero revisa las [políticas para editores](https://support.google.com/admob/answer/10502938): si AdMob marca alguna pantalla, esa se queda sin anuncios.
