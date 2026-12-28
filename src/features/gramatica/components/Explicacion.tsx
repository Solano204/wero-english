import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { loadContent } from '@/data/contenido';
import { glosasDe, primerasDificiles } from '@/domain/gramatica';
import { AudioButton } from '@/shared/ui';
import { TextoNegrita } from '@/shared/ui/TextoNegrita';
import { color, font, space, text } from '@/theme';
import type { GramaticaGlosa, GramaticaTema, PalabraDificil } from '@/types';

interface Ayuda {
  glosas: readonly GramaticaGlosa[];
  /** Palabras difíciles por el audio del renglón donde salen por primera vez en el tema. */
  dificiles: ReadonlyMap<string, readonly PalabraDificil[]>;
}

const AyudaDelTema = createContext<Ayuda>({ glosas: [], dificiles: new Map() });

/** Lo que el tema aclara de su propio inglés: qué quiere decir cada frase citada y cómo suenan las palabras difíciles. */
export function ConAyuda({ tema, children }: { tema: GramaticaTema; children: React.ReactNode }) {
  const ayuda = useMemo<Ayuda>(
    () => ({ glosas: tema.glosas ?? [], dificiles: primerasDificiles(tema, loadContent().gramatica.dificiles ?? []) }),
    [tema]
  );
  return <AyudaDelTema value={ayuda}>{children}</AyudaDelTema>;
}

/** Un texto en español con negritas; debajo, qué quiere decir cada frase en inglés que cita. */
export function Explicacion({ texto, estilo }: { texto: string; estilo?: StyleProp<TextStyle> }) {
  return (
    <View>
      <TextoNegrita texto={texto} estilo={estilo} />
      <Glosas texto={texto} />
    </View>
  );
}

export function Glosas({ texto }: { texto: string }) {
  const { glosas } = useContext(AyudaDelTema);
  return glosasDe(texto, glosas).map((g) => (
    <Text key={g.en} style={styles.glosa}>
      <Text style={styles.frase}>{g.en}</Text>: {g.es}
    </Text>
  ));
}

/** Las palabras difíciles que salen por primera vez en el renglón de `audio`: palabra, cómo se pronuncia y su audio. */
export function PalabrasDificiles({ audio }: { audio?: string }) {
  const { dificiles } = useContext(AyudaDelTema);
  const lista = audio ? dificiles.get(audio) : undefined;
  if (!lista) return null;
  return (
    <View style={styles.palabras}>
      {lista.map((p) => (
        <View key={p.palabra} style={styles.palabra}>
          <Text style={styles.frase}>{p.palabra}</Text>
          <Text style={text.ipa}>{p.ipa}</Text>
          <AudioButton path={p.audio} size="sm" descripcion={`Escuchar ${p.palabra}`} />
        </View>
      ))}
    </View>
  );
}

const chico = { fontSize: font.size.nota, lineHeight: font.size.nota * 1.45 } as const;

const styles = StyleSheet.create({
  glosa: { ...chico, fontFamily: font.family.body, color: color.textMuted, marginTop: space.xs },
  frase: { ...chico, fontFamily: font.family.bodyStrong, color: color.text },
  palabras: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  palabra: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
