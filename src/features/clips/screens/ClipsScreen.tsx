import React from 'react';
import { SectionList, StyleSheet, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { GRUPO_SUELTAS } from '@/domain/clips';
import { FilaClip } from '@/features/clips/components/FilaClip';
import { useClips } from '@/features/clips/hooks/useClips';
import { color, font, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Clips: escenas de películas y series en YouTube, con subtítulo en inglés y español. Aquí se escoge una. */
export function ClipsScreen() {
  const nav = useNavigation<Nav>();
  const { carga, grupos } = useClips();
  const { pedir, hoja } = useConsentimiento();

  // Antes de cargar nada de YouTube. «Ahora no» deja en la lista.
  const abrir = async (clipId: string) => {
    if (await pedir('youtube')) nav.navigate('Clip', { clipId });
  };

  return (
    <Screen style={styles.pantalla}>
      <Header onBack={() => nav.goBack()} title="Clips" />
      <Carga
        carga={carga}
        style={styles.flex}
        vacio={<EmptyState icon="play" title="Sin clips todavía" body="Aquí van a salir escenas con subtítulos en inglés y español." />}
      >
        {({ caidos }) => (
          <SectionList
            sections={grupos}
            keyExtractor={(c) => c.id}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.lista}
            ListHeaderComponent={
              <Text style={styles.intro}>Escenas de películas y series en YouTube, con lo que dicen en inglés y en español.</Text>
            }
            renderSectionHeader={({ section }) => <SectionTitle title={section.titulo} count={section.data.length} />}
            renderItem={({ item, section }) => (
              <FilaClip clip={item} conPelicula={section.titulo === GRUPO_SUELTAS} caido={item.video in caidos} onAbrir={(id) => void abrir(id)} />
            )}
          />
        )}
      </Carga>
      {hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  flex: { flex: 1 },
  lista: { paddingBottom: space.xxxl },
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.5,
    color: color.textMuted,
  },
});
