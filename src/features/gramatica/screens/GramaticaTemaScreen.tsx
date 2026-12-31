import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { origenDeTema } from '@/domain/notas';
import { BotonNota, Button, EmptyState, Header, NotaInfo, Screen } from '@/shared/ui';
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
import { ConAyuda, Glosas } from '@/features/gramatica/components/Explicacion';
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
  const { nav, gramatica, reducido, scrollY, scrollRef, yEjercicios, irAEjercicios, teclado, lugar, tema, muro } = useTemaGramatica();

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
  const paso = () => ++orden;

  const cuerpo = (
    <ConAyuda tema={tema}>
    <Screen
      scroll
      scrollY={scrollY}
      scrollRef={scrollRef}
      footer={conDatos(tema.ejercicios) && !teclado ? <Button label="Practicar tema" size="lg" full onPress={irAEjercicios} /> : undefined}
    >
      <Header
        onBack={() => nav.goBack()}
        title={gramatica.bloques[tema.bloque]?.nombre ?? 'Gramática'}
        subtitle={lugar}
        right={<BotonNota origen={origenDeTema(tema)} tono="claro" />}
      />

      <Animated.View entering={reducido ? undefined : aparecerSubiendo()}>
        <Text style={text.h1} accessibilityRole="header">
          {tema.titulo}
        </Text>
        {tema.gancho ? <Text style={styles.gancho}>{tema.gancho}</Text> : null}
      </Animated.View>

      {tema.idea ? (
        <Bloque titulo="Qué es" turno={paso()}>
          <TextoNegrita texto={tema.idea} estilo={styles.parrafo} />
          <Glosas texto={tema.idea} />
        </Bloque>
      ) : null}

      {conDatos(tema.usos) ? (
        <Bloque titulo="Cuándo se usa" turno={paso()}>
          <ListaUsos usos={tema.usos} />
        </Bloque>
      ) : null}

      {tema.formas && hayFormas(tema.formas) ? (
        <Bloque titulo="Cómo se arma" turno={paso()}>
          <ListaFormas formas={tema.formas} />
        </Bloque>
      ) : null}

      {conDatos(tema.cortas) ? (
        <Bloque titulo="Respuestas cortas" turno={paso()}>
          <RespuestasCortas cortas={tema.cortas} />
        </Bloque>
      ) : null}

      {conDatos(tema.formacion) ? (
        <Bloque titulo="Cómo se forma" turno={paso()}>
          <ListaFormacion formacion={tema.formacion} />
        </Bloque>
      ) : null}

      {conDatos(tema.ejemplos) ? (
        <Bloque titulo="Así se dice" turno={paso()}>
          <ListaEjemplos ejemplos={tema.ejemplos} />
        </Bloque>
      ) : null}

      {conDatos(tema.errores) ? (
        <Bloque titulo="Aquí te vas a equivocar" turno={paso()}>
          <ListaErrores errores={tema.errores} />
        </Bloque>
      ) : null}

      {conDatos(tema.al_hablar) ? (
        <Bloque titulo="Al hablar" turno={paso()}>
          <ListaAlHablar notas={tema.al_hablar} />
        </Bloque>
      ) : null}

      {conDatos(tema.se_confunde) ? (
        <Bloque titulo="Se confunde con" turno={paso()}>
          <ListaSeConfunde pares={tema.se_confunde} />
        </Bloque>
      ) : null}

      {tema.ojo ? (
        <Bloque titulo="Ojo" turno={paso()}>
          <NotaInfo>
            <TextoNegrita texto={tema.ojo} estilo={styles.ojoTexto} />
            <Glosas texto={tema.ojo} />
          </NotaInfo>
        </Bloque>
      ) : null}

      {conDatos(tema.ejercicios) ? (
        <Bloque titulo="Practica" turno={paso()} alMedir={(y) => yEjercicios.set(y)}>
          <ListaEjercicios temaId={tema.id} ejercicios={tema.ejercicios} />
        </Bloque>
      ) : null}

      <Bloque titulo="Mis notas" turno={paso()}>
        <MisNotas tema={tema} />
      </Bloque>
    </Screen>
    </ConAyuda>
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

/** Las secciones que entran con la pantalla; las demás se montan después, una por turno. */
const SECCIONES_AL_ABRIR = 2;
const TURNO_MS = 60;

/**
 * Una sección del tema. Las que no caben al abrir se montan por turnos: un tema trae hasta 79 botones de audio y,
 * todos en el mismo cuadro, la pantalla tardaba en responder.
 */
function Bloque({ titulo, turno, alMedir, children }: {
  titulo: string; turno: number; alMedir?: (y: number) => void; children: React.ReactNode;
}) {
  const reducido = useMovimientoReducido();
  const [listo, setListo] = useState(turno <= SECCIONES_AL_ABRIR);
  useEffect(() => {
    if (listo) return;
    const reloj = setTimeout(() => setListo(true), (turno - SECCIONES_AL_ABRIR) * TURNO_MS);
    return () => clearTimeout(reloj);
  }, [listo, turno]);

  if (!listo) return null;
  return (
    <Animated.View
      entering={reducido ? undefined : aparecerSubiendo(turno <= SECCIONES_AL_ABRIR ? escalon(turno) : 0)}
      onLayout={alMedir ? (e) => alMedir(e.nativeEvent.layout.y) : undefined}
      style={styles.seccion}
    >
      <Text style={styles.seccionTitulo} accessibilityRole="header">{titulo}</Text>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gancho: {
    fontFamily: font.family.body,
    fontSize: font.size.fila,
    color: color.textMuted,
    marginTop: space.xs,
    lineHeight: font.size.fila * 1.45,
  },
  seccion: { marginTop: space.xl },
  seccionTitulo: {
    fontSize: font.size.sm,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    fontFamily: font.family.bodyStrong,
    color: color.textMuted,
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
