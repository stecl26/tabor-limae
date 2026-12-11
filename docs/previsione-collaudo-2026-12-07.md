# Collaudo della previsione, un archivio alla volta (fotografia del 2026-12-07)

**Cosa misura.** La correttezza della macchina: per ogni archivio con almeno 20 schede si toglie l’archivio dal riferimento e si controlla se la previsione riconosce come `nuove` le voci che nel portale esistono solo in quell’archivio, e quante segnalazioni `simile` produce. **Non misura come si comporta l’import nel portale**: quello l’ha misurato la controprova (`docs/portale-controprova-2026-12-07.md`).

«Vere» = voci che nel portale senza l’archivio non esistono con quella forma esatta (spazi compresi). «Scarto» = (vere − previste nuove) / vere: una voce vera ma non prevista come nuova è una discordanza, di solito perché una forma quasi uguale esiste altrove (quindi, nella realtà, potrebbe creare un doppione).

| Archivio | Schede | Tipo | Distinte | Previste nuove | Vere | Scarto | Simili |
|---|---:|---|---:|---:|---:|---:|---:|
| Acqui Terme, Archivio Storico Diocesano | 88 | persona | 145 | 132 | 144 | 8,3 % | 12 |
| Acqui Terme, Archivio Storico Diocesano | 88 | luogo | 61 | 50 | 55 | 9,1 % | 5 |
| Acqui Terme, Archivio Storico Diocesano | 88 | organizzazione | 10 | 7 | 7 | 0,0 % | 0 |
| Acqui Terme, Archivio Storico Diocesano | 88 | soggettario | 13 | 0 | 0 | 0,0 % | 0 |
| Adria-Rovigo, Archivio della Diocesi | 674 | persona | 142 | 128 | 140 | 8,6 % | 12 |
| Adria-Rovigo, Archivio della Diocesi | 674 | luogo | 36 | 19 | 22 | 13,6 % | 3 |
| Adria-Rovigo, Archivio della Diocesi | 674 | organizzazione | 10 | 5 | 5 | 0,0 % | 0 |
| Adria-Rovigo, Archivio della Diocesi | 674 | soggettario | 16 | 0 | 0 | 0,0 % | 0 |
| Adria-Rovigo, Archivio della Diocesi | 674 | evento | 1 | 1 | 1 | 0,0 % | 0 |
| Archivio Storico Comunale di Velletri | 26 | luogo | 2 | 0 | 1 | 100,0 % | 1 |
| Archivio Storico Comunale di Velletri | 26 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Archivio Storico Comunale di Velletri | 26 | soggettario | 1 | 0 | 0 | 0,0 % | 0 |
| Archivio Storico del Dicastero per la Dottrina della Fede | 195 | persona | 236 | 227 | 232 | 2,2 % | 5 |
| Archivio Storico del Dicastero per la Dottrina della Fede | 195 | luogo | 105 | 23 | 38 | 39,5 % | 14 |
| Archivio Storico del Dicastero per la Dottrina della Fede | 195 | organizzazione | 4 | 1 | 1 | 0,0 % | 0 |
| Archivio Storico del Dicastero per la Dottrina della Fede | 195 | soggettario | 15 | 0 | 0 | 0,0 % | 0 |
| Biblioteca Casanatense | 241 | persona | 202 | 185 | 191 | 3,1 % | 5 |
| Biblioteca Casanatense | 241 | luogo | 7 | 2 | 3 | 33,3 % | 1 |
| Biblioteca Casanatense | 241 | organizzazione | 4 | 2 | 2 | 0,0 % | 0 |
| Biblioteca Casanatense | 241 | soggettario | 20 | 2 | 2 | 0,0 % | 0 |
| Bologna, Archivio Generale Arcivescovile | 113 | persona | 171 | 147 | 167 | 12,0 % | 20 |
| Bologna, Archivio Generale Arcivescovile | 113 | luogo | 52 | 22 | 22 | 0,0 % | 0 |
| Bologna, Archivio Generale Arcivescovile | 113 | organizzazione | 2 | 0 | 0 | 0,0 % | 0 |
| Bologna, Archivio Generale Arcivescovile | 113 | soggettario | 13 | 1 | 2 | 50,0 % | 1 |
| Bologna, Biblioteca Comunale dell’Archiginnasio | 69 | persona | 5 | 5 | 5 | 0,0 % | 0 |
| Bologna, Biblioteca Comunale dell’Archiginnasio | 69 | luogo | 7 | 0 | 0 | 0,0 % | 0 |
| Bologna, Biblioteca Comunale dell’Archiginnasio | 69 | organizzazione | 3 | 0 | 0 | 0,0 % | 0 |
| Bologna, Biblioteca Comunale dell’Archiginnasio | 69 | soggettario | 3 | 0 | 0 | 0,0 % | 0 |
| Concordia-Pordenone, Archivio Storico della diocesi | 48 | persona | 67 | 63 | 66 | 4,5 % | 3 |
| Concordia-Pordenone, Archivio Storico della diocesi | 48 | luogo | 11 | 4 | 6 | 33,3 % | 1 |
| Concordia-Pordenone, Archivio Storico della diocesi | 48 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Concordia-Pordenone, Archivio Storico della diocesi | 48 | soggettario | 3 | 0 | 0 | 0,0 % | 0 |
| Crema, Archivio Storico Diocesano | 59 | persona | 64 | 62 | 63 | 1,6 % | 1 |
| Crema, Archivio Storico Diocesano | 59 | luogo | 1 | 0 | 0 | 0,0 % | 0 |
| Crema, Archivio Storico Diocesano | 59 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Crema, Archivio Storico Diocesano | 59 | soggettario | 9 | 0 | 0 | 0,0 % | 0 |
| Ferrara, Archivio Storico Diocesano | 23 | persona | 22 | 22 | 22 | 0,0 % | 0 |
| Ferrara, Archivio Storico Diocesano | 23 | luogo | 11 | 8 | 8 | 0,0 % | 0 |
| Ferrara, Archivio Storico Diocesano | 23 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Ferrara, Archivio Storico Diocesano | 23 | soggettario | 2 | 0 | 0 | 0,0 % | 0 |
| Firenze, Archivio Arcivescovile | 28 | persona | 30 | 26 | 30 | 13,3 % | 4 |
| Firenze, Archivio Arcivescovile | 28 | luogo | 25 | 8 | 8 | 0,0 % | 0 |
| Firenze, Archivio Arcivescovile | 28 | organizzazione | 3 | 2 | 2 | 0,0 % | 0 |
| Firenze, Archivio Arcivescovile | 28 | soggettario | 11 | 0 | 0 | 0,0 % | 0 |
| Firenze, Archivio di Stato | 62 | persona | 71 | 54 | 59 | 8,5 % | 4 |
| Firenze, Archivio di Stato | 62 | luogo | 14 | 3 | 4 | 25,0 % | 0 |
| Firenze, Archivio di Stato | 62 | organizzazione | 15 | 6 | 7 | 14,3 % | 0 |
| Firenze, Archivio di Stato | 62 | soggettario | 9 | 0 | 0 | 0,0 % | 0 |
| Genova, Archivio di Stato | 24 | persona | 13 | 11 | 12 | 8,3 % | 1 |
| Genova, Archivio di Stato | 24 | luogo | 3 | 0 | 0 | 0,0 % | 0 |
| Genova, Archivio di Stato | 24 | organizzazione | 5 | 1 | 1 | 0,0 % | 0 |
| Genova, Archivio di Stato | 24 | soggettario | 7 | 0 | 0 | 0,0 % | 0 |
| Imola, Archivio Storico Diocesano | 173 | persona | 191 | 179 | 189 | 5,3 % | 10 |
| Imola, Archivio Storico Diocesano | 173 | luogo | 9 | 3 | 3 | 0,0 % | 0 |
| Imola, Archivio Storico Diocesano | 173 | organizzazione | 2 | 1 | 1 | 0,0 % | 0 |
| Imola, Archivio Storico Diocesano | 173 | soggettario | 11 | 0 | 0 | 0,0 % | 0 |
| Mantova, Biblioteca Comunale Teresiana | 370 | persona | 483 | 480 | 483 | 0,6 % | 3 |
| Mantova, Biblioteca Comunale Teresiana | 370 | luogo | 24 | 8 | 10 | 20,0 % | 2 |
| Mantova, Biblioteca Comunale Teresiana | 370 | organizzazione | 30 | 18 | 18 | 0,0 % | 0 |
| Mantova, Biblioteca Comunale Teresiana | 370 | soggettario | 4 | 0 | 0 | 0,0 % | 0 |
| Milano, Archivio di Stato | 42 | persona | 13 | 12 | 13 | 7,7 % | 1 |
| Milano, Archivio di Stato | 42 | luogo | 42 | 13 | 19 | 31,6 % | 4 |
| Milano, Archivio di Stato | 42 | organizzazione | 20 | 6 | 6 | 0,0 % | 0 |
| Milano, Archivio di Stato | 42 | soggettario | 13 | 0 | 0 | 0,0 % | 0 |
| Modena, Archivio di Stato | 5230 | persona | 5302 | 5134 | 5273 | 2,6 % | 138 |
| Modena, Archivio di Stato | 5230 | luogo | 869 | 683 | 735 | 7,1 % | 47 |
| Modena, Archivio di Stato | 5230 | organizzazione | 3 | 0 | 0 | 0,0 % | 0 |
| Modena, Archivio di Stato | 5230 | soggettario | 11 | 0 | 0 | 0,0 % | 0 |
| Napoli, Archivio Storico Diocesano | 367 | persona | 623 | 616 | 621 | 0,8 % | 4 |
| Napoli, Archivio Storico Diocesano | 367 | luogo | 106 | 50 | 60 | 16,7 % | 9 |
| Napoli, Archivio Storico Diocesano | 367 | organizzazione | 2 | 0 | 0 | 0,0 % | 0 |
| Napoli, Archivio Storico Diocesano | 367 | soggettario | 9 | 0 | 0 | 0,0 % | 0 |
| Oria, Archivio Storico Diocesano | 76 | persona | 113 | 112 | 113 | 0,9 % | 1 |
| Oria, Archivio Storico Diocesano | 76 | luogo | 10 | 4 | 4 | 0,0 % | 0 |
| Oria, Archivio Storico Diocesano | 76 | organizzazione | 1 | 0 | 1 | 100,0 % | 1 |
| Oria, Archivio Storico Diocesano | 76 | soggettario | 7 | 0 | 0 | 0,0 % | 0 |
| Parma, Archivio di Stato | 55 | persona | 20 | 16 | 17 | 5,9 % | 1 |
| Parma, Archivio di Stato | 55 | luogo | 2 | 0 | 0 | 0,0 % | 0 |
| Parma, Archivio di Stato | 55 | organizzazione | 3 | 0 | 1 | 100,0 % | 1 |
| Parma, Archivio di Stato | 55 | soggettario | 5 | 0 | 0 | 0,0 % | 0 |
| Pavia, Archivio Storico Civico | 53 | persona | 86 | 84 | 86 | 2,3 % | 2 |
| Pavia, Archivio Storico Civico | 53 | luogo | 1 | 0 | 0 | 0,0 % | 0 |
| Pavia, Archivio Storico Civico | 53 | organizzazione | 5 | 3 | 3 | 0,0 % | 0 |
| Pavia, Archivio Storico Civico | 53 | soggettario | 6 | 0 | 0 | 0,0 % | 0 |
| Pisa, Archivio Storico Diocesano | 1409 | persona | 1909 | 1667 | 1902 | 12,4 % | 235 |
| Pisa, Archivio Storico Diocesano | 1409 | luogo | 403 | 276 | 328 | 15,9 % | 49 |
| Pisa, Archivio Storico Diocesano | 1409 | organizzazione | 175 | 156 | 158 | 1,3 % | 2 |
| Pisa, Archivio Storico Diocesano | 1409 | soggettario | 17 | 0 | 0 | 0,0 % | 0 |
| Reggio Emilia, Archivio Diocesano | 113 | persona | 121 | 108 | 120 | 10,0 % | 12 |
| Reggio Emilia, Archivio Diocesano | 113 | luogo | 67 | 26 | 33 | 21,2 % | 5 |
| Reggio Emilia, Archivio Diocesano | 113 | organizzazione | 5 | 2 | 2 | 0,0 % | 0 |
| Reggio Emilia, Archivio Diocesano | 113 | soggettario | 15 | 0 | 0 | 0,0 % | 0 |
| Reggio Emilia, Archivio Diocesano | 113 | evento | 1 | 1 | 1 | 0,0 % | 0 |
| Savona-Noli, Archivio Storico Diocesano | 82 | persona | 246 | 228 | 241 | 5,4 % | 12 |
| Savona-Noli, Archivio Storico Diocesano | 82 | luogo | 37 | 22 | 24 | 8,3 % | 2 |
| Savona-Noli, Archivio Storico Diocesano | 82 | organizzazione | 14 | 8 | 9 | 11,1 % | 1 |
| Savona-Noli, Archivio Storico Diocesano | 82 | soggettario | 14 | 1 | 1 | 0,0 % | 0 |
| Savona-Noli, Archivio Storico Diocesano | 82 | evento | 1 | 1 | 1 | 0,0 % | 0 |
| Torino, Archivio di Stato | 186 | persona | 513 | 478 | 506 | 5,5 % | 27 |
| Torino, Archivio di Stato | 186 | luogo | 152 | 92 | 114 | 19,3 % | 19 |
| Torino, Archivio di Stato | 186 | organizzazione | 5 | 2 | 4 | 50,0 % | 1 |
| Torino, Archivio di Stato | 186 | soggettario | 9 | 0 | 0 | 0,0 % | 0 |
| Torre Pellice, Archivio della Società di Studi Valdesi | 64 | persona | 60 | 56 | 58 | 3,4 % | 2 |
| Torre Pellice, Archivio della Società di Studi Valdesi | 64 | luogo | 4 | 1 | 1 | 0,0 % | 0 |
| Torre Pellice, Archivio della Società di Studi Valdesi | 64 | organizzazione | 2 | 0 | 0 | 0,0 % | 0 |
| Torre Pellice, Archivio della Società di Studi Valdesi | 64 | soggettario | 11 | 0 | 0 | 0,0 % | 0 |
| Trinity College Dublin | 54 | persona | 661 | 625 | 650 | 3,8 % | 25 |
| Trinity College Dublin | 54 | luogo | 211 | 112 | 130 | 13,8 % | 18 |
| Trinity College Dublin | 54 | organizzazione | 39 | 6 | 6 | 0,0 % | 0 |
| Trinity College Dublin | 54 | soggettario | 14 | 0 | 0 | 0,0 % | 0 |
| Udine, Archivi Storici dell'Arcidiocesi | 261 | persona | 544 | 488 | 542 | 10,0 % | 53 |
| Udine, Archivi Storici dell'Arcidiocesi | 261 | luogo | 102 | 87 | 94 | 7,4 % | 4 |
| Udine, Archivi Storici dell'Arcidiocesi | 261 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Udine, Archivi Storici dell'Arcidiocesi | 261 | soggettario | 12 | 0 | 0 | 0,0 % | 0 |
| Venezia, Archivio del Patriarcato | 128 | persona | 151 | 132 | 146 | 9,6 % | 12 |
| Venezia, Archivio del Patriarcato | 128 | luogo | 1 | 0 | 0 | 0,0 % | 0 |
| Venezia, Archivio del Patriarcato | 128 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Venezia, Archivio del Patriarcato | 128 | soggettario | 10 | 0 | 0 | 0,0 % | 0 |
| Venezia, Archivio di Stato | 66 | persona | 56 | 50 | 53 | 5,7 % | 3 |
| Venezia, Archivio di Stato | 66 | luogo | 27 | 5 | 9 | 44,4 % | 4 |
| Venezia, Archivio di Stato | 66 | organizzazione | 1 | 0 | 0 | 0,0 % | 0 |
| Venezia, Archivio di Stato | 66 | soggettario | 7 | 0 | 0 | 0,0 % | 0 |

