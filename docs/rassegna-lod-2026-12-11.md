# Linked open data e digital humanities: rassegna per Tabor Limae (11/12/2026)

Questa rassegna risponde a una domanda di Stefano del 10/12: che cosa dice la letteratura sui linked open data (LOD) nelle digital humanities, e che cosa ne segue per Tabor Limae. Il 10/12 la ricerca era stata riferita in chat, in gran parte da abstract e riassunti. Qui le fonti sono state lette dal testo, e dove non è stato possibile lo dico.

Le decisioni restano di Stefano. Il documento non cambia il codice né le regole.

## 1. Metodo e limiti

### Che cosa è stato letto

| Fonte | Lettura |
|---|---|
| Vecchio e altri 2026, «Who Gets Linked?» | per intero |
| Pellizzari di San Girolamo 2023, conflazioni e duplicazioni in Wikidata | per intero |
| Ehlers e Uesbeck 2026, incertezza interpretabile | per intero |
| Daquino, Mambelli, Kozlov 2026, PHAROS | per intero, nella versione arXiv (preprint) |
| Halpin e Hayes 2010, «When owl:sameAs isn't the same» | per intero, nella versione LDOW |
| Király 2024, Shacl4Bib | per intero |
| Bradley e Pasin 2011 (factoid e CIDOC CRM) | per intero; è un estratto breve |
| Pagine web: dataset INESC TEC, RiC-O «About», Linked Places (README v1.3 e articolo del 2018), LINCS, KCL «Factoid Prosopography» | per intero |
| Hyvönen, modello Sampo (preprint della rivista Semantic Web) | parti portanti: abstract, titoli dei sei principi (il testo solo del primo), modello a sette stelle, discussione finale |
| Koch e altri 2023, ArchOnto (arXiv) | parti portanti: abstract, introduzione, trattamento degli elementi testuali, conclusioni |
| W3C Reconciliation API v0.2 | parti portanti: introduzione, storia, struttura dei risultati con punteggio |

### Che cosa non è stato letto

- La versione pubblicata di PHAROS (Journal of Documentation 82(2)) è stata scaricata, ma ne ho riletto solo l'intestazione. Le citazioni vengono dal preprint.
- Halpin e altri, ISWC 2010, la versione a cinque autori che l'handoff del 10/12 cita: l'indirizzo dell'editore serve una pagina a pagamento. Ho letto la versione LDOW 2010 con due autori (Halpin e Hayes), che ha lo stesso argomento ma non è lo stesso testo.
- L'articolo TPDL 2024 di Koch sull'arricchimento con Wikidata e DBpedia: la pagina del dataset lo indica come «submitted», non l'ho trovato.
- Bradley e Short 2005, Bradley 2020, Pasin e Bradley 2015, Beek 2018 (sulla transitività di `owl:sameAs`): li conosco solo perché le fonti sopra li citano.
- Nessuna fonte misura quanta parte delle persone di un archivio storico compaia in Wikidata. La frase dell'handoff «Wikidata copre soprattutto personaggi notevoli» resta un'ipotesi ragionevole, non verificata.

### Che cosa la rassegna non è

Non è una ricerca sistematica. Le fonti vengono da una ricerca mirata del 10/12 e dalle citazioni incrociate, quindi non posso escludere che manchi qualcosa di rilevante. Non è dimostrato che ciò che propongo per Tabor Limae sia nuovo. Quasi tutte le fonti sono del 2023 o più recenti, e quasi tutte sono atti di workshop o preprint. L'unico articolo di rivista è quello del Journal of Documentation.

## 2. Correzioni all'handoff del 10/12 sera

1. **Dataset INESC TEC** (DOI 10.25747/SRYA-8115). Raccoglie rappresentazioni manuali di record del Tribunal do Santo Ofício in ArchOnto, DBpedia e Wikidata, più un elenco Excel di proprietà Wikidata e DBpedia utili a estendere i record archivistici (persone, eventi, professioni, luoghi, livelli di descrizione). È un dataset di mappature in .xlsx e .png, creato nell'aprile 2024, licenza CC BY-SA. Non descrive un processo di lavoro.
2. **«Who Gets Linked?»**. È uno studio preliminare su 450 record ArCo con un solo annotatore automatico (un modello linguistico) e senza validazione umana: gli autori lo scrivono nell'abstract e nelle limitazioni. I suoi numeri valgono per quel protocollo e per quell'annotatore. Pubblicato su CEUR, vol. 4314 (workshop ReDH 2026, il 5/11/2026).
3. **Halpin**. La versione che ho potuto leggere ha due autori. Quella a cinque autori è dell'ISWC 2010 ed è fuori portata (vedi sopra).

