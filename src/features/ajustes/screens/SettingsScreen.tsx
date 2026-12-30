import React, { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Badge, Button, Card, Confirmacion, Fila, Header, ListaFilas, Presionable, Screen } from '@/shared/ui';
import { CORREO_SOPORTE } from '@/config/legal';
import { sinEsperar } from '@/services/fallas';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { setSimularCargaLenta } from '@/shared/hooks/useCarga';
import { color, font, layout, space } from '@/theme';
import { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { todoIncluido } from '@/features/ajustes/hooks/useDescargas';
import { resumenRespuestas } from '@/domain/perfilInicial';
import { FilaLibre, Toggle } from '@/features/ajustes/components/ControlesAjustes';
import { FilaPrivacidadAnuncios } from '@/features/ajustes/components/FilaPrivacidadAnuncios';
import { Identidad } from '@/features/ajustes/components/Identidad';
import { SeccionRecordatorios } from '@/features/ajustes/components/SeccionRecordatorios';
import { SeccionSesion, SeccionSonido } from '@/features/ajustes/components/SeccionSesion';
import { SeccionMedios } from '@/features/ajustes/components/SeccionMedios';

const DETALLE_REPORTE: Record<ReturnType<typeof useAjustes>['reporte'], string> = {
  listo: 'Para mandarlo si algo falla. Nada sale solo del teléfono.',
  copiado: 'Copiado. Pégalo en el mensaje para quien te lo pidió.',
  fallo: 'No se pudo copiar. Vuelve a intentar.',
};

/** P-11, ajustes. */
export function SettingsScreen() {
  const { nav, user, signOut, s, cargaLenta, setCargaLenta, pedirConsentimiento, hoja, micEstado, notifEstado, cambiar, alternarNivel, reporte, copiarReporte } = useAjustes();
  const [borrarMedios, setBorrarMedios] = useState<(() => void) | null>(null);
  const cerrarBorrar = useCallback(() => setBorrarMedios(null), []);

  return (
    <View style={styles.raiz}>
      <Screen scroll>
        <Header onBack={() => nav.goBack()} title="Ajustes" />

        {user ? (
          <>
            <SectionTitle title="Tu cuenta" variante="etiqueta" />
            <Card>
              <Identidad user={user} />
            </Card>
          </>
        ) : null}

        <SeccionSesion s={s} cambiar={cambiar} alternarNivel={alternarNivel} />

        <SectionTitle title="Contenido" variante="etiqueta" />
        <ListaFilas>
          <Toggle
            label="Modo limpio"
            hint="Esconde las expresiones picantes o delicadas"
            value={s.modoLimpio}
            onChange={(v) => void cambiar('modoLimpio', v as never)}
          />
          <Toggle
            label="Incluir temas especializados en mi rutina"
            hint="Leyes, programación, negocios y otros. Siempre están en Vocabulario"
            value={s.especializados}
            onChange={(v) => void cambiar('especializados', v as never)}
          />
        </ListaFilas>

        <SeccionSonido s={s} cambiar={cambiar} />

        <SeccionRecordatorios s={s} cambiar={cambiar} notifEstado={notifEstado} pedirConsentimiento={pedirConsentimiento} />

        <SectionTitle title="Micrófono" variante="etiqueta" />
        <ListaFilas>
          <Fila
            titulo="Micrófono"
            detalle={
              micEstado.ok
                ? 'En «Di la palabra» y al repetir frases te escucha el servicio de voz de tu teléfono, que a veces usa internet para entenderte. Tu última grabación se guarda solo en este teléfono. «Hablar con Wero» es distinto: manda tu voz por internet a un servicio de inteligencia artificial para contestarte.'
                : micEstado.razon
            }
            derecha={micEstado.ok ? <Badge label="Listo" tone="good" /> : null}
          />
          {micEstado.ok ? (
            <FilaLibre>
              <Button label="Probar con pares mínimos" icon="volume" variant="secondary" onPress={() => nav.navigate('MinimalPairs', undefined)} full />
            </FilaLibre>
          ) : null}
        </ListaFilas>

        <SectionTitle title="Mi perfil" variante="etiqueta" />
        <ListaFilas>
          {resumenRespuestas({ limpio: s.modoLimpio, porDia: s.notifPorDia, desde: s.notifDesde, hasta: s.notifHasta }).map((r) => (
            <Fila key={r.paso} titulo={r.pregunta} detalle={r.respuesta} />
          ))}
          <FilaLibre>
            <Button label="Cambiar mis respuestas" variant="secondary" onPress={() => nav.navigate('MiPerfil')} full />
          </FilaLibre>
        </ListaFilas>

        <SeccionMedios s={s} cambiar={cambiar} pedirConsentimiento={pedirConsentimiento} preguntarBorrar={(borrar) => setBorrarMedios(() => borrar)} />

        {todoIncluido() ? null : (
          <>
            <SectionTitle title="Descargas" variante="etiqueta" />
            <ListaFilas>
              <Fila icono="arrow-down" titulo="Descargar audios e imágenes" onPress={() => nav.navigate('Downloads')} />
            </ListaFilas>
          </>
        )}

        <SectionTitle title="Legal y ayuda" variante="etiqueta" />
        <ListaFilas>
          <Fila icono="shield" titulo="Aviso de privacidad" detalle="Qué datos usa Wero y tus derechos" onPress={() => nav.navigate('LegalDoc', { doc: 'privacidad' })} />
          <Fila icono="book" titulo="Términos y condiciones" detalle="Las reglas para usar la app" onPress={() => nav.navigate('LegalDoc', { doc: 'terminos' })} />
          <FilaPrivacidadAnuncios />
          <Fila icono="edit" titulo="Contáctanos" detalle={CORREO_SOPORTE} onPress={() => sinEsperar(Linking.openURL(`mailto:${CORREO_SOPORTE}`), 'ajustes:contacto')} />
          <Fila icono="share" titulo="Copiar reporte de errores" detalle={DETALLE_REPORTE[reporte]} onPress={() => void copiarReporte()} />
        </ListaFilas>

        <SectionTitle title="Zona de cuidado" variante="etiqueta" cuidado />
        <ListaFilas>
          <Fila icono="sign-out" tinte="gris" titulo="Cerrar sesión" detalle="Tu avance se queda en este teléfono" onPress={() => void signOut()} />
          <Fila icono="trash" tinte="error" titulo="Borrar todos mis datos" detalle="Tu avance vuelve a cero; sigues con tu sesión" onPress={() => nav.navigate('Borrar', { modo: 'datos' })} />
          <Fila icono="trash" tinte="error" titulo="Borrar cuenta y datos" detalle="Borra tu cuenta y todo tu avance de este teléfono y cierra la sesión" onPress={() => nav.navigate('Borrar', { modo: 'cuenta' })} />
        </ListaFilas>

        <TextoVersion onSieteToques={() => nav.navigate('DiagnosticoAudio')} />

        <Button
          label="Diagnóstico de datos"
          variant="ghost"
          onPress={() => nav.navigate('Diagnostics')}
          full
        />

        {__DEV__ ? (
          <>
            <Button
              label="Muestrario de sonidos"
              variant="ghost"
              onPress={() => nav.navigate('SfxSampler', undefined)}
              full
            />
            <Button
              label="Probar reconocimiento"
              variant="ghost"
              onPress={() => nav.navigate('ProbarVoz', undefined)}
              full
            />
            <ListaFilas>
              <Toggle
                label="Simular carga lenta"
                hint="Le suma 1.5 s a cada carga: para ver el esqueleto de cada pantalla"
                value={cargaLenta}
                onChange={(v) => {
                  setCargaLenta(v);
                  setSimularCargaLenta(v);
                }}
              />
            </ListaFilas>
          </>
        ) : null}
        {hoja}
      </Screen>
      <Confirmacion
        visible={borrarMedios !== null}
        icono="trash"
        tinte="error"
        titulo="¿Borrar lo descargado?"
        texto="Se borra el audio y las imágenes bajados de internet. Lo que viene con la app se queda, y lo demás se vuelve a bajar cuando lo abras."
        principal={{
          label: 'Borrar lo descargado',
          peligro: true,
          onPress: () => {
            cerrarBorrar();
            borrarMedios?.();
          },
        }}
        secundaria={{ label: 'Cancelar', onPress: cerrarBorrar }}
        onCerrar={cerrarBorrar}
      />
    </View>
  );
}

/** Toques seguidos que abren el Diagnóstico de audio. */
const TOQUES_DIAGNOSTICO = 7;
/** Si pasa más de esto entre dos toques, la cuenta vuelve a empezar: nadie lo abre por accidente. */
const VENTANA_TOQUES_MS = 2000;

/**
 * La versión de la app. Siete toques seguidos abren el Diagnóstico de audio: es la puerta que usan los
 * testers para correr la prueba de estrés y copiar el reporte sin necesitar un cable.
 */
function TextoVersion({ onSieteToques }: { onSieteToques: () => void }) {
  const toques = React.useRef(0);
  const ultimo = React.useRef(0);
  const version = Constants.expoConfig?.version ?? '?';

  const tocar = () => {
    const ahora = Date.now();
    toques.current = ahora - ultimo.current > VENTANA_TOQUES_MS ? 1 : toques.current + 1;
    ultimo.current = ahora;
    if (toques.current < TOQUES_DIAGNOSTICO) return;
    toques.current = 0;
    onSieteToques();
  };

  return (
    <Presionable onPress={tocar} style={styles.version}>
      <Text style={styles.versionTexto}>Wero · versión {version}</Text>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  version: { minHeight: layout.tapMin, justifyContent: 'center', marginTop: space.sm },
  versionTexto: { textAlign: 'center', fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