## Le discordanze, per tipo, classe e motivo

| Tipo · classe · motivo | Voci |
|---|---:|
| persona · simile · qualificazione | 402 |
| persona · simile · distanza | 206 |
| luogo · simile · qualificazione | 124 |
| luogo · simile · distanza | 64 |
| luogo · uguale-a-meno-di · spazi | 14 |
| luogo · uguale-a-meno-di · maiuscole-accenti | 7 |
| organizzazione · simile · distanza | 6 |
| persona · uguale-a-meno-di · ordine-nome | 4 |
| persona · uguale-a-meno-di · spazi | 3 |
| organizzazione · uguale-a-meno-di · spazi | 2 |
| persona · uguale-a-meno-di · punteggiatura | 2 |
| soggettario · simile · distanza | 1 |
| luogo · uguale-a-meno-di · punteggiatura | 1 |

## Scarti oltre il 2 %

- Acqui Terme, Archivio Storico Diocesano / persona: 8,3 %
- Acqui Terme, Archivio Storico Diocesano / luogo: 9,1 %
- Adria-Rovigo, Archivio della Diocesi / persona: 8,6 %
- Adria-Rovigo, Archivio della Diocesi / luogo: 13,6 %
- Archivio Storico del Dicastero per la Dottrina della Fede / persona: 2,2 %
- Archivio Storico del Dicastero per la Dottrina della Fede / luogo: 39,5 %
- Biblioteca Casanatense / persona: 3,1 %
- Bologna, Archivio Generale Arcivescovile / persona: 12,0 %
- Concordia-Pordenone, Archivio Storico della diocesi / persona: 4,5 %
- Concordia-Pordenone, Archivio Storico della diocesi / luogo: 33,3 %
- Firenze, Archivio Arcivescovile / persona: 13,3 %
- Firenze, Archivio di Stato / persona: 8,5 %
- Firenze, Archivio di Stato / organizzazione: 14,3 %
- Genova, Archivio di Stato / persona: 8,3 %
- Imola, Archivio Storico Diocesano / persona: 5,3 %
- Mantova, Biblioteca Comunale Teresiana / luogo: 20,0 %
- Milano, Archivio di Stato / persona: 7,7 %
- Milano, Archivio di Stato / luogo: 31,6 %
- Modena, Archivio di Stato / persona: 2,6 %
- Modena, Archivio di Stato / luogo: 7,1 %
- Napoli, Archivio Storico Diocesano / luogo: 16,7 %
- Parma, Archivio di Stato / persona: 5,9 %
- Pavia, Archivio Storico Civico / persona: 2,3 %
- Pisa, Archivio Storico Diocesano / persona: 12,4 %
- Pisa, Archivio Storico Diocesano / luogo: 15,9 %
- Reggio Emilia, Archivio Diocesano / persona: 10,0 %
- Reggio Emilia, Archivio Diocesano / luogo: 21,2 %
- Savona-Noli, Archivio Storico Diocesano / persona: 5,4 %
- Savona-Noli, Archivio Storico Diocesano / luogo: 8,3 %
- Savona-Noli, Archivio Storico Diocesano / organizzazione: 11,1 %
- Torino, Archivio di Stato / persona: 5,5 %
- Torino, Archivio di Stato / luogo: 19,3 %
- Torre Pellice, Archivio della Società di Studi Valdesi / persona: 3,4 %
- Trinity College Dublin / persona: 3,8 %
- Trinity College Dublin / luogo: 13,8 %
- Udine, Archivi Storici dell'Arcidiocesi / persona: 10,0 %
- Udine, Archivi Storici dell'Arcidiocesi / luogo: 7,4 %
- Venezia, Archivio del Patriarcato / persona: 9,6 %
- Venezia, Archivio di Stato / persona: 5,7 %
- Venezia, Archivio di Stato / luogo: 44,4 %

