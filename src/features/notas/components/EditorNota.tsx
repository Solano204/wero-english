import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, View } from 'react-native';
import { NOMBRE_TIPO, fechaDeNota, nombreDeOrigen } from '@/domain/notas';
import { AvisoSinGuardar } from '@/features/notas/components/AvisoSinGuardar';
import { CabezaNota } from '@/features/notas/components/CabezaNota';
import { CampoTexto } from '@/features/notas/components/CampoTexto';
import { Etiquetas } from '@/features/notas/components/Etiquetas';
import { PieGuardado } from '@/features/notas/components/PieGuardado';
import { Vincular } from '@/features/notas/components/Vincular';
import { ICONO_ORIGEN } from '@/features/notas/components/iconoOrigen';
import { useEditorNota } from '@/features/notas/hooks/useEditorNota';
import { Button, Card, FichaIcono, IconButton, Input, Screen } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';
import type { Nota } from '@/types/notas';

/** Título, texto, vínculo y etiquetas: de una nota en blanco o de una de antes. */
export function EditorNota({ nota }: { nota?: Nota }) {
  const { nav, borrador, estado, puedeGuardar, cambiar, alternarEtiqueta, guardar, aviso } = useEditorNota({ nota });
  const [vinculando, setVinculando] = useState(false);
  const cerrarVincular = useCallback(() => setVinculando(false), []);

  if (vinculando) {
    return (
      <Vincular
        onCerrar={cerrarVincular}
        onElegir={(origen) => {
          cambiar({ origen });
          setVinculando(false);
        }}
      />
    );
  }

  const { titulo, texto, etiquetas, origen } = borrador;
  return (
    // De orilla a orilla la ventana no se encoge con el teclado: el relleno lo pone esta vista.
    <KeyboardAvoidingView behavior="padding" style={styles.raiz}>
      <Screen scroll style={styles.cuerpo}>
        <CabezaNota
          titulo={nota ? 'Editar nota' : 'Nueva nota'}
          onCancelar={() => nav.goBack()}
          derecha={<Button label="Guardar" size="sm" onPress={guardar} disabled={!puedeGuardar} loading={estado === 'guardando'} />}
        />
        <Card style={styles.hoja}>
          <Input
            value={titulo}
            onChangeText={(t) => cambiar({ titulo: t })}
            placeholder="Título"
            accessibilityLabel="Título"
            sinMarco
            style={styles.titulo}
          />
          <Text style={styles.dato}>
            {nota ? `${NOMBRE_TIPO[nota.tipo]} · última edición: ${fechaDeNota(nota.editada_en).toLowerCase()}` : NOMBRE_TIPO.apunte}
          </Text>
          <CampoTexto valor={texto} onCambio={(t) => cambiar({ texto: t })} onVincular={() => setVinculando(true)} />
          {origen ? (
            <View style={styles.vinculo}>
              <FichaIcono {...ICONO_ORIGEN[origen.tipo]} />
              <View style={styles.vinculoTextos}>
                <Text style={styles.dato}>Vinculada a · {nombreDeOrigen(origen)}</Text>
                <Text style={styles.vinculoTitulo}>{origen.en}</Text>
              </View>
              <IconButton icono="close" etiqueta="Quitar el vínculo" tono="tenue" tamano="xs" onPress={() => cambiar({ origen: null })} />
            </View>
          ) : null}
        </Card>
        <View>
          <Text style={styles.seccion}>Etiquetas</Text>
          <Etiquetas puestas={etiquetas} onAlternar={alternarEtiqueta} />
        </View>
        <PieGuardado fallo={estado === 'error'} />
      </Screen>
      <AvisoSinGuardar {...aviso} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: color.bg },
  cuerpo: { gap: space.md },
  hoja: { gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.xxl },
  dato: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  seccion: { fontFamily: font.family.heading, fontSize: font.size.nota, color: color.text },
  vinculo: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.bg },
  vinculoTextos: { flex: 1 },
  vinculoTitulo: { fontFamily: font.family.heading, fontSize: font.size.nota, color: color.text },
});
