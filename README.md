<img src="logo/icona-512.png" alt="" width="96" align="right">

# Tabor Limae

«Labor limae»: il lavoro di lima sulla Tab.

Strumento nel browser per verificare e uniformare i fogli Excel «Modulo Tab» del progetto Digital Inquisition. Legge un `.xlsx` di qualunque generazione del modello (vecchio Modena a 41 colonne, Torino/Bologna, modello nuovo a 28 colonne), lo porta alle 28 colonne attuali, corregge le deviazioni sicure, propone le probabili e segnala le dubbie, e restituisce un nuovo `.xlsx` pronto per Arianna (un solo foglio, intestazione verde, colonne adattate al contenuto) e, a parte, un rapporto con il dettaglio di ogni intervento. Il file originale non si tocca e nessun dato lascia il computer: tutto gira nella pagina, senza server.

Tre livelli di certezza:

- `sicura`: applicata (in modalità «correggi»); il file pulito non evidenzia nulla, la variante «con le correzioni evidenziate» colora le celle e aggiunge una nota «prima: …; regola: …»;
- `probabile`: in modalità «correggi» la proposta è già applicata e compare nella Revisione (e nel foglio «Decisioni» del rapporto) come caso da confermare o ribaltare; in «solo controllo» è solo elencata;
- `dubbia`: il valore non cambia; il caso compare nel foglio «Decisioni» (con una proposta se la regola ne ha una, vuoto altrimenti) perché lo decida una persona.

Le proposte probabili non toccano `data.intervallo` e `data.doppia`: applicarle perderebbe un'informazione. Il luogo di conservazione è sempre il nome della città: «Archivio di Stato di Modena» diventa «Modena».

Casella «Solo controllo, senza modificare» (modalità `verifica`): nessuna modifica, solo il rapporto di ciò che verrebbe fatto. Senza la casella si corregge (modalità `correggi`).

## Come si avvia

Serve Node.js.

```sh
npm install          # una volta sola
npm run dev          # pagina in sviluppo su http://localhost:5173
npm run build        # pagina statica in dist/ (controllo dei tipi compreso)
npx vite preview     # serve dist/ in locale per provarla
npm test             # tutti i test (non servono i file del corpus)
```

Collaudo con i dati reali (servono i file del corpus, che restano dove sono e non vengono mai modificati):

```sh
npm run collaudo -- "<cartella Digital Inquisition>"   # confronto con il Modena normalizzato a mano
npm run corpus -- "<cartella Digital Inquisition>"     # tutti gli xlsx di «Tab Completi» e «Tribunali locali»
npm run misure -- "<cartella Digital Inquisition>"     # cifre per il rapporto (sezione «misure» del JSON)
```

Il rapporto per il progetto è `docs/rapporto-progetto.md`. Ogni sua cifra viene da `reports/rapporto-dati.json`: dopo averlo modificato, `node scripts/verifica-rapporto.js` controlla che non ci siano cifre orfane, e `node scripts/tabella-regole.mjs` rigenera l'appendice delle regole da `regole/campi.yaml`.

I due comandi scrivono in `reports/` (`collaudo-report.md`, `corpus-report.md`, `rapporto-dati.json` con le cifre in forma leggibile da un programma). La cartella `reports/` è esclusa da git perché contiene dati del corpus. `npm run corpus` termina con un codice d'errore se una verifica fallisce: un file che solleva un'eccezione, un foglio che perde righe o colonne, un secondo passaggio che corregge ancora qualcosa, più di 60 secondi in tutto.

Il collaudo su Modena abbina le righe di `Tab ASMo.xlsx` e `ASMo Normalizzato.xlsx` per segnatura (senza maiuscole, accenti e punteggiatura; tra segnature ripetute prima quelle con lo stesso titolo, poi nell'ordine del foglio) e confronta cella per cella ciò che hanno cambiato i curatori con ciò che cambierebbe lo strumento: ritrovate, discordanti, mancate e falsi positivi (celle lasciate com'erano dai curatori e corrette dallo strumento con una regola sicura). Le righe che non si abbinano sono elencate, non scartate.

## Italiano e inglese