## Discordanze (prime 15 per archivio)

### Acqui Terme, Archivio Storico Diocesano (17)

- persona: «Caterina (moglie di Rava, Enrico) » → simile (qualificazione) di «Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3c2d0d06-48b0-4cb8-bcce-149ce4ea2ec4/x))
- persona: «Caterina (moglie di Ghilardi, Giacomo)» → simile (qualificazione) di «Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/5299effa-7c9c-461d-ad29-8b3f86cb66ce/x))
- persona: «Maria (moglie di Fallabrini, Pietro)» → simile (qualificazione) di «Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ea9eba6e-6af0-4e94-a72b-6be98b717d29/x))
- persona: «Margherita (moglie di Pastorino, Bernardino)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2c4a84cb-66c5-4cd8-ad6c-45b90ad0544c/x))
- persona: «Margherita (del fu Grattarola, Antonio, da Cavatore)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e3667b91-990c-47bc-8d66-8184bac8b315/x))
- persona: «Costa, Antonio (da Castelnuovo Belbo)» → simile (qualificazione) di «Costa, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4e1c516a-5d04-4c35-8436-ce55f21d6805/x))
- persona: «Isabella (moglie di Bonsilia, Guido Francesco) » → simile (qualificazione) di «Isabella» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7f2c1b61-f041-4970-ab18-6d38aa1b0487/x))
- persona: «Caterina (moglie di Perochio, Alessandro)» → simile (qualificazione) di «Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/478a1100-7a25-46a4-858c-ec488490d6fe/x))
- persona: «Margherita (moglie di Pistone, Giacomo)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/1a8ba65c-39aa-4a6d-b12a-f6f15afc6d78/x))
- persona: «Martini, Francesco (fra)» → simile (qualificazione) di «Martini, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/65c51c88-53e2-44e5-9aa5-4617108d07a7/x))
- persona: «Margherita (moglie di Tadello, Antonio)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/85a82d84-f206-4d86-be7d-efe16a8fb5bd/x))
- persona: «Garbero, Francesco» → simile (distanza) di «Barberi, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a56f76fe-5d0d-424f-b39f-f30eafb34563/x))
- luogo: «Acqui Terme (Alessandria)» → simile (qualificazione) di «Acqui Terme» ([scheda](https://inquisition.arianna4.cloud/patrimonio/505aab0a-f2c3-42fe-b4bb-e2c85b6a2142/x))
- luogo: «Nizza Monferrato (Asti)» → simile (qualificazione) di «Nizza Monferrato» ([scheda](https://inquisition.arianna4.cloud/patrimonio/efff3707-6a23-4273-81bb-1d599dadba8d/x))
- luogo: «Verzuolo (Cuneo)» → simile (qualificazione) di «Verzuolo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f180cb09-e80e-4b52-ab21-16b8d31e5887/x))

### Adria-Rovigo, Archivio della Diocesi (15)

- persona: «Ferrato, Domenico» → simile (distanza) di «Ferranti, Domenico», «Ferrari, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/92b1b06c-40e9-4a74-bb39-2f3afd7580ce/x))
- persona: «Lucrezia (vedova di Marzaro, Giovanni)» → simile (qualificazione) di «Lucrezia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/950947ab-4fd2-4b1e-b4a2-c3b72de05ebc/x))
- persona: «Mazzarelli, Domenico» → simile (distanza) di «Muzzarelli, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b3333f1f-e65d-4604-8139-8e7c0217e6fb/x))
- persona: «Ferrarese, Domenico» → simile (distanza) di «Ferraresi, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7850d59d-b355-4d19-baea-97cb6eced7af/x))
- persona: «Ferrari, Alessandro» → simile (distanza) di «Carrari, Alessandro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2a08ffc5-dc76-42fb-8a63-1d0cc5835790/x))
- persona: «Ferrari, Domenico (figlio di Ferrari, Alessandro)» → simile (qualificazione) di «Ferrari, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2a08ffc5-dc76-42fb-8a63-1d0cc5835790/x))
- persona: «Basilio (da Napoli)» → simile (qualificazione) di «Basilio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/24b09d7d-c19d-4a62-9341-8a600da6d8ff/x))
- persona: «Archieri, Giovanni Maria» → simile (distanza) di «Banchieri, Giovanni Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/50ab8399-4663-467e-9e3e-0013489dc319/x))
- persona: «Paola (sorella di Morini, Giovanna)» → simile (qualificazione) di «Paola» ([scheda](https://inquisition.arianna4.cloud/patrimonio/93bdf77c-5b48-4fe9-b4e8-387d4a9b2a91/x))
- persona: «Pellini, Paolo» → simile (distanza) di «Mellina, Paolo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/dd559a3f-8ccd-4731-a009-32f7277b6ceb/x))
- persona: «Delaiti, Giacomo» → simile (distanza) di «Delfini, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3a293e36-dd99-468e-a7a3-6ba32f03a3c8/x))
- persona: «Antonia (moglie di Bonato, Giovanni Giacomo)» → simile (qualificazione) di «Antonia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7dff53e5-d662-4e8d-9f5a-9a0f9e42acfc/x))
- luogo: «Canda» → simile (distanza) di «Candia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/aef7a1cd-a3b4-4caa-9ec4-09d651f8d7a8/x))
- luogo: «Canale» → simile (distanza) di «Casale» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7d4960ea-f22d-441f-be36-6ea255ae1339/x))
- luogo: «Legnago» → simile (qualificazione) di «Legnago (Verona)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9bbbdcdd-9f35-43ae-ba17-548d7a95c27f/x))

### Archivio Storico Comunale di Velletri (1)

- luogo: «Conca (Latina)» → simile (qualificazione) di «Conca» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ab578ea4-6b85-42c1-aa0d-224602b2bf60/x))

### Archivio Storico del Dicastero per la Dottrina della Fede (20)

