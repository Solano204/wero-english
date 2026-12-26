import React from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nombreDeOrigen } from '@/domain/notas';
import { AvisoSinGuardar } from '@/features/notas/components/AvisoSinGuardar';
import { CabezaNota } from '@/features/notas/components/CabezaNota';
import { Etiquetas } from '@/features/notas/components/Etiquetas';
import { PieGuardado } from '@/features/notas/components/PieGuardado';
import { useEditorNota } from '@/features/notas/hooks/useEditorNota';
import { Button, Input } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';
import type { TipoOrigen } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';

/** Lo que se deja ver «Nota guardada» antes de regresar. */
const CONFIRMACION_MS = 700;
/** Alto mínimo del campo: unos cuatro renglones. */
const ALTO_CAMPO = 96;

const TITULO: Readonly<Record<TipoOrigen, string>> = {
  frase: 'Nota de esta frase',
  clip: 'Nota de este clip',
  tema: 'Nota de este tema',
  error: 'Nota de este error',
};

/** La hoja que abre el ícono de nota: de dónde sale ya va puesto y solo falta escribir (o nada, si con guardarla basta). */
export function NotaRapidaScreen() {
  const { origen } = useRoute<RouteProp<RootStackParams, 'NotaRapida'>>().params;
  const { nav, borrador, estado, puedeGuardar, cambiar, alternarEtiqueta, guardar, aviso } = useEditorNota({ origen, esperaMs: CONFIRMACION_MS });
  const insets = useSafeAreaInsets();
  // Desde un clip no hay velo ni pantalla detrás: la hoja ocupa todo.
  const completa = origen.tipo === 'clip';
  const cancelar = () => nav.goBack();
  const guardada = estado === 'guardada';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.raiz, completa ? styles.raizCompleta : styles.raizHoja]}>
      {completa ? null : (
        // Tocar fuera es «Cancelar». No es un botón: el lector de pantalla usa el de la hoja.
        <View
          style={[StyleSheet.absoluteFill, styles.velo]}
          onStartShouldSetResponder={() => true}
          onResponderRelease={cancelar}
          accessible={false}
          importantForAccessibility="no"
        />
      )}
      <View
        style={[completa ? styles.completa : styles.hoja, { paddingTop: completa ? insets.top : space.sm }]}
        accessibilityViewIsModal
      >
        {completa ? null : <View style={styles.asa} importantForAccessibility="no" accessibilityElementsHidden />}
        <CabezaNota titulo={TITULO[origen.tipo]} onCancelar={cancelar} />
        <ScrollView contentContainerStyle={[styles.contenido, { paddingBottom: insets.bottom + space.lg }]} keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.origen}>
            <Text style={styles.origenNombre}>{nombreDeOrigen(origen)}</Text>
            <Text style={styles.frase}>{origen.en}</Text>
            {origen.es ? <Text style={styles.traduccion}>{origen.es}</Text> : null}
          </View>
          <Input
            value={borrador.titulo}
            onChangeText={(titulo) => cambiar({ titulo })}
            placeholder="Título (opcional)"
            accessibilityLabel="Título (opcional)"
            style={styles.titulo}
          />
          <Input
            value={borrador.texto}
            onChangeText={(texto) => cambiar({ texto })}
            multiline
            textAlignVertical="top"
            placeholder="Tu nota"
            accessibilityLabel="Tu nota"
            style={styles.campo}
          />
          <Etiquetas puestas={borrador.etiquetas} onAlternar={alternarEtiqueta} />
          <Button
            label={guardada ? 'Nota guardada' : 'Guardar nota'}
            icon={guardada ? 'check' : undefined}
            onPress={guardar}
            disabled={!puedeGuardar && !guardada}
            loading={estado === 'guardando'}
            size="lg"
            full
          />
          <PieGuardado fallo={estado === 'error'} />
        </ScrollView>
      </View>
      <AvisoSinGuardar {...aviso} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  raizHoja: { justifyContent: 'flex-end' },
  velo: { backgroundColor: color.velo, opacity: 0.6 },
  raizCompleta: { backgroundColor: color.surface },
  hoja: { maxHeight: '88%', paddingHorizontal: space.lg, backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  completa: { flex: 1, paddingHorizontal: space.lg, backgroundColor: color.surface },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: radius.pill, backgroundColor: color.border },
  contenido: { gap: space.md, paddingTop: space.sm },
  origen: { padding: space.lg, borderRadius: radius.md, backgroundColor: color.bg, gap: space.xs },
  origenNombre: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted },
  frase: { fontFamily: font.family.heading, fontSize: font.size.lg, lineHeight: font.size.lg * 1.3, color: color.text },
  traduccion: { fontFamily: font.family.body, fontSize: font.size.nota, color: color.textMuted },
  titulo: { fontFamily: font.family.bodyStrong },
  campo: { minHeight: ALTO_CAMPO, lineHeight: font.size.md * 1.4 },
});
