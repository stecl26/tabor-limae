# Audit della Guida: aderenza, copertura, refusi (design)

Data: 2026-12-04. Ramo `correttore`. Stato: **approvato da Stefano il 2026-12-04**.

## Perché

Il Correttore deve consegnare un file che i curatori possano caricare in Tab senza rileggerlo cella per cella. Stefano ha indicato i due fallimenti peggiori:

1. un file che **sembra pulito ma è pieno di refusi**;
2. un file che **non segue la Guida** alla compilazione del modulo Tab.

Un audit della Guida contro il motore (sonda su ~330 valori, più il collaudo sul corpus: 47 file, 23.103 righe) ha mostrato che il motore controlla bene i campi con elenco chiuso e male il resto: nessun controllo tra campi, nessuna ricerca di refusi nei nomi, e in tre punti il motore contraddice la Guida.

## Obiettivi

- O1. Ogni norma della Guida ha una riga in una matrice che dice come la tratta il motore: **automatica**, **solo segnalata** o **non verificabile**. Le difformità trovate sono corrette.
- O2. Il file in uscita dice **cosa è stato verificato e cosa no** (foglio «Copertura»), così «zero rilievi» non si legge come «tutto a posto».
- O3. Varianti quasi identiche nello stesso foglio (nomi, luoghi, soggetti) vengono segnalate come possibili refusi.

## Non-obiettivi

- Dizionario italiano/latino per i campi liberi (titolo, regesto, note): rinviato; si decide dopo aver visto i dati di O3.
- Modifiche all'anagrafe dei luoghi, al foglio «Decisioni», alla UI di revisione (salvo le nuove voci).
- Tradurre in inglese i fogli xlsx/CSV (restano italiani, decisione già presa). Le **nuove frasi della pagina** vanno invece in EN.

## Anti-obiettivi (sarebbe un fallimento anche se «funziona»)

- Applicare in automatico una correzione che la Guida non prescrive o che contraddice un suo esempio.
- Aumentare le segnalazioni senza che i curatori possano deciderle a gruppi (ogni nuovo controllo produce **casi distinti**, non una riga per cella).
- Un controllo nuovo che sulle ~23.000 righe del corpus segnala più falsi che veri: va misurato, non assunto.

## Vincoli

Pagina statica, nessun server; motore in Web Worker; corpus privato in sola lettura; `reports/` mai committata; push a mano.  Tempo del collaudo sul corpus entro il limite attuale (oggi 8,8 s, limite 60 s).

## Approcci considerati

