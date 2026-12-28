/**
 * Esquema SQLite. Se aplica en orden por número de versión, así que
 * NUNCA edites una migración ya publicada: agrega una nueva al final.
 */

export const SCHEMA_VERSION = 23;

export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
    /* ---------- catálogo, sembrado desde JSON ---------- */
    CREATE TABLE IF NOT EXISTS entrada (
      id                     INTEGER PRIMARY KEY,
      phrase                 TEXT    NOT NULL,
      phrase_tts             TEXT    NOT NULL,
      phrase_alt             TEXT,
      ipa                    TEXT    NOT NULL,
      ipa_note               TEXT,
      spanish                TEXT    NOT NULL,
      spanish_main           TEXT    NOT NULL,
      es_neutro              TEXT    NOT NULL,
      note                   TEXT,
      topic                  TEXT    NOT NULL,
      block                  TEXT    NOT NULL,
      volume                 INTEGER NOT NULL,
      tipo                   TEXT    NOT NULL,
      nivel                  INTEGER NOT NULL,
      vigencia               TEXT    NOT NULL,
      registro               TEXT    NOT NULL,
      tiempo_verbal          TEXT    NOT NULL,
      word_count             INTEGER NOT NULL,
      vulgaridad             INTEGER NOT NULL,
      vulgaridad_en          INTEGER NOT NULL,
      vulgaridad_es          INTEGER NOT NULL,
      vulgar_marks           TEXT    NOT NULL DEFAULT '[]',
      no_usar_cuando         TEXT,
      pack_id                TEXT    NOT NULL,
      mundo                  TEXT    NOT NULL,
      pack_final             TEXT    NOT NULL,
      duplicate_of           INTEGER,
      is_canonical           INTEGER NOT NULL DEFAULT 1,
      revisar                INTEGER NOT NULL DEFAULT 0,
      escena_imagen          TEXT,
      completar_palabra      TEXT,
      completar_distractores TEXT    NOT NULL DEFAULT '[]',
      regla_grupo            TEXT,
      palabras_practica      TEXT    NOT NULL DEFAULT '[]',
      audio                  TEXT,
      imagen                 TEXT
    );

    /* El orden de estos índices importa: son las consultas del camino caliente. */
    CREATE INDEX IF NOT EXISTS ix_entrada_pack   ON entrada(pack_final);
    CREATE INDEX IF NOT EXISTS ix_entrada_mundo  ON entrada(mundo);
    CREATE INDEX IF NOT EXISTS ix_entrada_nivel  ON entrada(nivel);
    CREATE INDEX IF NOT EXISTS ix_entrada_vulg   ON entrada(vulgaridad);
    CREATE INDEX IF NOT EXISTS ix_entrada_grupo  ON entrada(regla_grupo);
    CREATE INDEX IF NOT EXISTS ix_entrada_tiempo ON entrada(tiempo_verbal);

    /* ---------- usuarios locales ---------- */
    CREATE TABLE IF NOT EXISTS usuario (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      username     TEXT    NOT NULL UNIQUE,
      pass_hash    TEXT    NOT NULL,
      pass_salt    TEXT    NOT NULL,
      created_at   INTEGER NOT NULL,
      last_login   INTEGER
    );

    /* ---------- estado SM-2 por usuario y entrada ---------- */
    CREATE TABLE IF NOT EXISTS tarjeta (
      usuario_id    INTEGER NOT NULL,
      entry_id      INTEGER NOT NULL,
      repeticiones  INTEGER NOT NULL DEFAULT 0,
      intervalo     INTEGER NOT NULL DEFAULT 0,
      facilidad     REAL    NOT NULL DEFAULT 2.5,
      vence_en      INTEGER NOT NULL DEFAULT 0,
      ultimo_repaso INTEGER,
      fallos        INTEGER NOT NULL DEFAULT 0,
      aciertos      INTEGER NOT NULL DEFAULT 0,
      dominada      INTEGER NOT NULL DEFAULT 0,
      favorito      INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (usuario_id, entry_id),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE,
      FOREIGN KEY (entry_id)   REFERENCES entrada(id)  ON DELETE CASCADE
    );

    /* La cola del día es un rango sobre vence_en: sin este índice
       la consulta escanea las 1524 filas en cada arranque. */
    CREATE INDEX IF NOT EXISTS ix_tarjeta_cola
      ON tarjeta(usuario_id, vence_en);
    CREATE INDEX IF NOT EXISTS ix_tarjeta_fav
      ON tarjeta(usuario_id, favorito);
    CREATE INDEX IF NOT EXISTS ix_tarjeta_fallos
      ON tarjeta(usuario_id, fallos DESC);

    /* ---------- progreso general ---------- */
    CREATE TABLE IF NOT EXISTS progreso (
      usuario_id      INTEGER PRIMARY KEY,
      racha           INTEGER NOT NULL DEFAULT 0,
      racha_max       INTEGER NOT NULL DEFAULT 0,
      ultimo_dia      TEXT,
      total_sesiones  INTEGER NOT NULL DEFAULT 0,
      total_respuestas INTEGER NOT NULL DEFAULT 0,
      total_aciertos  INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );

    /* ---------- ajustes por usuario ---------- */
    CREATE TABLE IF NOT EXISTS ajuste (
      usuario_id INTEGER NOT NULL,
      clave      TEXT    NOT NULL,
      valor      TEXT    NOT NULL,
      PRIMARY KEY (usuario_id, clave),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );

    /* ---------- packs descargados ---------- */
    CREATE TABLE IF NOT EXISTS pack_estado (
      usuario_id  INTEGER NOT NULL,
      pack_id     TEXT    NOT NULL,
      descargado  INTEGER NOT NULL DEFAULT 0,
      activo      INTEGER NOT NULL DEFAULT 0,
      bytes       INTEGER NOT NULL DEFAULT 0,
      version     INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (usuario_id, pack_id)
    );

    /* ---------- historial de sesiones, para P-13 ---------- */
    CREATE TABLE IF NOT EXISTS sesion (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id  INTEGER NOT NULL,
      dia         TEXT    NOT NULL,
      inicio      INTEGER NOT NULL,
      fin         INTEGER,
      respuestas  INTEGER NOT NULL DEFAULT 0,
      aciertos    INTEGER NOT NULL DEFAULT 0,
      nuevas      INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_sesion_dia ON sesion(usuario_id, dia);

    /* ---------- notificaciones ya mandadas, para no repetir ---------- */
    CREATE TABLE IF NOT EXISTS notif_log (
      usuario_id  INTEGER NOT NULL,
      plantilla   TEXT    NOT NULL,
      entry_id    INTEGER,
      enviado_en  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_notif_log
      ON notif_log(usuario_id, enviado_en DESC);

    /* ---------- progreso de los módulos extra ---------- */
    CREATE TABLE IF NOT EXISTS extra_visto (
      usuario_id INTEGER NOT NULL,
      modulo     TEXT    NOT NULL,
      item_id    TEXT    NOT NULL,
      visto_en   INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, modulo, item_id)
    );
    `,
  },

  /* ------------------------------------------------------------------
     v2 - Arcade, monedas y micrófono.

     Nada de esta migración toca una tabla existente: solo agrega tres.
     Un usuario que ya tenía la v1 instalada conserva su progreso, sus
     favoritos y su racha intactos, y arranca la v2 con la cartera en
     cero. Por eso se agrega como migración nueva y no se edita la 1.
     ------------------------------------------------------------------ */
  {
    version: 2,
    sql: `
    /* ---------- monedas y colección ----------
       El saldo nunca baja salvo al gastar una pista, y las monedas no
       se compran ni desbloquean contenido: eso es una regla del
       producto, y por eso no hay columna de compras ni de caducidad. */
    CREATE TABLE IF NOT EXISTS cartera (
      usuario_id      INTEGER PRIMARY KEY,
      saldo           INTEGER NOT NULL DEFAULT 0,
      ganadas         INTEGER NOT NULL DEFAULT 0,
      gastadas        INTEGER NOT NULL DEFAULT 0,
      coleccion       INTEGER NOT NULL DEFAULT 0,
      cosmeticos      TEXT    NOT NULL DEFAULT '[]',
      cosmetico_activo TEXT,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );

    /* ---------- una fila por partida terminada ----------
       Guarda partidas, no rachas ni ligas: el mejor puntaje que se
       muestra en el arcade es del propio usuario contra sí mismo. */
    CREATE TABLE IF NOT EXISTS juego_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      juego      TEXT    NOT NULL,
      dia        TEXT    NOT NULL,
      rondas     INTEGER NOT NULL DEFAULT 0,
      aciertos   INTEGER NOT NULL DEFAULT 0,
      jugado_en  INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_juego_mejor
      ON juego_log(usuario_id, juego, aciertos DESC);
    CREATE INDEX IF NOT EXISTS ix_juego_dia
      ON juego_log(usuario_id, dia);

    /* ---------- intentos de pronunciación ----------
       Se guarda lo que el reconocedor oyó, no el audio. El audio nunca
       sale del teléfono y nunca se escribe en disco. */
    CREATE TABLE IF NOT EXISTS habla_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      par_id     TEXT    NOT NULL,
      objetivo   TEXT    NOT NULL,
      oido       TEXT,
      acierto    INTEGER NOT NULL DEFAULT 0,
      creado_en  INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_habla_par
      ON habla_log(usuario_id, par_id);
    `,
  },

  /* ------------------------------------------------------------------
     v3 - Niveles de los juegos.

     Una fila por nivel jugado, no por nivel existente: con 800 niveles
     y una fila prellenada por cada uno, cada usuario nuevo arrancaría
     escribiendo 800 filas antes de ver la primera pantalla. Un nivel
     sin fila es un nivel sin jugar.
     ------------------------------------------------------------------ */
  {
    version: 3,
    sql: `
    CREATE TABLE IF NOT EXISTS nivel_juego (
      usuario_id INTEGER NOT NULL,
      juego      TEXT    NOT NULL,
      nivel      INTEGER NOT NULL,
      estrellas  INTEGER NOT NULL DEFAULT 0,
      mejor      INTEGER NOT NULL DEFAULT 0,
      intentos   INTEGER NOT NULL DEFAULT 0,
      jugado_en  INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, juego, nivel),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_nivel_juego
      ON nivel_juego(usuario_id, juego, nivel);
    `,
  },

  /* v4 · desbloqueo por anuncio (clave del tipo 'pack:calle_01', 'juego:dulces'). */
  {
    version: 4,
    sql: `
    CREATE TABLE IF NOT EXISTS desbloqueo (
      usuario_id    INTEGER NOT NULL,
      clave         TEXT    NOT NULL,
      desbloqueado_en INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, clave),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_desbloqueo
      ON desbloqueo(usuario_id, clave);
    `,
  },

  /* v5 · audio en inglés y español por separado. */
  {
    version: 5,
    sql: `
    ALTER TABLE entrada ADD COLUMN audio_en TEXT;
    ALTER TABLE entrada ADD COLUMN audio_es TEXT;
    `,
  },

  /* v6 · metadatos globales de la app. */
  {
    version: 6,
    sql: `
    CREATE TABLE IF NOT EXISTS app_meta (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );
    `,
  },
  /* v7 · cuentas de Google. */
  {
    version: 7,
    sql: `
    ALTER TABLE usuario ADD COLUMN google_sub TEXT;
    ALTER TABLE usuario ADD COLUMN email      TEXT;
    ALTER TABLE usuario ADD COLUMN nombre     TEXT;
    ALTER TABLE usuario ADD COLUMN foto       TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS ux_usuario_google_sub ON usuario(google_sub) WHERE google_sub IS NOT NULL;
    `,
  },
  /* v8 · semilla aleatoria para frases nuevas y limpieza de ajustes heredados. */
  {
    version: 8,
    sql: `
    ALTER TABLE usuario ADD COLUMN semilla INTEGER;
    UPDATE usuario SET semilla = (random() & 4294967295) WHERE semilla IS NULL;
    UPDATE ajuste SET valor = '[1,2,3]' WHERE clave = 'niveles';
    DELETE FROM ajuste WHERE clave = 'dondeSeTraba';
    `,
  },

  /* v9 · alternativas y veredicto en habla_log. */
  {
    version: 9,
    sql: `
    ALTER TABLE habla_log ADD COLUMN alternativas TEXT;
    ALTER TABLE habla_log ADD COLUMN veredicto TEXT;
    `,
  },

  /* v10 · avance del modo Aventura por escenario y usuario. */
  {
    version: 10,
    sql: `
    CREATE TABLE IF NOT EXISTS aventura_progreso (
      usuario_id     INTEGER NOT NULL,
      escenario_id   TEXT    NOT NULL,
      estado         TEXT    NOT NULL DEFAULT 'sin_empezar',
      acto_id        TEXT    NOT NULL DEFAULT 'a1',
      nodo_idx       INTEGER NOT NULL DEFAULT 0,
      puntos         INTEGER NOT NULL DEFAULT 0,
      pasos_hechos   INTEGER NOT NULL DEFAULT 0,
      final_cual     TEXT,
      actualizado_en INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, escenario_id),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_aventura_progreso
      ON aventura_progreso(usuario_id, escenario_id);
    `,
  },

  /* v11 · rutina diaria de frases por usuario y día local. */
  {
    version: 11,
    sql: `
    CREATE TABLE IF NOT EXISTS rutina_diaria (
      usuario_id    INTEGER NOT NULL,
      dia           TEXT    NOT NULL,
      entry_ids     TEXT    NOT NULL,
      hecha         INTEGER NOT NULL DEFAULT 0,
      completada_en INTEGER,
      PRIMARY KEY (usuario_id, dia),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    `,
  },

  /* v12 · notas propias por tema de gramática y usuario. */
  {
    version: 12,
    sql: `
    CREATE TABLE IF NOT EXISTS nota_tema (
      usuario_id INTEGER NOT NULL,
      tema_id    TEXT    NOT NULL,
      texto      TEXT    NOT NULL,
      editada_en INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, tema_id),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    `,
  },

  /* v13 · medios bajados de R2 al teléfono, uno por ruta: qué hay, cuánto pesa y cuándo llegó (ms epoch). */
  {
    version: 13,
    sql: `
    CREATE TABLE IF NOT EXISTS medio_descargado (
      ruta          TEXT    PRIMARY KEY,
      bytes         INTEGER NOT NULL,
      descargado_en INTEGER NOT NULL
    );
    `,
  },

  /* v14 · lista corta de distractores por frase (ids separados por coma), precalculada en build:derivados. */
  {
    version: 14,
    sql: `
    ALTER TABLE entrada ADD COLUMN distractores TEXT;
    `,
  },

  /* v15 · historial de Hablar: lo que dijo, la frase que tocaba, si acertó y cuándo (ms epoch). Se guardan los últimos 200. */
  {
    version: 15,
    sql: `
    CREATE TABLE IF NOT EXISTS intento_hablar (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      frase      TEXT    NOT NULL,
      oido       TEXT,
      acerto     INTEGER NOT NULL,
      fecha      INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_intento_hablar_usuario ON intento_hablar(usuario_id, id);
    `,
  },

  /* v16 · minutos de la conversación de voz: los usados, los disponibles y cuándo se reinicia el mes (ms epoch).
     Es el espejo local del saldo que lleva el Worker de voz; la prueba gratis no tiene reinicio (reinicio_en NULL). */
  {
    version: 16,
    sql: `
    CREATE TABLE IF NOT EXISTS minutos_voz (
      usuario_id      INTEGER PRIMARY KEY,
      plan            TEXT    NOT NULL DEFAULT 'prueba' CHECK (plan IN ('prueba', 'suscrito')),
      usados_seg      INTEGER NOT NULL DEFAULT 0 CHECK (usados_seg >= 0),
      disponibles_seg INTEGER NOT NULL DEFAULT 0 CHECK (disponibles_seg >= 0),
      reinicio_en     INTEGER,
      actualizado_en  INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    `,
  },

  /* v17 · ejercicios de gramática: el último resultado de cada ejercicio (por tema e índice) y cuántas veces se
     comprobó. Uno resuelto se queda resuelto aunque después se equivoque. */
  {
    version: 17,
    sql: `
    CREATE TABLE IF NOT EXISTS ejercicio_gramatica (
      usuario_id    INTEGER NOT NULL,
      tema_id       TEXT    NOT NULL,
      indice        INTEGER NOT NULL CHECK (indice >= 0),
      resuelto      INTEGER NOT NULL CHECK (resuelto IN (0, 1)),
      intentos      INTEGER NOT NULL DEFAULT 1 CHECK (intentos >= 1),
      respondido_en INTEGER NOT NULL,
      PRIMARY KEY (usuario_id, tema_id, indice),
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    `,
  },

  /* v18 · la grabación de cada intento de «Di la palabra» (habla_log) y de Hablar (intento_hablar): la ruta del archivo
     en el teléfono (services/audio/grabaciones.ts). NULL si no se pudo guardar. Nunca sale del teléfono. */
  {
    version: 18,
    sql: `
    ALTER TABLE habla_log ADD COLUMN grabacion TEXT;
    ALTER TABLE intento_hablar ADD COLUMN grabacion TEXT;
    `,
  },

  /* v19 · Mis notas. El origen lleva copia de la frase (origen_en, origen_es) para leerse aunque cambie el catálogo.
     Las notas de Gramática (nota_tema) se copian aquí como «regla» con su fecha. Corre una sola vez, con la versión:
     nota_tema se queda como estaba, ya sin uso, y una copia que la persona borre no vuelve. */
  {
    version: 19,
    sql: `
    CREATE TABLE IF NOT EXISTS nota (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id   INTEGER NOT NULL,
      tipo         TEXT    NOT NULL CHECK (tipo IN ('apunte', 'frase', 'regla', 'clip')),
      titulo       TEXT    NOT NULL DEFAULT '',
      texto        TEXT    NOT NULL DEFAULT '',
      etiquetas    TEXT    NOT NULL DEFAULT '[]',
      fijada       INTEGER NOT NULL DEFAULT 0 CHECK (fijada IN (0, 1)),
      creada_en    INTEGER NOT NULL,
      editada_en   INTEGER NOT NULL,
      origen       TEXT CHECK (origen IN ('frase', 'clip', 'tema', 'error')),
      origen_id    TEXT,
      origen_linea INTEGER,
      origen_en    TEXT    NOT NULL DEFAULT '',
      origen_es    TEXT    NOT NULL DEFAULT '',
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_nota_usuario ON nota(usuario_id, fijada, editada_en);
    INSERT INTO nota (usuario_id, tipo, texto, creada_en, editada_en, origen, origen_id)
      SELECT usuario_id, 'regla', texto, editada_en, editada_en, 'tema', tema_id
        FROM nota_tema WHERE trim(texto) <> '';
    `,
  },

  /* v20 · la prueba gratis de «Practica una palabra», aparte de la de minutos_voz y con sus mismas columnas. Con un
     plan de paga no se usa: los dos modos gastan de minutos_voz. */
  {
    version: 20,
    sql: `
    CREATE TABLE IF NOT EXISTS minutos_palabra (
      usuario_id      INTEGER PRIMARY KEY,
      plan            TEXT    NOT NULL DEFAULT 'prueba' CHECK (plan IN ('prueba', 'suscrito')),
      usados_seg      INTEGER NOT NULL DEFAULT 0 CHECK (usados_seg >= 0),
      disponibles_seg INTEGER NOT NULL DEFAULT 0 CHECK (disponibles_seg >= 0),
      reinicio_en     INTEGER,
      actualizado_en  INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
    );
    `,
  },

  /* v21 · cuántos minutos trae el plan de paga de cada quien (120, 210 o 300). NULL: la prueba, o aún no se sabe. */
  {
    version: 21,
    sql: `
    ALTER TABLE minutos_voz ADD COLUMN minutos_mes INTEGER;
    ALTER TABLE minutos_palabra ADD COLUMN minutos_mes INTEGER;
    `,
  },

  /* v22 · el tema especializado de una frase (leyes, programación…), o NULL si es de vida diaria. Lo llena el catálogo
     al resembrarse. No toca `tarjeta`: una especializada queda en pausa porque la rutina no la pide, con su avance igual. */
  {
    version: 22,
    sql: `
    ALTER TABLE entrada ADD COLUMN especializado TEXT;
    `,
  },

  /* v23 · «Frases de la comunidad»: quién la mandó (@usuario) y cuándo entró. Viven en `entrada` con id desde 1 000 000
     (ID_COMUNIDAD); las del catálogo llevan NULL. */
  {
    version: 23,
    sql: `
    ALTER TABLE entrada ADD COLUMN credito TEXT;
    ALTER TABLE entrada ADD COLUMN fecha TEXT;
    `,
  },
];
