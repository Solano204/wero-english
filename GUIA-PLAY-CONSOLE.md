# Cobrar los planes en Google Play: paso a paso

Todo el código ya está hecho y **apagado** (`COBROS_ACTIVOS = false` en `src/config/monetizacion.ts`). Aquí está lo que solo tú puedes hacer: cuentas, datos de pago y llaves.

Sigue el orden. Cada paso dice cómo saber que quedó. Los nombres de los menús pueden variar un poco según el idioma de tu consola.

## Antes de empezar

- [ ] El Worker nuevo ya está desplegado (con su secreto `CUENTA_SECRET`).
- [ ] La llave de Gemini del Worker ya es la **de pago**. El aviso de privacidad dice que tus usuarios están en el nivel de pago; con la llave gratis eso no es cierto.
- [ ] El aviso de privacidad nuevo está publicado (rama `privacidad-borrador` de `wero-legal`).

## 1. Perfil de pagos

1. Play Console → **Administrar cuenta** → **Configuración de apps de Play** → **Configuración de monetización** → **Perfil de pagos** → **Crear**.
2. Llena nombre legal, dirección física, contacto, sitio web y correo público (**weroenglish76i@gmail.com**).
3. Agrega tu banco: en México piden la **CLABE de 18 dígitos**. Llena también los datos fiscales que te pida.

Ojo: el perfil queda ligado a la cuenta **para siempre**. Revisa el nombre legal antes de aceptar. Si dudas entre persona física y empresa, pregúntale primero a tu contador.

**Quedó cuando:** la página del perfil ya no muestra avisos pendientes.

