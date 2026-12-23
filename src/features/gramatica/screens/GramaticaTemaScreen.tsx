import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { EmptyState, Header, NotaInfo, Screen } from '@/shared/ui';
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
import { MisNotas } from '@/features/gramatica/components/MisNotas';
import { MuroDesbloqueo } from '@/shared/ui/MuroDesbloqueo';
import { conDatos } from '@/domain/gramatica';
import { color, font, space, text, aparecerSubiendo, escalon } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { useTemaGramatica } from '@/features/gramatica/hooks/useTemaGramatica';

/**
 * Un tema de gramática, en el formato v3: gancho, idea, usos, formas, respuestas cortas, formación, ejemplos,
 * errores, al hablar, se confunde, ojo y ejercicios. Cada sección aparece solo si su campo existe y no viene vacío.
 * «Mis notas» siempre va al final. Los campos viejos `cuando` y `formula` siguen en los datos por compatibilidad,
 * pero no se muestran: lo mismo se ve mejor en «Cuándo se usa» (usos) y «Cómo se arma» (formas).
 *
 * El orden de la pantalla es el orden en que se entiende algo: primero
 * qué es, luego cuándo se usa, luego cómo se arma, luego ejemplos, y
 * después los errores.
 *
 * Los errores van después de los ejemplos a propósito. Puesto arriba, la gente lo lee, se
 * queda con la frase mal escrita y la recuerda mejor que la correcta.
 * Al final, ya tiene con qué contrastarla.
 */
export function GramaticaTemaScreen() {
  const { nav, gramatica, reducido, scrollY, tema, muro } = useTemaGramatica();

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
          <ListaEjercicios temaId={tema.id} ejercicios={tema.ejercicios} />
        </Bloque>
      ) : null}

      <Bloque titulo="Mis notas" retraso={paso()}>
        <MisNotas temaId={tema.id} />
      </Bloque>
    </Screen>
  );

  // Los temas gratis van abiertos: quien llega aquí trae una duda concreta
  // y tiene que poder resolver algo antes de que se le pida nada.
  if (tema.gratis) return cuerpo;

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
  ojoTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.5,
  },
});