In alto a destra della pagina c'è l'interruttore IT / EN; la scelta resta ricordata nel browser. Cambia solo ciò che si legge nella pagina: etichette, messaggi, avvisi e spiegazioni dei controlli. Il file xlsx e il CSV in uscita restano in italiano, come i dati (nomi di fogli, intestazioni, valori, segnature).

- I testi dell'interfaccia stanno in `src/i18n/en.ts` (la chiave è il testo italiano, con `{0}`, `{1}` per i valori); i messaggi dei controlli in `src/i18n/modelli.ts`. Un testo senza traduzione resta in italiano.
- Lessico come nell'app Trama: fascicolo = case file, busta = box, segnatura = reference code, scheda = catalogue record, soggetto produttore = creator; «regesto» resta tale; grafia britannica.
- Per aggiungere un testo alla pagina: scriverlo con `t('…')` e aggiungere la traduzione in `en.ts`. Il test `tests/i18n.test.ts` fallisce se ne manca una.

## Dove stanno le regole

Tutto ciò che decide il comportamento è nei file YAML di `regole/`, leggibili e modificabili senza toccare il codice. La pagina li incorpora quando viene costruita: dopo una modifica bisogna rilanciare `npm run dev` o `npm run build` (e `npm test`, che li ricarica da disco).

| File | Contenuto |
|---|---|
| `regole/campi.yaml` | una voce per ciascuno dei 28 campi: iniziale maiuscola o minuscola, separatore (`"|"` o `"; "`), punto finale, vocabolario, solo numeri, ordine alfabetico, campo da non toccare |
| `regole/vocabolari/*.yaml` | soggettario (i 21 termini della Guida), tipologie documentarie, supporti, lingue, prefissi dei soggetti |
| `regole/luoghi.yaml` | correzioni dei luoghi (forma citata → forma normalizzata) e forme che l'anagrafe non ha |
| `regole/luoghi-non-canonici.yaml` | forme dell'anagrafe che non vanno usate come canoniche (soprattutto forme straniere) |
| `regole/eccezioni.yaml` | eccezioni legittime per archivio: segnalate come note, non corrette |
| `regole/archivi.yaml` | come si riconosce la busta nella segnatura, archivio per archivio (sigle in più, archivi senza buste) |
| `regole/decisioni.yaml` | scelte già fatte da una persona: diventano correzioni sicure |

Un valore non ammesso in questi file blocca il caricamento con un messaggio che dice quale file e quale voce correggere.

### Aggiungere un'eccezione

In `regole/eccezioni.yaml` una voce ha `id` (nome breve, senza spazi), `campo` (uno dei 28 campi, come in `campi.yaml`), `valore` (il valore esatto, o una delle voci del campo) e `nota` (perché è legittimo); `archivio` è facoltativo e limita l'eccezione ai file il cui nome contiene quel testo (senza badare a maiuscole e accenti). Esempio reale:

```yaml
- id: dublino-trinity
  campo: luogoConservazione
  valore: Dublino
  archivio: Trinity
  nota: Documenti conservati in una biblioteca di altra città (Trinity College).
```

Il valore che corrisponde a un'eccezione non riceve proposte né segnalazioni dalle regole probabili o dubbie e compare in «Decisioni» con la nota dell'eccezione.

Un secondo tipo di eccezione spegne l'ordine alfabetico di un campo in un archivio, quando le voci hanno un ordine proprio; gli altri controlli del campo restano. Chiavi, tutte obbligatorie: `id`, `archivio`, `campo`, `ordine: nessuno`, `motivo`. Esempio reale:

```yaml
- id: teresiana-persone-per-ruolo
  archivio: Teresiana - Comunità Ebraica
  campo: persone
  ordine: nessuno
  motivo: Le persone sono elencate per ruolo (Autore, Editore/stampatore, Possessore, Censore) in tutte le 366 celle con più voci.
```

Il file elaborato lo dice negli avvisi («Colonne non mappate»).

### Aggiungere una decisione

In `regole/decisioni.yaml` le voci sono per campo: sotto il nome del campo, `valore originale: valore scelto`. Una forma scelta non viene più toccata dagli altri controlli. Esempio (il caso citato nel progetto):

```yaml
luoghiCitati:
  Montespesulano: Montpellier
```

