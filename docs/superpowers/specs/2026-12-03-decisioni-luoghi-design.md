# Foglio «Decisioni», anagrafe dei luoghi ed export «Località» — design

Data: 3 dicembre 2026. Stato: scritto su indicazione di Stefano («scrivi il design e vai avanti»); da rileggere. Sostituisce, dove contraddice, la sezione «Output» di `docs/rapporto-progetto.md` §8.

## Intento
Il file corretto è il prodotto. Il tool deve ridurre le decisioni umane, non elencarle: oggi «Report» e «Da decidere» elencano decine di righe e lasciano la correzione a mano. Dietro le 1.152 voci «probabili» ci sono 220 casi distinti, dietro le 8.790 «dubbie» 1.060.

## Decisioni di Stefano (sue)
1. Le «probabili» si applicano di default, restano visibili con il valore di prima e sono ribaltabili con una riga.
2. Un foglio «Decisioni» con una riga per caso distinto (campo, forma, proposta già scritta, numero di celle toccate). La scelta vale per tutte le celle uguali **del foglio** (revisione del 4/12: prima «in tutti i file»; vedi «Unità di lavoro»).
3. Il tool rilegge il foglio compilato e ricorda le decisioni.
4. I luoghi non in lista diventano una lista a parte, ordinata per frequenza, non errori nelle schede.
5. Le voci dubbie senza proposta né decisione possibile non compaiono in Excel: una riga di riepilogo.
6. Vocabolari: Guida + Trama Lite + foglio di Napoli. Arianna **solo** in lettura come controllo (forma accettata dall'import, avviso sui duplicati), mai come fonte di regole (il flusso è Tab → Arianna). Corpus e tribunali locali ordinano i candidati per frequenza, non ammettono voci.
7. **Forma dei luoghi**: decide un vocabolario controllato (anagrafe) ricavato da Wikidata o da altri database di toponomastica, non il curatore. Questo supera, per i soli luoghi, la regola «il vocabolario cresce solo con decisioni umane».
7b. **Ogni curatore lavora sul proprio foglio**; la confluenza e la verifica tecnica avvengono in Arianna (indicazione di Stefano del 3/12). Il tool non fonde decisioni di più persone e non gestisce conflitti tra curatori.
8. **Export «Località»** automatico a fine normalizzazione: tutte le località della colonna dei luoghi, con due colonne di geotag (latitudine, longitudine).
9. Luogo assente dall'anagrafe o non riconosciuto: **«da aggiungere» di default**; gli stati ammessi sono «da aggiungere», «verificato» e «cancella». Mai cancellazione automatica del valore in cella.

## Unità di lavoro: archivio, busta, fascicolo (4 dicembre)
Indicazione di Stefano: la scelta è su **fascicolo e busta**, non sulla cella né sul valore distinto.
- **Archivio** = un foglio, autonomo: non si somma né si mescola con altri.
- **Busta** = contenitore indicato nella segnatura. **Fascicolo** = una riga (il «caso»). **Cella** = un campo di un fascicolo, che appartiene a un solo fascicolo.
- La busta si ricava dalla segnatura (`src/core/segnatura.ts`): prima parte che indica un contenitore («b.», «Busta», «cart.», «mazzo», «filza», «scatola»; «m.», «mz.», «fz.», «aa.» solo se segue altro: Torino «m.1, inv., f.1» = busta «m.1»). Senza busta riconoscibile (manoscritti, collocazioni, Teresiana) la busta è vuota e ogni riga resta un fascicolo.
- Ogni modifica porta segnatura, busta e fascicolo (`EsitoRiga`).
- **Ambito delle scelte** (confermato da Stefano il 4/12): una scelta sul valore vale per il foglio in cui è stata presa; estendibile a tutti i fogli lasciando vuota la colonna «foglio». Una scelta su un solo fascicolo (colonne «foglio» e «riga») vale solo se la cella contiene ancora la forma originale indicata. Precedenza: fascicolo, foglio, file, progetto (`decisioni.yaml`).
- **Segnature duplicate** (punto aperto): avviso per lo schedatore e foglio «Da segnalare all'invio»; lo strumento non cambia mai la segnatura.

## Interpretazioni mie (da correggere)
- «Geotag di Google» = latitudine e longitudine. Se intendeva un link Maps o un place_id, cambia solo il contenuto delle due colonne.
- Le decisioni viaggiano nel file Excel compilato, che torna come input alla corsa successiva. L'app gira nel browser e non ha dove salvare altro.
- La forma vincente di un luogo segue la Guida: denominazione attuale, vecchio toponimo tra parentesi, **lingua del paese di riferimento** (Svizzera e Belgio: una delle forme disponibili, scelta una volta). Quindi «Liegi (Leodien)» → «Liège», non «Liege».

## Goal, non-goal, anti-goal
- Goal: meno decisioni umane; file corretto subito utilizzabile; decisioni ricordate e rilette; export luoghi con coordinate senza lavoro a mano.
- Non-goal: schedatura rapida (§8 passo 3); modello Excel con menu a tendina (passo successivo); confronto con i dati del portale.
- Anti-goal: una lista di righe da correggere a mano, anche se «tecnicamente» funziona; qualunque cancellazione silenziosa di dati; qualunque chiamata di rete a runtime; contenuto del corpus fuori dal Mac.

## Vincoli
App nel browser con Web Worker, nessuna rete a runtime, regole YAML incorporate con `?raw`. Corpus privato e in sola lettura; `reports/` mai committato. Push e merge a mano di Stefano.

## Approcci considerati (scelta mia, Stefano ha dato il come)
**Decisioni.** (a) Nuovo foglio «Decisioni» che riscrive `decisioni.yaml` alla rilettura: scelto, perché il motore applica già la mappa `campo → {originale → scelto}` (`src/core/motore.ts`, `risolvi`) e non servono regole nuove. (b) Un secondo file di decisioni accanto all'output: scartato, due file da tenere allineati. (c) Memoria nel browser (localStorage): scartata, non sopravvive al cambio di Mac né si condivide tra curatori.

**Anagrafe dei luoghi.** (a) Snapshot statico generato offline da Wikidata, entra nel pacchetto come un YAML/JSON: scelto, rispetta «nessuna rete a runtime». (b) Interrogare Wikidata o Google durante l'analisi: scartato, rete obbligatoria e nomi in uscita. (c) Solo `luoghi.yaml` di Napoli: scartato, già insufficiente (784 luoghi sconosciuti).

**Coordinate.** (a) Dall'anagrafe (Wikidata P625), automatiche e offline: scelto. (b) Google Geocoding dall'app: scartato, vedi sotto. (c) Google come fallback per i soli luoghi assenti dall'anagrafe, con script separato e chiave di Stefano: **aperto, vedi sotto**.

## Problema aperto: API Google e coordinate
Da riprendere con Stefano **prima di chiudere il lavoro** e cercare un'alternativa. Il problema: Google Geocoding richiede una chiave a nome di Stefano, manda i nomi dei luoghi fuori dal Mac, impone la rete, e i termini d'uso limitano la conservazione delle coordinate oltre 30 giorni mentre qui le coordinate finiscono nei dati d'archivio. Alternative da valutare: Wikidata P625 con geocodifica a cascata su GeoNames/OpenStreetMap Nominatim (licenza ODbL, conservabili), per i soli luoghi che mancano; oppure inserimento manuale guidato dalla Guida (coordinate vicine alla capitale per regioni e Stati, ma non coincidenti).

## Parti del design
1. **Lettura/scrittura** (`src/io/xlsx.ts`, `scriviRisultato`): fogli «Dati», «Decisioni», «Località», riepilogo delle dubbie senza proposta; «Report» e «Da decidere» attuali sostituiti. Colonne di «Decisioni»: id caso, campo, forma originale, proposta, scelta del curatore, celle toccate, stato.
2. **Rilettura**: nuova lettura del foglio compilato che produce la mappa decisioni; un foglio, un curatore: nessuna fusione. Nei campi luogo, se la scelta differisce dalla forma dell'anagrafe, vince l'anagrafe e la sostituzione è elencata nel «Riepilogo».
3. **Anagrafe**: script offline (non nel pacchetto dell'app) che genera il file dei luoghi con forma accettata, varianti, provincia, paese, lat/lon, fonte e data.
4. **Località**: un luogo per riga, senza doppioni; colonne luogo, schede, latitudine, longitudine, stato; stesso contenuto anche in CSV.
5. **Test prima del codice**: rilettura delle decisioni, scelte sostituite dall'anagrafe, stati dei luoghi, export senza doppioni, nessuna cancellazione automatica.

## Lasciato al realizzatore
Nomi esatti delle colonne, formato interno dell'anagrafe, ordine dei fogli, messaggi in italiano al posto degli id di regola (`testo.punto`, `persona.nome-luogo`).
