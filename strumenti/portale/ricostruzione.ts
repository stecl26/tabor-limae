// Dal nodo del portale alla riga del Tab (le 28 colonne). Solo funzioni pure.
import { CAMPI, type Campo, type Riga } from '../../src/core/tipi';
import { htmlInTesto } from './html';
import type { NodoPortale } from './tipi';

export const CLASSE_UA = 'a4.oc.ua.UA';

interface RigaRicostruita {
  riga: Riga;
  perdite: string[];
}

const ordine = (a: string, b: string) => a.localeCompare(b, 'it');
const cella = (voci: string[]): string => [...new Set(voci)].sort(ordine).join('|');
const prima = (n: NodoPortale, gruppo: string): Record<string, string> => n.gruppi[gruppo]?.[0] ?? {};

/**
 * Segnatura = percorso dall'archivio in giù + `numerazione_index`, senza ripetere la busta quando l'indice
 * la contiene già («b. AA 168» nel percorso, «b. AA 168, fasc. 28» nell'indice). Il testo esatto non decide
 * l'abbinamento con i file: lo decide la chiave busta+fascicolo (vedi controprova).
 */
function segnatura(n: NodoPortale): string {
  const indice = n.campi['numerazione_index'] ?? n.label;
  const parti = n.percorso.slice(2);
  const ultima = parti[parti.length - 1];
  const nudo = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ultima !== undefined && nudo(indice).startsWith(nudo(ultima))) parti.pop();
  return [...parti, indice].join(', ');
}

type Colonna = Extract<Campo, 'persone' | 'luogoConservazione' | 'luogoProduzione' | 'luoghiCitati' | 'soggettoProduttore' | 'soggettiCitati' | 'soggettario' | 'eventi'>;

export function ricostruisciRiga(n: NodoPortale): RigaRicostruita {
  const riga = Object.fromEntries(CAMPI.map((c) => [c, ''])) as Riga;
  const perdite: string[] = [];
  const c = n.campi;
  riga.segnatura = segnatura(n);
  riga.titolo = c['intitolazione'] ?? '';
  riga.estremoRemoto = c['estremo_remoto'] ?? '';
  riga.estremoRecente = c['estremo_recente'] ?? '';
  riga.tipologiaSupporto = c['definizione_tipologia'] ?? '';
  riga.supportoMateriale = c['supporto'] ?? '';
  riga.altezza = c['altezza'] ?? '';
  riga.larghezza = c['larghezza'] ?? '';
  riga.tipologiaDocumentaria = c['descrizione_interna_tipologia'] ?? '';
  riga.regesto = htmlInTesto(c['descrizione_interna'] ?? '');
  riga.noteLibere = htmlInTesto(c['note_note'] ?? '');
  riga.lingua = (n.gruppi['documentazioneTestuale'] ?? []).map((g) => g['lingua'] ?? '').filter(Boolean).join('|');
  const num = prima(n, 'numerazione');
  riga.tipoNumerazione = num['tipoNumerazione'] ?? '';
  riga.numerazione = htmlInTesto(num['numerazione'] ?? '');
  riga.epocaNumerazione = num['epoca'] ?? '';
  if ((n.gruppi['numerazione']?.length ?? 0) > 1) perdite.push('gruppo-ripetuto-numerazione');
  const cons = prima(n, 'consistenza');
  riga.consistenzaQuantita = cons['quantita'] ?? '';
  riga.consistenzaUnita = cons['unitaMisura'] ?? '';
  if ((n.gruppi['consistenza']?.length ?? 0) > 1) perdite.push('gruppo-ripetuto-consistenza');
  riga.altraSegnatura = (n.gruppi['altraSegnatura'] ?? []).map((g) => g['numerazione'] ?? '').filter(Boolean).join('|');

  const colonne: Record<Colonna, string[]> = {
    persone: [], luogoConservazione: [], luogoProduzione: [], luoghiCitati: [], soggettoProduttore: [], soggettiCitati: [], soggettario: [], eventi: [],
  };
  for (const e of n.entita) {
    for (const ruolo of e.relazione.split(',').map((r) => r.trim())) {
      const dest = (col: Colonna) => colonne[col].push(e.label);
      if (e.tipo === 'persona') {
        dest('persone');
        if (['autore', 'destinatario', 'soggetto produttore'].includes(ruolo)) perdite.push(`persona-ruolo-${ruolo.replace(/ /g, '-')}`);
      } else if (e.tipo === 'luogo' && ruolo === 'luogo di conservazione') dest('luogoConservazione');
      else if (e.tipo === 'luogo' && (ruolo === 'luogo di produzione' || ruolo === 'data topica')) dest('luogoProduzione');
      else if (e.tipo === 'luogo' && ruolo === 'citato') dest('luoghiCitati');
      else if (e.tipo === 'organizzazione' && ruolo === 'soggetto produttore') dest('soggettoProduttore');
      else if (e.tipo === 'organizzazione' && (ruolo === 'citato' || ruolo === 'autore')) dest('soggettiCitati');
      else if (e.tipo === 'organizzazione' && ruolo === 'soggetto conservatore') perdite.push('organizzazione-soggetto-conservatore');
      else if (e.tipo === 'cosa notevole' && (ruolo === 'soggettario' || ruolo === 'cosanotevole')) dest('soggettario');
      else if (e.tipo === 'evento') dest('eventi');
      else perdite.push(`ruolo-sconosciuto:${e.tipo}:${ruolo}`);
    }
  }
  for (const col of Object.keys(colonne) as Colonna[]) riga[col] = cella(colonne[col]);
  if (Object.values(colonne).some((v) => new Set(v).size >= 2)) perdite.push('ordine-nelle-celle');
  return { riga, perdite };
}

export function ricostruisciArchivio(
  nodi: NodoPortale[],
  archivio: string,
): { righe: Riga[]; ids: string[]; perdite: Record<string, number> } {
  const righe: Riga[] = [];
  const ids: string[] = [];
  const perdite: Record<string, number> = {};
  for (const n of nodi) {
    if (n.classificazione !== CLASSE_UA || n.percorso[2] !== archivio) continue;
    const r = ricostruisciRiga(n);
    righe.push(r.riga);
    ids.push(n.id);
    for (const p of r.perdite) perdite[p] = (perdite[p] ?? 0) + 1;
  }
  return { righe, ids, perdite };
}
