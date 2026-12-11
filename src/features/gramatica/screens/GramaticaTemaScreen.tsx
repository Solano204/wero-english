import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Card, EmptyState, Header, NotaInfo, Screen } from '@/shared/ui';
import { ListaEjercicios } from '@/features/gramatica/components/EjercicioHueco';
import {
  hayFormas,
  ListaAlHablar,
  ListaEjemplos,
  ListaErrores,
  ListaFormacion,
  ListaFormas,
  ListaSeConfunde,
  ListaUsos,
  RespuestasCortas,
} from '@/features/gramatica/components/SeccionesV3';
import { TextoNegrita } from '@/shared/ui/TextoNegrita';
import { FormulaFichas } from '@/features/gramatica/components/FormulaFichas';
import { MisNotas } from '@/features/gramatica/components/MisNotas';
import { MuroDesbloqueo } from '@/shared/ui/MuroDesbloqueo';
import { conDatos, esTemaV3 } from '@/domain/gramatica';
import { color, font, space, text, aparecerSubiendo, escalon } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { GRATIS_POR_BLOQUE } from './GramaticaScreen';
import { useTemaGramatica } from '@/features/gramatica/hooks/useTemaGramatica';

/**
 * Un tema de gramática. Los temas v3 (traen `formas`) suman usos, formas, respuestas cortas, formación, errores,
 * notas al hablar, confusiones y ejercicios; los v2 siguen con «Cuándo se usa», la fórmula, «La diferencia» y «El error
 * que se corrige». Cada sección aparece solo si su campo existe y no viene vacío. «Mis notas» siempre va al final.
 *
 * El orden de la pantalla es el orden en que se entiende algo: primero
 * qué es, luego cuándo se usa, luego cómo se arma, luego ejemplos, y al
 * final el error típico.
 *
 * El error va al final a propósito. Puesto arriba, la gente lo lee, se
 * queda con la frase mal escrita y la recuerda mejor que la correcta.
 * Al final, ya tiene con qué contrastarla.
 */
