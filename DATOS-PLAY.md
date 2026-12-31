# Play Console: respuestas para «Contenido de la app»

Uso interno. Propuesta del 27 dic 2026, al día el 30 dic, para la versión con Hablar con Wero, **sin anuncios y sin cobros**. Coincide con el aviso de privacidad de la rama `privacidad-borrador` de `wero-legal`. Quien responde ante Google eres tú: léelo antes de enviarlo.

Para Google, **recopilar** es sacar un dato del teléfono y **compartir** es dárselo a un tercero. Mandarlo a un proveedor que trabaja para ti (Cloudflare, Google Gemini) no cuenta como compartir. Lo que se queda en el teléfono no se declara. Fuente: [Seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

## Tres cosas que resolver antes de publicar

1. **Resuelto en el código (30 dic): botón para reportar respuestas de Wero.** Google pide que las apps con chat de IA dejen reportar contenido ofensivo **sin salir de la app** ([política de contenido con IA](https://support.google.com/googleplay/android-developer/answer/13985936?hl=en)). Cada respuesta de Wero trae «Reportar» al terminar la plática y en «Tus conversaciones», en Plática libre y en Practica una palabra. Los reportes llegan al Worker de voz y se leen con `leer-reportes.ps1`. Para que funcione en la tienda falta desplegar ese Worker **antes** de publicar la versión de la app que trae el botón. Alguien tiene que leerlos seguido.
2. **La llave de Gemini tiene que ser la de pago.** En el nivel gratis Google sí puede usar lo que se dice para mejorar sus productos ([términos de Gemini](https://ai.google.dev/gemini-api/terms)), y el aviso dice lo contrario.
3. **El aviso de privacidad nuevo tiene que estar publicado.**

## Preguntas generales

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos del usuario? | **Sí** |
| ¿Se cifran en tránsito? | **Sí**, todo va por HTTPS o WSS |
| ¿Cómo se crea la cuenta? | Con **otra cuenta** (Google) |
| ¿Se puede pedir que se borren los datos? | **Sí**, en la app (Ajustes) y en https://solano204.github.io/wero-legal/borrar-cuenta/ |

## Tipos de datos

| Dato en el formulario | ¿Recopila? | ¿Comparte? | ¿Efímero? | ¿Obligatorio? | Para qué |
|---|---|---|---|---|---|
| Información personal → **Nombre** | Sí | No | Sí | Sí | Administración de la cuenta |
| Información personal → **Correo** | Sí | No | Sí | Sí | Administración de la cuenta |
| Información personal → **IDs de usuario** | Sí | No | No | Sí | Funciones de la app, administración de la cuenta, prevención de fraudes |
| Audio → **Grabaciones de voz** | Sí | No | **No** | Opcional | Funciones de la app |
| Actividad en la app → **Otro contenido generado por el usuario** | Sí | No | **No** | Opcional | Funciones de la app |
| Actividad en la app → **Interacciones con la app** | Sí | **Sí** | No | Opcional | Funciones de la app, prevención de fraudes |
| **IDs de dispositivo u otros** | Sí | **Sí** | No | Opcional | Funciones de la app |

### Por qué cada una

- **Nombre y correo.** Vienen dentro del comprobante de Google que se manda al Worker para entrar. El Worker revisa el comprobante y no los guarda.
- **IDs de usuario.** El Worker guarda un código que no se puede convertir de regreso en tu cuenta de Google. Sirve para contar minutos y no dar dos veces la prueba, y se conserva al borrar la cuenta.
- **Grabaciones de voz.** La voz va a Google Gemini para contestar. Wero no la guarda, pero Google puede conservarla un tiempo limitado para detectar abusos; por eso **no** se marca efímera. Aquí entra también «Di la palabra» cuando el teléfono usa el servicio de voz de Google.
- **Contenido generado por el usuario.** Lo que se dijo, ya en texto, que va al corrector y al traductor. También la palabra escrita en «Practica una palabra» y los **reportes**: la respuesta de Wero, el motivo, el comentario, el modo y el día. Los reportes sí se guardan, 90 días (Cloudflare puede conservar copias de recuperación unos 30 días más), sin cuenta ni identificador; por eso esta fila **no** es efímera. No se comparten y son opcionales. No hace falta otra fila en el formulario.
- **Interacciones.** Los segundos hablados (los guarda el Worker) y lo que se ve en el reproductor de YouTube.
- **IDs de dispositivo.** Los recibe YouTube cuando se abre un clip. La app no los lee. Interacciones e IDs se marcan **compartidos** solo por YouTube: es la respuesta prudente, porque Google los usa para lo suyo.

### Lo que no se declara

Se queda en el teléfono: avance, repasos, notas, «Mis difíciles», historial de conversaciones y registro de errores (si algún día se manda a un servicio como Sentry o Crashlytics, hay que declararlo antes de publicar). El respaldo de Android lo hace el sistema en la cuenta de Google de la persona.

## Otras secciones

| Sección | Respuesta |
|---|---|
| Correo de contacto de la ficha (Play Console → **Presencia en Google Play** → **Configuración de la tienda**) | weroenglish76i@gmail.com. Es público |
| Política de privacidad | https://solano204.github.io/wero-legal/privacidad/ |
| Eliminación de cuentas | https://solano204.github.io/wero-legal/borrar-cuenta/ |
| Anuncios | **No** contiene anuncios |
| ID de publicidad | **No** lo usa |
| Acceso a la app | Se entra con Google. Hay que darle a Google una cuenta de prueba con instrucciones: **la creas tú** y la escribes solo en Play Console |
| Público objetivo | Decisión tuya. Si incluyes menores de 13 se aplican las reglas de Familias; no lo recomiendo con chat de IA y anuncios |
| Clasificación de contenido | Enviada el 30 dic: PEGI 3 / ESRB Todos. Violencia, miedo, sexo, drogas, alcohol, tabaco y humor crudo: **No**. Lenguaje: solo ligeramente obsceno. Lo cuida `npm run check:clasificacion` |

## Cuando enciendas los cobros

- Agrega Información financiera → **Historial de compras**: se recopila, no se comparte, no es efímero, opcional. Para funciones de la app y administración de la cuenta.
- La tarjeta no se declara: la cobra Google Play y Wero nunca la ve.

## Cuando enciendas los anuncios

- Anuncios: **Sí** contiene anuncios.
- ID de publicidad: **Sí**, para publicidad.
- Agrega, como recopilados y compartidos para **publicidad, estadísticas y prevención de fraudes**: Ubicación aproximada (sale de la dirección IP), Interacciones con la app, Diagnóstico e IDs de dispositivo. Dejan de ser opcionales en el plan gratis. Fuente: [qué recopila AdMob](https://developers.google.com/admob/android/privacy/play-data-disclosure).
