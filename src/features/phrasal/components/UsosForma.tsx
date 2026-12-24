import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, NotaInfo, Presionable } from '@/shared/ui';
import { AudioButton } from '@/shared/ui/AudioButton';
import { GrupoAudio, type ControlAudio } from '@/shared/ui/GrupoAudio';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { TIPOS_FORMA, TIEMPOS_A_LA_VISTA, etiquetaTipoForma, tiempoDeForma, tiemposVisibles } from '@/domain/phrasal';
import { color, font, layout, radius, space } from '@/theme';
import type { PhrasalEjemplo, PhrasalVerb, TipoForma } from '@/types';

interface Props {
  forma: PhrasalVerb;
}

/**
 * Lo que la ficha de una forma no alcanza a enseñar, sin vaciarlo todo de golpe: «Cómo se usa» en tres pestañas
 * (afirmativa, negativa, pregunta) con sus dos ejemplos, «En otros tiempos» con dos a la vista y el resto tras «Ver
 * los 6», los errores comunes y con qué se confunde. En pantalla hay a lo más dos ejemplos de cada bloque.
 *
 * Se monta con `key={forma.id}`: al cambiar de partícula vuelve a la primera pestaña y a la lista plegada.
 */
export function UsosForma({ forma }: Props) {
  const [tipo, setTipo] = useState<TipoForma>('afirmativa');
  const [todos, setTodos] = useState(false);
  const tiempos = tiemposVisibles(forma.tiempos, todos);

  return (
    <View style={styles.bloques}>
      <View style={styles.bloque}>
        <Text style={styles.titulo} accessibilityRole="header">Cómo se usa</Text>
        <Card>
          <View accessibilityRole="tablist" style={styles.pestanas}>
            {TIPOS_FORMA.map((t) => {
              const elegida = t === tipo;
              return (
                <Presionable
                  key={t}
                  onPress={() => {
                    if (elegida) return;
                    haptics.selection();
                    setTipo(t);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: elegida }}
                  style={[styles.pestana, elegida && styles.pestanaElegida]}
                >
                  <Text style={[styles.pestanaTexto, elegida && styles.pestanaTextoElegida]}>{etiquetaTipoForma(t)}</Text>
                </Presionable>
              );
            })}
          </View>
          {forma.formas[tipo].map((e, i) => (
            <Ejemplo key={e.audio} rotulo={tiempoDeForma(i)} ejemplo={e} />
          ))}
        </Card>
      </View>

      <View style={styles.bloque}>
        <Text style={styles.titulo} accessibilityRole="header">En otros tiempos</Text>
        <Card>
          {tiempos.map((t) => (
            <Ejemplo key={t.audio} rotulo={t.nombre} ejemplo={t} />
          ))}
          {!todos && forma.tiempos.length > TIEMPOS_A_LA_VISTA ? (
            <Button variant="ghost" label={`Ver los ${forma.tiempos.length}`} icon="chevron-down" iconAlFinal onPress={() => setTodos(true)} />
          ) : null}
        </Card>
      </View>

      {forma.errores.length > 0 ? (
        <View style={styles.bloque}>
          <Text style={styles.titulo} accessibilityRole="header">Errores comunes</Text>
          <Card>
            {forma.errores.map((e) => (
              <View key={e.mal} style={styles.error}>
                <Text style={styles.mal} accessibilityLabel={`Incorrecto: ${e.mal}`}>{e.mal}</Text>
                <View style={styles.bienFila}>
                  <Text style={styles.bien} accessibilityLabel={`Correcto: ${e.bien}`}>{e.bien}</Text>
                  <AudioButton path={e.audio_bien ?? null} size="sm" descripcion={`Escuchar ${e.bien}`} />
                </View>
                <Text style={styles.porque}>{e.porque}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {forma.se_confunde ? (
        <View style={styles.bloque}>
          <Text style={styles.titulo} accessibilityRole="header">No lo confundas con</Text>
          <NotaInfo>
            <Text style={styles.confunde}>{forma.se_confunde}</Text>
          </NotaInfo>
        </View>
      ) : null}
    </View>
  );
}

/** Un ejemplo: de qué tiempo es, la frase, su traducción y Escuchar · Lento · Español. El lento es el mismo audio, más despacio. */
function Ejemplo({ rotulo, ejemplo }: { rotulo: string; ejemplo: PhrasalEjemplo }) {
  const sonar = (ruta: string, lento: boolean) => {
    haptics.tapLight();
    void (lento ? audio.playSlow(ruta) : audio.play(ruta));
  };
  const controles: ControlAudio[] = [
    { clave: 'en', etiqueta: 'Escuchar', descripcion: `Escuchar ${ejemplo.en}`, icono: 'play', ruta: ejemplo.audio, lento: false, suena: false },
    { clave: 'lento', etiqueta: 'Lento', descripcion: `Escuchar ${ejemplo.en} despacio`, icono: 'slow', ruta: ejemplo.audio, lento: true, suena: false },
    { clave: 'es', etiqueta: 'Español', descripcion: 'Escuchar la traducción', icono: 'play', ruta: ejemplo.audio_es ?? '', lento: false, suena: false },
  ];
  return (
    <View style={styles.ejemplo}>
      <View style={styles.rotuloFila}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {ejemplo.poco_comun ? <Badge label="Poco común" tone="neutral" small /> : null}
      </View>
      <Text style={styles.en}>{ejemplo.en}</Text>
      <Text style={styles.es}>{ejemplo.es}</Text>
      <GrupoAudio controles={controles} alSonar={sonar} />
    </View>
  );
}

const styles = StyleSheet.create({
  bloques: { gap: space.lg },
  bloque: { gap: space.sm },
  titulo: {
    fontSize: font.size.xs,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    fontFamily: font.family.bodyStrong,
    color: color.textFaint,
  },
  pestanas: { flexDirection: 'row', gap: space.sm },
  pestana: {
    flex: 1,
    minHeight: layout.tapMin,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.border,
  },
  pestanaElegida: { backgroundColor: color.accentSoft, borderColor: color.accent },
  pestanaTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  pestanaTextoElegida: { fontFamily: font.family.bodyStrong, color: color.accent },
  ejemplo: { gap: space.xs },
  rotuloFila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rotulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textFaint },
  en: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, lineHeight: font.size.md * 1.4, color: color.text },
  es: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted, marginBottom: space.xs },
  error: { gap: space.xs },
  mal: { fontFamily: font.family.body, fontSize: font.size.md, color: color.wrong, textDecorationLine: 'line-through' },
  bienFila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bien: { flex: 1, fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.correct },
  porque: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  confunde: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.text },
});
