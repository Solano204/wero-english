# Reglas de los checks

Aplican a todo `scripts/check-*.mjs` y a cualquier script que valide datos (`polly.mjs`, `valida-*.mjs`,
`build-*.mjs`).

## Regla 1: ningún check clava un número que crece solo

Un check que escribe a mano algo que cambia con el proyecto truena la siguiente vez que el proyecto avanza, aunque
nada esté mal. Entonces alguien "arregla" el check cambiando el número, y el check deja de probar lo que tenía que
probar.

No se escribe a mano:

| Qué | De dónde se lee |
|---|---|
| Total de frases del catálogo | `entries.length` de `assets/data/catalogo.json`, o `ENTRADAS_CATALOGO` de `src/data/resumenContenido.ts` |
| Versión del esquema / última migración | `SCHEMA_VERSION` y `MIGRATIONS` de `src/data/esquema.ts` |
| Versión de los medios | `MEDIOS_VERSION` de `src/config/medios.ts` |
| Ruta de un medio en el bucket | `rutaRemota()` / `urlDeMedio()` de `src/config/medios.ts`, nunca armada a mano con la versión adentro |
| Archivos de datos a revisar | Todos los de su carpeta o índice, no uno solo con nombre fijo |
| Umbrales que dependen de lo que se mide | Calculados de ese dato (p. ej. el tamaño mínimo de un audio según el largo de su texto), no una constante única |

Sí se puede escribir a mano lo que no cambia solo: un formato, un límite del proveedor, un caso de prueba que el
mismo check construye.

Si de verdad hace falta un número fijo (p. ej. "el catálogo nunca baja de N"), va como mínimo (`>=`) con un
comentario que diga por qué, nunca como igualdad.

### Casos que la originaron (semana del 22 dic 2026)

1. `check:gramatica` leía un solo archivo.
2. `check:notas` tomaba la última migración.
3. `check:hablar` exigía `v15`.
4. `check-media` usaba la ruta sin versión.
5. `polly.mjs` usaba `MIN_BYTES` fijo.
6. `check:shadowing` tenía `3762` a mano y tronó al sacar la frase 3693.

## Al escribir o revisar un check

Busca números, versiones y rutas literales:

```
grep -nE '\b[0-9]{3,}\b|\bv[0-9]+\b' scripts/check-*.mjs
```

Cada resultado tiene que ser una regla fija o leerse de su fuente.
