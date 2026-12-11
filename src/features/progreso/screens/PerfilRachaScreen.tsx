import React, { memo, useCallback } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { Hueso, HuesoCirculo, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { AnilloMeta } from '@/shared/ui/fx/AnilloMeta';
import { getStats } from '@/data/repos/estadisticas';
import { getRecentDays } from '@/data/repos/progreso';
import { dayKey } from '@/domain/fechas';
import { useAuthStore } from '@/estado/useAuthStore';
import { inicial, ventana } from '@/features/progreso/logic/datos';
import { useCarga } from '@/shared/hooks/useCarga';
import { color, font, layout, radius, space } from '@/theme';
import type { Stats } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'W';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0]}${partes[1]![0]}`.toUpperCase();
}

interface DiaActividad {
  dia: string;
  respuestas: number;
  aciertos: number;
}

const DiaSemana = memo(function DiaSemana({ item }: { item: DiaActividad }) {
  const activo = item.respuestas > 0;
  return (
    <View style={[styles.diaCirculo, activo && styles.diaActivo]}>
      <Text style={[styles.diaLetra, activo && styles.diaLetraActiva]}>
        {inicial(item.dia)}
      </Text>
    </View>
  );
});

const CuerpoPerfil = memo(function CuerpoPerfil({
  stats,
  semana,
  onLogros,
}: {
  stats: Stats | null;
  semana: DiaActividad[];
  onLogros: () => void;
}) {
  const racha = stats?.racha ?? 0;
  const renderDia: ListRenderItem<DiaActividad> = useCallback(
    ({ item }) => <DiaSemana item={item} />,
    []
  );

  return (
    <View style={styles.bloques}>
      <Card elevated style={styles.rachaCard}>
        <AnilloMeta
          valor={Math.min(7, racha)}
          total={7}
          diametro={132}
          trazo={10}
          etiqueta={`Racha actual: ${racha} días seguidos`}
        >
          <View style={styles.rachaCentro}>
            <Text style={styles.rachaNumero}>{racha}</Text>
            <Text style={styles.rachaLabel}>días seguidos</Text>
          </View>
        </AnilloMeta>

        <FlatList
          data={semana}
          horizontal
          scrollEnabled={false}
          keyExtractor={(d) => d.dia}
          renderItem={renderDia}
          contentContainerStyle={styles.semana}
          showsHorizontalScrollIndicator={false}
        />
      </Card>

      <Card compacta style={styles.resumenCard}>
        <View style={styles.resumenFila}>
          <Dato valor={String(stats?.dominadas ?? 0)} etiqueta="dominadas" />
          <View style={styles.sepVertical} />
          <Dato valor={String(stats?.vistas ?? 0)} etiqueta="vistas" />
          <View style={styles.sepVertical} />
          <Dato valor={String(stats?.rachaMax ?? 0)} etiqueta="mejor racha" />
        </View>
      </Card>

      <Button
        label="Ver mis logros"
        variant="secondary"
        icon="arrow-right"
        iconAlFinal
        onPress={onLogros}
        full
      />
    </View>
  );
});

/**
 * Perfil y racha (mockup 47).
 *
 * Muestra la identidad local del usuario, su racha actual, la semana en curso y
 * el acceso a Logros.
 */
export function PerfilRachaScreen() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);

  const carga = useCarga(
    async (): Promise<{ stats: Stats | null; dias: DiaActividad[] }> => {
      if (!user) return { stats: null, dias: [] };
      const [stats, dias] = await Promise.all([getStats(user.id), getRecentDays(user.id, 7)]);
      return { stats, dias };
    },
    [user],
    { alEnfocar: true }
  );

  const nombre = user?.nombre ?? (user?.username.startsWith('invitado_') ? 'Sin cuenta' : user?.username ?? 'Wero');
  const irLogros = useCallback(() => nav.navigate('Logros'), [nav]);

  const renderBloque: ListRenderItem<{ id: string; stats: Stats | null; semana: DiaActividad[] }> =
    useCallback(
      ({ item }) => (
        <CuerpoPerfil stats={item.stats} semana={item.semana} onLogros={irLogros} />
      ),
      [irLogros]
    );

  return (
    <Screen padded={false}>
      <View style={styles.cabecera}>
        <Header onBack={() => nav.goBack()} title="Mi perfil" />

        <View style={styles.identidad}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTexto}>{inicialesDe(nombre)}</Text>
          </View>
          <View style={styles.identidadTextos}>
            <Text style={styles.nombre}>{nombre}</Text>
            <Text style={styles.subtitulo}>{user?.email ?? 'Progreso guardado en este teléfono'}</Text>
          </View>
        </View>
      </View>

      <Carga
        carga={carga}
        style={styles.flex}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando tu racha" style={styles.esqueleto}>
            <HuesoCirculo diametro={140} style={styles.centrado} />
            <Hueso width="100%" height={90} radius={radius.lg} />
          </ProveedorEsqueleto>
        }
        vacio={<EmptyState icon="fire" title="Sin actividad todavía" />}
      >
        {({ stats, dias }) => {
          const semana = ventana(dias, dayKey()).slice(-7);
          const item = [{ id: 'perfil', stats, semana }];
          return (
            <FlatList
              data={item}
              keyExtractor={(b) => b.id}
              renderItem={renderBloque}
              contentContainerStyle={styles.lista}
              showsVerticalScrollIndicator={false}
            />
          );
        }}
      </Carga>
    </Screen>
  );
}

function Dato({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <View style={styles.dato}>
      <Text style={styles.datoValor}>{valor}</Text>
      <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
    </View>
  );
}

const AVATAR = 56;
const DIA = 36;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cabecera: { paddingHorizontal: layout.screenPad },
  lista: { paddingHorizontal: layout.screenPad, paddingBottom: space.xxxl },
  identidad: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: color.accentSoft,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.accent },
  identidadTextos: { flex: 1, gap: space.xs },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.xl, color: color.text },
  subtitulo: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  esqueleto: { gap: space.lg, paddingHorizontal: layout.screenPad },
  centrado: { alignSelf: 'center' },
  bloques: { gap: space.lg },
  rachaCard: { alignItems: 'center', gap: space.lg },
  rachaCentro: { alignItems: 'center' },
  rachaNumero: { fontFamily: font.family.display, fontSize: font.size.display, letterSpacing: font.size.display * -0.015, color: color.text },
  rachaLabel: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
  semana: { flexGrow: 1, justifyContent: 'space-between', alignItems: 'center', gap: space.xs },
  diaCirculo: {
    width: DIA,
    height: DIA,
    borderRadius: DIA / 2,
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaActivo: { backgroundColor: color.primario, borderColor: color.primario },
  diaLetra: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted },
  diaLetraActiva: { color: color.onPrimario },
  resumenCard: {},
  resumenFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  sepVertical: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: color.border },
  dato: { alignItems: 'center', gap: space.xs },
  datoValor: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text },
  datoEtiqueta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
