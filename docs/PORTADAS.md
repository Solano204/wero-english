# Prompts de las portadas

Dieciocho imágenes: ocho mundos y diez juegos. Van en `assets/img/mundos/`
y `assets/img/juegos/`, en `.webp`, y las rutas exactas están en
`src/theme/portadas.ts`.

**Mientras no existan, no pasa nada.** La tarjeta usa su degradado y se ve
bien. Se pueden ir metiendo de una en una y aparecen solas.

---

## Antes de generar, lee esto

Las dieciocho tienen que verse como una familia, no como dieciocho
imágenes bonitas sueltas. Lo que las une son cuatro reglas, y van en
**todos** los prompts sin excepción:

1. **Formato apaisado, 16:9 (1376 x 768).** Son fondos de una fila de
   lista, no cuadros. Una imagen cuadrada recortada pierde justo lo que
   estaba en el centro.

2. **Composición a la derecha, izquierda vacía.** Encima va texto blanco
   alineado a la izquierda. Si el sujeto está centrado, el título le cae
   encima y no se lee ninguno de los dos.

3. **Oscuras de por sí.** La app las oscurece un 34% más con un velo. Si
   generas una imagen clara y brillante, con el velo se ve gris sucia.
   Pide sombras marcadas y fondo oscuro desde el prompt.

4. **Sin texto dentro.** Ninguna letra, ningún número, ningún cartel
   legible. El texto lo pone la app y dos textos encimados se ven a
   error, no a diseño.

5. **Solo negro, blanco y azul cobalto.** La identidad de la app son esos
   tres colores (ver `DESIGN.md`, COLOR-1). Una portada con otro color
   dominante rompe la familia. Lo que distingue a un mundo o un juego es
   el sujeto, no el color.

**Estilo base** (pégalo al final de cada prompt):