export function GramaticaTemaScreen() {
  const { nav, gramatica, reducido, scrollY, tema, muro, posicion } = useTemaGramatica();

  if (!tema) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} />
        <EmptyState
          title="Ese tema no existe"
          body="Puede que el catálogo se haya actualizado."
          actionLabel="Volver"
          onAction={() => nav.goBack()}
        />
      </Screen>
    );
  }

  const v3 = esTemaV3(tema);
  let orden = 0;
  const paso = () => escalon(++orden);

  const cuerpo = (
    <Screen scroll scrollY={scrollY}>
      <Header
        onBack={() => nav.goBack()}
        title={gramatica.bloques[tema.bloque]?.nombre ?? 'Gramática'}
      />

      <Animated.View entering={reducido ? undefined : aparecerSubiendo()}>
        <Text style={text.h1} accessibilityRole="header">
          {tema.titulo}
        </Text>
        {tema.gancho ? <Text style={styles.gancho}>{tema.gancho}</Text> : null}
      </Animated.View>

      {tema.idea ? (
        <Bloque titulo="Qué es" retraso={paso()}>
          <TextoNegrita texto={tema.idea} estilo={styles.parrafo} />
        </Bloque>
      ) : null}

      {!v3 && tema.cuando ? (
        <Bloque titulo="Cuándo se usa" retraso={paso()}>
          <Text style={styles.parrafo}>{tema.cuando}</Text>
        </Bloque>
      ) : null}

      {!v3 && tema.formula ? (
        <Bloque titulo="Cómo se arma" retraso={paso()}>
          <FormulaFichas formula={tema.formula} scrollY={scrollY} />
        </Bloque>
      ) : null}

      {conDatos(tema.usos) ? (
        <Bloque titulo="Cuándo se usa" retraso={paso()}>
          <ListaUsos usos={tema.usos} />
        </Bloque>
      ) : null}

      {tema.formas && hayFormas(tema.formas) ? (
        <Bloque titulo="Cómo se arma" retraso={paso()}>
          <ListaFormas formas={tema.formas} />
        </Bloque>
      ) : null}

      {conDatos(tema.cortas) ? (
        <Bloque titulo="Respuestas cortas" retraso={paso()}>
          <RespuestasCortas cortas={tema.cortas} />
        </Bloque>
      ) : null}

      {conDatos(tema.formacion) ? (
        <Bloque titulo="Cómo se forma" retraso={paso()}>
          <ListaFormacion formacion={tema.formacion} />
        </Bloque>
      ) : null}

      {conDatos(tema.ejemplos) ? (
        <Bloque titulo="Así se dice" retraso={paso()}>
          <ListaEjemplos ejemplos={tema.ejemplos} />
        </Bloque>
      ) : null}

      {!v3 && tema.contraste ? (
        <Bloque titulo="La diferencia" retraso={paso()}>
          <Card>
            <TextoNegrita texto={tema.contraste} estilo={styles.parrafo} />
          </Card>
        </Bloque>
      ) : null}

      {!v3 && tema.error_tipico ? (
        <Bloque titulo="El error que se corrige" retraso={paso()}>
          <ListaErrores errores={[tema.error_tipico]} />
        </Bloque>
      ) : null}

      {conDatos(tema.errores) ? (
        <Bloque titulo="Los errores de siempre" retraso={paso()}>
          <ListaErrores errores={tema.errores} />
        </Bloque>
      ) : null}

      {conDatos(tema.al_hablar) ? (
        <Bloque titulo="Al hablar" retraso={paso()}>
          <ListaAlHablar notas={tema.al_hablar} />
        </Bloque>
      ) : null}

      {conDatos(tema.se_confunde) ? (
        <Bloque titulo="Se confunde con" retraso={paso()}>
          <ListaSeConfunde pares={tema.se_confunde} />
        </Bloque>
      ) : null}

      {tema.ojo ? (
        <Bloque titulo="Ojo" retraso={paso()}>
          <NotaInfo>
            <TextoNegrita texto={tema.ojo} estilo={styles.ojoTexto} />
          </NotaInfo>
        </Bloque>
      ) : null}

      {conDatos(tema.ejercicios) ? (
        <Bloque titulo="Practica" retraso={paso()}>
          <ListaEjercicios ejercicios={tema.ejercicios} />
        </Bloque>
      ) : null}

      <Bloque titulo="Mis notas" retraso={paso()}>
        <MisNotas temaId={tema.id} />
      </Bloque>
    </Screen>
  );

  // Los primeros de cada bloque van abiertos: quien llega aquí trae una
  // duda concreta y tiene que poder resolver algo antes de que se le
  // pida nada.
  if (posicion < GRATIS_POR_BLOQUE) return cuerpo;

  return (
    <MuroDesbloqueo
      abierto={muro.abierto}
      puede={muro.puede}
      onDesbloquear={muro.desbloquear}
      nombre={tema.titulo}
      detalle={tema.gancho}
      onVolver={() => nav.goBack()}
    >
      {cuerpo}
    </MuroDesbloqueo>
  );
}

function Bloque({ titulo, retraso, children }: {
  titulo: string; retraso: number; children: React.ReactNode;
}) {
  const reducido = useMovimientoReducido();
  return (
    <Animated.View entering={reducido ? undefined : aparecerSubiendo(retraso)} style={styles.seccion}>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gancho: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    marginTop: space.xs,
    lineHeight: font.size.md * 1.5,
  },
  seccion: { marginTop: space.xl },
  seccionTitulo: {
    fontSize: font.size.xs,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    fontFamily: font.family.bodyStrong,
    color: color.textFaint,
    marginBottom: space.sm,
  },
  parrafo: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.6,
  },
  pila: { gap: space.md },
  ojoTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.5,
  },
});