- persona: «Carranza, Bartolomé (arcivescovo)» → simile (qualificazione) di «Carranza, Bartolomé» ([scheda](https://inquisition.arianna4.cloud/patrimonio/74feb1db-07e3-40a8-a9f3-dd6378153a34/x))
- persona: «Urbano VIII (Barbrini, Maffeo Vincenzo; papa)» → simile (distanza) di «Urbano VIII (Barberini, Maffeo Vincenzo; papa)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0abbfc87-ea30-40d0-a0f7-93422e1e7e07/x))
- persona: «Manzini, Giovanni Battista (comendatore)» → simile (qualificazione) di «Manzini, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d5b7112d-6cc2-447a-9c3a-a8233c0f0041/x))
- persona: «Anna (santa)» → simile (qualificazione) di «Anna» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d3cb962a-d00b-4942-8d71-2fd83592f413/x))
- persona: «Ferrero, Vincenzo Maria (inquisitore)» → simile (qualificazione) di «Ferrero, Vincenzo Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d3cb962a-d00b-4942-8d71-2fd83592f413/x))
- luogo: «Ragusa (Croazia)» → simile (qualificazione) di «Ragusa» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e880504a-e09a-40bc-8eb1-3800100fb6ae/x))
- luogo: «Bruxelles (Belgio)» → simile (qualificazione) di «Bruxelles» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cf227704-a94e-46da-a323-7c04ad640238/x))
- luogo: «Conca» → simile (qualificazione) di «Conca (Latina)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cfa5e861-28a6-4857-9418-bb9b4a6e8e65/x))
- luogo: « Velletri» → uguale-a-meno-di (spazi) di «Velletri» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0abbfc87-ea30-40d0-a0f7-93422e1e7e07/x))
- luogo: «Magdeburg (Germania)» → simile (qualificazione) di «Magdeburg» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0abbfc87-ea30-40d0-a0f7-93422e1e7e07/x))
- luogo: «Lyon (Francia)» → simile (qualificazione) di «Lyon» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9fe8ddd3-783d-4d87-9201-b237be5a86a1/x))
- luogo: «Matelica» → simile (qualificazione) di «Matelica (Macerata)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9fe8ddd3-783d-4d87-9201-b237be5a86a1/x))
- luogo: «Montepulciano» → simile (qualificazione) di «Montepulciano (Siena)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d5b7112d-6cc2-447a-9c3a-a8233c0f0041/x))
- luogo: «Rossano» → simile (distanza) di «Fossano» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d5b7112d-6cc2-447a-9c3a-a8233c0f0041/x))
- luogo: «Sezze» → simile (qualificazione) di «Sezze (Latina)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/c3960592-3b51-4986-955f-7978d82d1725/x))

### Biblioteca Casanatense (7)

- persona: «Ricci, Giovanni Battista (cursore)» → simile (qualificazione) di «Ricci, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3c30807b-bcaa-406e-810f-ad436c96b792/x))
- persona: «Ludovisi, Ludovico (cardinale)» → simile (distanza) di «Lodovisi, Ludovico (cardinale)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b8c6fbc7-3c76-46de-adc4-2e76c303c2be/x))
- persona: «Speroni, Alessandro (notaio)» → simile (qualificazione) di «Speroni, Alessandro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2e7d9980-f7c7-422e-908e-7495e3eacb31/x))
- persona: «Nerli, Francesco (cardinale)» → simile (qualificazione) di «Nerli, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b15ee274-5298-4123-a82f-57ce84d9c8a6/x))
- persona: «Bartoli, Giuseppe (notaio)» → simile (qualificazione) di «Bartoli, Giuseppe», «Bartoli, Giuseppe » ([scheda](https://inquisition.arianna4.cloud/patrimonio/bfe917d8-5e78-43fd-a869-b56c91a01291/x))
- persona: «Vergerio, Pier Paolo» → uguale-a-meno-di (spazi) di «Vergerio, Pier Paolo  » ([scheda](https://inquisition.arianna4.cloud/patrimonio/6e790904-f191-4baa-93b1-39367113ec4f/x))
- luogo: «Fiandra» → simile (distanza) di «Fiandre» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6e790904-f191-4baa-93b1-39367113ec4f/x))

### Bologna, Archivio Generale Arcivescovile (21)

- persona: «Bersani, Margherita» → simile (distanza) di «Bertani, Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/bff7e3bc-ae34-474e-bdf3-09dbd195b5c6/x))
- persona: «Bavieri, Margherita» → simile (distanza) di «Barbieri, Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f68e1684-73f7-4d02-aad1-722e0f334a75/x))
- persona: «Magnani, Francesco (sec. XVII)» → simile (qualificazione) di «Magnani, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2faa8b4e-18da-4a17-81a3-9083f7c39400/x))
- persona: «Monti, Giacomo (sec. XVII)» → simile (qualificazione) di «Monti, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/393b3679-55dd-4677-8379-2c980f590f97/x))
- persona: «Franerini, Giacomo» → simile (distanza) di «Franchini, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/52d8625d-5831-45a7-912c-afc973807f1e/x))
- persona: «Mariani, Mario» → simile (distanza) di «Marisani, Mario» ([scheda](https://inquisition.arianna4.cloud/patrimonio/52d8625d-5831-45a7-912c-afc973807f1e/x))
- persona: «Ferrari, Francesco (sec. XVII)» → simile (qualificazione) di «Ferrari, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/49c339cb-62b2-4f02-9e68-10d71e230c09/x))
- persona: «Gamberini, Francesco» → simile (distanza) di «Barberini, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/49c339cb-62b2-4f02-9e68-10d71e230c09/x))
- persona: «Ricci, Antonio (sec. XVII)» → simile (qualificazione) di «Ricci, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/49c339cb-62b2-4f02-9e68-10d71e230c09/x))
- persona: «Bernardi, Carlo» → simile (distanza) di «Leonardi, Carlo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b07bc2d5-ed8e-445c-a9d2-656bf5fab1ce/x))
- persona: «Sartori, Giuseppe (sec. XVII)» → simile (qualificazione) di «Sartori, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4cc333af-2106-4b95-98ca-3c8750465528/x))
- persona: «Rusconi, Domenico» → simile (distanza) di «Mosconi, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e35dc2a5-a35d-4c4d-8104-caa2c6cd5487/x))
- persona: «Nannini, Giovanni Battista» → simile (distanza) di «Manzini, Giovanni Battista», «Bandini, Giovanni Battista», «Candini, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ed9df7f7-8c64-4011-9d28-5b1ba8782266/x))
- persona: «Fontana, Antonio (secc. XVII-XVIII)» → simile (qualificazione) di «Fontana, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f349055f-7aaf-41c8-8187-8150eda619e4/x))
- persona: «Riccioli, Giovanni Battista» → simile (distanza) di «Coccioli, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/484e7e84-e7d6-42ed-8eb6-871c74cbcd90/x))

### Concordia-Pordenone, Archivio Storico della diocesi (5)

- persona: «Scandella, Domenico (Menocchio)» → simile (qualificazione) di «Scandella, Domenico  » ([scheda](https://inquisition.arianna4.cloud/patrimonio/8b3cfea4-ff90-4e15-9c7d-715be5a1d382/x))
- persona: «Lucia (la Stregazza)» → simile (qualificazione) di «Lucia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/343e90ca-0f30-4c65-9059-637aa3ccb568/x))
- persona: «Bartolino, Giuseppe» → simile (distanza) di «Bartoli, Giuseppe», «Bartoli, Giuseppe » ([scheda](https://inquisition.arianna4.cloud/patrimonio/266981f4-8b02-4a91-a9e4-a94314ec412e/x))
- luogo: «Marano» → simile (distanza) di «Marino», «Morano» ([scheda](https://inquisition.arianna4.cloud/patrimonio/06f96b16-fdfe-4511-a801-2b1b065d15ef/x))
- luogo: «Sacile» → uguale-a-meno-di (spazi) di «Sacile » ([scheda](https://inquisition.arianna4.cloud/patrimonio/266981f4-8b02-4a91-a9e4-a94314ec412e/x))

### Crema, Archivio Storico Diocesano (1)

- persona: «Moratti, Caterina» → simile (distanza) di «Poretti, Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/1937f624-77a4-407b-9b49-496744b22f7b/x))

### Firenze, Archivio Arcivescovile (4)

- persona: «Lucrezia (figlia di Marini, Benedetto, moglie di Giovanni)» → simile (qualificazione) di «Lucrezia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/87127827-4a02-4f57-a571-cb1a5dd63fa5/x))
- persona: «Valentini, Giovanni (fra, da Marostica)» → simile (qualificazione) di «Valentini, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/da6f566f-efc3-4298-a2bd-fcf131c6b570/x))
- persona: «Lorenzo (figlio di Giacomo, da Pontassieve)» → simile (qualificazione) di «Lorenzo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/fe397973-d304-4ea8-8387-9060b011dd56/x))
- persona: «Calvelli, Francesco» → simile (distanza) di «Favelli, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/c7a2070e-efd2-4334-b5f5-b63e77b462b8/x))

