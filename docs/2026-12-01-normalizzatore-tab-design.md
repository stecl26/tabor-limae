# Normalizzatore e schedatore dei Moduli Tab — Digital Inquisition

Data: 2026-12-01. Stato: **bozza da approvare** (nessun codice scritto).

## 1. Intento

Il corpus dell'Archivio digitale dell'Inquisizione (portale https://inquisition.arianna4.cloud, piattaforma Arianna4) nasce da fogli Excel «Modulo Tab» compilati a mano da persone diverse, archivio per archivio. Le regole di compilazione esistono (Guida alla compilazione, campi A–AB) ma sono applicate in modo disuguale. Serve uno strumento che:

1. **verifichi e uniformi** i Tab già compilati, correggendo da solo ciò che è corregibile con certezza e documentando ogni intervento;
2. **serva a due utenti**: chi cura il corpus prima della pubblicazione (verifica complessiva) e gli schedatori (file con meno refusi e meno regole violate, già in fase di compilazione);
3. in seguito, **permetta di schedare da zero in modo rapido**, con le stesse regole.

Perché: i dati pubblicati devono essere il più possibile normalizzati (ricerca per persone, luoghi, istituzioni, materie), pur nella difformità inevitabile dei carteggi dei secoli XVI-XVII.

## 2. Obiettivi, non obiettivi, anti-obiettivi

**Obiettivi**
- Portare qualunque Tab (di qualunque «generazione» del modello) al modello attuale a 28 colonne.
- Correggere in automatico le sole deviazioni sicure; proporre le probabili; segnalare le dubbie.
- Produrre un report di ogni correzione, dentro lo stesso file xlsx.
- Regole leggibili e modificabili da Stefano senza toccare il codice.
- Funzionare sul computer di chi lo usa, senza installazioni e senza inviare i file a un server.

**Non obiettivi (per ora)**
- Pubblicare o caricare dati su Arianna4 / Arianna4Work.
- Riconciliare automaticamente persone e luoghi con authority esterne (Wikidata, VIAF, DBI) in modo cieco.
- Sostituire Excel come ambiente di lavoro dei curatori.
- Correggere il contenuto storico (regesti, attribuzioni).

**Anti-obiettivi (sarebbe un fallimento anche se «funziona»)**
- Una correzione silenziosa e non reversibile.
- Appiattire differenze legittime tra archivi (es. «Giunta di giurisdizione (Genova)» come soggetto produttore).
- Perdere colonne, fogli o formattazioni dei file originali.
- Falsi positivi: correggere ciò che era giusto.

## 3. Cosa è emerso dal corpus (fatti verificati)

- **Tre generazioni di modello.** Vecchio Modena `Tab ASMo.xlsx` (41 colonne: Autore, Destinatario, Legatura, Trascrizione…), Torino e Bologna (Persone citate + Personaggi indicizzati, Soggetto conservatore, Altro soggetto, colonne immagini diverse) e il modello nuovo (28 colonne, `nuovo modello Modulo Tab.xlsx`). Alcuni file hanno colonne vuote senza intestazione, altri hanno intestazioni con spazi finali.
- **Deviazioni dalla guida già visibili:**
  - Lingua: «Italiano|Latino» (Torino), «italiano|latino» (Bologna), «italiano; latino» (Modena, Trinity). La guida prescrive `;` seguito da spazio e minuscole.
  - Tipologia documentaria: «Unità archivistiche» (Bologna), «Editti» (Genova), «Atti; Lettere» con `;` invece di `|`. La guida elenca Atti, Lettere, Decreti.
  - Luogo di conservazione: «Torino» in un file, «Archivio di Stato di Modena» in un altro (la guida dice: nome della città).
  - Date miste: `1625-01-09`, `1668`, `sec. XVII`.
  - Persone: forme senza titolo/date, forme con virgole in eccesso («Lopez, Francesco, frate»), spazi prima della virgola («Narro , Giovanni»).
  - Luoghi: Trinity ha decine di toponimi storici latini/antichi in un solo campo.
  - Soggettario: 60 combinazioni distinte a Modena; la guida stessa è incompleta («Miracoli» e «Scienze» senza descrizione; «Bigamia» a Torino e «Editti» a Genova fuori elenco).
- **Collaudo con dati reali.** Le tre versioni «ASMo Normalizzato» sono già normalizzate e differiscono solo per 28 celle (soggettario e regesto, correzioni di contenuto): **non** sono una coppia prima/dopo utile. La coppia utile è **`Tab ASMo.xlsx` (grezzo, 41 colonne, 5314 righe) contro `ASMo Normalizzato.xlsx` (5259 righe)**: le righe e le colonne vanno prima allineate.
- **Sito.** È un'applicazione a pagina singola (Angular, «arianna4view»). Il suo albero e i suoi dati non sono leggibili con una semplice richiesta: la lettura dei dati pubblicati (per confrontarli con i file) richiede di intercettare le chiamate di rete con un browser. Resta da fare e **non blocca** la prima consegna.

## 4. Approcci considerati

| Approccio | Pro | Contro |
|---|---|---|
| **A. Correttore a file** (carichi xlsx, scarichi xlsx + report) | Valore subito, semplice, adatto a tutti | Non aiuta a schedare da zero; regole nascoste se non pensate bene |
| **B. App di schedatura con griglia** | Previene gli errori | Molto più lavoro; rischia di sostituire un Excel che i curatori usano volentieri |
| **C. Nucleo di regole con due interfacce** (A poi B) | Regole in un solo posto; si parte da A; B riusa tutto | Richiede disciplina nel tenere separati nucleo e interfacce |

**Scelta (Stefano):** C, partendo da A. Aggiunta mia, da confermare: un **modello Excel con validazioni** (menu a tendina da vocabolari) come passo intermedio a basso costo, per verificare se i curatori hanno davvero bisogno di un'interfaccia.

## 5. Design

### 5.1 Il nucleo di regole
- Regole **dichiarative** in file YAML per campo (formato, vocabolario chiuso, separatore, maiuscola/minuscola, punto finale), con un identificativo e una descrizione in italiano. Esempio di forma: `lingua: {separatore: "; ", caso: minuscolo, vocabolario: [...]}`.
- **Livelli di certezza:** `sicura` (applicata), `probabile` (proposta, valore suggerito), `dubbia` (solo segnalata).
- **Eccezioni per archivio** in un file a parte (es. Genova / soggetto produttore), così non sono errori ma note.
- **Vocabolari** come file separati: soggettario, tipologie documentarie, supporti, lingue, luoghi di conservazione, soggetti («Inquisizione di…», «Diocesi di…»).
- **Memoria delle decisioni:** quando una persona risolve un caso ambiguo (es. «Montespesulano» → «Montpellier»), la scelta si salva e la volta dopo diventa `sicura` per quella forma. È un file visibile e modificabile.
- Il motore è **deterministico e idempotente**: lo stesso file dà sempre lo stesso risultato; rieseguirlo su un file già corretto non cambia nulla.

### 5.2 Adattatore di schema
Riconosce la generazione del modello dalle intestazioni (anche con spazi finali, maiuscole diverse, colonne senza nome), mappa verso le 28 colonne attuali, **avvisa** delle colonne che non hanno corrispondenza e **non le scarta**: le mantiene in un foglio di appoggio.

### 5.3 Correttore a file (prima consegna)
- Pagina web statica, TypeScript, esecuzione interamente nel browser.
- Flusso: carica xlsx → anteprima di ciò che verrà fatto (conteggi per regola) → scarica.
- Uscita: **nuovo xlsx** (l'originale non si tocca) con il foglio dati corretto, un foglio **«Report»** (riga, campo, prima, dopo, regola, livello), celle modificate evidenziate con commento, un foglio **«Da decidere»** con le proposte probabili e le segnalazioni dubbie.
- Modalità «solo verifica» (nessuna modifica, solo report) per la verifica pre-pubblicazione.

### 5.4 Fasi
1. Nucleo + adattatore + correttore a file.
2. Collaudo contro la coppia `Tab ASMo.xlsx` / `ASMo Normalizzato.xlsx`: correzioni trovate che coincidono, mancate, e **falsi positivi** (le più pericolose).
3. Modello Excel con validazioni.
4. Schedatura rapida (griglia con controllo in tempo reale e riuso di nomi/luoghi già inseriti), sulle stesse regole.
5. Confronto con i dati pubblicati sul sito.

## 6. Vincoli
- La compatibilità con i sistemi dei curatori si garantisce con test automatici nel browser.
- I dati non lasciano il computer.
- Nessuna dipendenza da servizi esterni nella prima consegna.
- Licenza dei dati pubblicati: CC-BY-4.0; lo strumento non cambia questo.

## 7. Cosa decido io (da controllare) e cosa lascio al realizzatore

**Mie scelte:** browser + TypeScript; regole in YAML; documento in questa cartella; collaudo sulla coppia Tab ASMo / ASMo Normalizzato; livelli di certezza a tre gradini; il report dentro lo xlsx.

**Lasciato al realizzatore:** libreria per leggere/scrivere xlsx preservando formati; ordine interno delle regole; struttura dei test; forma esatta dell'anteprima; scelta tra nome della città e nome dell'istituto per il luogo di conservazione se i curatori non rispondono (la guida dice città).

**Decisioni prese da Stefano (1/12/2026):**
1. **Vocabolario controllato = la Guida alla compilazione**, alla lettera: i 21 termini del soggettario elencati nella guida (Amministrazione, Giurisdizione, Tribunali locali, Istruzioni della Congregazione, Ebraismo, Islam, Cristiani e riti orientali, Protestanti, Bestemmia e miscredenza, Eresia, Censura, Clero, Crimini sessuali, Magia, Dispute dottrinali, Liturgia, Sacramenti, Santità, Miracoli, Scienze, Inosservanza religiosa). Ciò che sta fuori elenco non è corretto d'ufficio: è segnalato (se è un refuso evidente, proposto).
2. **Tipologie documentarie: elenco largo.** Atti, Lettere, Decreti più i casi già presenti nel corpus (es. Editti). Gli altri valori sono accettati con un avviso, non respinti. Si restringe in seguito se serve.
3. **Eccezioni: da descrivere** (bozza qui sotto, da completare con i casi reali).
4. **Autorità per persone e luoghi:** aperta; proposta di partenza nel §9.

**Decisioni successive (1/12/2026):**
5. **Ordine alfabetico** delle voci per soggettario, persone e luoghi citati, attivo di default; mai per luogo di produzione.
6. **Nomi con toponimo** («Beatrice da Vicenza» → «Vicenza, Beatrice da»): applicata come regola, come nel Modena normalizzato; con parentesi (religiosi) solo proposta.
7. **Rapporto finale** per il progetto (cosa è stato fatto, scelte, valore e peso, cosa resta ai curatori): Task 13 del piano.

## 9. Eccezioni e anomalie trovate nel corpus (bozza iniziale)

**Eccezioni legittime (si segnalano come note, non come errori):**
- Soggetto produttore non inquisitoriale: «Giunta di giurisdizione (Genova)», «Senato di Nizza» (Torino). Vale la regola della guida: l'Inquisizione di riferimento va nei *soggetti citati*.
- «Sant'Uffizio» al posto di «Inquisizione di Roma» (guida: solo per Roma). Torino ha anche «Inquisizione di Roma» in 3 righe: da segnalare.
- Soggetti produttori composti, es. «Inquisizione della Lombardia superiore e Marchesato di Genova».
- Documenti conservati in biblioteche di altra città (Trinity College → «Dublino»).

**Errori veri, già trovati con una sola scansione (esempi per i test):**
- Soggettario: «Amminisrazione», «Giurisdizionie», «Crimini Sessuali» (Bologna, Trinity), «Bestemmia  e miscredenza» con doppio spazio, «Bestemmie e miscredenza», «Giurisdizione!Eresia» (Torino), «Eresia*» (749 righe nel grezzo Modena).
- Soggettario fuori elenco (da decidere, non da correggere): «Bigamia» (18, Torino; la guida lo colloca sotto Crimini sessuali), «Apostasia» (la guida lo colloca sotto Eresia), «Ebrei» (→ Ebraismo), «Questua illecita», «Ossessione diabolica».
- Tipologia «Unità archivistiche» (Bologna AGAB e grezzo Modena): non è nella guida; il Modena normalizzato l'ha ricondotta ad «Atti».
- Luogo di conservazione «Archivio di Stato di Modena» invece del nome della città (guida): proposta «Modena».

## 10. Persone e luoghi: proposta (decisione 4)
- **Luoghi:** la lista dei luoghi di Trama Lite (e il foglio «Luoghi con coordinate – ASDNa») come elenco di partenza: forma citata → forma normalizzata + coordinate. Nessuna autorità esterna nella prima consegna.
- **Persone:** nessuna autorità esterna. Lo strumento controlla la *forma* («Cognome, Nome», spazi, parentesi, titoli) e la *coerenza interna* (stessa persona scritta in modi diversi nel corpus), e propone le fusioni senza applicarle.

## 8. Domande aperte
- Il percorso dei dati passa per Arianna4Work? Se sì, il formato di uscita deve coincidere con quello che Arianna4Work accetta.
- La guida cita regole (es. «sciogliere S.») che hanno eccezioni; l'elenco delle eccezioni va costruito sui casi reali, non a priori.
