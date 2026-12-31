import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton, Card, Icon } from '@/shared/ui';
import { TextoNegrita } from '@/shared/ui/TextoNegrita';
import { Explicacion, Glosas, PalabrasDificiles } from '@/features/gramatica/components/Explicacion';
import { TablaPersonas } from '@/features/gramatica/components/TablaPersonas';
import { conDatos } from '@/domain/gramatica';
import { color, font, space, tono } from '@/theme';
import type { GramaticaEjemplo, GramaticaForma, GramaticaTema, TipoForma } from '@/types';

const NOMBRE_FORMA: Record<TipoForma, string> = {
  afirmativa: 'Afirmativa',
  negativa: 'Negativa',
  interrogativa: 'Pregunta',
};

const ORDEN_FORMAS: readonly TipoForma[] = ['afirmativa', 'negativa', 'interrogativa'];

type Formas = NonNullable<GramaticaTema['formas']>;

/**
 * La frase en inglés con su botón de audio chico a la derecha y, si la traducción tiene audio, el suyo marcado «ES».
 * Debajo van las palabras difíciles que salen ahí por primera vez. Sin archivo, el botón no se dibuja y el texto ocupa todo.
 */
function ConAudio({ audio, audioEs, children }: { audio?: string; audioEs?: string; children: React.ReactNode }) {
  return (
    <View>
      <View style={styles.conAudio}>
        <View style={styles.flexible}>{children}</View>
        <AudioButton path={audio ?? null} size="sm" descripcion="Escuchar el ejemplo" />
        <AudioButton path={audioEs ?? null} size="sm" label="ES" descripcion="Escuchar la traducción" />
      </View>
      <PalabrasDificiles audio={audio} />
    </View>
  );
}

export const hayFormas = (formas: Formas): boolean => ORDEN_FORMAS.some((t) => formas[t]);

/** Afirmativa, negativa y pregunta, en ese orden; la que no venga no se pinta. */
export function ListaFormas({ formas }: { formas: Formas }) {
  return (
    <View style={styles.pila}>
      {ORDEN_FORMAS.map((tipo) => {
        const forma = formas[tipo];
        return forma ? <FormaTema key={tipo} tipo={tipo} forma={forma} /> : null;
      })}
    </View>
  );
}

type Lista<K extends keyof GramaticaTema> = NonNullable<GramaticaTema[K]>;

export function ListaUsos({ usos }: { usos: Lista<'usos'> }) {
  return (
    <Card>
      {usos.map((u, i) => (
        <View key={i} style={i > 0 && styles.conLinea}>
          <ConAudio audio={u.audio}>
            <Text style={styles.uso}>{u.nombre}</Text>
            <TextoNegrita texto={u.ejemplo} estilo={styles.ingles} />
            {u.ejemplo_es ? <Text style={styles.espanol}>{u.ejemplo_es}</Text> : null}
          </ConAudio>
        </View>
      ))}
    </Card>
  );
}