Fuentes: [perfil de pagos](https://support.google.com/googleplay/android-developer/answer/3092739?hl=en), [cuenta de banco](https://support.google.com/googleplay/android-developer/answer/7161440?hl=en), [países](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en).

## 2. Subir la app a una prueba interna

Google no deja probar compras si la app no está en ninguna pista.

1. Play Console → tu app → **Pruebas** → **Prueba interna** → **Crear versión**.
2. Sube el archivo **AAB** firmado con tu llave `wero-upload.jks`. El APK que probamos en el teléfono no sirve aquí; se genera con `gradlew bundleRelease`.
3. Agrega tu correo de Google a la lista de testers y abre el enlace de invitación en el teléfono.

El paquete tiene que ser `app.wero.mobile`.

## 3. Crear los 3 planes

Play Console → tu app → **Monetizar con Play** → **Productos** → **Suscripciones** → **Crear suscripción**. Haz esto tres veces:

| Id. del producto (exacto) | Nombre | Precio en México |
|---|---|---|
| `wero_basico` | Básico | $199 MXN |
| `wero_plus` | Plus | $349 MXN |
| `wero_pro` | Pro | $499 MXN |

En cada uno:

1. **Agregar plan básico**. Id. sugerido: `mensual`. Tipo: **renovación automática**. Periodo: **1 mes**.
2. Pon el precio de México y revisa los demás países, o deja solo México.
3. **Activar** el plan básico. Si no lo activas, la app no ve el producto.

Ojo: los ids no se pueden cambiar ni reutilizar después. Cópialos y pégalos de la tabla; si uno queda distinto, ese plan no se puede vender.

**Quedó cuando:** los tres aparecen con un plan básico **activo**.

Fuente: [crear suscripciones](https://support.google.com/googleplay/android-developer/answer/140504?hl=en).

## 4. La llave para que el Worker confirme compras

El Worker nunca le cree al teléfono: le pregunta a Google. Para eso necesita una cuenta de servicio.

1. [Google Cloud](https://console.cloud.google.com) → elige o crea un proyecto → busca **Google Play Android Developer API** → **Habilitar**.
2. **IAM y administración** → **Cuentas de servicio** → **Crear**. Nombre sugerido: `wero-compras`. No le des ningún rol de Google Cloud.
3. Entra a la cuenta creada → **Claves** → **Agregar clave** → **JSON**. Se descarga un archivo.
4. Play Console → **Usuarios y permisos** → **Invitar usuarios** → pega el correo de la cuenta de servicio (termina en `iam.gserviceaccount.com`).
5. Dale acceso solo a la app Wero, con dos permisos: **Ver datos financieros** y **Administrar pedidos y suscripciones**.

Los permisos pueden tardar horas en funcionar. Si al principio las compras no se confirman, espera antes de cambiar algo.

### Guardar la llave en el Worker

En PowerShell, con la ruta de tu archivo:

```powershell
cd C:\Users\GAMER\Downloads\wero-v7\wero-voz-worker
Get-Content "C:\ruta\del\archivo.json" -Raw | npx wrangler secret put PLAY_CUENTA_SERVICIO
```

- No pegues el contenido en el chat, ni en un archivo del proyecto, ni en una captura.
- Después guarda el archivo en un lugar seguro fuera del proyecto, o bórralo. Si lo pierdes se crea otra clave.

**Quedó cuando:** `npx wrangler secret list` muestra `PLAY_CUENTA_SERVICIO` (solo enseña el nombre).

Fuentes: [primeros pasos de la API](https://developers.google.com/android-publisher/getting_started), [permisos](https://codelabs.developers.google.com/codelabs/flutter-in-app-purchases).

## 5. Cuentas que compran sin pagar

Play Console → **Administrar cuenta** → **Configuración de apps de Play** → **Prueba de licencias** → agrega tu correo de Google.

Con esa cuenta, la hoja de compra ofrece tarjetas de prueba (una que aprueba, una que rechaza y otras lentas) y **no cobra**. Un plan mensual de prueba se renueva cada 5 minutos, hasta 6 veces, y luego termina.

Ojo: una cuenta que no esté en esta lista **sí paga de verdad**.

Fuentes: [prueba de licencias](https://support.google.com/googleplay/android-developer/answer/6062777?hl=en), [probar suscripciones](https://developer.android.com/google/play/billing/test/subscriptions).

## 6. Encender los cobros

1. En `src/config/monetizacion.ts`, cambia `COBROS_ACTIVOS = false as boolean` por `COBROS_ACTIVOS = true as boolean`.
2. Actualiza la respuesta de **Seguridad de los datos** (`DATOS-PLAY.md`, parte «Cuando enciendas los cobros»).
3. En el aviso de privacidad y los términos, los pagos dejan de ser «próximamente».
4. `npm run verificar`, y luego una versión nueva a la prueba interna.

## 7. Qué probar antes de publicar

Con tu cuenta de prueba, en la app instalada **desde Google Play**:

- [ ] Planes muestra los tres precios que pusiste en Play Console.
- [ ] Comprar Básico: aparece «Listo. Tu plan está al día.» y Hablar con Wero muestra 120 minutos.
- [ ] Cerrar la hoja de Google sin comprar: no pasa nada y no sale ningún error.
- [ ] La tarjeta que rechaza: sale un aviso y no se dan minutos.
- [ ] Subir de Básico a Plus: los minutos ya usados se conservan como usados.
- [ ] Desinstalar, instalar y tocar **Restaurar compras**: el plan regresa.
- [ ] Cancelar en Google Play: el plan sigue hasta su fecha y después vuelve a Gratis.
- [ ] Entrar con otra cuenta de Wero y restaurar: dice que ese plan es de otra cuenta.

## Cómo se comporta

- **Reembolsos:** el Worker vuelve a preguntarle a Google cada hora, cuando la persona usa la voz. Un reembolso quita el plan en máximo una hora de uso.
- **Compra que no se confirma:** Google la regresa sola a los 3 días si nadie la confirma. Pasa, por ejemplo, si el Worker no tiene la llave. Por eso el paso 4 va antes de encender. Fuente: [seguridad de cobros](https://developer.android.com/google/play/billing/security).
- **Google caído:** quien ya pagó conserva su plan 24 horas más.

## Si algo falla

| Qué ves | Causa probable |
|---|---|
| Planes no muestra precios | La app no se instaló desde Play, el plan básico no está activo o un id no coincide |
| «Google Play no está disponible» al pagar | Falta el secreto, o los permisos del paso 4 todavía no funcionan |
| Pagaste y no hay minutos | Toca **Restaurar compras**. Si sigue igual, revisa los permisos del paso 4 |
| La hoja no ofrece tarjeta de prueba | Tu correo no está en Prueba de licencias. **No sigas:** te cobraría de verdad |