### Firenze, Archivio di Stato (7)

- persona: «Giorgi, Agostino » → uguale-a-meno-di (spazi) di «Giorgi, Agostino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/774c442e-e3fa-4d96-a281-a5954c11d9e8/x))
- persona: «Lodovisi, Ludovico (cardinale)» → simile (distanza) di «Ludovisi, Ludovico (cardinale)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/32c7a356-a5b4-487c-a2f9-3b8708e5509a/x))
- persona: «Cavallo, Bartolomeo» → simile (distanza) di «Capallo, Bartolomeo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4245c772-b171-45c6-9f01-32bccaa57471/x))
- persona: «Nerli, Francesco» → simile (qualificazione) di «Nerli, Francesco (cardinale)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4245c772-b171-45c6-9f01-32bccaa57471/x))
- persona: «Baroni, Girolamo» → simile (qualificazione) di «Baroni, Girolamo (fra, da Lugo)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f3a4a779-0595-40c0-a1b3-515a948ad2be/x))
- luogo: «Firenze » → uguale-a-meno-di (spazi) di «Firenze» ([scheda](https://inquisition.arianna4.cloud/patrimonio/20abf776-be17-4e8b-9613-0fd2dacad10e/x))
- organizzazione: «
Inquisizione di Pisa» → uguale-a-meno-di (spazi) di «Inquisizione di Pisa» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f3a4a779-0595-40c0-a1b3-515a948ad2be/x))

### Genova, Archivio di Stato (1)

- persona: «Cermelli, Agostino» → simile (qualificazione) di «Cermelli, Agostino (fra, da Alessandria)», «Cermelli, Agostino (inquisitore)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e34b922f-97fe-4d2c-a872-f2bbcf914d53/x))

### Imola, Archivio Storico Diocesano (10)

- persona: «Cassani, Francesco» → simile (distanza) di «Caldani, Francesco», «Tassoni, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/08c3ce2a-baac-440f-9436-b7b860b3f65b/x))
- persona: «Vandini, Francesco» → simile (distanza) di «Tardini, Francesco», «Vannini, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/30f65115-3b96-429a-94ff-058be095996c/x))
- persona: «Ferranti, Domenico» → simile (distanza) di «Ferrari, Domenico», «Ferrato, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b6c16520-4476-4e08-a3a8-6012b3e396ac/x))
- persona: «Ricci, Domenico (Mascarini, Domenico)» → simile (qualificazione) di «Ricci, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a293ca51-3922-4f36-abde-50068d20c5aa/x))
- persona: «Costa, Domenica» → simile (qualificazione) di «Costa, Domenica (Zibordi, Domenica)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/aed6e2bc-3c69-45ee-9235-b983589e7e00/x))
- persona: «Broccardi, Caterina» → simile (distanza) di «[Riccardi], Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7f1a4cfb-c329-4eeb-8958-2f19e96af997/x))
- persona: «Carradori, Alessandro» → simile (distanza) di «Carrari, Alessandro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ec6c4d00-2bf0-4e94-8d3c-4826a059a838/x))
- persona: «Zanelli, Antonio» → simile (distanza) di «Vandelli, Antonio», «Cancelli, Antonio», «Cantelli, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/c50ccd53-e465-4a62-a58d-4435e34ec627/x))
- persona: «Martini, Giovanni Battista» → simile (distanza) di «Manzini, Giovanni Battista», «Tartini, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0810edac-3111-4caf-acad-ff57dd65aea3/x))
- persona: «Palianti, Giuseppe» → simile (distanza) di «Taliani, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0810edac-3111-4caf-acad-ff57dd65aea3/x))

### Mantova, Biblioteca Comunale Teresiana (5)

- persona: «Todeschini, Ermenegildo (Possessore)» → simile (qualificazione) di «Todeschini, Ermenegildo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cca9e86b-a550-4b07-8e64-45f9a490eafb/x))
- persona: «Norsa, Lazzaro (Possessore)» → simile (qualificazione) di «Norsa, Lazzaro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e9ea3dc0-e874-41ea-8f37-f04fce8d62f9/x))
- persona: «Vendramini, Giovanni (Editore/stampatore)» → simile (qualificazione) di «Vendramini, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9be2be2e-a844-4056-8f25-f1cc1a46c8c5/x))
- luogo: «Soncino (Cremona)» → simile (qualificazione) di «Soncino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/802f8928-a867-444d-9f0a-07e0c86b49a5/x))
- luogo: «Praga» → simile (distanza) di «Praha» ([scheda](https://inquisition.arianna4.cloud/patrimonio/28405b2c-56d4-46ca-940f-aa1fb054908a/x))

### Milano, Archivio di Stato (7)

- persona: «Ribrocco, Giovanni Francesco» → simile (distanza) di «Rimbrocco, Giovanni Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f817d232-7eb2-4a50-81e3-0433bd669abc/x))
- luogo: «Colorno (Parma)» → simile (qualificazione) di «Colorno» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0682834f-90bf-4f7f-b2a2-a991c10435d1/x))
- luogo: «Casalmaggiore (Cremona)» → simile (qualificazione) di «Casalmaggiore» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0682834f-90bf-4f7f-b2a2-a991c10435d1/x))
- luogo: «Wien   » → uguale-a-meno-di (spazi) di «Wien» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7d3febd7-5bdf-4699-81be-8f5794868801/x))
- luogo: «Svizzera   » → uguale-a-meno-di (spazi) di «Svizzera» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f817d232-7eb2-4a50-81e3-0433bd669abc/x))
- luogo: «Pallanza (Verbania)» → simile (qualificazione) di «Pallanza» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f817d232-7eb2-4a50-81e3-0433bd669abc/x))
- luogo: «Carpi (Modena)» → simile (qualificazione) di «Carpi» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6bf76507-24a2-45be-8ad9-ac7dd20bbe77/x))

### Modena, Archivio di Stato (191)

- persona: «Carrari, Alessandro» → simile (distanza) di «Carradori, Alessandro», «Ferrari, Alessandro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6fdef440-75a6-4788-bacc-d261a605f2e9/x))
- persona: «Manzoli, Francesco» → simile (distanza) di «Mazzola, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6b2bed7a-2612-45fb-8003-f4023a40fa87/x))
- persona: «Caldani, Francesco» → simile (distanza) di «Cassani, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/aa51b508-4f13-4d48-a21f-560d11ddf880/x))
- persona: «Tassoni, Francesco» → simile (distanza) di «Cassani, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/1913635c-8c5f-4910-82a1-50f593897b97/x))
- persona: «Martini, Francesco» → simile (qualificazione) di «Martini, Francesco (fra)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/5043ea72-9e58-486c-aa2c-b7756da4771c/x))
- persona: «Moretti, Pietro» → simile (distanza) di «Fioretti, Pietro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/939e5733-1a8c-4fea-81c4-9989e6230500/x))
- persona: «Ferrari, Lorenzo» → simile (qualificazione) di «Ferrari, Lorenzo (soldato)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/65c1efc3-fb0a-413b-afb8-3011865a60a3/x))
- persona: «Bertani, Margherita» → simile (distanza) di «Bersani, Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f33b6197-3441-4e27-8b33-8fd512e09c1e/x))
- persona: «Barbieri, Giacomo» → simile (distanza) di «Barbera, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3af3e5f6-0e9a-4a13-b6fb-9ed85810fb3e/x))
- persona: «Morandi, Antonio» → simile (distanza) di «Morandin, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/dfbaef7b-86c3-4459-89c0-ff3b5b19935f/x))
- persona: «Fontana, Domenico» → simile (qualificazione) di «Fontana, Domenico (frate)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/236bfaf1-1ec3-460d-bb23-96884d01bc21/x))
- persona: «Vannini, Francesco» → simile (distanza) di «Vandini, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e19b599d-a0c2-4891-9520-0bb79e709f40/x))
- persona: «Ferrari, Giovanni Andrea» → simile (distanza) di «Ferrario, Giovanni Andrea» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b0c0369e-7554-4623-a3d2-75b45e5d87d7/x))
- persona: «Rimondi, Lucrezia» → simile (distanza) di «Raimondi, Lucrezia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b2d4373a-47f4-4bcb-91d6-b7c470fb435f/x))
- persona: «Manzini, Giovanni Battista» → simile (qualificazione) di «Manzini, Giovanni Battista (comendatore)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/22995eae-5df9-4180-bf23-c8f9649b5e0a/x))

### Napoli, Archivio Storico Diocesano (15)