Per riprendere un lavoro, nella pagina si trascinano insieme il file originale e la bozza (o il rapporto compilato, o un `decisioni.yaml`). Vedi «Decidere e ricordare» più sotto.

## I file in uscita

Il pulsante principale della pagina scarica il file corretto: `<originale>.corretto.xlsx`, un solo foglio per ogni foglio Tab dell'originale, con le 28 intestazioni ufficiali su sfondo verde (come nella Tab di Modena), colonne adattate al contenuto e righe a colori alternati; senza formattazione condizionale, perché si apra uguale in Excel, Numbers e OpenOffice. Le colonne fuori modello non entrano nel file: la pagina lo avvisa e i loro valori restano nel rapporto.

Dal menu accanto al pulsante si scaricano anche: la variante con le correzioni evidenziate (`.evidenziato.xlsx`: celle gialle con la nota del valore di prima), il rapporto completo (`.rapporto.xlsx`) e l'elenco delle località (CSV). «Salva bozza» scrive `.bozza.xlsx`. In modalità «solo controllo» il pulsante principale scarica il rapporto.

Il rapporto contiene:

1. i fogli Tab elaborati, uno per foglio dell'originale, con le 28 intestazioni ufficiali; le celle corrette (anche con proposte probabili) sono evidenziate con una nota che riporta il valore di prima e la regola;
2. «Report»: le correzioni applicate (riga, campo, prima, dopo, regola, certezza, messaggio);
3. «Decisioni»: un caso per riga, uguale per tutte le celle che lo condividono (campo, forma originale, proposta, predefinito, scelta, numero di celle, regola, perché);
4. «Località»: ogni luogo della colonna dei luoghi una sola volta, con il numero di fascicoli, latitudine, longitudine e stato; lo stesso elenco si scarica dalla pagina anche come CSV;
5. «Copertura»: per ognuno dei 28 campi, la norma della Guida, i controlli attivi, ciò che NON si verifica, quante celle sono state controllate e quanti rilievi sono stati trovati; in testa «Campi senza alcun controllo: n». Dice quali campi nessun controllo copre, così «nessun rilievo» non passa per «tutto a posto»;
6. «Riepilogo» e «Istruzioni»: i numeri della corsa e come si compilano i fogli;
7. «Colonne non mappate»: i valori delle colonne dell'originale che non hanno un posto nel modello a 28 colonne, riga per riga, e gli avvisi sulla lettura (solo se c'è qualcosa da dire).

Ordine dei fogli: prima i fogli Tab elaborati (ciascuno con il proprio nome; se il nome coincide con un foglio del tool prende il suffisso « (dati)»), poi «Report», «Decisioni», «Località», «Riepilogo», «Copertura», «Istruzioni», «Colonne non mappate», infine i fogli dell'originale che non sono fogli Tab. Se non resta nessun foglio, il file contiene «Dati» con le 28 intestazioni. Un foglio è un foglio Tab se ha una colonna «Segnatura» nella prima riga e almeno una riga di dati.

Numeri di riga: in «Report» e «Colonne non mappate» la colonna `riga` è la riga del foglio ORIGINALE; il foglio dei dati elaborati è compattato (senza righe vuote), quindi i numeri possono non coincidere. In modalità verifica il «Report» elenca ciò che SAREBBE applicato e la colonna `dopo` si chiama «dopo (proposto)».

Testi: le celle sono sempre scritte come testo (mai numeri, date o formule); oltre i 32767 caratteri una cella è tagliata e termina con «[troncato]».

## La Guida alla compilazione e il Correttore

Audit del 4/12/2026 (spec: `docs/superpowers/specs/2026-12-04-audit-guida-design.md`). Ogni norma della Guida è automatica, solo segnalata o non verificabile; il registro è `src/core/copertura.ts` (foglio «Copertura» del file corretto) e un test fallisce se un controllo emette un id di regola che il registro non elenca.

