import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ListaFilas } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { MODOS, type GrupoId } from '@/shared/navegacion/modos';
import { space, type Tono } from '@/theme';
import { FilaModo } from '@/features/practicar/components/FilaModo';
import { TarjetaJuego } from '@/features/practicar/components/TarjetaJuego';
import { ORDEN, type ModoId } from '@/features/practicar/logic/hoy';
import { metaDe, renglonDe, type FuentesMeta } from '@/features/practicar/logic/metadatos';

/** La rutina ya vive en Inicio: aquí no se repite. */
const EN_INICIO: ModoId = 'study';

const TINTE: Partial<Record<ModoId, Tono>> = { atoran: 'error', mazo: 'sol' };

interface Props {
  grupo: GrupoId;
  titulo: string;
  /** `null` mientras carga o si falló: los modos se ven y se abren igual, sin su dato. */
  fuentes: FuentesMeta | null;
  /** La carga ya tardó: los juegos enseñan el hueso de su dato. */
  cargando: boolean;
  onIr: (id: ModoId) => void;
}

/** Una sección de Practicar, siempre a la vista: los juegos en rejilla de dos y lo demás en renglones. */
export function SeccionModos({ grupo, titulo, fuentes, cargando, onIr }: Props) {
  const ids = ORDEN.filter((id) => MODOS[id].grupo === grupo && id !== EN_INICIO);
  const metaSi = (id: ModoId) => (fuentes ? metaDe(id, fuentes) : null);
  return (
    <View>
      <SectionTitle title={titulo} variante="etiqueta" />
      {grupo === 'juegos' ? (
        <View style={styles.rejilla}>
          {ids.map((id) => (
            <TarjetaJuego
              key={id}
              titulo={MODOS[id].titulo}
              corta={MODOS[id].corta}
              icono={ICONO_MODO[id]}
              meta={metaSi(id)}
              cargando={cargando}
              onPress={() => onIr(id)}
            />
          ))}
        </View>
      ) : (
        <ListaFilas>
          {ids.map((id) => (
            <FilaModo
              key={id}
              titulo={MODOS[id].titulo}
              {...renglonDe(MODOS[id].corta, metaSi(id))}
              icono={ICONO_MODO[id]}
              tinte={TINTE[id]}
              onPress={() => onIr(id)}
            />
          ))}
        </ListaFilas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
