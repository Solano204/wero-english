import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMENTARIO_MAX, MOTIVOS_REPORTE, type MotivoReporte } from '@/domain/reporteWero';
import { useAuthStore } from '@/estado/useAuthStore';
import { registrarFalla } from '@/services/fallas';
import { enviarReportes, guardarReporte } from '@/services/reportesWero';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { Button, Icon, Input, Presionable } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

const [OFENSIVO, FALSO, CORRECCION, OTRO] = MOTIVOS_REPORTE;

function Motivo({ motivo, elegido, onElegir }: { motivo: (typeof MOTIVOS_REPORTE)[number]; elegido: MotivoReporte | null; onElegir: (id: MotivoReporte) => void }) {
  const puesto = elegido === motivo.id;
  return (
    <Presionable onPress={() => onElegir(motivo.id)} accessibilityRole="radio" accessibilityLabel={motivo.label} accessibilityState={{ checked: puesto }} style={styles.motivo}>
      <View style={[styles.radio, puesto && styles.radioOn]}>{puesto ? <Icon name="check" size="sm" color={color.onPrimario} /> : null}</View>
      <Text style={styles.motivoTexto}>{motivo.label}</Text>
    </Presionable>
  );
}

/** La hoja que abre «Reportar» en una burbuja de Wero: el motivo, un comentario si se quiere, y gracias. */
export function ReportarWeroScreen() {
  const nav = useNavigation();
  const { respuesta, modo } = useRoute<RouteProp<RootStackParams, 'ReportarWero'>>().params;
  const user = useAuthStore((s) => s.user);
  const insets = useSafeAreaInsets();
  const sinRed = useSinConexion();
  const [motivo, setMotivo] = useState<MotivoReporte | null>(null);
  const [comentario, setComentario] = useState('');
  const [estado, setEstado] = useState<'llenando' | 'guardando' | 'listo' | 'fallo'>('llenando');
  const cerrar = () => nav.goBack();

  const enviar = async () => {
    if (!motivo || !user || estado === 'guardando') return;
    setEstado('guardando');
    try {
      await guardarReporte(user.id, { respuesta, motivo, comentario: comentario.trim(), modo });
      setEstado('listo');
      if (user.google_sub) void enviarReportes(user.id, user.google_sub);
    } catch (e) {
      void registrarFalla(e, 'voz:reporte');
      setEstado('fallo');
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.raiz}>
      {/* Tocar fuera es cerrar. No es un botón: el lector de pantalla usa el de la hoja. */}
      <View
        style={[StyleSheet.absoluteFill, styles.velo]}
        onStartShouldSetResponder={() => true}
        onResponderRelease={cerrar}
        accessible={false}
        importantForAccessibility="no"
      />
      <View style={styles.hoja} accessibilityViewIsModal>
        <View style={styles.asa} importantForAccessibility="no" accessibilityElementsHidden />
        <ScrollView contentContainerStyle={[styles.contenido, { paddingBottom: insets.bottom + space.lg }]} keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
          {estado === 'listo' ? (
            <>
              <View style={styles.gracias} accessibilityLiveRegion="polite">
                <Icon name="check" size="lg" color={color.correct} />
                <Text style={styles.titulo}>Gracias, lo vamos a revisar</Text>
                {sinRed ? <Text style={styles.nota}>No hay internet. Se manda solo cuando vuelva.</Text> : null}
              </View>
              <Button label="Cerrar" onPress={cerrar} size="lg" full />
            </>
          ) : (
            <>
              <Text style={styles.titulo} accessibilityRole="header">
                ¿Qué tiene de malo esta respuesta?
              </Text>
              <Text style={styles.respuesta} numberOfLines={3} accessibilityLanguage="en-US">
                {respuesta}
              </Text>
              <View accessibilityRole="radiogroup">
                <Motivo motivo={OFENSIVO} elegido={motivo} onElegir={setMotivo} />
                <Motivo motivo={FALSO} elegido={motivo} onElegir={setMotivo} />
                <Motivo motivo={CORRECCION} elegido={motivo} onElegir={setMotivo} />
                <Motivo motivo={OTRO} elegido={motivo} onElegir={setMotivo} />
              </View>
              <Input
                value={comentario}
                onChangeText={setComentario}
                maxLength={COMENTARIO_MAX}
                multiline
                textAlignVertical="top"
                placeholder="Comentario (opcional)"
                accessibilityLabel="Comentario (opcional)"
                style={styles.campo}
              />
              <Text style={styles.nota}>Se manda esta respuesta de Wero, el motivo y tu comentario, sin tu nombre ni lo que tú dijiste. No escribas datos personales.</Text>
              {estado === 'fallo' ? (
                <Text style={styles.fallo} accessibilityLiveRegion="polite">
                  No se pudo guardar tu reporte. Vuelve a intentar.
                </Text>
              ) : null}
              <Button label="Enviar" onPress={() => void enviar()} disabled={!motivo} loading={estado === 'guardando'} size="lg" full />
              <Button label="Cancelar" variant="ghost" onPress={cerrar} full />
            </>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const RADIO = 24;
const ALTO_CAMPO = 72;

const styles = StyleSheet.create({
  raiz: { flex: 1, justifyContent: 'flex-end' },
  velo: { backgroundColor: color.velo, opacity: 0.6 },
  hoja: { maxHeight: '88%', paddingHorizontal: space.lg, paddingTop: space.sm, backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: radius.pill, backgroundColor: color.border },
  contenido: { gap: space.md, paddingTop: space.lg },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, lineHeight: font.size.lg * 1.3, color: color.text },
  respuesta: { padding: space.md, borderRadius: radius.md, backgroundColor: color.bg, fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.4, color: color.text },
  motivo: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.md },
  motivoTexto: { flex: 1, fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  radio: { width: RADIO, height: RADIO, borderRadius: radius.pill, borderWidth: 2, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.primario, borderColor: color.primario },
  campo: { minHeight: ALTO_CAMPO, lineHeight: font.size.md * 1.4 },
  nota: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  fallo: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.wrong },
  gracias: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
});