> Ilustración digital editorial, 3D suave con acabado mate, iluminación
> cinematográfica lateral, fondo muy oscuro, sombras profundas, paleta
> reducida a negro, blanco frío y azul cobalto (#1F5BFF), sujeto desplazado a la derecha del
> encuadre con el tercio izquierdo casi vacío, sin texto ni letras, sin
> logotipos, relación de aspecto 16:9.

---

## Los ocho mundos

**calle.webp** — Calle y jerga
> Una banqueta de ciudad de noche vista de cerca: tenis desgastados, una
> lata aplastada, luz de neón azul rebotando en el concreto mojado.
> Nadie de cuerpo entero, solo el detalle a nivel del piso. Dominante
> azul cobalto sobre negro.

**dinero.webp** — Dinero y trabajo
> Un escritorio de noche visto en diagonal desde arriba: una taza fría, un
> teclado, una libreta cerrada, la luz azulada de un monitor fuera de
> cuadro. Sin manos, sin caras. Dominante azul cobalto sobre negro.

**dia_a_dia.webp** — Día a día
> Una cocina chica al amanecer: una jarra, dos tazas, un trapo colgado,
> la luz entrando de lado por una ventana que no se ve. Íntimo y en
> calma. Dominante azul cobalto sobre negro.

**gente.webp** — Gente y vínculos
> Dos sillas viejas juntas en una azotea de noche, vacías, con las luces
> de la ciudad borrosas al fondo. La ausencia de personas es el punto.
> Dominante azul cobalto sobre negro.

**cultura.webp** — Cultura y escuela
> Una pila de libros usados y un cuaderno abierto en blanco sobre una
> mesa de madera, luz de lámpara de escritorio en diagonal. Dominante
> azul cobalto sobre negro.

**tech.webp** — Tecnología
> Un cable de red y una placa de circuito fotografiada muy de cerca, con
> profundidad de campo corta y una luz azul pasando por encima. Abstracto,
> casi textura. Dominante azul cobalto sobre negro.

**legal.webp** — Legal y trámites
> Un fólder de papel manila abierto con hojas parejas, un sello sin tinta
> y la sombra de una persiana atravesando la mesa. Frío y burocrático.
> Dominante azul cobalto sobre negro.

**fonetica.webp** — Pronunciación
> Una onda de sonido tridimensional en material dorado mate flotando
> sobre un fondo negro, iluminada desde un costado. Sin micrófono, sin
> bocina, sin letras. Dominante azul cobalto sobre negro.

---

## Los diez juegos

**colmena.webp**
> Celdas hexagonales de panal en relieve, en tono azul mate, con una de
> ellas levantada un poco sobre las demás. Luz rasante que marca los
> bordes. Dominante azul cobalto sobre negro.

**pares.webp**
> Fichas rectangulares apiladas en desorden sobre una superficie oscura,
> dos de ellas alineadas una junto a la otra. Dominante azul cobalto sobre negro.

**caida.webp**
> Dos bloques cayendo con estela de movimiento hacia una línea roja al
> pie del encuadre. Sensación de velocidad. Dominante azul cobalto sobre negro.

**dulces.webp**
> Piezas redondeadas de vidrio de colores apiladas en cuadrícula, una de
> ellas rompiéndose en destellos. Dominante azul cobalto sobre negro.

**judge.webp** — ¿Lo digo o no? (el juego no existe: la imagen se queda en disco y nada la apunta)
> Un bocadillo de diálogo tridimensional partido a la mitad, una mitad
> azul y la otra blanca, flotando sobre fondo negro. Sin texto adentro.

**cazala.webp** — Cázala
> Una red de pescar hecha de líneas de luz atrapando pequeñas esferas
> brillantes en el aire. Dominante azul cobalto sobre negro.

**habla.webp** — Di la palabra
> Una silueta de onda de voz saliendo de un punto de luz, en material
> azul mate, sobre fondo negro. Sin micrófono visible.

**lecturas.webp**
> Un libro abierto de canto, iluminado desde adentro, con las páginas
> curvándose. Cálido y quieto. Dominante azul cobalto sobre negro.

**phrasal.webp**
> Dos piezas de rompecabezas separándose, una más grande y una chica, con
> luz azul entre ellas. La partícula que cambia todo. Dominante azul cobalto sobre negro.

**azar.webp**
> Dados de vidrio esmerilado cayendo en el aire, congelados a media
> caída, con destellos blancos. Dominante azul cobalto sobre negro.

---

## Los siete juegos que se agregaron después

Estas siete se hicieron el 2 de octubre sin dejar prompt. Los de abajo
se escribieron mirando cada imagen, para poder rehacerlas. Ojo: no
siguen la regla del color: el acento es un **brillo ámbar cálido**, no
azul cobalto. Para rehacerlas igual, pide el ámbar; para alinearlas con
la familia, cámbialo por azul cobalto.

**gramatica.webp** — Gramática
> Una escalera de bloques rectangulares de piedra gris mate apilados como
> muro escalonado, con un bloque a medio camino, ladeado, encajando en su
> hueco; el hueco despide un brillo ámbar por las juntas. Fondo negro,
> piso oscuro.

**oido.webp** — Modo oído
> Unos audífonos de diadema apoyados en el asiento acolchado de un camión
> vacío, en penumbra azul marino; una de las copas brilla en ámbar y de
> ella salen anillos de sonido concéntricos tenues. Sin personas.

**sonidos.webp** — Laboratorio de sonidos
> Un diapasón metálico de pie, de frente, sobre fondo negro verdoso, con
> ondas circulares concéntricas a su alrededor y un arco de luz ámbar
> brillante entre sus brazos. Sin letras.

**suena.webp** — Cómo suena de verdad
> Un casete viejo y gastado, verde oscuro, tirado en diagonal sobre una
> superficie oscura, con la cinta salida formando curvas en el piso; un
> tramo de la cinta brilla en ámbar.

**errores.webp** — Errores que te delatan
> Una fila de fichas de dominó oscuras, mate, en perspectiva hacia el
> fondo; una de ellas empieza a caer y su canto brilla en ámbar. Fondo
> negro, sombras largas en el piso.

**atoran.webp** — Se me atoran
> Una cuerda gruesa trenzada, verde oscuro, enredada en un nudo
> apelmazado sobre el piso; el tramo que sale del nudo brilla en ámbar
> desde adentro. Fondo negro verdoso.

**mazo.webp** — Mi mazo
> Un mazo de tarjetas gris pizarra, de esquinas redondeadas, abierto en
> abanico sobre una superficie oscura; la tarjeta de arriba tiene una
> estrella calada que brilla en ámbar. Sin texto.

---

## Después de generarlas

1. Guárdalas con el nombre exacto de esta lista, en `.webp`, ancho de
   1376 px y alto de 768.
2. Ponlas en `assets/img/mundos/` y `assets/img/juegos/`.
3. Corre `npm run build:assets`. Ese script arma el mapa que Metro
   necesita, porque Metro solo entiende `require()` con ruta literal.
4. Corre `npx expo start -c`. Sin el `-c` sigue sirviendo el mapa viejo.

Si una sale mal, bórrala y la tarjeta vuelve sola a su degradado. No hay
que tocar código para quitar una imagen.
