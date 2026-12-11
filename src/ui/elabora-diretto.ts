// Elaborazione nello stesso thread, con regole e dati incorporati: serve ai test.
// In produzione il lavoro passa dal Web Worker (`lavoratore.ts`), che non importa le regole: le riceve dalla pagina.
import { conAnagrafeScelte } from '../core/decisioni';
import { ANAGRAFE_INCORPORATA } from './anagrafe-incorporata';
import { elaboraNucleo } from './elabora-nucleo';
import { leggiFile } from './leggi-file';
import { conDecisioni } from './regole-incorporate';
import { RIFERIMENTO_INCORPORATO, type RiferimentoDisponibile } from './riferimento-incorporato';
import { EXTRA_VUOTO, type AllineaScelte, type Elaboratore, type EsitoElaborazione, type ExtraElaborazione, type Modalita, type Progresso, type SorgentiRegole } from './tipi-ui';

export { nomeSuggerito } from './elabora-nucleo';

export function elaboraDati(
  dati: ArrayBuffer,
  nomeFile: string,
  modalita: Modalita,
  sorgenti: SorgentiRegole = conDecisioni(null),
  progresso?: Progresso,
  extra: ExtraElaborazione = EXTRA_VUOTO,
  riferimento: RiferimentoDisponibile = RIFERIMENTO_INCORPORATO,
): Promise<EsitoElaborazione> {
  return elaboraNucleo(dati, nomeFile, modalita, sorgenti, progresso, extra, riferimento, ANAGRAFE_INCORPORATA);
}

/** Elaboratore che chiama il nucleo nello stesso thread (test). */
export const elaboratoreDiretto: Elaboratore = async (file, modalita, progresso, sorgenti, extra) =>
  elaboraDati(await leggiFile(file), file.name, modalita, sorgenti, progresso, extra);

/** Allinea le scelte lette da una bozza all'anagrafe, nello stesso thread (test). */
export const allineaDiretto: AllineaScelte = async (scelte) => conAnagrafeScelte(scelte, ANAGRAFE_INCORPORATA);
