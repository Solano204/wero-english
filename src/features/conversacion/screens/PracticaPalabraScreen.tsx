import React from 'react';
import { KeyboardAvoidingView, SectionList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { NOMBRE_MODO } from '@/domain/conversacionVoz';
import { LetraWero } from '@/features/conversacion/components/InicioVoz';
import { usePracticaPalabra } from '@/features/conversacion/hooks/usePracticaPalabra';
import { Button, Header, IconButton, Input, Presionable, Screen } from '@/shared/ui';
import { AvisoSinRed } from '@/shared/ui/AvisoSinRed';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { color, font, layout, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

const MIAS = 'Mis difíciles';
const SUGERIDAS = 'De lo que Wero te corrigió';

/** Antes de practicar una palabra con Wero: se escribe, se dicta con el teclado, se toma de la lista o sale al azar. */
export function PracticaPalabraScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { texto, error, dificiles, sugeridas, escribir, elegida, agregar, quitar, alAzar } = usePracticaPalabra();
  const sinRed = useSinConexion();
  const practicar = () => {
    if (sinRed) return;
    const palabra = elegida();
    if (palabra) nav.navigate('ConversacionVoz', { palabra });
  };
  const secciones = [
    { title: MIAS, data: dificiles },
    { title: SUGERIDAS, data: sugeridas },
  ].filter((s) => s.title === MIAS || s.data.length > 0);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.todo}>
      <Screen footer={<Button label="Practicar con Wero" icon="microphone" size="lg" onPress={practicar} disabled={sinRed} full />}>
        <Header title={NOMBRE_MODO.palabra} onBack={() => nav.goBack()} />
        <SectionList
          style={styles.todo}
          sections={secciones}
          keyExtractor={(palabra) => palabra}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <View style={styles.cabeza}>
              <AvisoSinRed texto="Practicar con Wero necesita internet y no hay conexión. Puedes ir guardando tus palabras; no gastas minutos." />
              <View style={styles.saludo}>
                <LetraWero lado={44} />
                <Text style={styles.titulo} accessibilityRole="header">
                  ¿Qué palabra practicamos hoy?
                </Text>
              </View>
              <Input
                label="Una palabra o frase corta en inglés"
                value={texto}
                onChangeText={escribir}
                onSubmitEditing={practicar}
                error={error}
                hint="También puedes dictarla con el micrófono de tu teclado."
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
              />
              <View style={styles.acciones}>
                <Button label="Al azar" icon="shuffle" variant="secondary" size="sm" accessibilityHint="Pone una palabra de tu Vocabulario" onPress={() => void alAzar()} />
                <Button label="Guardar en mi lista" icon="add" variant="ghost" size="sm" onPress={() => agregar(elegida())} />
              </View>
            </View>
          }
          renderSectionHeader={({ section }) => <SectionTitle title={section.title} variante="etiqueta" />}
          renderSectionFooter={({ section }) =>
            section.data.length === 0 ? <Text style={styles.vacio}>Aquí aparecen las que guardes porque te cuestan trabajo.</Text> : null
          }
          renderItem={({ item, section }) => (
            <View style={styles.fila}>
              <Presionable onPress={() => escribir(item)} accessibilityRole="button" accessibilityLabel={`Elegir ${item}`} style={styles.palabra}>
                <Text style={styles.palabraTexto} accessibilityLanguage="en-US">
                  {item}
                </Text>
              </Presionable>
              {section.title === MIAS ? (
                <IconButton icono="close" etiqueta={`Quitar ${item} de mi lista`} tamano="sm" tono="tenue" onPress={() => quitar(item)} />
              ) : (
                <IconButton icono="add" etiqueta={`Guardar ${item} en mi lista`} tamano="sm" tono="suave" onPress={() => agregar(item)} />
              )}
            </View>
          )}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  todo: { flex: 1 },
  cabeza: { gap: space.lg },
  saludo: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titulo: { flex: 1, fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  vacio: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.lg, paddingRight: space.sm, marginBottom: space.sm, borderRadius: radius.md, backgroundColor: color.cardVidrio },
  palabra: { flex: 1, minHeight: layout.tapMin, justifyContent: 'center' },
  palabraTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.text },
});