- **A. Matrice Guida → regole** (scelto). Deterministica, verificabile, risolve le difformità. Non trova i refusi.
- **B. Caccia ai refusi.** Passo 1: varianti quasi identiche nel foglio (scelto). Passo 2: dizionario per i campi liberi (rinviato: peso nella pagina, molti falsi positivi su nomi e latino d'archivio).
- **C. Foglio «Copertura»** (scelto). Costa poco e impedisce la falsa pulizia.

Scelta di Stefano: A + C + passo 1 di B.

## Parte A: difformità e lacune da correggere

Certezza tra parentesi. «Probabile» = applicata in «Correggi» e ribaltabile (comportamento già deciso).

**Difformità (il motore contraddice la Guida)**

1. **Religiosi.** `Marco d’Aviano (Cristofori, Carlo Domenico)` è l'esempio della Guida, ma oggi `persona.nome-luogo` lo inverte in `Aviano, Marco d’ (…)`. Se tra parentesi c'è un «Cognome, Nome» (nome di battesimo) la voce resta com'è.
2. **Supporto concordato** con la tipologia in genere e numero (Guida, colonna G). Oggi `cartacee` diventa `cartaceo` anche con `carte`. Nuovo controllo: dal sostantivo di `tipologiaSupporto` (tabella di lemmi: registro, filza, carta, fascicolo, volume, codice, rotolo, foglio, manoscritto, stampato, faldone, busta…) si ricava la forma attesa dei quattro aggettivi. Sostantivo sconosciuto: nessun giudizio (dichiarato in «Copertura»).
3. **Arco di date.** `1600-1650` oggi propone solo `1600`: la Guida vuole 1600 in «Estremo remoto» **e** 1650 in «Estremo recente». Propone entrambe (probabile) quando «Estremo recente» è vuoto.
4. **Date a forma non prescritta** oggi tutte «dubbie», con proposta sicura derivabile: `29 marzo 1644` → `1644-03-29`; `1644-03` → `marzo 1644`; `1644-3-9` → `1644-03-09` (probabili).

**Lacune (la Guida dice, il motore non controlla)**

5. **Soggettario**: sinonimi ricavati dalla colonna descrittiva della Guida (`Stregoneria`, `astrologia` → Magia; `Ebrei`, `giudaizzanti` → Ebraismo…) come probabili. Voci presenti sotto più materie (es. «inosservanza dei digiuni») escluse: restano dubbie.
6. **Soggetti**: produttore diverso da «Inquisizione di…»/«Sant’Uffizio» → dubbia, con il promemoria della norma (la sede inquisitoriale va tra i citati). `Curia di X` → `Diocesi di X` e `Curia arcivescovile di X` → `Arcidiocesi di X` restano probabili, ma **non per Roma** (la Curia romana non è la diocesi): lì dubbia.
7. **Luogo di conservazione**: solo il nome della città. `Roma, ACDF` e iniziale minuscola oggi passano; diventano dubbie (minuscola: proposta probabile).
8. **Numerazione**: `1 - 141` e `1–141` → `1-141` (sicura); `cc. 1-141` → `1-141` (probabile). «Tipo di numerazione» e «Unità di misura»: `carte`, `cc.` → `per carte` (probabile). `128 cc.` → quantità `128` + unità `per carte`.
9. **Dimensioni** (mm, solo numero): valori sotto 100 o con `cm` → dubbia, con proposta ×10; virgola decimale → dubbia.
10. **Regesto**: virgolette dritte `"…"` → apicali `“…”` (probabile; la Guida le prescrive per titoli e citazioni).
11. **Titolo vuoto** → dubbia (la Guida: «va sempre implementato»).
12. **Controlli tra campi** (tutti dubbi, mai applicati):
    - «Estremo remoto» posteriore a «Estremo recente», o recente senza remoto;
    - numerazione presente senza tipo di numerazione, o tipo/epoca con numerazione vuota;
    - consistenza: quantità senza unità e viceversa; consistenza insieme a numerazione presente;
    - altezza senza larghezza e viceversa;
    - soggetto produttore «Inquisizione di X» con X assente dal luogo di produzione: **si misura prima sul corpus**; entra solo se i falsi positivi sono pochi (la Guida dice «principalmente»).

**Confermati corretti (nessuna modifica):** segnatura con maiuscola e spazi sistemati (la Guida stessa lo prescrive: un mio rilievo precedente era sbagliato); ordine alfabetico di persone/luoghi citati/soggettario (decisione del 1/12); «Editti» ammessa fra le tipologie (estensione dichiarata, da restringere poi); punto finale nelle note libere.

**Conflitto Guida / lista del progetto (deciso: vince la Guida):** la Guida chiede il toponimo nella lingua del paese (`Paris`, `London`); la lista dei luoghi (Trama Lite) aveva `Parigi`, `Londra` come forme canoniche. Si inverte: `Paris`, `London` diventano canoniche e `Parigi`, `Londra` forme citate che vi rimandano (proposta probabile). Va esteso a tutti i luoghi esteri della lista (lingua del paese) con elenco da far vedere a Stefano; i casi plurilingui (Louvain/Leuven) restano a scelta.

**Da segnalare agli autori della Guida** (ambiguità del testo, non nostre): «Inosservanza religiosa» ripete la descrizione di «Bestemmia e miscredenza»; «Miracoli» e «Scienze» senza descrizione; disambiguazione dei toponimi «provincia» (Antignano (Asti)) contro «comune» (Baggiovara (Modena)); esempio «ElisabethI» senza spazio; «membranaceo» non coniugabile con tutte le tipologie. Elenco nel README, sezione nuova.

## Parte C: foglio «Copertura»

- Un registro `src/core/copertura.ts`: per ognuno dei 28 campi, norma della Guida in una riga, regole che la verificano (id), limiti dichiarati («non verificabile: titoli nobiliari»…).
- Il foglio «Copertura» riporta, per campo: norma, controlli attivi, limiti, **celle controllate** e **rilievi trovati** in quel file. Riga in testa: «Campi senza alcun controllo: n».
- Il «Riepilogo» rimanda al foglio; la pagina mostra una riga con lo stesso numero.
- Test di guardia: ogni campo ha una voce; ogni id di regola emesso dai controlli compare in almeno una voce (se aggiungi un controllo e dimentichi la voce, il test fallisce).

## Parte B1: varianti quasi identiche

- Su `persone`, `luoghiCitati`, `luogoProduzione`, `soggettoProduttore`, `soggettiCitati`: valori distinti del foglio (dopo aver separato su `|`), chiave piegata (minuscole, senza accenti, spazi e punteggiatura normalizzati).
- Coppia candidata: stessa chiave piegata, oppure distanza di edit ≤ 1 (≤ 2 se lunghezza ≥ 12), con una variante **rara** (≤ 2 occorrenze) e una **comune** (almeno 3 volte più frequente).
- Esito: `dubbia`, proposta rara → comune, un solo caso distinto per coppia, mai applicata in automatico. Rischio noto: nomi diversi per una lettera (`Maria`/`Mario`): per questo mai automatica.
- **Validazione prima di accettare**: su Modena esistono il foglio grezzo e quello corretto dai curatori. Si conta quante coppie segnalate i curatori hanno davvero unificato. Se la precisione è sotto il 50 %, la soglia si restringe (solo chiave piegata uguale).

## Cosa resta al realizzatore

Nomi dei file e degli id di regola nuovi; testi italiani delle segnalazioni (stile come quelli esistenti) e voci EN in `modelli.ts` con il test di copertura esistente; contenuto preciso della tabella dei lemmi e dei sinonimi del soggettario (ricavati dal testo della Guida, con revisione di Stefano sui casi dubbi).

## Verifica

Test per ogni regola nuova (e il caso «non scatta»); suite, `tsc`, build; collaudo sul corpus (nessuna eccezione, idempotenza, tempo); confronto prima/dopo del numero di sicure/probabili/dubbie per campo, con i casi nuovi più numerosi guardati a mano; prova in WebKit della riga di copertura nella pagina.

## Scelte mie, da controllare

- Il registro di copertura è in TypeScript, non in YAML (serve il test di guardia sugli id).
- Sinonimi del soggettario come probabili (coerente con «probabili applicate di default»).
- Curia di Roma → dubbia, non probabile.
- Controllo produttore/luogo di produzione condizionato alla misura sul corpus.
- Ordine di lavoro: difformità (1–4), poi Copertura, poi lacune (5–12), infine B1 con la validazione su Modena.