| Norma della Guida | Trattamento |
| --- | --- |
| Arco di date: remoto e recente | `1600-1650` → remoto `1600` + recente `1650` (probabile) se il recente è vuoto; se il recente c'è già resta com'è; recente vuoto con una sola data resta vuoto. Date approssimate («sec. XVI») nelle forme della Guida. |
| Forma delle date | `29 marzo 1644` → `1644-03-29`, `1644-03` → `marzo 1644`, `1644-3-9` → `1644-03-09` (probabili). |
| Supporto concordato con la tipologia | `cartaceo` → `cartacee` con «carte sciolte» (probabile); tipologia sconosciuta: nessun giudizio. |
| Religiosi: `Marco d'Aviano (Cristofori, Carlo Domenico)` | resta com'è (il nome di battesimo tra parentesi non è un luogo). |
| Soggettario | sinonimi della colonna descrittiva della Guida (`regole/vocabolari/soggettario-sinonimi.yaml`), probabili. |
| Soggetto produttore | solo «Inquisizione di …» o «Sant'Uffizio»; altro → dubbia; più voci → dubbia; Curia → Diocesi (non per Roma). |
| Luogo di conservazione | solo il nome della città; `Roma, ACDF` dubbia, iniziale minuscola probabile. |
| Numerazione, quantità, dimensioni | `1 - 141`, `1–141` → `1-141` (sicura); `cc. 1-141`, `128 cc.`, `carte` → forme della Guida (probabili); sotto 100 (anche interi) o con `cm`: dubbia con proposta ×10; `1.200` è mille e duecento. |
| Regesto: virgolette | `"…"` → `“…”` (probabile, il punto finale resta); dispari, miste con `“”` o accanto a un apostrofo: solo dubbia, nessuna proposta. |
| Titolo vuoto | dubbia. |
| Controlli tra campi | solo dubbi, mai applicati; non compaiono tra i casi della pagina (celle vuote) ma una per una nel foglio «Report» (riga, segnatura, campo, messaggio): date invertite, remoto assente, numerazione senza tipo, consistenza incompleta o insieme alla numerazione, dimensioni incomplete. |
| Toponimi esteri nella lingua del paese | `Parigi` → `Paris (Parigi)`, `Londra` → `London (Londra)` (forma «Locale (Italiano)», probabile); gli altri esteri in `regole/luoghi-esteri.yaml` si aggiungono lì. |
| Refusi nei nomi | `variante.refuso`: voci rare quasi identiche a una comune nello stesso foglio (stessa chiave piegata: maiuscole, accenti, punteggiatura), dubbia, mai applicata. La distanza di edit è spenta: su Modena (Tab ASMo grezzo contro ASMo Normalizzato) solo 3 delle 25 coppie trovate erano state unificate dai curatori (13 %: `Ferrarini`/`Ferrari`, `Barbieri, Antonia`/`Antonio` sono persone diverse). |

Misure sul corpus (47 file, 23.103 righe): nessun controllo tra campi supera lo 0,4 % delle righe (soglia di allarme: 20 %). Il controllo «Inquisizione di X con X assente dal luogo di produzione» non è stato aggiunto: su 17.294 righe con quel produttore, 461 hanno il luogo vuoto e 60 un luogo diverso, in gran parte legittimi («Napoli|Roma», «Mondovì (Cuneo)»); la Guida dice «principalmente».

### Ambiguità della Guida da segnalare agli autori

- «Inosservanza religiosa» ripete la descrizione di «Bestemmia e miscredenza».
- «Miracoli» e «Scienze» non hanno descrizione nel soggettario.
- Disambiguazione dei toponimi: «provincia» (`Antignano (Asti)`) contro «comune» (`Baggiovara (Modena)`).
- L'esempio «ElisabethI» è scritto senza spazio.
- «Membranaceo» non si coniuga con tutte le tipologie.
- Il toponimo estero «nella lingua del paese» non dice come trattare i casi plurilingui (Louvain/Leuven) né i luoghi con omonimo italiano (Augusta, Barcellona, Valenza, Ragusa, Candia): lasciati fuori da `luoghi-esteri.yaml`.

## Decidere e ricordare

1. Nel foglio «Decisioni» del rapporto, colonna scelta: scrivi la forma giusta, oppure `applica` (usa la proposta) o `mantieni` (tieni il valore originale). Vuota = nessuna decisione. Per ribaltare una proposta probabile già applicata scrivi `mantieni`.
2. Una scelta vale per tutte le celle che hanno quella forma, in tutti i file: non va ripetuta.
3. Trascina il file compilato (il suo nome deve finire con `.rapporto.xlsx` o `.bozza.xlsx`) insieme al file originale nella zona in alto e rifai l'analisi: le scelte diventano correzioni sicure. Le decisioni già in uso restano nel foglio con stato «decisa», così non si perdono al giro dopo.
4. Un file, un curatore. Lo strumento non fonde le decisioni di più persone e non gestisce conflitti: la confluenza e il controllo tecnico avvengono in Arianna.

