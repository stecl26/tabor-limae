import type { Campo, Certezza, Esito, RisultatoControllo } from '../tipi';
import { dividiFuoriParentesi } from './testo';
import { luogoNoto } from './luogo';

interface Gruppo {
  /** Chiave canonica condivisa dalle forme. */
  chiave: string;
  /** Forme diverse della stessa persona, nell'ordine della prima comparsa. */
  forme: string[];
}

/** Particelle minuscole riconosciute (anche posposte). */
const PARTICELLE = new Set(['di', 'de', 'del', 'della', 'dei', 'degli', 'dal', 'dalle', 'delle', 'da', 'd\'', 'de\'', 'von', 'van']);
/**
 * Luoghi che nei nomi religiosi sono attributi del nome di religione (la guida prescrive di tenerlo com'è):
 * con questi la riscrittura «nome + particella + luogo» non è mai sicura, solo probabile.
 * Lista volutamente piccola: aggiungere o togliere voci qui.
 */
export const LUOGHI_RELIGIOSI = new Set([
  'Dio', 'Paola', 'Sales', 'Gesù', 'Maria', 'Croce', 'Assisi', 'Alcantara', 'Aviano', 'Lellis', 'Calasanzio', 'Padova', 'Loyola',
]);
/**
 * Titoli e appellativi: con uno di questi nella voce la riscrittura «Luogo, Nome particella» sarebbe sbagliata
 * («Padre Anselmo da Varese» → «Varese, Padre Anselmo da»): nessuna proposta. Confronto senza maiuscole.
 */
export const TITOLI = new Set([
  'padre', 'frate', 'fra', "fra'", 'fra’', 'fr.', 'don', 'donna', 'suor', 'suora', 'madre', 'maestro', 'mastro', 'messer', 'monsignor',
  'monsignore', 'mons.', 'conte', 'contessa', 'marchese', 'marchesa', 'duca', 'duchessa', 'principe', 'principessa', 're', 'regina',
  'papa', 'cardinale', 'vescovo', 'arcivescovo', 'abate', 'badessa', 'priore', 'canonico', 'sacerdote', 'prete', 'dottor', 'dottore',
  'capitano', 'cavaliere', 'signor', 'signora', 'sig.', 'beato', 'beata', 'santo', 'santa',
]);
/**
 * «Luogo» che comincia con un santo («della Ss. Annunziata»): se la forma non è nella lista dei luoghi è di solito un
 * nome di religione e la riscrittura resta una proposta; se è nella lista («da San Gimignano») resta sicura.
 */