Il resto dell'handoff regge alla lettura, con le cifre locali ricalcolate al paragrafo 4.

## 3. Che cosa dice la letteratura

### 3.1 L'identità non è una sola relazione

`owl:sameAs` afferma un'identità logica completa: tutto ciò che vale per un URI vale per l'altro, e la catena si propaga per transitività. Halpin e Hayes (2010) mostrano che nei dati reali viene usato per altro: stessa cosa ma in un contesto diverso, stessa cosa ma con riferimento opaco, «rappresenta», «molto simile a». Propongono relazioni più deboli e, per alcune, i grafi con nome. Notano che `skos:exactMatch` e `skos:closeMatch` esistevano già ma erano poco usati.

La specifica W3C di riconciliazione (v0.2, 2023) dice lo stesso per un'altra via: aggregare `owl:sameAs` da fonti diverse per inferire identità «è un'arte sottile» perché alcune fonti equiparano per errore concetti diversi. Aggiunge che la riconciliazione è per natura euristica e produce falsi positivi (entità diverse con caratteristiche uguali) e falsi negativi (la stessa entità scritta in modi diversi).

PHAROS (Daquino e altri) applica il principio in pratica. Quando due studiosi identificano diversamente un artista (esempio: lo «Pseudo Ambrogio di Baldese», che gli studiosi riconducono ora a un artista ora a un altro, mentre il Getty ULAN lo elenca come nome alternativo di entrambi), crea un URI nuovo e lo collega ai due candidati con `rdfs:seeAlso`, non con `owl:sameAs`, «codificando l'allineamento e conservando l'incertezza». Non registra e non mostra quale istituzione preferisca quale attribuzione.

Linked Places (Pelagios e World Historical Gazetteer) chiede a ogni contributo almeno un `closeMatch` o `exactMatch` verso un record pubblicato, e li chiama «coin of the realm» («moneta corrente»). Gli altri tre tipi di legame (`primaryTopicOf`, `subjectOf`, `seeAlso`) servono a rimandare a risorse web.

### 3.2 Conflazioni e duplicazioni

Pellizzari distingue due errori di disambiguazione:

- la **conflazione**: entità diverse finite nella stessa voce;
- la **duplicazione**: la stessa entità in voci diverse.

La causa generale è che il rapporto tra un'entità e il suo nome non è biunivoco: più nomi per una stessa entità (polionimia), uno stesso nome per più entità (omonimia). Le conflazioni si rilevano per violazione di vincoli (due valori per un dato che dovrebbe averne uno) e con query SPARQL; non esiste un metodo che le trovi con certezza e il loro numero reale è ignoto. Spezzare una conflazione è un lavoro manuale, fondere le duplicazioni è automatico. Tra i doppioni già individuati e fusi, fino al 2019 la maggior parte era stata creata da bot, dal 2020 da persone.

Pellizzari limita lo studio alle persone perché le voci umane hanno un nucleo di dati regolare (nomi, date di nascita e morte, luoghi, professioni) che rende la soluzione più semplice che per luoghi, organizzazioni e concetti. Per le forme di persona di Tabor Limae quel nucleo c'è raramente (paragrafo 4).

«Who Gets Linked?» apre con lo stesso problema in un caso concreto: un agente d'archivio registrato solo come «Phot. Klopfenstein» può restare senza legame o essere assegnato a un omonimo famoso, e la scelta dipende da impostazioni tecniche che quasi nessuno misura.

### 3.3 Riconciliare è un processo, non un risultato

La specifica W3C non definisce l'euristica: definisce come un servizio restituisce candidati. Ogni candidato ha un punteggio e un valore booleano `match` («il servizio lo considera abbastanza buono da scegliere»); i servizi possono esporre le singole caratteristiche di corrispondenza, così che il cliente ricalcoli il punteggio per il proprio caso. Il protocollo è nato tra OpenRefine e Freebase. Lo implementano direttamente alcuni fornitori (la specifica cita Crossref, Nomisma e il thesaurus Getty) e, tramite servizi di terzi, Wikidata e VIAF.