function FormaTema({ tipo, forma }: { tipo: TipoForma; forma: GramaticaForma }) {
  return (
    <Card>
      <Text style={styles.subtitulo}>{NOMBRE_FORMA[tipo]}</Text>
      <TextoNegrita texto={forma.formula} estilo={styles.formula} />
      {conDatos(forma.personas) ? (
        <>
          <TablaPersonas personas={forma.personas} />
          {forma.tabla.map((f, i) => (
            <PalabrasDificiles key={i} audio={f.audio} />
          ))}
        </>
      ) : conDatos(forma.tabla) ? (
        <View style={styles.tabla}>
          {forma.tabla.map((f, i) => (
            <View key={i} style={[styles.fila, i > 0 && styles.separado]}>
              <Text style={styles.sujeto}>{f.sujeto}</Text>
              <View style={styles.flexible}>
                <ConAudio audio={f.audio}>
                  <TextoNegrita texto={f.forma} estilo={styles.celda} />
                </ConAudio>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {conDatos(forma.ejemplos) ? (
        <View style={styles.ejemplos}>
          {forma.ejemplos.map((e, i) => (
            <ConAudio key={i} audio={e.audio} audioEs={e.audio_es}>
              <Text style={styles.ingles}>{e.en}</Text>
              <Text style={styles.espanol}>{e.es}</Text>
            </ConAudio>
          ))}
        </View>
      ) : null}
      {forma.nota ? <Explicacion texto={forma.nota} estilo={styles.nota} /> : null}
    </Card>
  );
}

/** Los ejemplos del tema: frase, traducción y el audio en inglés. */
export function ListaEjemplos({ ejemplos }: { ejemplos: readonly GramaticaEjemplo[] }) {
  return (
    <View style={styles.pila}>
      {ejemplos.map((e, i) => (
        <Card key={i}>
          <ConAudio audio={e.audio} audioEs={e.audio_es}>
            <Text style={styles.ingles}>{e.en}</Text>
            <Text style={styles.espanol}>{e.es}</Text>
          </ConAudio>
        </Card>
      ))}
    </View>
  );
}

export function RespuestasCortas({ cortas }: { cortas: Lista<'cortas'> }) {
  return (
    <Card>
      {cortas.map((c, i) => (
        <View key={i} style={[styles.renglon, i > 0 && styles.separado]}>
          <ConAudio audio={c.audio_pregunta}>
            <Text style={styles.ingles}>{c.pregunta}</Text>
          </ConAudio>
          <ConAudio audio={c.audio_si}>
            <Text style={[styles.espanol, styles.si]}>{c.si}</Text>
          </ConAudio>
          <ConAudio audio={c.audio_no}>
            <Text style={[styles.espanol, styles.no]}>{c.no}</Text>
          </ConAudio>
        </View>
      ))}
    </Card>
  );
}

export function ListaFormacion({ formacion }: { formacion: Lista<'formacion'> }) {
  return (
    <Card>
      {formacion.map((f, i) => (
        <View key={i} style={[styles.renglon, i > 0 && styles.separado]}>
          <Explicacion texto={f.regla} estilo={styles.parrafo} />
          <ConAudio audio={f.audio}>
            <TextoNegrita texto={f.ejemplo} estilo={styles.ingles} />
            <Glosas texto={f.ejemplo} />
          </ConAudio>
        </View>
      ))}
    </Card>
  );
}

export function ListaErrores({ errores }: { errores: Lista<'errores'> }) {
  return (
    <View style={styles.pila}>
      {errores.map((e, i) => (
        <Card key={i} style={styles.tarjetaError}>
          <View style={styles.conIcono}>
            <Icon name="close" size="sm" color={color.wrong} />
            <Text style={[styles.ingles, styles.mal, styles.flexible]}>{e.mal}</Text>
          </View>
          <View style={styles.conIcono}>
            <Icon name="check" size="sm" color={color.correct} />
            <Text style={[styles.ingles, styles.flexible]}>{e.bien}</Text>
            <AudioButton path={e.audio_bien ?? null} size="sm" descripcion="Escuchar lo correcto" />
          </View>
          <PalabrasDificiles audio={e.audio_bien} />
          <Explicacion texto={e.por_que} estilo={styles.porQue} />
        </Card>
      ))}
    </View>
  );
}

export function ListaAlHablar({ notas }: { notas: Lista<'al_hablar'> }) {
  return (
    <Card>
      {notas.map((n, i) => (
        <View key={i} style={[styles.vinetaFila, i > 0 && styles.separado]}>
          <Text style={styles.vineta}>•</Text>
          <View style={styles.flexible}>
            <Explicacion texto={n} estilo={styles.parrafo} />
          </View>
        </View>
      ))}
    </Card>
  );
}

export function ListaSeConfunde({ pares }: { pares: Lista<'se_confunde'> }) {
  return (
    <Card>
      {pares.map((p, i) => (
        <View key={i} style={[styles.renglon, i > 0 && styles.separado]}>
          <Text style={styles.etiqueta}>Con {p.con}</Text>
          <Explicacion texto={p.como} estilo={styles.parrafo} />
        </View>
      ))}
    </Card>
  );
}

const cuerpo = { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5 } as const;

const styles = StyleSheet.create({
  renglon: { gap: space.xs },
  separado: { marginTop: space.md },
  conLinea: { borderTopWidth: 1, borderTopColor: color.surfaceAlt, paddingTop: space.md },
  uso: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.accent },
  tarjetaError: { backgroundColor: tono.error.fondo, gap: space.xs },
  pila: { gap: space.md },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  subtitulo: { fontFamily: font.family.heading, fontSize: font.size.fila, color: color.accent },
  formula: { ...cuerpo, color: color.textMuted },
  tabla: { marginTop: space.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sujeto: { ...cuerpo, color: color.textMuted, width: 88 },
  celda: { ...cuerpo, color: color.text },
  ejemplos: { gap: space.sm, marginTop: space.md },
  ingles: { ...cuerpo, fontFamily: font.family.bodyStrong, color: color.text },
  espanol: { ...cuerpo, color: color.textMuted },
  parrafo: { ...cuerpo, color: color.text },
  nota: { ...cuerpo, color: color.textMuted, marginTop: space.md },
  si: { color: color.correct },
  no: { color: color.wrong },
  porQue: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.wrongDeep },
  mal: { color: color.wrong, textDecorationLine: 'line-through' },
  conIcono: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  vinetaFila: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  vineta: { ...cuerpo, color: color.accent },
  flexible: { flex: 1 },
  conAudio: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
