import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AvanceSesion, BotonMicrofono, Card, EmptyState, Header, Icon, IconButton, Screen } from '@/shared/ui';
import { AvisoSinReconocer } from '@/shared/ui/AvisoSinReconocer';
import { AudioButton } from '@/shared/ui/AudioButton';
import { explicar } from '@/domain/minimalPairs';
import { MedidorMicrofono } from '@/shared/ui/MedidorMicrofono';
import { aparecer, color, font, layout, radius, space, tono } from '@/theme';
import { useParesMinimos } from '@/features/sonidos/hooks/useParesMinimos';

/**
 * P-10b, "Di la palabra".
 *
 * El reconocedor del teléfono devuelve texto, no una calificación de
 * acento. Así que aquí no se califica el acento: se decide cuál de dos
 * palabras salió. Es lo único que un reconocedor general hace bien, y
 * resulta que es justo el error que le importa a un hispanohablante:
 * beach contra bitch, sheet contra shit, ice contra eyes.
 *
 * Nada de esto bloquea nada. Si el teléfono no entiende, no se
 * registra un fallo: se dice que no se entendió y se vuelve a intentar.
 */
export function MinimalPairsScreen() {
  const { nav, estado, rounds, idx, fase, ocupado, sinVoz, nivel, enDispositivo, veredicto, hoja, efecto, fallidos, round, escuchar, siguiente } = useParesMinimos();
  const scroll = useRef<ScrollView>(null);
  /** Dónde empieza la tarjeta de resultado dentro del scroll (la mide su onLayout). */
  const yResultado = useRef(0);

  // Lo más importante de esta pantalla es LEER el resultado: al aparecer, el
  // scroll baja hasta él en vez de dejarlo fuera de la vista.
  useEffect(() => {
    if (!veredicto) return;
    const id = requestAnimationFrame(() => {
      scroll.current?.scrollTo({ y: Math.max(0, yResultado.current - space.md), animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [veredicto]);

  // Palabra nueva: se empieza por arriba, no donde quedó el resultado anterior.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [idx]);

  if (!estado.ok) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Di la palabra" />
        <EmptyState
          icon="mic-off"
          title="Aquí todavía no hay micrófono"
          body={`${estado.razon} Mientras tanto, el laboratorio de sonidos funciona igual: escuchas el modelo y repites en voz alta.`}
          actionLabel="Ir al laboratorio de sonidos"
          onAction={() => {
            nav.replace('Pronunciation', undefined);
          }}
        />
      </Screen>
    );
  }

  if (rounds.length === 0 || !round) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Di la palabra" />
        <EmptyState
          icon="warning"
          title="Todavía no hay palabras para practicar"
          body="Actualiza la app para tener esta sección."
        />
      </Screen>
    );
  }

  const exp = veredicto ? explicar(round, veredicto) : null;
  const acerto = veredicto?.tipo === 'acierto';
  const noEntendi = veredicto?.tipo === 'no_entendi';
  const oyo = veredicto && veredicto.tipo !== 'no_disponible' ? veredicto.oido : null;
  const etiquetaBoton =
    fase === 'preparando'
      ? 'Preparando…'
      : fase === 'escuchando'
        ? 'Te escucho'
        : fase === 'procesando'
          ? 'Procesando…'
          : noEntendi
            ? 'Repetir'
            : 'Toca y habla';
  const ultima = idx + 1 >= rounds.length;
  const resultado = RESULTADO[acerto ? 'bien' : noEntendi || veredicto?.tipo === 'no_disponible' ? 'neutro' : 'mal'];

  return (
    <Screen padded={false}>
      <View style={styles.top}>
        <Header onBack={() => nav.goBack()} title="Di la palabra" subtitle={`${idx + 1} de ${rounds.length}`} />
        <AvanceSesion hechos={idx} total={rounds.length} />
      </View>

      {/* Todo el contenido va en una sola columna dentro del scroll, en orden y sin encimarse:
          lo único fijo abajo es el micrófono. */}
      <ScrollView
        ref={scroll}
        style={styles.cuerpo}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <AvisoSinReconocer />
        <Card style={styles.tarjeta}>
          <Text style={styles.instruccion}>Di esta palabra</Text>
          <Text style={styles.palabra}>{round.objetivo}</Text>
          {round.objetivoIpa ? <Text style={styles.ipa}>{round.objetivoIpa}</Text> : null}
          <Text style={styles.significado}>{round.objetivoEs}</Text>
          <View style={styles.audios}>
            <AudioButton path={round.audioObjetivo} label="Escuchar" />
          </View>
        </Card>

        <View style={styles.contraste}>
          <Icon name="warning" size="md" color={tono.aviso.texto} />
          {/* Sin numberOfLines: con una palabra larga el aviso pasa a dos renglones y la tarjeta crece. */}
          <Text style={styles.contrasteTexto} textBreakStrategy="simple">
            No vaya a sonar como <Text style={styles.confusa}>{round.confusa}</Text>
            {round.confusaEs ? ` (${round.confusaEs})` : ''}
          </Text>
        </View>

        {exp ? (
          <Animated.View
            entering={aparecer()}
            style={styles.resultado}
            onLayout={(e) => {
              yResultado.current = e.nativeEvent.layout.y;
            }}
          >
            <Animated.View style={efecto.estilo}>
              <View style={[styles.resultadoCard, { backgroundColor: resultado.fondo }]}>
                <View style={[styles.sello, { backgroundColor: resultado.fuerte }]}>
                  <Icon name={resultado.icono} size="sm" color={color.onPrimario} />
                </View>
                <View style={styles.resultadoTextos}>
                  <Text style={[styles.resultadoTitulo, { color: resultado.fuerte }]}>{exp.titulo}</Text>
                  <Text style={styles.resultadoCuerpo}>{exp.cuerpo}</Text>
                  {/* Lo que escribió el reconocedor: así se aprende de la diferencia. */}
                  {oyo ? <Text style={styles.oyo}>{`Oí: «${oyo}»`}</Text> : null}
                </View>
              </View>
            </Animated.View>

            {fallidos >= 3 ? (
              <Text style={styles.rendicion}>
                Si el teléfono no te agarra el audio, puedes seguir sin
                micrófono desde el laboratorio de sonidos.
              </Text>
            ) : null}
          </Animated.View>
        ) : null}

      </ScrollView>

      <View style={styles.pie}>
        {/* Siempre ocupa su lugar: aparecer o irse no mueve el botón. */}
        <Text style={styles.sinVoz} accessibilityLiveRegion="polite">
          {sinVoz ? 'No te escucho. Acércate al teléfono o habla un poco más fuerte.' : ' '}
        </Text>
        <View style={styles.controles}>
          <View style={styles.lado} />
          <View style={styles.centro}>
            {/* Mientras escucha, el círculo que crece con la voz toma el lugar del botón, en la misma caja. */}
            <View style={styles.cajaMicro}>
              {fase === 'escuchando' ? (
                <MedidorMicrofono nivel={nivel} activo />
              ) : (
                <BotonMicrofono onPress={() => void escuchar()} disabled={ocupado} etiqueta={etiquetaBoton} />
              )}
            </View>
            <Text style={styles.etiquetaMicro} accessibilityLiveRegion="polite">
              {etiquetaBoton}
            </Text>
          </View>
          <View style={styles.lado}>
            {veredicto ? (
              <IconButton
                icono={ultima ? 'check' : 'arrow-right'}
                etiqueta={ultima ? 'Terminar' : 'Siguiente palabra'}
                tamano="lg"
                tono="contraste"
                onPress={siguiente}
              />
            ) : null}
          </View>
        </View>
        <Text style={styles.privacidad}>
          {enDispositivo
            ? 'Tu voz se reconoce en este teléfono, y tu última grabación se guarda solo aquí.'
            : 'El servicio de voz del teléfono puede procesar tu voz en sus servidores. Tu última grabación se guarda solo en este teléfono.'}
        </Text>
      </View>
      {hoja}
    </Screen>
  );
}

/** La caja del micrófono: la del medidor en su tamaño máximo, para que crecer con la voz no mueva nada. */
const CAJA_MICRO = 116;
const LADO_SELLO = 28;

const RESULTADO = {
  bien: { fondo: tono.ok.fondo, fuerte: tono.ok.texto, icono: 'check' },
  mal: { fondo: tono.error.fondo, fuerte: tono.error.texto, icono: 'close' },
  neutro: { fondo: tono.gris.fondo, fuerte: tono.gris.texto, icono: 'info' },
} as const;

const styles = StyleSheet.create({
  top: { paddingHorizontal: layout.screenPad, paddingTop: space.sm },
  cuerpo: { flex: 1 },
  body: { paddingHorizontal: layout.screenPad, gap: space.md, paddingVertical: space.lg },
  tarjeta: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  instruccion: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.sm,
    color: color.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  palabra: {
    fontFamily: font.family.display,
    fontSize: font.size.marca,
    letterSpacing: font.size.marca * -0.015,
    color: color.text,
    textAlign: 'center',
  },
  // Charis SIL solo trae Regular: se compensa con tamaño, no con peso.
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.md, color: color.textMuted },
  significado: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text, textAlign: 'center' },
  audios: { marginTop: space.sm },
  contraste: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: tono.aviso.fondo,
  },
  // `flex`: el renglón se ajusta al ancho de la tarjeta y parte en dos en vez de salirse por la derecha.
  contrasteTexto: {
    flex: 1,
    fontFamily: font.family.body,
    fontSize: font.size.nota,
    lineHeight: font.size.nota * 1.45,
    color: tono.aviso.texto,
  },
  confusa: { fontFamily: font.family.bodyStrong },
  resultado: { gap: space.md },
  resultadoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
  sello: { width: LADO_SELLO, height: LADO_SELLO, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  resultadoTextos: { flex: 1, gap: space.xs },
  resultadoTitulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.md },
  resultadoCuerpo: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.text },
  oyo: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.text },
  rendicion: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  pie: { paddingHorizontal: layout.screenPad, paddingBottom: space.md, gap: space.xs },
  sinVoz: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text, textAlign: 'center' },
  controles: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lado: { width: 56, alignItems: 'center' },
  centro: { alignItems: 'center' },
  cajaMicro: { width: CAJA_MICRO, height: CAJA_MICRO, alignItems: 'center', justifyContent: 'center' },
  etiquetaMicro: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.textMuted },
  privacidad: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint, textAlign: 'center', marginTop: space.sm },
});
