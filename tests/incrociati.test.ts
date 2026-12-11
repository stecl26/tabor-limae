import { describe, expect, it } from 'vitest';
import { controllaIncrociati } from '../src/core/controlli/incrociati';
import { riga } from './fixtures/tabelle';

const base = {
  segnatura: 'B1', titolo: 'Titolo', estremoRemoto: '1600', estremoRecente: '1650', tipologiaSupporto: 'registro', supportoMateriale: 'cartaceo',
  altezza: '300', larghezza: '200', tipoNumerazione: 'per carte', numerazione: '1-10', epocaNumerazione: 'originale',
};
const regole = (v: Parameters<typeof riga>[0]) => controllaIncrociati(riga({ ...base, ...v }), riga({ ...base, ...v })).esiti.map((e) => e.regola);

describe('controlli tra campi', () => {
  it('riga completa e coerente: nessun esito', () => {
    expect(regole({})).toEqual([]);
  });
  it('date invertite: scatta solo se il remoto inizia dopo la fine del recente', () => {
    expect(regole({ estremoRemoto: '1650', estremoRecente: '1600' })).toContain('incrocio.date-invertite');
    expect(regole({ estremoRemoto: 'sec. XVI', estremoRecente: 'sec. XV' })).toContain('incrocio.date-invertite');
    expect(regole({ estremoRemoto: 'sec. XV', estremoRecente: '1450' })).not.toContain('incrocio.date-invertite');
    expect(regole({ estremoRemoto: '1600', estremoRecente: '' })).not.toContain('incrocio.date-invertite');
  });
  it('remoto assente, anche con il recente compilato', () => {
    expect(regole({ estremoRemoto: '', estremoRecente: '' })).toContain('incrocio.remoto-assente');
    const e = controllaIncrociati(riga({ ...base, estremoRemoto: '' }), riga({ ...base, estremoRemoto: '' })).esiti.find((x) => x.regola === 'incrocio.remoto-assente');
    expect(e).toMatchObject({ campo: 'estremoRemoto', certezza: 'dubbia', dopo: null });
    expect(e?.messaggio).toMatch(/senza estremo remoto/);
  });
  it('numerazione senza tipo e tipo senza numerazione', () => {
    expect(regole({ tipoNumerazione: '' })).toContain('incrocio.numerazione-senza-tipo');
    expect(regole({ numerazione: '' })).toContain('incrocio.numerazione-assente');
    expect(regole({ numerazione: '', tipoNumerazione: '', epocaNumerazione: '' })).toEqual([]);
  });
  it('consistenza incompleta e con numerazione', () => {
    expect(regole({ numerazione: '', tipoNumerazione: '', epocaNumerazione: '', consistenzaQuantita: '3' })).toContain('incrocio.consistenza-incompleta');
    expect(regole({ numerazione: '', tipoNumerazione: '', epocaNumerazione: '', consistenzaUnita: 'per carte' })).toContain('incrocio.consistenza-incompleta');
    expect(regole({ consistenzaQuantita: '3', consistenzaUnita: 'per carte' })).toContain('incrocio.consistenza-con-numerazione');
    expect(regole({ numerazione: '', tipoNumerazione: '', epocaNumerazione: '', consistenzaQuantita: '3', consistenzaUnita: 'per carte' })).toEqual([]);
  });
  it('unità trovata nella quantità originale → probabile sull’unità', () => {
    const lib = { numerazione: '', tipoNumerazione: '', epocaNumerazione: '' };
    const r = controllaIncrociati(riga({ ...base, ...lib, consistenzaQuantita: '128' }), riga({ ...base, ...lib, consistenzaQuantita: '128 cc.' }));
    expect(r.valori).toEqual({ consistenzaUnita: 'per carte' });
    expect(r.esiti).toEqual([expect.objectContaining({ campo: 'consistenzaUnita', certezza: 'probabile', dopo: 'per carte' })]);
  });
  it('dimensioni incomplete', () => {
    expect(regole({ larghezza: '' })).toContain('incrocio.dimensioni-incomplete');
    expect(regole({ altezza: '', larghezza: '' })).toEqual([]);
  });
  it('titolo vuoto con segnatura presente; senza segnatura niente', () => {
    expect(regole({ titolo: '' })).toContain('testo.titolo-vuoto');
    expect(regole({ titolo: '', segnatura: '' })).not.toContain('testo.titolo-vuoto');
  });
  it('concordanza del supporto: valore riscritto e esito probabile', () => {
    const r = controllaIncrociati(riga({ ...base, tipologiaSupporto: 'filza' }), riga({ ...base, tipologiaSupporto: 'filza' }));
    expect(r.valori).toEqual({ supportoMateriale: 'cartacea' });
    expect(r.esiti[0]).toMatchObject({ regola: 'supporto.concordanza', certezza: 'probabile' });
  });
});