### La pagina di revisione

Dopo l'analisi si apre la revisione, divisa in passi. Un menu li elenca e «Indietro» riporta alla pagina precedente; l'avanzamento («N di M casi decisi») resta sempre in vista.

- Panoramica: quanti casi restano, quante correzioni sicure sono già nel file, e i due modi di lavorare (per tipo o per busta). Se qualcosa è già stato deciso in una bozza, lo dice.
- Luogo di conservazione (compare solo se ci sono casi): una sola decisione per tutto il foglio, perché la Guida prescrive la città e non il nome dell'istituto.
- Per tipo: i casi raggruppati per tipo di errore (campo e regola). Si apre un tipo e si vedono i suoi casi. In modalità «correggi», «Accetta tutte le probabili» decide in blocco quelle che hanno una proposta.
- Per busta: una scheda per busta, con i casi ancora da decidere, il segnalibro e l'indicazione «sei qui». Si apre una busta e si vedono i suoi fascicoli. Le buste senza casi stanno in una voce a parte.
- Previsione d'impatto: confronta il file con il portale e dice quante schede ci sono già, quali entità sarebbero nuove e quali quasi-doppioni.
- Scarico: quanti casi restano ancora, «Salva bozza» e il pulsante che scarica il file corretto; dal menu accanto si scaricano anche la variante evidenziata, il rapporto e l'elenco delle località.

In ogni caso la pagina mostra il valore attuale e quello proposto. Si può accettare la proposta, mantenere il valore originale o scrivere la forma corretta. L'unità di lavoro è il fascicolo (una riga) e la busta; la segnatura non viene mai modificata. Accettare in blocco un caso che riguarda l'identità di una persona (lo stesso nome può coprire soggetti diversi) e che tocca più di un fascicolo chiede prima una conferma. Le risposte sono «Decidi uno per uno», «Accetta in tutti» e «Annulla». «Mantieni» non chiede conferma.

- Selezione multipla: la casella di ogni caso, o «Seleziona tutti», compone una selezione; la barra che compare accetta, mantiene o toglie la scelta a tutti i casi scelti. Ogni gruppo ha anche «Accetta tutto il gruppo» e «Mantieni tutto il gruppo».
- «Mostra: da decidere / tutti» sceglie se rivedere anche i casi già decisi.
- La barra in basso dice «Caso N di M», ha «Precedente» e «Prossimo da decidere» e, a lavoro finito, «Finito: scarica il file».
- Tastiera: J e K si spostano tra i casi, N va al prossimo da decidere, A accetta la proposta, M mantiene il valore. Le scorciatoie si possono spegnere dalla pagina.
- «Segnalibro» segna l'ultimo fascicolo rivisto, e «Riprendi da…» riporta lì.
- «Salva bozza» scrive un xlsx con le scelte nel foglio «Decisioni» e il segnalibro nel foglio «Revisione». Ritrascinandolo insieme al file originale la revisione riparte da dove era rimasta.
- Le buste si riconoscono dalla segnatura (b., cart., mazzo…); per gli archivi con sigle proprie o senza buste si veda `regole/archivi.yaml`. Se una busta non è riconoscibile, il foglio «Da segnalare all'invio» lo indica.

### Località e anagrafe dei luoghi

La forma dei luoghi non la sceglie il curatore: la decide l'anagrafe (`anagrafe/luoghi.json`), un vocabolario controllato generato offline con una ricerca a scalare su tre fonti usate insieme, non in alternativa: per ogni luogo si interroga prima Wikidata (forma nella lingua del paese di riferimento, come chiede la Guida, paese e coordinate P625); se Wikidata non lo ha si passa a GeoNames (file `cities500`, scaricato una volta); se manca anche lì, a Nominatim / OpenStreetMap. Ogni luogo ha una sola proposta, quella della prima fonte che lo trova, e il campo `fonte` dice quale (`wikidata:Q…`, `geonames:…`, `osm:…`). Con GeoNames e OpenStreetMap la forma resta quella della lista dei luoghi, perché non indicano la lingua giusta: sono i luoghi da controllare per primi. Dove la scelta di un curatore su un luogo differisce dall'anagrafe, vince l'anagrafe e la sostituzione è segnalata nella pagina e nel «Riepilogo».

