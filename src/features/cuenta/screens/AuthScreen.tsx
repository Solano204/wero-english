import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated from 'react-native-reanimated';
import { Button, Card, Presionable, Screen } from '@/shared/ui';
import { BotonGoogle } from '@/features/cuenta/components/BotonGoogle';
import { acento, color, font, radius, space, aparecer, aparecerSubiendo, desaparecer, escalon, motionDuration } from '@/theme';
import * as googleAuth from '@modules/wero-google-auth';
import { useEntrada } from '@/features/cuenta/hooks/useEntrada';

/** Cuánto de la pantalla queda en blanco arriba del logo. */
const ESPACIO_SUPERIOR = 0.16;
/** Lado del ícono de la app. */
const LOGO = 96;
/** Alto mínimo del área táctil de un enlace. */
const ALTO_ENLACE = 44;

/**
 * La entrada a Wero: el ícono, para qué es la cuenta y «Continuar con Google» (la hoja nativa de
 * cuentas de Android, sin navegador). Qué se toma y dónde se guarda vive en el Aviso de privacidad.
 * Si en el teléfono ya hay avance sin vincular, la misma pantalla ofrece vincularlo.
 */
export function AuthScreen() {
  const { nav, accion, resolverVinculo, cancelarVinculo, vinculoPendiente, avisoEntrada, busy, error, correr, conGoogle } = useEntrada();
  const { height } = useWindowDimensions();

  const aviso = error ? (
    <Animated.Text
      entering={aparecer()}
      exiting={desaparecer(motionDuration.rapido)}
      style={styles.error}
      accessibilityLiveRegion="polite"
    >
      {error}
    </Animated.Text>
  ) : null;

  let cuerpo: React.ReactNode;
  if (vinculoPendiente) {
    const { candidato, perfil } = vinculoPendiente;
    const deQuien = candidato.username.startsWith('invitado_')
      ? 'En este teléfono ya tienes avance sin cuenta.'
      : `En este teléfono ya hay avance de «${candidato.username}».`;
    cuerpo = (
      <Animated.View entering={aparecer()} style={styles.form}>
        <Card style={styles.vinculo}>
          <Text style={styles.vinculoTitulo}>Vincular tu avance a esta cuenta</Text>
          <Text style={styles.vinculoTexto}>
            {deQuien} Si lo vinculas, lo vas a encontrar cada vez que entres con{' '}
            <Text style={styles.vinculoCorreo}>{perfil.email ?? 'tu cuenta de Google'}</Text>. No se sube nada
            a internet.
          </Text>
        </Card>
        {aviso}
        <Button
          label="Vincular mi avance"
          onPress={() => void correr('vincular', () => resolverVinculo(true))}
          loading={busy && accion === 'vincular'}
          disabled={busy}
          size="lg"
          full
        />
        <Button
          label="Empezar de cero con esta cuenta"
          variant="secondary"
          onPress={() => void correr('nueva', () => resolverVinculo(false))}
          loading={busy && accion === 'nueva'}
          disabled={busy}
          full
        />
        <Text style={styles.nota}>Si empiezas de cero, tu avance anterior se queda en el teléfono.</Text>
        <Button label="Cancelar" variant="ghost" onPress={cancelarVinculo} disabled={busy} full />
      </Animated.View>
    );
  } else {
    cuerpo = (
      <View style={styles.form}>
        <Animated.Text entering={aparecerSubiendo(escalon(1))} style={styles.lema} accessibilityRole="header">
          Tu cuenta guarda tu avance en este teléfono.
        </Animated.Text>

        {avisoEntrada ? (
          <Card style={styles.avisoEntrada}>
            <Text style={styles.avisoEntradaTexto} accessibilityLiveRegion="polite" accessibilityRole="alert">
              {avisoEntrada}
            </Text>
          </Card>
        ) : null}

        <Animated.View entering={aparecerSubiendo(escalon(2))} style={styles.botones}>
          {googleAuth.disponible ? (
            <BotonGoogle onPress={() => void conGoogle()} cargando={busy && accion === 'google'} disabled={busy} />
          ) : (
            <Text style={styles.nota}>Entrar con Google está disponible en la app instalada.</Text>
          )}
          {aviso}
        </Animated.View>

        <Animated.View entering={aparecerSubiendo(escalon(3))} style={styles.pie}>
          <View style={styles.legalFila}>
            <Text style={styles.legalTexto}>Al continuar aceptas los</Text>
            <EnlaceLegal texto="Términos" onPress={() => nav.navigate('LegalDoc', { doc: 'terminos' })} />
            <Text style={styles.legalTexto}>y el</Text>
            <EnlaceLegal texto="Aviso de privacidad" onPress={() => nav.navigate('LegalDoc', { doc: 'privacidad' })} />
            <Text style={styles.legalTexto}>.</Text>
          </View>
          <Text style={styles.legalTexto}>
            Wero incluye lenguaje coloquial y algunas expresiones fuertes. Para mayores de 16 años.
          </Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <View style={{ height: height * ESPACIO_SUPERIOR }} />
      <Animated.View entering={aparecerSubiendo(escalon(0))} style={styles.logoCaja}>
        <Image
          source={require('../../../../assets/icon.png')}
          style={styles.logo}
          contentFit="cover"
          accessible={false}
        />
      </Animated.View>
      {cuerpo}
    </Screen>
  );
}

/** Un enlace legal dentro de la frase: chico a la vista, de 44 dp de alto para el dedo. */
function EnlaceLegal({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Presionable onPress={onPress} accessibilityRole="link" accessibilityLabel={texto} style={styles.enlaceLegalToque}>
      <Text style={styles.enlaceLegal}>{texto}</Text>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  logoCaja: { alignItems: 'center', marginBottom: space.lg },
  logo: { width: LOGO, height: LOGO, borderRadius: radius.lg },
  lema: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    lineHeight: font.size.lg * 1.4,
    color: color.text,
    textAlign: 'center',
  },
  form: { gap: space.lg },
  botones: { gap: space.md },
  error: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: acento.terracota,
    lineHeight: font.size.sm * 1.5,
  },
  nota: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.5,
  },
  pie: { gap: space.xs },
  avisoEntrada: { paddingVertical: space.md },
  avisoEntradaTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.5,
    color: color.text,
  },
  legalFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xs },
  legalTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.xs,
    lineHeight: font.size.xs * 1.6,
    color: color.textMuted,
  },
  enlaceLegalToque: { minHeight: ALTO_ENLACE, justifyContent: 'center' },
  enlaceLegal: {
    fontFamily: font.family.body,
    fontSize: font.size.xs,
    color: color.textMuted,
    textDecorationLine: 'underline',
  },
  vinculo: { gap: space.sm },
  vinculoTitulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  vinculoTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.5,
  },
  vinculoCorreo: { fontFamily: font.family.bodyStrong, color: color.text },
});
