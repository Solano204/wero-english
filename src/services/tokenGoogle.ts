/**
 * The Google idToken from the moment of signing in, kept in memory only. It lets "talk to Wero" right after signing
 * in prove who the person is without asking Android again (which can show the account chooser). Never written to
 * disk; gone when the app closes.
 */
const VIDA_MS = 45 * 60_000;

let reciente: { sub: string; idToken: string; hasta: number } | null = null;

export function recordarTokenDeEntrada(sub: string, idToken: string, ahoraMs: number = Date.now()): void {
  reciente = { sub, idToken, hasta: ahoraMs + VIDA_MS };
}

/** The token of this account if it signed in a moment ago; null otherwise (other account, too old, never). */
export function tokenDeEntrada(sub: string, ahoraMs: number = Date.now()): string | null {
  return reciente && reciente.sub === sub && ahoraMs < reciente.hasta ? reciente.idToken : null;
}

export function olvidarTokenDeEntrada(): void {
  reciente = null;
}
