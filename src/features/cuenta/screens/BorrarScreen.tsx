import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CommonActions, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Confirmacion, Header, Icon, Screen } from '@/shared/ui';
import { BotonMantener } from '@/features/cuenta/components/BotonMantener';
import { useAuthStore } from '@/estado/useAuthStore';
import { acento, color, font, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;
type Ruta = RouteProp<RootStackParams, 'Borrar'>;

function Lista({
  titulo,
  renglones,
  destructivo = false,
}: {
  titulo: string;
  renglones: string[];
  destructivo?: boolean;
}) {
  return (
    <Card compacta style={styles.card}>
      <Text style={styles.seccionLabel} accessibilityRole="header">
        {titulo}
      </Text>
      <View style={styles.lista}>
        {renglones.map((r) => (
          <View key={r} style={styles.renglon}>
            <Icon
              name={destructivo ? 'warning' : 'check'}
              size="sm"
              color={destructivo ? acento.terracota : color.text}
            />
            <Text style={styles.cuerpo}>{r}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/**
 * Las dos confirmaciones que borran (Ajustes, sección Legal):
 *
 *  - `cuenta`: la cuenta y todos los datos. Termina en la entrada, sin atrás posible (la pila
 *    entera cambia a la de entrada), con «Tu cuenta y tus datos se borraron de este teléfono.».
 *  - `datos`: todo el avance, sin cerrar la sesión. Termina en Practicar, como usuario nuevo.
 *
 * Dice exactamente qué se borra y qué se queda, y pide la confirmación fuerte (mantener presionado).
 */
export function BorrarScreen() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<Ruta>();
  const busy = useAuthStore((s) => s.busy);
  const error = useAuthStore((s) => s.error);
  const eliminarCuenta = useAuthStore((s) => s.eliminarCuenta);
  const borrarMisDatos = useAuthStore((s) => s.borrarMisDatos);

  const [preguntando, setPreguntando] = useState(false);
  const cerrarPregunta = useCallback(() => setPreguntando(false), []);

  const cuenta = params.modo === 'cuenta';
  const accion = cuenta ? 'Borrar cuenta y datos' : 'Borrar mis datos';

  const confirmar = async () => {
    if (cuenta) {
      // Al terminar, status 'anon' cambia la navegación a la pila de entrada: no hay nada a qué regresar.
      await eliminarCuenta();
      return;
    }
    const ok = await borrarMisDatos();
    if (ok) {
      nav.dispatch(
        CommonActions.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Inicio' } }] })
      );
    }
  };

  const avance = [
    'Tu avance y tu racha',
    'Tu mazo y tus frases atoradas',
    'Tus notas',
    'Tus conversaciones con Wero y tus palabras de «Mis difíciles»',
    'Tus niveles de los juegos',
    'Tus ajustes y recordatorios',
  ];

  let intro: string;
  let seBorra: string[];
  let seQueda: string[];
  if (cuenta) {
    intro =
      'Se borra de este teléfono tu cuenta en Wero y todo lo tuyo. Si tienes activado el respaldo de Google, su copia cambia en el siguiente respaldo.';
    seBorra = [
      'Tu cuenta en la app (se desvincula tu cuenta de Google)',
      ...avance,
      'Los paquetes de audio e imágenes que solo tú descargaste',
    ];
    seQueda = [
      'Si hablaste con Wero: el tiempo que usaste se queda en nuestro servidor de voz después de borrar tu cuenta, con un identificador que no dice quién eres. Es para no dar dos veces la prueba gratis. Ahí no guardamos tu voz ni lo que dijiste',
    ];
  } else {
    intro = 'Tu avance vuelve a cero, pero sigues dentro con tu sesión.';
    seBorra = avance;
    seQueda = ['Tu sesión con Google (tu nombre, correo y foto)', 'El tiempo de voz que ya usaste con Wero'];
  }

  return (
    <View style={styles.raiz}>
      <Screen scroll>
        <Header onBack={() => nav.goBack()} title={cuenta ? 'Borrar cuenta y datos' : 'Borrar todos mis datos'} />
        <View style={styles.bloques}>
          <Text style={styles.cuerpo}>{intro}</Text>

          <Lista titulo="Se borra" renglones={seBorra} destructivo />
          <Lista titulo="Se queda" renglones={seQueda} />

          <Text style={[styles.cuerpo, styles.fuerte]}>No se puede deshacer.</Text>

          {cuenta ? (
            <View style={styles.lista}>
              <Text style={styles.subtitulo} accessibilityRole="header">
                Quitarle a Wero el acceso a tu cuenta de Google
              </Text>
              <Text style={styles.cuerpo}>
                Si además quieres quitarle a Wero el permiso de identificarte con Google:
              </Text>
              {[
                'Entra a myaccount.google.com.',
                'Ve a Seguridad.',
                'Abre «Tus conexiones con apps y servicios de terceros».',
                'Busca Wero y quítale el acceso.',
              ].map((paso, i) => (
                <View key={paso} style={styles.renglon}>
                  <Text style={[styles.cuerpo, styles.numero]}>{i + 1}.</Text>
                  <Text style={styles.cuerpo}>{paso}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <BotonMantener
            etiqueta="Mantén presionado para borrar"
            cargando={busy}
            onConfirmar={() => void confirmar()}
            etiquetaLector={accion}
            onPreguntar={() => setPreguntando(true)}
          />
          <Button label="Cancelar" variant="ghost" onPress={() => nav.goBack()} disabled={busy} full />
        </View>
      </Screen>
      <Confirmacion
        visible={preguntando}
        icono="trash"
        tinte="error"
        titulo={cuenta ? '¿Borrar tu cuenta y tus datos?' : '¿Borrar todos tus datos?'}
        texto={`${intro} No se puede deshacer.`}
        principal={{
          label: accion,
          peligro: true,
          onPress: () => {
            cerrarPregunta();
            void confirmar();
          },
        }}
        secundaria={{ label: 'Cancelar', onPress: cerrarPregunta }}
        onCerrar={cerrarPregunta}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  bloques: { gap: space.lg },
  card: { gap: space.md },
  seccionLabel: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.sm,
    color: color.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  lista: { gap: space.sm },
  subtitulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  cuerpo: {
    flex: 1,
    flexShrink: 1,
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.5,
    color: color.text,
  },
  fuerte: { fontFamily: font.family.bodyStrong, color: acento.terracota },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  numero: { flex: 0, minWidth: 20, color: color.textMuted },
  error: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.5,
    color: acento.terracota,
    textAlign: 'center',
  },
});
