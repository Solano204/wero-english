import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ANUNCIOS_ACTIVOS, COBROS_ACTIVOS } from '@/config/monetizacion';
import { VOZ } from '@/config/voz';
import { minutosAlDia } from '@/domain/conversacionVoz';
import { useCobros } from '@/features/planes/hooks/useCobros';
import { Button, Header, Icon, Presionable, Screen } from '@/shared/ui';
import { AvisoSinRed } from '@/shared/ui/AvisoSinRed';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { color, font, layout, radius, space } from '@/theme';

type Plan = (typeof VOZ.planes)[number];

const INCLUYE = ['Hablar con Wero con corrección al momento', 'Toda la app sin anuncios', 'Tu historial y resumen de cada plática'];
const CIRCULO = 24;
const TRAZO = 2;

/** Los planes de paga. Con COBROS_ACTIVOS apagado (hoy) no se pueden comprar: el botón está apagado. */
export function PlanesScreen() {
  const nav = useNavigation();
  const [elegido, setElegido] = useState<Plan['id']>(VOZ.planes.find((p) => p.recomendado)?.id ?? VOZ.planes[0].id);
  const cobros = useCobros();
  const sinRed = useSinConexion();
  const bloqueado = cobros.ocupado || sinRed;
  const plan = VOZ.planes.find((p) => p.id === elegido) ?? VOZ.planes[0];

  return (
    <Screen
      scroll
      footer={
        COBROS_ACTIVOS ? (
          <View style={styles.pie}>
            {cobros.aviso ? (
              <Text style={styles.aviso} accessibilityLiveRegion="polite">
                {cobros.aviso}
              </Text>
            ) : null}
            {cobros.miPlan === plan.id ? (
              <Button label="Administrar en Google Play" variant="secondary" onPress={cobros.administrar} full size="lg" />
            ) : (
              <Button label={cobros.ocupado ? 'Un momento…' : cobros.miPlan ? `Cambiar a ${plan.nombre}` : `Suscribirme a ${plan.nombre}`} onPress={() => void cobros.comprar(plan)} disabled={bloqueado} full size="lg" />
            )}
            <Button label="Restaurar compras" variant="ghost" onPress={() => void cobros.restaurar()} disabled={bloqueado} full />
            <Text style={styles.letraChica}>{`${cobros.precios[plan.producto] ?? `$${plan.precioMxn}`} cada mes. Se renueva solo hasta que lo canceles en Google Play.`}</Text>
          </View>
        ) : (
        <View style={styles.pie}>
          <Button label="Muy pronto" variant="secondary" onPress={() => undefined} disabled full size="lg" style={styles.pronto} />
          <Text style={styles.letraChica}>Todavía no se puede comprar. Cuando esté listo, se renovará cada mes y podrás cancelar en Google Play.</Text>
        </View>
        )
      }
    >
      <Header title="Planes" onBack={() => nav.goBack()} iconoAtras="close" />
      <AvisoSinRed texto="No hay conexión. Puedes ver los planes; para comprar o restaurar necesitas internet." />
      <View style={styles.todo}>
        <View style={styles.encabezado}>
          <Text style={styles.titulo} accessibilityRole="header">
            Elige tu plan
          </Text>
          <Text style={styles.cuerpo}>Habla con Wero todos los días, sin anuncios.</Text>
        </View>
        <View style={styles.incluye}>
          {INCLUYE.map((texto) => (
            <View key={texto} style={styles.punto}>
              <Icon name="check" size="md" color={color.correct} />
              <Text style={styles.puntoTexto}>{texto}</Text>
            </View>
          ))}
        </View>
        <View style={styles.planes} accessibilityRole="radiogroup">
          {VOZ.planes.map((p) => (
            <TarjetaPlan key={p.id} plan={p} precio={cobros.precios[p.producto]} mio={cobros.miPlan === p.id} elegido={p.id === elegido} onElegir={() => setElegido(p.id)} />
          ))}
        </View>
        <View style={styles.gratis}>
          <Text style={styles.gratisTexto}>
            <Text style={styles.gratisFuerte}>Plan gratis:</Text>
            {` toda la app${ANUNCIOS_ACTIVOS ? ' con anuncios' : ''}, ${VOZ.minutosPrueba} minutos de plática libre y ${VOZ.minutosPruebaPalabra} de Practica una palabra, una sola vez.`}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

/** `precio`: el de Google Play, con su moneda. Sin él, el de config/voz.ts. */
function TarjetaPlan({ plan, precio, mio, elegido, onElegir }: { plan: Plan; precio?: string; mio: boolean; elegido: boolean; onElegir: () => void }) {
  const etiqueta = mio ? 'Tu plan' : plan.recomendado ? 'Recomendado' : null;
  const minutos = `${plan.minutosMes} minutos al mes · unos ${minutosAlDia(plan.minutosMes)} al día`;
  return (
    <Presionable
      onPress={onElegir}
      accessibilityRole="radio"
      accessibilityState={{ checked: elegido }}
      accessibilityLabel={`${plan.nombre}${etiqueta ? `, ${etiqueta.toLowerCase()}` : ''}, ${precio ?? `${plan.precioMxn} pesos`} al mes, ${minutos}`}
      style={[styles.tarjeta, elegido && styles.tarjetaOn]}
    >
      <View style={[styles.circulo, elegido && styles.circuloOn]}>{elegido ? <Icon name="check" size="sm" color={color.onPrimario} /> : null}</View>
      <View style={styles.centro}>
        <View style={styles.nombreFila}>
          <Text style={styles.nombre}>{plan.nombre}</Text>
          {etiqueta ? <Text style={styles.recomendado}>{etiqueta}</Text> : null}
        </View>
        <Text style={styles.minutos}>{minutos}</Text>
      </View>
      <View style={styles.precioCaja}>
        <Text style={styles.precio}>{precio ?? `$${plan.precioMxn}`}</Text>
        <Text style={styles.alMes}>al mes</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  todo: { gap: space.lg },
  encabezado: { gap: space.xs },
  titulo: { fontFamily: font.family.display, fontSize: font.size.xxl, letterSpacing: font.size.xxl * -0.015, color: color.text },
  cuerpo: { fontFamily: font.family.body, fontSize: font.size.fila, color: color.textMuted },
  incluye: { gap: space.md },
  punto: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  puntoTexto: { flex: 1, fontFamily: font.family.body, fontSize: font.size.fila, color: color.text },
  planes: { gap: space.md },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.tapMin,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: TRAZO,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
  },
  tarjetaOn: { borderColor: color.primario, backgroundColor: color.accentSoft },
  circulo: { width: CIRCULO, height: CIRCULO, borderRadius: radius.pill, borderWidth: TRAZO, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  circuloOn: { borderColor: color.primario, backgroundColor: color.primario },
  centro: { flex: 1, gap: space.xs },
  nombreFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  recomendado: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.onContraste,
    backgroundColor: color.contraste,
  },
  minutos: { fontFamily: font.family.body, fontSize: font.size.nota, color: color.textMuted },
  precioCaja: { alignItems: 'flex-end' },
  precio: { fontFamily: font.family.heading, fontSize: font.size.xl, color: color.text },
  alMes: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
  gratis: { padding: space.md, borderRadius: radius.md, backgroundColor: color.surfaceAlt },
  gratisTexto: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  gratisFuerte: { fontFamily: font.family.bodyStrong, color: color.text },
  pie: { gap: space.sm },
  aviso: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.text, textAlign: 'center' },
  // Solo aquí un botón apagado va sin transparencia: su texto tiene que leerse.
  pronto: { opacity: 1, borderWidth: 0, backgroundColor: color.surfaceAlt },
  letraChica: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, textAlign: 'center' },
});