Si genera con `npm run anagrafe` (`-- --limite 50` per provare); è l'unico comando che usa la rete, non l'app. Si può interrompere e riprendere (`anagrafe/.avanzamento.json`); i luoghi che nessuna fonte ha trovato sono in `anagrafe/non-trovati.txt`. Senza anagrafe ogni luogo risulta «da aggiungere» e le coordinate restano vuote.

Licenze e attribuzione: Wikidata CC0; GeoNames CC BY 4.0 (geonames.org); OpenStreetMap ODbL, «© OpenStreetMap contributors». Chi pubblica coordinate derivate dall'anagrafe deve citarle.

Omonimi. Se più luoghi hanno lo stesso nome (una «Mantova» in Italia e una in Brasile) l'anagrafe tiene il più noto e gli altri candidati. Nel foglio «Località» il tool sceglie, scheda per scheda, quello più vicino geograficamente al luogo di produzione della scheda (senza un luogo di produzione noto, il più noto), e lo segnala con una «nota» che dice quale ha scelto, a quanti km e quali sono gli altri. Lo stato è `da verificare` quando la scelta non è la più ovvia (ha vinto un omonimo meno noto, oppure manca il luogo di produzione, oppure le schede non concordano); se il più vicino è anche il più noto lo stato resta `in anagrafe` e la nota è solo informativa. Se è giusto scrivi `verificato`; se è un altro scrivi `verificato` e le sue coordinate. Il valore in cella non viene mai toccato.

Stato di un luogo nel foglio «Località»: `da aggiungere` (predefinito per ciò che l'anagrafe non conosce), `verificato` (controllato da una persona; si possono scrivere a mano latitudine e longitudine, anche con la virgola), `cancella` (indica che il luogo va tolto dalle schede: lo strumento non cancella mai il valore in cella, lo segnala soltanto), `in anagrafe`, `da verificare` (omonimi). Il CSV ha intestazione `luogo,schede,latitudine,longitudine,stato,nota`, UTF-8 con BOM, virgola come separatore, punto decimale. Conta i luoghi dei campi «luoghi citati» e «luogo di produzione», non quello di conservazione.

Le coordinate vengono dall'anagrafe, cioè da Wikidata, GeoNames e OpenStreetMap (nessuna API di Google, nessuna chiamata di rete mentre l'app lavora).

## Limiti noti

