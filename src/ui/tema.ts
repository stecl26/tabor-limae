// Il tema della pagina: chiaro o notturno. Se l'utente non ha scelto, segue quello del sistema.
type Tema = 'chiaro' | 'notturno';

const CHIAVE_MEMORIA = 'correttore-tab-tema';

export function leggiTemaSalvato(): Tema | null {
  try {
    const v = localStorage.getItem(CHIAVE_MEMORIA);
    return v === 'chiaro' || v === 'notturno' ? v : null;
  } catch {
    return null;
  }
}

function temaDelSistema(): Tema {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'notturno' : 'chiaro';
}

export const temaCorrente = (): Tema => (document.documentElement.dataset.tema === 'notturno' ? 'notturno' : 'chiaro');

/** Applica il tema alla pagina; `salva` solo quando a sceglierlo è stato l'utente. */
export function impostaTema(tema: Tema, salva = false): void {
  document.documentElement.dataset.tema = tema;
  if (!salva) return;
  try { localStorage.setItem(CHIAVE_MEMORIA, tema); } catch { /* memoria non disponibile: la scelta vale per questa visita */ }
}

export function avviaTema(): void {
  impostaTema(leggiTemaSalvato() ?? temaDelSistema());
}