PHAROS descrive un flusso in più passi: candidati da regole e da *graph embeddings* sulle autorità (ULAN, VIAF, GND, Wikidata), poi verifica di revisori umani, istituzione per istituzione, sul proprio materiale. Quando l'ambiguità resta, due strategie: relazioni non impegnative (`rdfs:seeAlso`) o termini ombrello. Anche entità anonime e collettive sono entità a pieno titolo.

«Who Gets Linked?» separa tre condizioni di insuccesso che di solito si confondono:

- N1: il protocollo non stabilisce nessun bersaglio;
- N2: un bersaglio esiste ma non è tra i candidati raccolti;
- N3: il sistema si astiene al momento di scegliere.

I risultati, validi per quel protocollo: il tasso con cui il bersaglio viene stabilito va da 0 a 0,667 secondo il tipo di record; la raccolta automatica non trova alcun candidato per il 58% dei record, quindi un «nessun legame» può essere un difetto di ricerca e non l'assenza reale della persona; due sistemi di collegamento (uno lessicale con veto temporale, uno con *bi-encoder*) producono più legami sbagliati che giusti; con un costo asimmetrico che pesa di più l'errore, entrambi sono battuti da un sistema che non lega mai nulla. Gli autori scrivono che serve un audit umano prima di leggere questi tassi fuori da quel protocollo.

### 3.4 L'incertezza è un giudizio, non un numero

Ehlers e Uesbeck sostengono che l'incertezza non è una proprietà dell'oggetto ma di un giudizio di ricerca. Un valore come «confidence = 0,7» sembra preciso ma, senza un quadro di riferimento, resta semanticamente indefinito. Da un workshop esplorativo con 15 professionisti di gallerie, biblioteche, archivi e musei ricavano requisiti ricorrenti: marcatura trasparente dell'incertezza, autore del giudizio, tempo, possibilità di rivederlo, visibilità delle alternative. Propongono di rappresentare l'incertezza come valutazione di un'affermazione, attribuita, contestualizzata e citabile. Il caso illustrativo (un oggetto della Sammlung Kulturen der Welt di Lubecca) ha almeno cinque affermazioni tra loro incompatibili.