- persona: «Schiavona, Caterina» → uguale-a-meno-di (ordine-nome) di «Caterina schiavona» ([scheda](https://inquisition.arianna4.cloud/patrimonio/48301efa-4261-4708-88ea-027a9c7a99ae/x))
- persona: «Catalano, Giuseppe» → simile (distanza) di «Catalani, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/1581b1e6-784b-4899-ad32-6e51d8205236/x))
- persona: «Ferrario, Giovanni Andrea» → simile (distanza) di «Ferrari, Giovanni Andrea» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7fa6109c-00c7-4786-863b-65cc8d5a5d46/x))
- persona: «Capallo, Bartolomeo» → simile (distanza) di «Cavallo, Bartolomeo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/aeaf9866-7d81-4588-843a-a59daa8cb74d/x))
- persona: «Zannino, Nicola» → simile (distanza) di «Vannino, Nicola» ([scheda](https://inquisition.arianna4.cloud/patrimonio/79ce6edc-9a94-4851-b2d0-d88b07806386/x))
- luogo: «Tunisi» → simile (distanza) di «Tunis» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ccdcc744-09aa-434e-a160-a976ee65346b/x))
- luogo: «Cassano» → simile (qualificazione) di «Cassano (Polinago)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/661885d0-2f29-4a3a-8ef3-f74f9a1e39e4/x))
- luogo: «Montesarchio» → simile (qualificazione) di «Montesarchio (Benevento)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f78023e6-b40a-438d-accf-ddbe5360dbb2/x))
- luogo: «Algeri» → simile (distanza) di «Alger» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7f8b83fe-bfa7-4957-bbe3-6f3fb050c80d/x))
- luogo: «Torre del Greco» → simile (qualificazione) di «Torre del Greco (Napoli)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/56f10582-d5da-45c7-9d6b-8b5101a5cfdf/x))
- luogo: «Candia» → simile (distanza) di «Canda» ([scheda](https://inquisition.arianna4.cloud/patrimonio/656ea8ce-6982-46cd-8fdf-44493be015de/x))
- luogo: «Paola» → simile (qualificazione) di «Paola (Cosenza)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/00f91ba0-e4f3-4bf7-9fa3-7eb7aa68e47f/x))
- luogo: «Saragozza» → simile (distanza) di «Saragoza» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2f7c0876-537f-4a02-9577-d936ac1dc25c/x))
- luogo: «L'Aquila» → uguale-a-meno-di (punteggiatura) di «L’Aquila» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9ce022b7-b7e6-4b38-aeff-ec9536211034/x))
- luogo: «Forino» → simile (distanza) di «Torino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6993ff68-1338-4c7e-83c4-b40607700fe1/x))

### Oria, Archivio Storico Diocesano (2)

- persona: «Carbone, Francesco» → simile (distanza) di «Barbone, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/65c34d2c-8224-47ba-abd4-409ae9a88cef/x))
- organizzazione: «Inquisizione di Oria» → simile (distanza) di «Inquisizione di Roma» ([scheda](https://inquisition.arianna4.cloud/patrimonio/df9ed567-a069-42f2-9681-02a1878625f3/x))

### Parma, Archivio di Stato (2)

- persona: «Bortesi, Giacomo» → simile (distanza) di «Cortesi, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3f117714-00aa-494b-a3a5-9bdf96400033/x))
- organizzazione: «Inquizione di Piacenza» → simile (distanza) di «Inquisizione di Piacenza» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b28e734d-6f02-41d7-8853-077f9d8eaa89/x))

### Pavia, Archivio Storico Civico (2)

- persona: «Bartolomeo» → simile (qualificazione) di «Bartolomeo (da Visignano)», «Bartolomeo (del fu Corsini, Bastiano, da Cascina)», «Bartolomeo (del fu Giovanni, da Lucca)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a411107f-b72e-4a0a-b18d-050b93021ac0/x))
- persona: «Pietro Maria» → simile (qualificazione) di «Pietro Maria (di Battistoni, Battista, Berti, Jacopo di, da Metulla)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/198ee7fb-aa46-4d8e-9c18-0f068bfb064c/x))

### Pisa, Archivio Storico Diocesano (289)

- persona: «Antonio (di Pietro, da Bordeaux)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/da14d2d8-62d1-4cac-b29b-5f5cfa557267/x))
- persona: «Antonio (fra, da Pistoia)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/76bf2808-ffa7-45fd-9678-5c30122c496c/x))
- persona: «Maria (di Domenico, da Capraia)» → simile (qualificazione) di «Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/33081b8c-6547-4bed-8291-442d629be423/x))
- persona: «Michele (dom)» → simile (qualificazione) di «Michele» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2c9ab54c-2866-4d3d-b4a5-d66113afa060/x))
- persona: «Francesco (fra, perugino)» → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9dd18314-1981-49e4-a709-379e47a98e7e/x))
- persona: «Lucrezia (di Peloso, Girolamo del, fiorentina)» → simile (qualificazione) di «Lucrezia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6678dd8b-698b-4752-8eb7-fecd1fc5aed7/x))
- persona: «Lorenzo (fra, da Pietrasanta)» → simile (qualificazione) di «Lorenzo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/785eb084-9c7c-4c9f-adec-1935b32a9ae0/x))
- persona: «Lorenzo (fra, pisano)» → simile (qualificazione) di «Lorenzo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3b08ea14-ca2a-46ef-948c-7f208e51d93a/x))
- persona: «Francesco (di Sanzi, Paolo, pittore, da Marciana)» → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ed656bb0-6dee-4330-af3c-adbbbe30f62b/x))
- persona: «Andrea» → simile (qualificazione) di «Andrea (defunto) », «Andrea (di Bartolomeo, fabbro)», «Andrea (di Giovanni Battista, da Ampezzo)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/92774e47-55d0-40c0-8b6f-5c61e958cfd5/x))
- persona: «Antonia» → simile (qualificazione) di «Antonia (moglie di Bonato, Giovanni Giacomo)», «Antonia («la Mulizza», figlia del fu Zenone, moglie di Sacagnini, Filippo) » ([scheda](https://inquisition.arianna4.cloud/patrimonio/f98d5b6e-a8b5-4922-bd35-afe002138729/x))
- persona: «Antonio (fra, da Firenze)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/918bab6d-3cf6-4860-be4c-77ed4c3f97f0/x))
- persona: «Tommaso (don)» → simile (qualificazione) di «Tommaso» ([scheda](https://inquisition.arianna4.cloud/patrimonio/98362386-21a0-4637-a9e7-1ee381131b7e/x))
- persona: «Michele (fra, da Fiorenzuola)» → simile (qualificazione) di «Michele» ([scheda](https://inquisition.arianna4.cloud/patrimonio/67e2dcf0-7d4f-4274-8b49-a8d1f35fd59f/x))
- persona: «Antonio (di Lombardi, Gregorio, da Barga)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6c4758de-f0e8-4079-a65a-fa6db587baa5/x))

### Reggio Emilia, Archivio Diocesano (19)

- persona: «Battista» → simile (qualificazione) di «Battista (da Asola)», «Battista (di Marsilio, Cesare di)», «Battista (di Marsilio, Cesare di, da Calcinaia)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a737acc3-106e-4942-a1e8-7e542bdf3579/x))
- persona: «Beltrami, Giovanni» → simile (distanza) di «Peltrari, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/13fd479a-7af1-488c-afae-af499dde9379/x))
- persona: «Cassini, Lucrezia» → simile (distanza) di «Corsini, Lucrezia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e183377f-7f63-4774-8e29-9f6c8f7343a2/x))
- persona: «Ferrarini, Giovanni Battista (sacerdote)» → simile (qualificazione) di «Ferrarini, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a73bd855-fcf1-4b05-a0b2-964155f11417/x))
- persona: «Tommaso» → simile (qualificazione) di «Tommaso (dai Grigioni)», «Tommaso (del fu Mainardi, Pietro, da Waterford)», «Tommaso (di Benedettini, Camillo, da San Giorgio a Bibbiano)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/71658df1-f08c-46e3-ae59-27846d788e49/x))
- persona: «Costantini, Domenico (sacerdote)» → simile (qualificazione) di «Costantini, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/c301b387-23a8-435f-a6cb-3589c5cd749e/x))
- persona: «Coriani, Giuseppe» → simile (distanza) di «Morgani, Giuseppe», «Soliani, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/60da8216-1bab-4038-a11f-3ebf1a7e0a90/x))
- persona: «Gaspari, Giacomo (sacerdote)» → simile (qualificazione) di «Gaspari, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/60da8216-1bab-4038-a11f-3ebf1a7e0a90/x))
- persona: «Lavelli, Pietro» → simile (distanza) di «Magelli, Pietro», «Vanelli, Pietro» ([scheda](https://inquisition.arianna4.cloud/patrimonio/60da8216-1bab-4038-a11f-3ebf1a7e0a90/x))
- persona: «Ruggi, Paolo (sacerdote)» → simile (qualificazione) di «Ruggi, Paolo » ([scheda](https://inquisition.arianna4.cloud/patrimonio/60da8216-1bab-4038-a11f-3ebf1a7e0a90/x))
- persona: «Montanari, Antonio (conte)» → simile (qualificazione) di «Montanari, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7965082d-78e6-4e23-ab63-ca70a3092094/x))
- persona: «Bolcini, Bernardo (sacerdote)» → simile (qualificazione) di «Bolcini, Bernardo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d8d02814-d19c-47d2-a124-67d4233f0d2c/x))
- luogo: «Gèneve» → uguale-a-meno-di (maiuscole-accenti) di «Genève» ([scheda](https://inquisition.arianna4.cloud/patrimonio/1f715538-7c0e-4de8-86a0-024c094b2322/x))
- luogo: «Viano» → simile (distanza) di «Ciano» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a737acc3-106e-4942-a1e8-7e542bdf3579/x))
- luogo: «Budrio (Correggio)» → simile (qualificazione) di «Budrio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/63a0520a-df09-4af6-b027-dc3295b33ec6/x))