- Fogli copiati (quelli senza colonna «Segnatura» o senza righe di dati, per esempio il «Soggettario» di Venezia): sono ricopiati valore per valore, quindi non si conservano formattazione, larghezze, celle unite; le formule diventano il loro ultimo risultato salvato (se il file non ne ha uno, la cella resta vuota); i collegamenti ipertestuali conservano il testo ma perdono l'URL. I fogli del tutto vuoti non vengono copiati. Un foglio con la sola intestazione Tab e nessun dato viene copiato tale e quale.
- Anche i fogli Tab elaborati sono riscritti: la formattazione dell'originale non si conserva.
- In modalità verifica la colonna «dopo (proposto)» mostra il valore che la regola proporrebbe da sola: se più regole toccano la stessa cella, il valore finale in modalità «correggi» può essere diverso.
- Una riga che ha valori solo in colonne non mappate resta vuota nel foglio dati; i suoi valori sono in «Colonne non mappate».
- Collaudo, normalizzazione per il confronto: prima di confrontare le celle si tolgono gli spazi agli estremi e lo spazio non separabile diventa uno spazio. Le correzioni dello strumento che toccano solo questo (`testo.spazi` sugli estremi, spazi non separabili) non contano quindi né come ritrovate né come falsi positivi.
- Nomi «Nome da Luogo» (`persona.nome-luogo`): se il luogo comincia con un santo (San, Santa, Santi, Santo, Sant', Ss., S.) la riscrittura è sicura solo quando la forma è nella lista dei luoghi («Giovanni da San Gimignano»); altrimenti resta una proposta («Giacomo della Ss. Annunziata»). Costo: un luogo vero che manca dalla lista diventa solo proposta; e un nome di religione la cui seconda parte è anche un luogo della lista («da San Giuseppe», «da San Bartolomeo») viene riscritto in modo sicuro. Un titolo prima della particella («Padre Giovanni da Verona», «Antonio Conte da Bologna») blocca la proposta; un titolo dopo la particella («Lucia di Giovanni Maestro Lorenzo») la lascia ma solo come proposta; «Santo/Santa» dopo la particella fanno parte del luogo («Monte Santa Maria»). I patronimici («Andrea di Domenico») sono riscritti come i toponimi, come nel Modena normalizzato: decisione provvisoria.

## Cosa lo strumento non fa

- Non pubblica né carica dati su Arianna4 / Arianna4Work.
- Non riconcilia persone e luoghi con authority esterne (Wikidata, VIAF, DBI): usa solo l'anagrafe dei luoghi e `regole/luoghi.yaml` e controlla la *forma* dei nomi di persona. Le possibili varianti della stessa persona sono segnalate, mai unite.
- Non sostituisce Excel come ambiente di lavoro dei curatori.
- Non corregge il contenuto storico: regesti, attribuzioni, date e nomi restano come sono, salvo la forma (spazi, separatori, maiuscole, punto finale, forma delle date).
- Ogni intervento compare nel «Report» e sulla cella; le proposte probabili sono applicate ma si ribaltano da «Decisioni», le dubbie restano com'erano.
- Non fonde le decisioni di curatori diversi.
- Non riempie i campi vuoti (luogo di conservazione, soggetto produttore, lingua…): sono scelte dei curatori.
- Le differenze legittime tra archivi stanno in `eccezioni.yaml` e compaiono come note, non come errori.

## Forme dei luoghi: anagrafe e `luoghi.yaml`

Le forme canoniche dei luoghi vengono da due fonti, con compiti diversi.

- **`anagrafe/luoghi.json`.** Ogni forma dell'anagrafe è canonica, tranne quelle elencate in `regole/luoghi-non-canonici.yaml` (807 forme, per lo più straniere, come «Hessen» o «Αθήνα»). Un luogo nuovo, per esempio dopo `npm run anagrafe`, diventa subito canonico. Se non lo si vuole, va aggiunto a `luoghi-non-canonici.yaml`.
- **`regole/luoghi.yaml`** (forma citata: forma normalizzata). Tiene solo ciò che l'anagrafe non può dire: le correzioni (Liegi → Liège, Valencia → València, Heraklion → Irákleio) e le forme senza coordinate che vengono dalla lista dei luoghi di Trama Lite e dal foglio `Luoghi con coordinate - ASDNa.xlsx` (Napoli). Sono 321 voci. Una forma già canonica per l'anagrafe non va ripetuta qui: un test lo controlla.

Le forme locali di Trama Lite (`luoghi_forma_locale.csv`, es. «Anversa» → «Antwerpen (Anversa)») non sono incluse: sono una scelta editoriale da confermare.

Lo script `strumenti/collaudo/popola-luoghi.ts` (solo Node, da lanciare a mano, non fa parte dell'app) genera una prima versione di `luoghi.yaml` dalla lista di Trama Lite e dal foglio di Napoli. Se lo si rilancia, vanno tolte a mano le voci già presenti nell'anagrafe; il test le segnala.

Senza `anagrafe/luoghi.json` le regole non si caricano da Node (errore con l'indicazione di lanciare `npm run anagrafe`), e nella pagina ogni luogo risulta «da aggiungere».

## Organizzazione del codice

- `src/core/`: il nucleo (adattatore di schema, controlli, motore), senza dipendenze dal browser;
- `src/io/xlsx.ts`: lettura e scrittura xlsx (ExcelJS), sia in Node sia nel browser;
- `src/ui/`: la pagina e il Web Worker;
- `strumenti/collaudo/`: script di collaudo (solo Node), lanciati con `node scripts/esegui.mjs`, che usa il caricatore di Vite (nessuna dipendenza in più).
