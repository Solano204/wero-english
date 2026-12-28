const BYTES_POR_MB = 1_048_576;

/** Bytes en MB con un decimal, ya redondeados: así lo que hay más lo que falta da justo el total que se ve. */
export const enMb = (bytes: number): number => Math.round((bytes / BYTES_POR_MB) * 10) / 10;

export const textoMb = (mb: number): string => `${mb.toLocaleString('es-MX', { maximumFractionDigits: 1 })} MB`;