### Savona-Noli, Archivio Storico Diocesano (16)

- persona: «Michele» → simile (qualificazione) di «Michele (di Acconci, Salvatore, da Cucigliana)», «Michele (di Ansetti, Giovanni, servitore, da Signa)», «Michele (di Francesco, contadino, da Pugnano)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/278680e3-7107-4aa5-bef6-17df54d9aa80/x))
- persona: «Giacomo (Amo)» → simile (qualificazione) di «Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cffa46cc-c0d3-4e37-8ac9-6a4d2de6fead/x))
- persona: «Frate Andrea» → uguale-a-meno-di (ordine-nome) di «Andrea (frate)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/23b08695-e02a-4299-ae4c-94b762894eb0/x))
- persona: «Martino, Bartolomeo» → simile (distanza) di «Martini, Bartolomeo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e2832c2a-99e6-4f06-984a-e101184599b6/x))
- persona: «Pietro Giovanni» → simile (qualificazione) di «Pietro Giovanni (di Cipolla, Domenico, contadino, da San Giorgio)», «Pietro Giovanni (figlio di Numen, Giovanni, da Hoeselt)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/206f5fb9-8eb0-4761-8c92-34178ada6abf/x))
- persona: «Barbera, Giacomo» → simile (distanza) di «Barbieri, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/eb48b8bf-5846-437c-9aed-0878c218ca65/x))
- persona: «Camillo» → simile (qualificazione) di «Camillo (di Berna, da Bigiano)», «Camillo (di Ilario, da Calcinaia)», «Camillo (di Veroni, Giuliano)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/510bfdc7-2381-402b-9136-dc51853f536b/x))
- persona: «Margherita (la Sarda)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/510bfdc7-2381-402b-9136-dc51853f536b/x))
- persona: «Basilio» → simile (qualificazione) di «Basilio (da Napoli)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cbd052f9-1cd8-4299-9f87-b4f9bb6eddeb/x))
- persona: «Lorenzo» → simile (qualificazione) di «Lorenzo (fra, pisano)», «Lorenzo (López Padiglia, Álvaro)», «Lorenzo (di Antonio, da San Giorgio a Bibbiano)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/8380bfad-f467-4460-bc92-357fa2fe67c6/x))
- persona: «Geronimo» → simile (qualificazione) di «Geronimo (frate min. oss.)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/803aabf2-222b-4467-baba-ee3ae3490cdc/x))
- persona: «Millini, Giovanni» → simile (distanza) di «Gallini, Giovanni», «Melloni, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3ed121ee-f906-4452-be21-17e866dce856/x))
- persona: «Spinola, Giovanni Battista» → simile (qualificazione) di «Spinola, Giovanni Battista (da Genova)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f09d048d-e20f-4114-887d-4c10aa2be508/x))
- luogo: «Segno (Savona)» → simile (distanza) di «Dego (Savona)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3f333b4b-46fd-4fea-9fe3-0d30741d7599/x))
- luogo: «Svona» → simile (distanza) di «Savona» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cb6fadeb-8b6a-4c9a-93dd-0cf998620742/x))

### Torino, Archivio di Stato (52)

- persona: «Barberi, Maria» → simile (distanza) di «Barbieri, Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/5ebb1554-b5ec-416e-853d-7cc7bbe2cdd0/x))
- persona: «Morelli, Vincenzo» → simile (distanza) di «Cornelli, Vincenzo», «Morselli, Vincenzo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ec34a58a-aa7a-42fe-aac2-cd6ee530b261/x))
- persona: «Valletti, Giacomo» → simile (distanza) di «Galletti, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/eb119331-a5ce-4cf8-a66c-8621b4446a51/x))
- persona: «Balliani, Camillo» → simile (qualificazione) di «Balliani, Camillo (frate o.p.; inquisitore di Torino)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/37632e63-c22a-4159-a315-12857ebb24b2/x))
- persona: «Ottoboni, Pietro» → simile (qualificazione) di «Ottoboni, Pietro (cardinale)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/fdc8f1e1-d39c-4c1a-b41d-45e4267e2468/x))
- persona: «Gaspari, Giovanni Battista» → simile (distanza) di «Gessari, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9543d9c1-e51e-4ccc-9281-bade8691c4bd/x))
- persona: «Giordano, Giuseppe» → simile (distanza) di «Giordani, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/480f1eae-df6f-4b18-893c-e97a2d8d162e/x))
- persona: «Ferrari Antonio» → uguale-a-meno-di (punteggiatura) di «Ferrari, Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f36abfe0-a6ab-4a30-b5df-26f30f3c9bc9/x))
- persona: «Gramonti, Bernardino» → simile (distanza) di «Tramonti, Bernardino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3eb875bd-c1dc-4499-8cb1-37e453cfd952/x))
- persona: «Ferreri, Giovanni Domenico» → simile (distanza) di «Ferrari, Giovanni Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/026b6c63-cbc2-451c-9216-25e507cfd057/x))
- persona: «Capalla, Girolamo» → simile (distanza) di «Cavalli, Girolamo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a962c9d5-7581-43f4-839b-f5dca424d67a/x))
- persona: «Rovetta, Andrea» → simile (distanza) di «Rovatti, Andrea» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a962c9d5-7581-43f4-839b-f5dca424d67a/x))
- persona: «Conterio, Francesco» → simile (distanza) di «Contarico, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/df722bd8-ad38-4efa-b84c-dc2773009ebc/x))
- persona: «Ferrero, Vincenzo Maria» → simile (qualificazione) di «Ferrero, Vincenzo Maria (inquisitore)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/7ec63756-0fba-497a-86af-9ea41df0cca5/x))
- persona: «Bernardino, Francesco» → simile (distanza) di «Bernardi, Francesco», «Bernardoni, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/373975c3-f8d6-462b-9ec7-ef75b9a9f5bd/x))

### Torre Pellice, Archivio della Società di Studi Valdesi (2)

- persona: «Bertoletto, Bernardo» → simile (distanza) di «Bertolotti, Bernardo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/30e3bc2c-9e7d-4ae0-b85d-e9b4b9d60d96/x))
- persona: «Barcelli, Giovanni» → simile (distanza) di «Bardella, Giovanni», «Berselli, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/3c32fcfc-72a4-47e9-b03d-4c6119108059/x))

### Trinity College Dublin (43)

- persona: «Balioli, Giacomo» → simile (distanza) di «Bartoli, Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ffe6bd71-fb11-4d3e-8786-6c2d71b79745/x))
- persona: «Fontana, Domenico (frate)» → simile (qualificazione) di «Fontana, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ffe6bd71-fb11-4d3e-8786-6c2d71b79745/x))
- persona: «Giacomo» → simile (qualificazione) di «Giacomo (frate, da Verona) », « Giacomo (conte di Mels)», « Giacomo (conte di Mels) » ([scheda](https://inquisition.arianna4.cloud/patrimonio/ffe6bd71-fb11-4d3e-8786-6c2d71b79745/x))
- persona: «[Riccardi], Caterina» → simile (distanza) di «Broccardi, Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Bonelli, Giovanni» → simile (distanza) di «Vanelli, Giovanni», «Brunelli, Giovanni» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Pauloni, Domenico» → simile (distanza) di «Pagnoni, Domenico», «Pelloni, Domenico» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Poretti, Caterina» → simile (distanza) di «Moratti, Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Santori, Giuseppe» → simile (distanza) di «Sartori, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Silvestrino, Andrea» → simile (distanza) di «Silvestrini, Andrea» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Tramonti, Bernardino» → simile (distanza) di «Gramonti, Bernardino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4c7336a8-0527-41b6-ae79-ce8edc2eb7f0/x))
- persona: «Bianchi, Giovanni Battista (rettore di S. Pedretto)» → simile (qualificazione) di «Bianchi, Giovanni Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e39785d7-faae-41f2-8351-a3bcebe7efdc/x))
- persona: «Ferrari, Lorenzo (soldato)» → simile (qualificazione) di «Ferrari, Lorenzo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e39785d7-faae-41f2-8351-a3bcebe7efdc/x))
- persona: «Mazzola, Francesco» → simile (distanza) di «Manzoli, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e39785d7-faae-41f2-8351-a3bcebe7efdc/x))
- persona: «Rimbrocco, Giovanni Francesco» → simile (distanza) di «Ribrocco, Giovanni Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e39785d7-faae-41f2-8351-a3bcebe7efdc/x))
- persona: «Campari, Giuseppe» → simile (distanza) di «Gambari, Giuseppe» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e9c2ec63-e422-4149-bbd9-b2db304ec59a/x))