La prosopografia a fattoidi del King's College London arriva a un'idea vicina per un'altra via. Il fattoide è «un punto in una fonte che dice qualcosa su una persona o più persone»; l'interpretazione sta nelle singole affermazioni delle fonti, non in un racconto della persona, e chi consulta compone da sé la storia. Bradley e Pasin (2011) lavorano alla sua rappresentazione in CIDOC CRM e ricordano il vantaggio del modello: può tenere insieme voci contraddittorie (una fonte dice che la persona era sassone, un'altra che veniva dalla Northumbria).

Linked Places ha una scala a tre valori (`certain`, `less-certain`, `uncertain`) applicabile a tempi, geometrie e relazioni. È un esempio di incertezza qualitativa e con pochi gradi, vicina ai tre livelli di Tabor Limae (`sicura`, `probabile`, `dubbia`).

### 3.5 Modelli per gli archivi

- **RiC-O 1.1** (ICA, maggio 2025) è l'ontologia OWL 2 dello standard Records in Contexts, che sostituisce ISAD(G), ISAAR(CPF), ISDF e ISDIAH. Il modello concettuale RiC-CM 1.0 è del novembre 2023.
- **ArchOnto** (Archivi portoghesi: Koch, Teixeira Lopes, Ribeiro) mappa ISAD(G) su CIDOC CRM. Validato su 25 record. Osservazioni utili: i valori vuoti di ISAD(G) sono voluti (descrizione dal generale al particolare, senza ripetizioni), quindi un record eredita dal livello superiore; gli elementi più descrittivi («Ambito e contenuto», «Storia amministrativa o biografica») non si mappano direttamente e richiedono estrazione di entità dal testo.
- **Modello Sampo** (Hyvönen, 2002–2021): sei principi, di cui i primi tre per i servizi di dati (creazione e pubblicazione collaborativa, infrastruttura ontologica condivisa e aperta, separazione tra servizio dati e interfaccia) e gli altri tre per i portali (più prospettive sugli stessi dati, ciclo filtra-analizza, analisi e scoperta di conoscenza oltre l'esplorazione). Il servizio Linked Data Finland estende a sette stelle la scala W3C a cinque: la sesta stella premia la pubblicazione dello schema con documentazione, la settima una verifica che i dati vi si conformino (con SHACL o ShEx), perché la qualità dei dati collegati è, scrive l'autore, un problema serio.

L'autore dichiara i limiti del proprio modello: presuppone una pipeline di produzione separata e ripetibile senza intervento umano, mentre preferirebbe che l'RDF nascesse alla catalogazione e non per correzione successiva; non ha principi per la manutenzione dei grafi (un cambiamento si propaga); la qualità dei dati prodotti con mezzi in parte automatici resta incompleta, sbilanciata e talvolta sbagliata.

### 3.6 Luoghi

Il Linked Places Format (v1.3, 24/6/2024) è insieme JSON-LD e GeoJSON valido. Requisiti: `@id` permanente, `title`, `fclasses` (dal giugno 2024 obbligatorio: una o più delle sette classi di GeoNames: A, H, L, P, R, S, T), almeno un `when` oppure un anno di citazione su un nome, almeno un nome con citazione, una geometria (anche `null` se il luogo è ignoto). Raccomandati: `ccodes`, `types` (vocabolario AAT, sottoinsieme di 176 tipi), `links`, `descriptions`. Nomi, tipi, geometrie e relazioni sono «attestazioni» con tempo e fonte. Il formato dichiara di non voler essere «il» modello unico dei gazetteer.

### 3.7 Validazione

Shacl4Bib (Király) applica un sottoinsieme di SHACL a dati non RDF (XML, CSV, JSON, MARC) con regole scritte in YAML o JSON, per i controlli di qualità delle biblioteche. La conclusione degli autori: il vocabolario SHACL funziona anche fuori dal web semantico, ma non tutti i criteri si esprimono (non quelli condizionali del tipo «il sottocampo $x è obbligatorio se c'è il campo XXX»).

### 3.8 Sostenibilità

LINCS (Canada) dice che la sostenibilità riguarda quasi solo le persone, non le macchine, e che mancano finanziamenti per far funzionare il software di ricerca umanistico dopo la fase di sviluppo. Due scelte utili a un progetto piccolo: i dati sono indipendenti dall'interfaccia (le interfacce invecchiano in fretta: «infrastrutture in fiamme»), e ogni insieme di dati viene depositato con un identificativo persistente in un archivio nazionale (Borealis). LINCS chiede ai responsabili dei dati se accettano di passare da CC BY a CC0, perché CC0 facilita la migrazione futura.

## 4. Dati locali (ricalcolati l'11/12/2026)

Calcolati con uno script sui file `anagrafe/luoghi.json` e `anagrafe/portale.json`, non ripresi dall'handoff.

**Luoghi (`luoghi.json`, 11.670 voci).**

| Misura | Valore |
|---|---|
| con coordinate | 11.670 (tutte) |
| con identificativo Wikidata nel campo `fonte` (`wikidata:Q…`) | 11.303 |
| più 108 con `comune-di:wikidata:Q…` | 11.411 in totale con Q |
| con almeno una variante | 8.433 |
| con omonimi segnalati nel campo `omonimi` | 1.892 |
| fonte OpenStreetMap | 162 (87 nodi, 68 relazioni, 6 vie, 1 «comune-di») |
| fonte GeoNames, in qualsiasi forma | 94 |

L'handoff indicava 161 voci OpenStreetMap; il conteggio è 161 senza la voce «comune-di:osm:relation» e 162 con.

**Persone, luoghi e altro nel portale (`portale.json`, data 7/12/2026).**

| Misura | Valore |
|---|---|
| archivi | 81 |
| forme di persona | 12.776 (16.156 occorrenze nelle schede) |
| forme di luogo | 2.084 |
| organizzazioni | 408 |
| voci del soggettario | 28 |
| eventi | 3 |
| forme di persona con una parentesi | 4.264 (33%) |
| forme di persona con un anno tra 1300 e 1899 | 22 |

Il conto degli anni cerca quattro cifre da 1300 a 1899 dentro la forma (per esempio «Barberini, Francesco (cardinale vescovo di Ostia e Velletri) (1597-1679)»). Dà un limite inferiore alle forme con date di vita, non il numero esatto. Per quasi tutte le persone quel nucleo di dati (date, professioni) che Pellizzari considera la condizione per distinguere le voci non c'è.

**Licenze** (dall'handoff, non riverificate): Wikidata CC0; GeoNames CC BY; OpenStreetMap ODbL, che impone la condivisione alle stesse condizioni per i database derivati. Le 162 voci OSM sono quelle da trattare per prime se i luoghi vengono pubblicati.

## 5. Che cosa ne segue per Tabor Limae

### 5.1 Un principio di progetto

Il nome uguale non basta per dire che due forme sono la stessa entità, e il nome diverso non basta per dire che sono due. È l'obiezione che Stefano ha fatto il 6/12 e il 10/12 sull'omonimia come criterio di identità, ed è coerente con tutte le fonti qui sopra: la relazione tra nome ed entità non è biunivoca (Pellizzari), un legame forte dato per errore si propaga (W3C), l'identità ha più gradi (Halpin e Hayes), il caso ambiguo si segna con una relazione debole (PHAROS). I 1.892 luoghi con omonimi in `luoghi.json` mostrano che il problema c'è anche per i luoghi, e il campo `omonimi` lo registra già.

### 5.2 Le sei proposte dell'handoff, riviste con la lettura

| N. | Proposta | Che cosa dice la letteratura | Resta da sapere |
|---|---|---|---|
| 6 | Campione di circa 200 forme di persona riconciliate con Wikidata, con verifica umana di ogni esito. È una misura, non cambia l'app. | «Who Gets Linked?» mostra che il tasso di bersagli stabiliti cambia molto per tipo di record e che «nessun candidato» può essere un difetto di ricerca. PHAROS usa la verifica umana. | Quante forme di persona sono in Wikidata. Il campione va stratificato (con o senza date, con o senza qualifica) e deve registrare N1, N2 e N3 separatamente. |
| 3 | Esportare le decisioni della Revisione come affermazioni con provenienza (fonte, regola, data, certezza) | Ehlers e Uesbeck (giudizio attribuito, rivedibile); fattoide (affermazioni delle fonti); attestazioni di Linked Places; «tracce di provenienza» di PHAROS | Il formato di uscita. Un foglio o un JSON bastano per partire. |
| 2 | Foglio «Collegamenti» con proposte mai applicate (`closeMatch`, mai `sameAs`) | Halpin e Hayes, PHAROS, specifica W3C, Linked Places | Se serve davvero a Hyperborea; ed è un'altra funzione dell'app. |
| 1 | Tabor Limae come controllo di qualità a monte del LOD, con forme SHACL per il sottoinsieme strutturale delle regole YAML | Shacl4Bib è un precedente vicino (regole in YAML in stile SHACL su dati non RDF, con copertura parziale); Hyvönen preferirebbe prevenire gli errori alla catalogazione che correggerli dopo, e Tabor Limae lavora sui fogli prima dell'importazione | Le regole di Tabor Limae riscrivono i valori, mentre SHACL li verifica soltanto: la parte esprimibile è solo una parte. |
| 4 | Esportare l'anagrafe in Linked Places Format e i fogli Tab verso RiC-O | LPF richiede `fclasses`, un `when` o un anno di citazione, e un nome con citazione; ArchOnto è stata validata su 25 record e per gli elementi testuali prevede l'estrazione di entità dal testo | Licenze (OSM); mappatura da `descrizione` («comune svizzero») alle sette classi; costo alto. |
| 5 | Dump versionati con DOI al posto di un endpoint | LINCS: dati indipendenti dall'interfaccia, deposito con identificativo persistente, CC0 per la migrazione; dataset INESC TEC su un repository con DOI | Quale repository, e se la copia pubblica di Tabor Limae serve come sede. |

### 5.3 Ordine consigliato

1. **Prima la misura (6)**, perché è l'unica che non impegna l'app e dice se le altre hanno senso. Con un'avvertenza tratta da «Who Gets Linked?»: in quello studio, quando l'errore pesa più dell'omissione, un sistema che non lega mai batteva i due sistemi provati. Ne deduco, e questa è una mia deduzione, che il valore predefinito di ogni proposta di legame debba essere nessun legame.
2. **Poi l'esportazione delle decisioni (3)**: il dato esiste già (decisioni, regole, livelli di certezza), il lavoro è nel formato.
3. Gli altri punti dipendono da richieste di Hyperborea o da scelte di pubblicazione che oggi non ci sono.

## 6. Domande aperte

- Il campione del punto 6: estrarlo a caso dalle forme del portale, o scegliere le persone da cercare?
- La copia pubblica contiene solo `docs/rapporto-progetto.md`: questa rassegna resta fuori finché Stefano non decide diversamente.
- Le licenze vanno verificate sulle fonti ufficiali prima di condividere i dati dei luoghi.

## Bibliografia

Gli indirizzi sono quelli da cui ho scaricato i testi per questa rassegna.

- Bradley, J., Pasin, M. (2011). *Prosopography and Computer Ontologies: towards a formal representation of the 'factoid' model by means of CIDOC-CRM*. https://lambdamusic.github.io/support.michelepasin.org/public_articles/2011-Bradley-Pasin-Kansas.pdf
- Daquino, M., Mambelli, F., Kozlov, A. (2026). *Many-to-many. Usability challenges of entity reconciliation in art history and photographic studies*. Journal of Documentation 82(2). DOI 10.1108/JD-09-2025-0284. Preprint: https://arxiv.org/abs/2601.14753
- Ehlers, D., Uesbeck, P. (2026). *Interpretable Uncertainty in Colonial Collection Research*. SemDH 2026, ESWC 2026, CEUR vol. 4212. https://ceur-ws.org/Vol-4212/short1.pdf
- Halpin, H., Hayes, P. J. (2010). *When owl:sameAs isn't the Same: An Analysis of Identity Links on the Semantic Web*. LDOW 2010, CEUR vol. 628. https://ceur-ws.org/Vol-628/ldow2010_paper09.pdf (la versione ISWC 2010, a cinque autori: DOI 10.1007/978-3-642-17746-0_20, non letta)
- Hyvönen, E. *Digital Humanities on the Semantic Web: Sampo Model and Portal Series*. Semantic Web (IOS Press), preprint. https://www.semantic-web-journal.net/system/files/swj3034.pdf
- International Council on Archives, EGAD. *RiC-O (Records in Contexts Ontology)*, About. https://ica-egad.github.io/RiC-O/about.html
- Koch, I., Teixeira Lopes, C., Ribeiro, C. (2023). *Moving from ISAD(G) to a CIDOC CRM-based Linked Data Model in the Portuguese Archives*. Journal on Computing and Cultural Heritage. DOI 10.1145/3605910; arXiv 2310.11140.
- Koch, I. (2024). *Tribunal do Santo Ofício in ArchOnto: extension of archival records through Wikidata and DBpedia properties* [dataset]. INESC TEC. DOI 10.25747/SRYA-8115. https://rdm.inesctec.pt/dataset/cs-2024-005
- King's College London, Department of Digital Humanities. *Factoid Prosopography: About*. https://www.kcl.ac.uk/factoid-prosopography/about
- Király, P. (2024). *Shacl4Bib: custom validation of library data*. arXiv 2405.09177.
- LINCS. *Sustainability*. https://lincsproject.ca/docs/about-lincs/sustainability
- Linked Pasts. *Linked Places format*, v1.3 (24/6/2024). https://github.com/LinkedPasts/linked-places-format e, sull'annuncio del 2018, https://blog.whgazetteer.org/2018/09/11/lp-format/
- Pellizzari di San Girolamo, C. C. (2023). *Conflations and duplications in Wikidata items: causes, detection, solutions, and issues*. Wikidata'23, ISWC 2023. https://ricerca.sns.it/retrieve/28f9efbb-6647-48e4-923d-bc839a210f55/Conflations%20and%20duplications%20in%20Wikidata%20items.pdf
- Vecchio, A. G. M. P., Arena, A. P., Glorioso, S. M., Cilia, N. D., Sorce, S. (2026). *Who Gets Linked? Protocol-Conditioned Linkability and Trace-Level Evidence in Italian Cultural-Heritage Entity Linking*. ReDH 2026, CEUR vol. 4314. https://ceur-ws.org/Vol-4314/ReDH7.pdf
- W3C Entity Reconciliation Community Group (2023). *Reconciliation Service API v0.2*. https://w3c.github.io/cg-reports/reconciliation/CG-FINAL-specs-0.2-20230410/
