# Frases de la comunidad: guía

La gente comenta frases en tus videos, tú eliges, y llegan a los teléfonos sin publicar otra versión de la app.

**Antes de la primera vez:** publica el Worker de medios (`wero-medios`), que ya acepta la carpeta `comunidad/`. Antes sube los paquetes de medios: los pasos están al final de `ESTADO-JEFE.md`.

## 1. Pedir frases en los videos

Al final del video:

> «¿Qué frase en inglés te sabes tú? Déjala en los comentarios. Las mejores van a salir en Wero, con tu usuario.»

Comentario fijado (es el permiso; no lo quites):

> Comenta tu frase en inglés y qué significa. Si la elegimos, sale en Wero con tu @usuario. Al mandar tu frase, nos das permiso de usarla, editarla y mostrarla en Wero con tu usuario como crédito. Puedes pedir que la quitemos cuando quieras.

## 2. Elegir

Anota las que apruebes en `comunidad/frases.csv` (se abre con Excel). Una por renglón, con estas columnas:

| ingles | traduccion | explicacion | usuario | nivel | fecha | revisada |
|---|---|---|---|---|---|---|
| I'm down | Me apunto | Para decir que sí a un plan. | @ana.mx | 1 | 28/12/2026 | si |

- `usuario`: su @usuario, tal cual. Nunca su nombre real.
- `nivel`: 1 fácil, 2 medio, 3 difícil.
- `revisada`: escribe `si` solo cuando ya confirmaste que no es letra de canción, ni frase de película, ni de un famoso, ni de un tema especializado (leyes, programación, medicina). Eso el script no lo puede saber.

El script rechaza solo: groserías, frases que ya están en Wero, repetidas, usuarios mal escritos y textos con correos, enlaces o teléfonos.

## 3. Publicar

En la carpeta `wero-app-rediseno`:

1. `npm run comunidad -- revisar`
   Dice cuáles entran, cuáles no y por qué, y le da su número a cada una.
2. Imágenes, si quieres: guárdalas en `comunidad/imagenes/` con ese número (`1000000.png`). Sin imagen sale la ilustración de Wero.
3. `npm run comunidad -- publicar`
   Genera los audios con las voces de siempre (Polly cobra por letra; una frase cuesta menos de un centavo de dólar) y arma el paquete. **No sube nada.**
   - Si faltan las credenciales de AWS, agrega `--sin-audio`: la frase sale ya con la voz del teléfono. Cuando las tengas, repite `publicar` sin eso.
4. Copia y corre los comandos que imprime, **en orden**. El del `manifest` va al final: hasta ese momento ningún teléfono ve nada.

Los teléfonos preguntan al abrir la app, máximo cada 6 horas. Bajan todo y entonces avisan: «🎉 N frases nuevas de la comunidad».

Cada persona recibe hasta 2 frases nuevas de la comunidad al día, además de las 10 de su rutina. Para cambiarlo: `npm run comunidad -- publicar --por-dia 3`.

## 4. Corregir o quitar

Después de cualquiera de estos, corre `publicar` y los comandos que imprime.

- Corregir: `npm run comunidad -- corregir 1000000 traduccion "Me apunto"` (también `explicacion` e `ingles`).
- Corregir una frase normal de Wero: igual, con su número (`corregir 18 explicacion "…"`). Solo traducción y explicación.
- Quitar una frase: `npm run comunidad -- quitar 1000000`. Desaparece de la app con su audio, imagen y crédito, y no puede volver a entrar. Quien la estudió no pierde su avance.
- Quitar solo el crédito: `npm run comunidad -- quitar-credito 1000000`.

Al quitar, `publicar` imprime un cuarto comando que borra de R2 los archivos viejos. Ábrelo y revisa la lista antes de correrlo. También borra tú el renglón de `frases.csv` y la imagen, porque ahí sigue escrito su usuario.

## 5. Cuidar la lista

La carpeta `comunidad/` vive solo en tu computadora: no va a Git porque trae usuarios de personas. **Haz una copia cada vez que publiques.** Si se pierde `estado.json`, el script ya no sabe qué números usó.

## Pendiente

El botón «¿Es tu frase? Pide que la quitemos» está hecho pero escondido hasta tener un correo. Se pone en `CORREO_COMUNIDAD`, en `src/config/legal.ts`, y sale con la siguiente versión de la app. Mientras tanto, que te lo pidan en los comentarios.
