import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NOMBRE_NIVEL } from '@/domain/cola';
import Constants from 'expo-constants';
import { Button, Card, Header, Presionable, Screen } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { FilaLegal } from '@/features/ajustes/components/FilaLegal';
import { setSimularCargaLenta } from '@/shared/hooks/useCarga';
import { color, font, space } from '@/theme';
import type { Nivel } from '@/types';
import { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { todoIncluido } from '@/features/ajustes/hooks/useDescargas';
import { resumenRespuestas } from '@/domain/perfilInicial';
import { Toggle } from '@/features/ajustes/components/ControlesAjustes';
import { Identidad } from '@/features/ajustes/components/Identidad';
import { SeccionRecordatorios } from '@/features/ajustes/components/SeccionRecordatorios';
import { SeccionSesion } from '@/features/ajustes/components/SeccionSesion';
import { SeccionMedios } from '@/features/ajustes/components/SeccionMedios';

/** P-11, ajustes. */
export function SettingsScreen() {
  const { nav, user, signOut, s, cargaLenta, setCargaLenta, pedirConsentimiento, hoja, micEstado, notifEstado, cambiar, alternarNivel, reporte, copiarReporte } = useAjustes();

  return (
    <Screen scroll>
      <Header onBack={() => nav.goBack()} title="Ajustes" />

      <SectionTitle title="Contenido" variante="etiqueta" />
      <Card style={styles.card}>
        <Toggle
          label="Modo limpio"
          hint="Esconde todas las frases con groserías"
          value={s.modoLimpio}
          onChange={(v) => void cambiar('modoLimpio', v as never)}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.label}>Dificultad</Text>
        <Text style={styles.hint}>
          Apaga los niveles que no quieras ver en tus sesiones
        </Text>
        <View style={styles.levels}>
          {([1, 2, 3] as Nivel[]).map((n) => (
            <Button
              key={n}
              label={NOMBRE_NIVEL[n]}
              variant="secondary"
              onPress={() => alternarNivel(n)}
              style={s.niveles.includes(n) ? styles.levelOn : styles.level}
            />
          ))}
        </View>
      </Card>

      <SeccionSesion s={s} cambiar={cambiar} />

      <SeccionRecordatorios s={s} cambiar={cambiar} notifEstado={notifEstado} pedirConsentimiento={pedirConsentimiento} />

      <SectionTitle title="Micrófono" variante="etiqueta" />
      <Card style={styles.card}>
        <Text style={styles.label}>
          {micEstado.ok ? 'Disponible' : 'No disponible aquí'}
        </Text>
        <Text style={styles.hint}>
          {micEstado.ok
            ? 'En «Di la palabra» y al repetir frases te escucha el servicio de voz de tu teléfono, que a veces usa internet para entenderte. Tu última grabación se guarda solo en este teléfono. «Hablar con Wero» es distinto: manda tu voz por internet a un servicio de inteligencia artificial para contestarte.'
            : micEstado.razon}
        </Text>
        {micEstado.ok ? (
          <Button
            label="Probar con pares mínimos"
            variant="secondary"
            onPress={() => nav.navigate('MinimalPairs', undefined)}
            full
          />
        ) : null}
      </Card>

      <SectionTitle title="Mi perfil" variante="etiqueta" />
      <Card style={styles.card}>
        {resumenRespuestas({ limpio: s.modoLimpio, porDia: s.notifPorDia, desde: s.notifDesde, hasta: s.notifHasta }).map((r) => (
          <View key={r.paso} style={styles.perfilFila}>
            <Text style={styles.hint}>{r.pregunta}</Text>
            <Text style={styles.perfilRespuesta}>{r.respuesta}</Text>
          </View>
        ))}
        <Button label="Cambiar mis respuestas" variant="secondary" onPress={() => nav.navigate('MiPerfil')} full />
      </Card>

      <SeccionMedios s={s} cambiar={cambiar} pedirConsentimiento={pedirConsentimiento} />

      {todoIncluido() ? null : (
        <>
          <SectionTitle title="Descargas" variante="etiqueta" />
          <Card style={styles.card}>
            <Button
              label="Administrar packs"
              variant="secondary"
              onPress={() => nav.navigate('Downloads')}
              full
            />
          </Card>
        </>
      )}

      <SectionTitle title="Cuenta" variante="etiqueta" />
      <Card style={styles.card}>
        {user ? <Identidad user={user} /> : null}
        <Button
          label="Cerrar sesión"
          variant="secondary"
          onPress={() => void signOut()}
          full
        />
        <Text style={styles.hint}>Al cerrar sesión, tu avance se queda en este teléfono.</Text>
      </Card>

      <SectionTitle title="Legal" variante="etiqueta" />
      <Card style={styles.card}>
        <FilaLegal
          icono="info"
          titulo="Aviso de privacidad"
          detalle="Qué datos usa Wero, dónde se guardan y tus derechos"
          onPress={() => nav.navigate('LegalDoc', { doc: 'privacidad' })}
        />
        <FilaLegal
          icono="book"
          titulo="Términos y condiciones"
          detalle="Las reglas para usar la app"
          onPress={() => nav.navigate('LegalDoc', { doc: 'terminos' })}
        />
        <FilaLegal
          icono="warning"
          titulo="Borrar cuenta y datos"
          detalle="Borra tu cuenta y todo tu avance de este teléfono y cierra la sesión"
          onPress={() => nav.navigate('Borrar', { modo: 'cuenta' })}
          borra
        />
        <FilaLegal
          icono="repeat"
          titulo="Borrar todos mis datos"
          detalle="Tu avance vuelve a cero; sigues con tu sesión"
          onPress={() => nav.navigate('Borrar', { modo: 'datos' })}
          borra
        />
      </Card>

      <SectionTitle title="Acerca de" variante="etiqueta" />
      <Card style={styles.card}>
        <FilaLegal
          icono="share"
          titulo="Copiar reporte de errores"
          detalle={
            reporte === 'copiado'
              ? 'Copiado. Pégalo en el mensaje para quien te lo pidió.'
              : reporte === 'fallo'
                ? 'No se pudo copiar. Vuelve a intentar.'
                : 'Los últimos errores de la app, para mandarlos si te lo piden. No sale nada del teléfono solo.'
          }
          onPress={() => void copiarReporte()}
        />
        <FilaVersion onSieteToques={() => nav.navigate('DiagnosticoAudio')} />
      </Card>

      <Button
        label="Diagnóstico de datos"
        variant="ghost"
        onPress={() => nav.navigate('Diagnostics')}
        style={styles.diag}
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
          <Card style={styles.card}>
            <Toggle
              label="Simular carga lenta"
              hint="Le suma 1.5 s a cada carga: para ver el esqueleto de cada pantalla"
              value={cargaLenta}
              onChange={(v) => {
                setCargaLenta(v);
                setSimularCargaLenta(v);
              }}
            />
          </Card>
        </>
      ) : null}
      {hoja}
    </Screen>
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
function FilaVersion({ onSieteToques }: { onSieteToques: () => void }) {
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
      <Text style={styles.versionTexto}>Versión {version}</Text>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  version: { paddingVertical: space.sm },
  versionTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  label: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  hint: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, marginTop: space.xs },
  perfilFila: { gap: space.xs },
  perfilRespuesta: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  levels: { flexDirection: 'row', gap: space.sm },
  level: { flex: 1 },
  levelOn: { flex: 1, backgroundColor: color.accentSoft, borderColor: color.primario },
  diag: { marginTop: space.xl },
});
