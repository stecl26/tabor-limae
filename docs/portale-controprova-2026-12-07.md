# Controprova portale ↔ file (7/12/2026)

Fotografia del portale del 7/12/2026: 10.581 schede, 11.365 nodi, 784 nodi d'albero, 81 archivi, nessun errore. Ricostruito un Tab per archivio (28 colonne, immagini escluse) e confrontato cella per cella con i file di Modena (due), Torino, Napoli e Bologna AGABo. Dettaglio per colonna, con esempi: `reports/controprova-portale.md` e `.json` (rigenerabili con `npm run fotografia`, `npm run ricostruisci`, `npm run controprova`).

## Abbinamento delle righe

Chiave = numero di busta + fascicolo (con il prefisso «inv.»/«non inv.» dove c'è). Abbinate: Napoli 367/367, Torino 186/186, Bologna 110/110 (3 schede solo nel portale), Modena 5.212/5.254 e 5.217/5.259 (circa 20–40 righe per parte senza corrispondente, in gran parte segnature ripetute; 8 schede fuse come «fasc. 12;13»). Una prima versione della chiave confondeva «b. 232-bis» con «b. 232» e lasciava fuori 176 righe in più: corretta dopo la revisione. La segnatura per intero non coincide mai (il portale ricostruisce il prefisso dell'archivio in altra forma): l'abbinamento si fa sulla chiave, non sul testo.

## Cosa sappiamo prevedere

Dove le celle coincidono, l'import è fedele: **estremi, supporto, consistenza, numerazione, altezza e larghezza, luoghi di produzione** (≥ 99,9 % uguali), **luoghi citati** e **persone** quando le liste sono uguali a meno dell'ordine (il portale ordina in ordine alfabetico), **soggettario** dopo gli spazi. **Spazi ai bordi: evidenza mista.** A Modena 184 luoghi citati differiscono dal file solo per gli spazi, e in gran parte (es. «Gorzano (Maranello) » → «Gorzano (Maranello)») il portale NON ha lo spazio che il file aveva; a Torino invece «latino » lo conserva. Non si può quindi dire che l'import conservi sempre gli spazi: dipende dalla versione del file importata. La prova di Camposanto, Samoggia e Pavia resta valida per quei casi.

## Cosa NON sappiamo prevedere

| Colonna | Osservazione | Lettura prudente |
|---|---|---|
| Soggetto produttore | Modena Normalizzato: 5.217/5.217 uguale; Tab ASMo grezzo: cella vuota nel file, valorizzata nel portale. Bologna: «Inquisizione di Bologna» → «Tribunale dell'Inquisizione di Bologna» (110/110); Torino: «Inquisizione di Torino» → «Stati sabaudi (poi Regno di Sardegna)» (183/186); Napoli: 352/367 uguali, cambia solo «Inquisizione di Roma» → «Sant'Uffizio» | Il portale è stato arricchito o corretto da Hyperborea, oppure è un file diverso. Prevedibile solo quando il file è già la versione importata (Modena Normalizzato, Napoli) |
| Luogo di conservazione | Modena Tab ASMo: vuoto da entrambe le parti (uguale). Bologna: il file ha «Bologna» (109 differenti); Modena Normalizzato: «Archivio di Stato di Modena» nel file, vuoto nel portale. Il portale non lo collega come luogo, ma imposta un **soggetto conservatore** («Archivio generale arcivescovile di Bologna», 110/110) | La colonna del file non produce la relazione attesa: da chiedere a Hyperborea |
| Persone | Napoli: «Tunisi da, Caterina» → «Tunisi, Caterina da»; Modena: «Octono, Francesco de» → «de Octono, Francesco»; Torino: aggiunta di qualificazioni «(duca di Savoia)» | Forma dei nomi riscritta nel portale (o file successivo): la regola «cognome, nome» non si può dare per certa |
| Titolo | Modena: «Stadera, Bernardina» → «Processo contro Stadera, Bernardina» (circa 3.700 schede); Bologna: «Processo contro Giovanna Trombetti» → «…contro Trombetti, Giovanna» | Il portale corrisponde a una versione più recente del file |
| Tipologia documentaria | Modena: «Unità archivistiche» → «Atti» (5.040/5.040) | Il file importato non è questo |
| Lingua | «Italiano\|Francese» → «italiano; francese» (Torino) e «italiano; latino» → vuoto (Modena Normalizzato) | Separatore e maiuscole non sono ricostruibili; per Modena Normalizzato la lingua non arriva |
| Regesto | Differenze di a capo e punto finale (Torino, Bologna: «.» aggiunto); Modena: righe diverse | Spazi e a capo non contano; il punto finale è aggiunto altrove |
| Soggettario | Modena: 1.780 «altro» (es. «Eresia» invece di quattro voci) | Contenuto diverso: il portale non è questo file |

## Conclusioni

1. Nessuno dei file della cartella coincide con ciò che è nel portale, nemmeno per gli archivi «lavorati» (conferma della scoperta del 7/12: Modena importato ≠ file in cartella). La controprova misura quindi in parte **la distanza tra file e portale**, non solo il comportamento dell'import.
2. Le voci dei luoghi e del soggettario arrivano al portale con la forma del file, salvo gli spazi (evidenza mista, vedi sopra); per le persone il portale ha riscritto alcune forme. Se l'import ordini le celle **non è misurabile**: la ricostruzione le ordina sempre (nella fotografia 2.428 schede su 2.550 con almeno due persone sono già in ordine alfabetico). Le previsioni su entità nuove/esistenti sono quindi **plausibili per luoghi e soggettario, da verificare per le persone**.
3. Per **soggetto produttore e luogo di conservazione** la previsione non è attendibile in generale (lo è dove il file è già la versione importata): il portale produce relazioni (soggetto conservatore, soggetto produttore normalizzato) che non vengono dalle celle. Vanno nella bozza email a Hyperborea (punto 2: mappatura delle 28 colonne).
4. Limiti della ricostruzione: l'ordine nelle celle; «Persone citate» e «Personaggi indicizzati» non distinguibili; lingua con separatore diverso; ruoli persona (autore, destinatario) e organizzazione (soggetto conservatore) non hanno colonna; immagini escluse.
5. Prossimi passi (spec §7): anagrafe nel nucleo, riconciliazione e previsione solo per le colonne risultate attendibili (luoghi, persone, soggettario); elenco correzioni.
