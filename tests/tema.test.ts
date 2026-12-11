// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { avviaTema, impostaTema, leggiTemaSalvato, temaCorrente } from '../src/ui/tema';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.tema;
});

describe('tema della pagina', () => {
  it('senza scelta salvata parte chiaro (il sistema di prova non è notturno)', () => {
    avviaTema();
    expect(temaCorrente()).toBe('chiaro');
    expect(leggiTemaSalvato()).toBeNull();
  });
  it('la scelta dell’utente si salva e al riavvio vince sul sistema', () => {
    impostaTema('notturno', true);
    expect(document.documentElement.dataset.tema).toBe('notturno');
    delete document.documentElement.dataset.tema;
    avviaTema();
    expect(temaCorrente()).toBe('notturno');
  });
  it('applicare il tema senza scelta dell’utente non lo salva', () => {
    impostaTema('notturno');
    expect(leggiTemaSalvato()).toBeNull();
  });
  it('un valore salvato non valido si ignora', () => {
    localStorage.setItem('correttore-tab-tema', 'blu');
    expect(leggiTemaSalvato()).toBeNull();
  });
});
