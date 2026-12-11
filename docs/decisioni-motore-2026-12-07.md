# Decisioni aperte sul motore: dati e raccomandazioni (7/12/2026)

Per ogni punto: cosa dicono i dati, cosa raccomando, da cosa dipende. Le decisioni sono di Stefano; nessuna regola è stata cambiata, salvo l'Archiginnasio (già fatto).

## Fatto

**Archiginnasio senza buste.** Nel portale i 69 manoscritti «b. N» stanno direttamente sotto «Manoscritti», senza livello di busta. Aggiunto a `regole/archivi.yaml` con un test (commit «Archivi: Archiginnasio senza buste, confermato dal portale»).

## 1. Spazi ai bordi (aspettare Hyperborea)

**Dati nuovi.** Nel file `Tab ASMo` 39 luoghi con spazio finale compaiono **puliti** nel portale (la forma con spazio esiste ancora per uno solo), mentre 29 sono rimasti **con** spazio; per 21 di questi la forma pulita non esiste neppure oggi. Per le persone lo spazio è rimasto in 183 casi su 184. Il file `ASMo Normalizzato` (senza spazi) non è quello importato.
**Ipotesi di lavoro (non provata):** il confronto ignora gli spazi quando esiste già l'entità pulita, e crea l'entità con lo spazio quando non esiste. Con questa ipotesi, togliere gli spazi nel nostro strumento è innocuo; con un confronto esatto crea doppioni per le 25 forme di luogo, le 340 di persona e le 2 di organizzazione che esistono solo con lo spazio.
**Raccomando:** lasciare la regola com'è (toglie gli spazi, sicura) e far dire alla previsione quando la forma pulita non esiste nel portale (piano `previsione-impatto`, compito 5: `rischioDoppione`). Decidere dopo la risposta al punto 1 dell'email, aggiornata.

## 2. «Paris (Parigi)» e i toponimi esteri (aspettare Hyperborea, ma c'è un rimedio)

**Dati.** `regole/luoghi-esteri.yaml` ha 56 toponimi; 37 compaiono nel portale. Una sola forma composta esiste: «Istanbul (Costantinopoli)» (16 schede). Tutte le altre sono nude: «Paris» (6 schede) e «Parigi» (3), «London» (10) e «Londra» (2), «Wien» (6) e «Vienna» (1), «Marseille» (11) e «Marsiglia» (1), «Genève» (10) e «Ginevra» (3), e così via. La decisione del 5/12 riscrive «Paris» e «Parigi» in «Paris (Parigi)», una forma che nel portale non esiste: diventerebbe una terza entità. Nel corpus la regola `luogo.estero` tocca solo 22 celle, ma ognuna crea o collega un'entità.
**Raccomando:** non cambiare ancora le forme, ma impedire che queste 22 celle vengano riscritte da sole. Oggi in «correggi» le proposte «probabili» si applicano (v. punto 3). Con il livello «solo proposta» il file resta com'è e la proposta compare nell'elenco da decidere.
**Se Hyperborea conferma la Guida** (lingua del paese, forma nuda): togliere le due righe da `regole/decisioni.yaml` e riallineare `luoghi-esteri.yaml` alle forme nude, salvo Istanbul.

## 3. Terzo livello «solo proposta» (si può fare)

**Dati.** In «correggi» il motore applica le proposte «probabili». Per «solo proposta» basta un esito `dubbia` con una proposta (`dopo` non nullo): `applicabile()` richiede `probabile`, quindi non verrebbe applicato, e `casi.ts` lo elenca già tra i casi senza applicazione. Da verificare nella pagina di revisione: il pulsante «Accetta tutte le probabili» (`revisione.ts`, filtro su `certezza === 'probabile'`) non prenderebbe le `dubbie`, ed è voluto.
**Effetto sul corpus:** `persona.nome-luogo` oggi 227 + 237 probabili (453 celle, 527 sul Tab ricostruito dal portale), `luogo.estero` 22, `vocabolario.luogo` 738 (il luogo di conservazione, «Archivio di X» → «X»: non si cambierebbe).
**Raccomando:** applicare il livello a `persona.nome-luogo` (il portale ha già 446 persone «Nome da Luogo»; riscriverle crea entità nuove) e a `luogo.estero`; lasciare `vocabolario.luogo` com'è. È una modifica piccola con test; la faccio al tuo via.

## 4. Avviso su «Tribunali» ed «Ebrei» (assorbito dalla previsione)

Il portale ha «Tribunali» (3 schede) ed «Ebrei» (4) fuori dalla Guida. Il motore già segnala `vocabolario.fuori-elenco` (386 casi nei Tribunali locali). La previsione dirà in più che la voce esiste nel portale: nessun codice separato.

## 5. Design dell'interfaccia (punti 2–4 della sessione di redesign)

Zona di caricamento, «Decisioni» in alto, nomi leggibili delle regole. Non dipendono dai dati. Conviene farli dopo la scheda della previsione, perché la scheda cambia l'impaginazione della pagina dei risultati.

## 6. Materiale dalla cartella condivisa (serve te)

Modena come importato (con le schede fuse «fasc. 12;13»), Pisa, Adria-Rovigo, Udine, versioni complete di Imola, Savona, Archiginnasio e Trinity. Il file di Modena importato permetterebbe di chiudere la domanda «da quale file?» del punto 1 dell'email. Il portale ha oggi: Modena 5.230 schede, Pisa 1.409, Adria-Rovigo 674, Udine 261, Casanatense 241, Dicastero 195.