### Udine, Archivi Storici dell'Arcidiocesi (61)

- persona: « Giacomo (conte di Mels)» → simile (qualificazione) di «Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b273446d-519a-4852-95bd-33ec9339b0ad/x))
- persona: «Vergerio, Pier Paolo  » → uguale-a-meno-di (spazi) di «Vergerio, Pier Paolo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e6e15ff2-7df3-4f1b-b37a-f30b32c8b2a8/x))
- persona: « Giacomo (conte di Mels) » → simile (qualificazione) di «Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e16160dd-34f0-425b-9c12-75a0f266f033/x))
- persona: «Francesco (da Castelfranco)» → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/de647505-ef7b-460b-9c54-590894c3ec21/x))
- persona: «Giacomo (frate, da Santa Maria di Campagna) » → simile (qualificazione) di «Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/61b6b31c-8519-43c9-bbe4-43585bd97f22/x))
- persona: «Francesco (notaio, da Crema)» → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/e398a915-b9cc-486a-8d1e-12bbb5482403/x))
- persona: «Giacomo (frate, da Verona) » → simile (qualificazione) di «Giacomo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a1d9d45e-8a20-4666-83ee-ec219f9db3af/x))
- persona: «Francesco (figliastro di Faion, Giovannino, da Treviso)» → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a8331742-aeff-4050-bc2e-92b5761c5b66/x))
- persona: «Francesco (frate, da Gemona) » → simile (qualificazione) di «Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/ef491182-e5f3-470f-b794-f7ba45a74b2a/x))
- persona: «Bartolomeo (sacerdote, cappellano della chiesa maggiore di Gorizia)» → simile (qualificazione) di «Bartolomeo» ([scheda](https://inquisition.arianna4.cloud/patrimonio/66694eb7-b1da-4154-8cb2-57c6d19c92fc/x))
- persona: «Antonio (soldato a Marano)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d9091237-c9d1-4cac-9d2c-848e16c86459/x))
- persona: «Caterina (vedova di Liberale, Adamo, intagliatore bavarese)» → simile (qualificazione) di «Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/fcccd243-b148-4a8d-8722-7d5fa708d5c3/x))
- persona: «Agostino (frate, d’Arezzo)» → simile (qualificazione) di «Agostino» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b8f1d5ef-5c7c-4b0d-8cde-34ddc5303187/x))
- persona: «Lucia (vedova di Corazza, Leonardo)  » → simile (qualificazione) di «Lucia» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0f10c99b-f277-43e7-842f-8dbcad3e1cf1/x))
- persona: «Battista («calderaro»)» → simile (qualificazione) di «Battista» ([scheda](https://inquisition.arianna4.cloud/patrimonio/597ca625-92d0-4dfa-ad5e-537799e8ec5d/x))

### Venezia, Archivio del Patriarcato (14)

- persona: «Caterina schiavona» → uguale-a-meno-di (ordine-nome) di «Schiavona, Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/a777ab9c-a841-4164-9fd4-3b53bdbd1246/x))
- persona: «Caterina (vedova di Bontempo, Stefano)» → simile (qualificazione) di «Caterina» ([scheda](https://inquisition.arianna4.cloud/patrimonio/db381cea-8374-4cdb-9c70-4391dd4916de/x))
- persona: «Maria (moglie di Gradenigo, Ettore)» → simile (qualificazione) di «Maria» ([scheda](https://inquisition.arianna4.cloud/patrimonio/4535c470-eebd-450b-b77f-fb71372e606a/x))
- persona: «Lucrezia» → simile (qualificazione) di «Lucrezia (di Peloso, Girolamo del, fiorentina)», «Lucrezia (la Masina)», «Lucrezia (cortigiana)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/97a9d0b3-ccc3-4bed-b47c-94b745aac857/x))
- persona: «Paola» → simile (qualificazione) di «Paola (sorella di Morini, Giovanna)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/645b318a-933f-4aa8-94ce-9e4abd1f6391/x))
- persona: «Angela» → simile (qualificazione) di «Angela (di Giuseppe, da Milano)», «Angela (di Raffaello, Alfonso di, da Pisa)», «Angela (moglie di Giovanni, Mentil)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/58673d90-f0c0-460b-9d08-fea3c0ec4f9a/x))
- persona: «Andrea (frate)» → uguale-a-meno-di (ordine-nome) di «Frate Andrea» ([scheda](https://inquisition.arianna4.cloud/patrimonio/6be4b41b-54c3-44c3-a481-349804ed4263/x))
- persona: «Barozzi, Francesco (nobile)» → simile (qualificazione) di «Barozzi, Francesco» ([scheda](https://inquisition.arianna4.cloud/patrimonio/cf2b7c82-c94a-4d7f-b586-14dbab8b53db/x))
- persona: «Isabella» → simile (qualificazione) di «Isabella (di Onis, Agostino, da Calci)», «Isabella (moglie di Bonsilia, Guido Francesco) » ([scheda](https://inquisition.arianna4.cloud/patrimonio/ba6fc470-fd5c-41eb-a524-38cfdd1cf3cc/x))
- persona: «Ursula» → simile (qualificazione) di «Ursula (moglie di Hosterman, Leonardo, pellicciaio)», «Ursula (moglie di Manzin detto Anzili del Pin)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/2591c09f-ea9c-4372-a131-30961b97e499/x))
- persona: «Rodriguez, Antonio» → simile (qualificazione) di «Rodríguez, Antonio (mercante)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d453bd9c-6688-4b0a-b27d-2f3cf24efad5/x))
- persona: «Angelica» → simile (qualificazione) di «Angelica (figlia di Paganini, Fabio)», «Angelica (figlia di Saccardo, Simone)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/70600ff6-f5b1-469c-9510-9f19eb0a0f26/x))
- persona: «Antonio (barbiere)» → simile (qualificazione) di «Antonio» ([scheda](https://inquisition.arianna4.cloud/patrimonio/12935ed7-66af-48b3-b238-730b5e35a13e/x))
- persona: «Margherita (suora)» → simile (qualificazione) di «Margherita» ([scheda](https://inquisition.arianna4.cloud/patrimonio/9344445d-68a6-4580-9bde-af057a8cce49/x))

### Venezia, Archivio di Stato (7)

- persona: «Vergerio, Pier Paolo (vescovo)» → simile (qualificazione) di «Vergerio, Pier Paolo», «Vergerio, Pier Paolo  » ([scheda](https://inquisition.arianna4.cloud/patrimonio/5859b906-b872-4778-9795-ef8233bcc6be/x))
- persona: «Sartori, Giuseppe» → simile (qualificazione) di «Sartori, Giuseppe (sec. XVII)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/f5d34099-3341-48d5-a43e-b78ed401c3f2/x))
- persona: «Antonio» → simile (qualificazione) di «Antonio (di Bandini, Battista, don, da Careggine)», «Antonio (di Pietro, da Bordeaux)», «Antonio (barbiere)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/0dc9293c-87c6-4c03-af1e-04a70ce4a9ae/x))
- luogo: «Legnaro» → simile (distanza) di «Legnago» ([scheda](https://inquisition.arianna4.cloud/patrimonio/43f5aa45-2770-4486-b3ed-63f5e26c9a39/x))
- luogo: «Pirano» → simile (distanza) di «Nirano» ([scheda](https://inquisition.arianna4.cloud/patrimonio/b65dcf42-7e04-444c-8130-e3da896c6270/x))
- luogo: «Arzignano» → simile (qualificazione) di «Arzignano (Arx Jani, Vicenza)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/af656b41-49f8-4e19-a674-6327b7886685/x))
- luogo: «Eboli» → simile (qualificazione) di «Eboli (Salerno)» ([scheda](https://inquisition.arianna4.cloud/patrimonio/d3d50ac5-7d57-4f39-9e92-1b53fdab85b2/x))
