import React, { useEffect, useEffectEvent } from 'react';
import { SectionList, StyleSheet } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Buscador, Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { AvisoSinRed } from '@/shared/ui/AvisoSinRed';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { conteo } from '@/domain/texto';
import { GRUPO_SUELTAS } from '@/domain/clips';
import { FilaClip } from '@/features/clips/components/FilaClip';
import { useClips } from '@/features/clips/hooks/useClips';
import { space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Clips: escenas de películas y series en YouTube, con subtítulo en inglés y español. Aquí se escoge una. */
export function ClipsScreen() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<RouteProp<RootStackParams, 'Clips'>>();
  const { carga, grupos, consulta, setConsulta } = useClips();
  const { pedir, hoja } = useConsentimiento();
  const sinRed = useSinConexion();

  // Antes de cargar nada de YouTube. «Ahora no» deja en la lista. Sin red no se pregunta: el aviso de arriba ya lo dice.
  const abrir = async (clipId: string, linea?: number) => {
    if (sinRed) return;
    if (await pedir('youtube')) nav.navigate('Clip', { clipId, linea });
  };

  // «Sigue donde te quedaste» en Inicio: se abre ese clip una sola vez, con el mismo permiso.
  const alEntrar = useEffectEvent(() => {
    if (params?.abrir) void abrir(params.abrir.clipId, params.abrir.linea);
  });
  useEffect(() => alEntrar(), []);

  return (
    <Screen style={styles.pantalla}>
      <Header onBack={() => nav.goBack()} title="Clips" subtitle="Escenas de series en YouTube" />
      <Buscador valor={consulta} onCambio={setConsulta} pista="Busca una escena o una frase" />
      <AvisoSinRed texto="Los videos necesitan internet y no hay conexión." style={styles.aviso} />
      <Carga
        carga={carga}
        style={styles.flex}
        vacio={<EmptyState icon="play" title="Sin clips todavía" body="Aquí van a salir escenas con subtítulos en inglés y español." />}
      >
        {({ caidos, avance }) => (
          <SectionList
            sections={grupos}
            keyExtractor={(c) => c.id}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.lista}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<EmptyState icon="search" title="Sin resultados" body="Prueba con otra palabra, en inglés o en español." />}
            renderSectionHeader={({ section }) => <SectionTitle title={section.titulo} derecha={conteo(section.data.length, 'clip')} />}
            renderItem={({ item, section }) => {
              const visto = avance.get(item.id);
              return (
                <FilaClip
                  clip={item}
                  conPelicula={section.titulo === GRUPO_SUELTAS}
                  caido={item.video in caidos}
                  avance={visto}
                  // A medias, sigue en su línea; terminado o nuevo, desde el principio.
                  onAbrir={(id) => void abrir(id, visto && !visto.visto ? visto.linea : undefined)}
                />
              );
            }}
          />
        )}
      </Carga>
      {hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  aviso: { marginTop: space.md },
  flex: { flex: 1 },
  lista: { paddingBottom: space.xxxl },
});