const SANTO_INIZIALE = /^(?:San|Santa|Santi|Santo|Ss\.|S\.)(?:\s|$)|^Sant['’]/;
/** Particelle che non entrano mai nella forma stretta sicura. */
const PARTICELLE_NON_SICURE = new Set(['von', 'van']);

/** Particelle con la maiuscola che si trattano come le minuscole (De/Di/Da no: sono cognomi). */
const PARTICELLE_MAIUSCOLE = new Set(['della', 'dalle', 'dal', 'del', 'dei', 'degli']);
const NUMERALE = /^(?=[IVXLCDM]+$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
const MAIUSCOLA = /^\p{Lu}/u;

/** Particella all'inizio di un token (`d'Aviano` → `d'` + `Aviano`), solo minuscola. */
function particellaDelToken(t: string): { particella: string; resto: string } | null {
  if (PARTICELLE.has(t.replace('’', "'"))) return { particella: t, resto: '' };
  const m = /^(d|de)(['’])(.+)$/.exec(t);
  return m ? { particella: (m[1] ?? '') + (m[2] ?? '\''), resto: m[3] ?? '' } : null;
}

function bilanciate(v: string): boolean {
  let p = 0;
  for (const c of v) {
    if (c === '(') p++;
    else if (c === ')' && --p < 0) return false;
  }
  return p === 0;
}

/** Posizioni delle virgole fuori dalle parentesi. */
function virgoleFuori(v: string): number[] {
  const pos: number[] = [];
  let p = 0;
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    if (c === '(') p++;
    else if (c === ')') p = Math.max(0, p - 1);
    else if (c === ',' && p === 0) pos.push(i);
  }
  return pos;
}

function esito(campo: Campo, prima: string, dopo: string | null, regola: string, certezza: Certezza, messaggio: string): Esito {
  return { campo, prima, dopo, regola, certezza, messaggio };
}

/** Controlla una voce: la voce eventualmente corretta (solo sicure) e gli esiti. */
/** Interruttori editoriali (da `politiche.yaml`). */
interface OpzioniPersone { nomeLuogo?: 'sicura' | 'proposta'; luoghiReligiosi?: ReadonlySet<string> }

function controllaVoce(voce: string, campo: Campo, luoghi?: Record<string, string>, opzioni: OpzioniPersone = {}): { voce: string; esiti: Esito[] } {
  const esiti: Esito[] = [];
  if (!bilanciate(voce)) {
    esiti.push(esito(campo, voce, null, 'persona.parentesi', 'dubbia', 'Parentesi non chiuse: controllare la voce.'));
    return { voce, esiti };
  }
  const virgole = virgoleFuori(voce);
  if (virgole.length > 1) {
    esiti.push(esito(campo, voce, null, 'persona.virgole', 'dubbia', 'Più di una virgola: qualificazione da controllare a mano.'));
    return { voce, esiti };
  }
  let corrente = voce;
  if (virgole.length === 1) {
    const i = virgole[0] ?? 0;
    const dopoVirgola = voce.slice(i + 1).replace(/^\s+/, '');
    // niente spazio se la virgola è in fondo o seguita da «,;.»: `controllaTesto` lo toglierebbe di nuovo a ogni passaggio
    const fix = voce.slice(0, i).replace(/\s+$/, '') + (/^(?:$|[,;.])/.test(dopoVirgola) ? ',' : ', ') + dopoVirgola;
    if (fix !== voce) {
      esiti.push(esito(campo, voce, fix, 'persona.virgola', 'sicura', 'Spazio attorno alla virgola.'));
      corrente = fix;
    }
  }

  const m = /^(.*?)\s*(\([^()]*\))?$/.exec(corrente.trim());
  const nucleo = (m?.[1] ?? corrente).trim();
  const parentesi = m?.[2] ?? '';
  const coda = parentesi ? ' ' + parentesi : '';
  const ha = (dopo: string, regola: string, certezza: Certezza, msg: string) =>
    esiti.push(esito(campo, corrente, dopo, regola, certezza, msg));
  const dubbia = (regola: string, msg: string) => esiti.push(esito(campo, corrente, null, regola, 'dubbia', msg));

  if (virgole.length === 1) {
    // «Cognome, Nome»: particella iniziale da posporre.
    const i = nucleo.indexOf(',');
    if (i < 0) return { voce: corrente, esiti };
    const cognome = nucleo.slice(0, i).trim();
    const nome = nucleo.slice(i + 1).trim();
    const toks = cognome.split(/\s+/);
    const primo = toks[0] ?? '';
    const p = particellaDelToken(primo) ?? (PARTICELLE_MAIUSCOLE.has(primo.toLowerCase()) ? { particella: primo.toLowerCase(), resto: '' } : null);
    if (!p) return { voce: corrente, esiti };
    const resto = [p.resto, ...toks.slice(1)].filter(Boolean).join(' ');
    if (!resto || !nome) return { voce: corrente, esiti };
    if (parentesi) {
      dubbia('persona.particella', 'Particella iniziale con parentesi: controllare a mano.');
    } else {
      ha(`${resto}, ${nome} ${p.particella}`, 'persona.particella', 'probabile', 'Particella da posporre secondo la guida.');
    }
    return { voce: corrente, esiti };
  }

  // Senza virgola.
  const toks = nucleo.split(/\s+/).filter(Boolean);
  if (toks.length <= 1) return { voce: corrente, esiti };
  if (toks.some((t) => NUMERALE.test(t)) && !toks.some((t) => particellaDelToken(t))) return { voce: corrente, esiti };
  // religioso col nome di battesimo tra parentesi, «Cognome, Nome»: è la forma che la Guida prescrive (Marco d’Aviano (Cristofori, Carlo Domenico))
  if (/^\(\s*\p{Lu}[^,()]*,\s*\p{Lu}[^,()]*\)$/u.test(parentesi)) return { voce: corrente, esiti };

  const idx: number[] = [];
  toks.forEach((t, k) => {
    if (particellaDelToken(t)) idx.push(k);
  });
  if (idx.length === 0) {
    dubbia('persona.forma', 'Forma senza cognome: nessuna proposta.');
    return { voce: corrente, esiti };
  }
  if (toks.some((t) => t === 'o' || t === 'e')) {
    dubbia('persona.nome-luogo', 'Voce con « o » / « e »: forme alternative, nessuna proposta.');
    return { voce: corrente, esiti };
  }
  const k = idx[0] ?? 0;
  // un titolo prima della particella («Padre Giovanni da Verona», «Antonio Conte da Bologna»): nessuna proposta
  const titolo = toks.slice(0, k).find((t) => TITOLI.has(t.toLowerCase()));
  if (titolo !== undefined) {
    dubbia('persona.nome-luogo', `Titolo nella voce («${titolo}»): nessuna proposta.`);
    return { voce: corrente, esiti };
  }
  // un titolo dopo la particella («Lucia di Giovanni Maestro Lorenzo») non blocca ma toglie la certezza;
  // «Santo/Santa» lì fanno parte del luogo («Monte Santa Maria», «Borgo Santo Sepolcro») e non contano
  const titoloNelLuogo = toks.slice(k + 1).some((t) => TITOLI.has(t.toLowerCase()) && !/^sant[oa]$/i.test(t));
  const pt = particellaDelToken(toks[k] ?? '');
  if (idx.length > 1 || k === 0 || !pt || (k === toks.length - 1 && !pt.resto)) {
    dubbia('persona.nome-luogo', 'Particella in posizione non interpretabile: nessuna proposta.');
    return { voce: corrente, esiti };
  }
  const { particella, resto } = pt;
  const nome = toks.slice(0, k);
  const luogo = [resto, ...toks.slice(k + 1)].filter(Boolean);
  const proposta = `${luogo.join(' ')}, ${nome.join(' ')} ${particella}${coda}`;
  const stretta =
    opzioni.nomeLuogo !== 'proposta' &&
    !parentesi &&
    !PARTICELLE_NON_SICURE.has(particella) &&
    !/['’]$/.test(particella) &&
    !(opzioni.luoghiReligiosi ?? LUOGHI_RELIGIOSI).has(luogo.join(' ')) &&
    !titoloNelLuogo &&
    (!SANTO_INIZIALE.test(luogo.join(' ')) || (luoghi !== undefined && luogoNoto(luogo.join(' '), luoghi))) &&
    nome.length >= 1 && nome.length <= 3 &&
    luogo.length >= 1 && luogo.length <= 3 &&
    [...nome, ...luogo].every((t) => MAIUSCOLA.test(t) && !NUMERALE.test(t));
  if (stretta) ha(proposta, 'persona.nome-luogo', 'sicura', 'Nome + particella + luogo riscritto «Luogo, Nome particella».');
  // terzo livello «solo proposta»: il portale ha già molte persone «Nome da Luogo»; riscriverle da sole creerebbe entità nuove
  else ha(proposta, 'persona.nome-luogo', 'dubbia', 'Nome + particella + luogo: la forma «Luogo, Nome particella» è solo una proposta, da decidere.');
  return { voce: stretta ? proposta : corrente, esiti };
}

/**
 * Controlla il campo delle persone (voci separate da `|`, mai divise dentro le parentesi).
 * Un esito per voce: `prima`/`dopo` si riferiscono alla singola voce.
 * `valore` contiene solo le correzioni `sicura`.
 */
export function controllaPersone(valore: string, campo: Campo = 'persone', luoghi?: Record<string, string>, opzioni?: OpzioniPersone): RisultatoControllo {
  const esiti: Esito[] = [];
  const voci = dividiFuoriParentesi(valore).filter((v) => v !== '');
  const out: string[] = [];
  let cambiato = false;
  for (const v of voci) {
    const r = controllaVoce(v, campo, luoghi, opzioni);
    esiti.push(...r.esiti);
    if (r.voce !== v) cambiato = true;
    out.push(r.voce);
  }
  return { valore: cambiato ? out.join('|') : valore, esiti };
}

/** Chiave per riconoscere la stessa persona scritta in modi diversi. */
export function chiaveCanonica(voce: string): string {
  const s = voce
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/(^|[^\p{L}\p{N}])(d|de)['’]/gu, '$1');
  const parole = s.split(/[^\p{L}\p{N}]+/u).filter((w) => w !== '' && !['di', 'de', 'del', 'della', 'da', 'von', 'van'].includes(w));
  return parole.sort().join(' ');
}

/** Gruppi di forme diverse con la stessa chiave canonica (solo quelli con più di una forma). */
export function trovaVariantiPersona(voci: string[]): Gruppo[] {
  const mappa = new Map<string, string[]>();
  for (const raw of voci) {
    const forma = raw.trim();
    const chiave = chiaveCanonica(forma);
    if (!forma || !chiave) continue;
    const forme = mappa.get(chiave) ?? [];
    if (!forme.includes(forma)) forme.push(forma);
    mappa.set(chiave, forme);
  }
  return [...mappa].filter(([, f]) => f.length > 1).map(([chiave, forme]) => ({ chiave, forme }));
}
