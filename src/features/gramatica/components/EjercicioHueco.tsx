import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Input } from '@/shared/ui';
import { calificarEjercicio, partirHueco } from '@/domain/gramatica';
import { resumenResultados } from '@/data/repos/ejerciciosGramaticaSql';
import { useEjerciciosTema } from '@/features/gramatica/hooks/useEjerciciosTema';
import { color, font, space } from '@/theme';
import type { GramaticaEjercicio } from '@/types';

/** Los ejercicios del tema, numerados, con lo que ya se resolvió (se guarda cada «Comprobar»). */
export function ListaEjercicios({ temaId, ejercicios }: { temaId: string; ejercicios: readonly GramaticaEjercicio[] }) {
  const { resultados, registrar } = useEjerciciosTema(temaId);
  const resumen = resumenResultados(resultados, ejercicios.length);
  return (
    <View style={styles.lista}>
      {resumen ? (
        <Text style={styles.resumen} accessibilityLiveRegion="polite">
          {resumen}
        </Text>
      ) : null}
      {ejercicios.map((e, i) => (
        <EjercicioHueco
          key={i}
          ejercicio={e}
          numero={i + 1}
          resuelto={Boolean(resultados.get(i)?.resuelto)}
          alComprobar={(bien) => registrar(i, bien)}
        />
      ))}
    </View>
  );
}

/**
 * Un ejercicio de huecos: la frase en español, la frase en inglés con sus huecos numerados y una caja por hueco.
 * «Comprobar» califica cada hueco aparte y guarda el resultado; uno ya resuelto lo dice junto al número.
 */
function EjercicioHueco({
  ejercicio,
  numero,
  resuelto,
  alComprobar,
}: {
  ejercicio: GramaticaEjercicio;
  numero: number;
  resuelto: boolean;
  alComprobar: (bien: boolean) => void;
}) {
  const { textos, huecos } = partirHueco(ejercicio.hueco);
  const total = Math.max(huecos, 1);
  const [escritas, setEscritas] = useState<string[]>(() => Array<string>(total).fill(''));
  const [notas, setNotas] = useState<boolean[] | null>(null);
  const [verRespuesta, setVerRespuesta] = useState(false);

  const escribir = (i: number, valor: string) => {
    setEscritas((prev) => prev.map((v, j) => (j === i ? valor : v)));
    setNotas(null);
  };
  const comprobar = () => {
    const calificadas = calificarEjercicio(ejercicio.respuesta, escritas);
    setNotas(calificadas);
    alComprobar(calificadas.every(Boolean));
  };
  const todoBien = notas !== null && notas.every(Boolean);
  const notaDe = (i: number) => (notas && notas.length === total ? notas[i] : notas?.[0]);

  return (
    <Card>
      <Text style={styles.pide}>
        {numero}. {ejercicio.pide}
        {resuelto ? <Text style={styles.yaResuelto}> · Resuelto</Text> : null}
      </Text>
      <Text style={styles.frase}>
        {textos.map((t, i) => (
          <Text key={i}>
            {t}
            {i < huecos ? <Text style={styles.marca}>[{i + 1}]</Text> : null}
          </Text>
        ))}
      </Text>
      <View style={styles.cajas}>
        {escritas.map((v, i) => {
          const nota = notaDe(i);
          return (
            <Input
              key={i}
              label={total > 1 ? `Hueco ${i + 1}` : undefined}
              value={v}
              onChangeText={(t) => escribir(i, t)}
              autoCapitalize="none"
              autoCorrect={false}
              error={nota === false ? 'Todavía no' : null}
              hint={nota === true ? 'Bien' : undefined}
              accessibilityLabel={`Hueco ${i + 1} de ${total}`}
            />
          );
        })}
      </View>
      {todoBien ? <Text style={styles.bien}>¡Correcto!</Text> : null}
      {verRespuesta ? <Text style={styles.respuesta}>Respuesta: {ejercicio.respuesta}</Text> : null}
      <View style={styles.botones}>
        <Button label="Comprobar" onPress={comprobar} disabled={escritas.every((v) => !v.trim())} />
        {!todoBien && !verRespuesta ? (
          <Button label="Ver respuesta" variant="ghost" onPress={() => setVerRespuesta(true)} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  lista: { gap: space.md },
  pide: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, marginBottom: space.xs },
  yaResuelto: { fontFamily: font.family.bodyStrong, color: color.correct },
  resumen: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  frase: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.text },
  marca: { color: color.accent },
  cajas: { gap: space.sm, marginTop: space.md },
  bien: { fontFamily: font.family.bodyStrong, color: color.correct, marginTop: space.sm },
  respuesta: { fontFamily: font.family.body, color: color.textMuted, marginTop: space.sm },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
});
