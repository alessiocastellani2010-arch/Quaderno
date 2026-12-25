# Quaderno Windows x64

Il frontend unificato incluso usa lo stesso archivio ospite offline e online.
Le richieste /api/ raggiungono si.castellanis.org via HTTPS.

## Usare il proprio account offline dalla 1.1.0

Sul tuo PC personale accedi con Internet disponibile e apri Dati →
Disponibilità offline. Scegli e conferma una frase locale di almeno 12
caratteri, diversa dalla password dell'account, e premi Attiva offline.
Attendi la conferma prima di scollegarti. Per riaprire la copia cifrata
usa la frase locale. Ripeti la procedura su ogni dispositivo personale.

Quando torni online lascia aperto e sbloccato il quaderno per sincronizzare.
Se richiesto, accedi di nuovo o risolvi le modifiche in conflitto.
Conserva la frase e verifica che la sincronizzazione sia finita prima di
cancellare i dati locali. Le modifiche ancora da inviare esistono solo sul PC.
L'accesso iniziale e le funzioni Amici richiedono la connessione.

## Simulatore dalla 1.2.0

In Simula scegli materia, obiettivo e numero di prove. Puoi cambiare il
periodo e la sufficienza, provare voti in quarti e confrontare tre scenari.
Le ipotesi sono private. La sincronizzazione segue le impostazioni del
quaderno. Il simulatore sospende la prima ipotesi collegata se la prova
cambia o esiste già un voto della materia in quella data. Controlla il
collegamento prima di riutilizzare l'ipotesi. La registrazione di un
risultato effettivo richiede la conferma nel modulo Voti.

## Importazione e promemoria

Nel browser originale scegli Dati → Esporta backup JSON. Apri un ospite vuoto
in Quaderno e scegli Dati → Importa backup JSON. Sostituisce il quaderno aperto.
Windows ricorda alle 18 locali gli impegni aperti di domani anche dopo l'uscita.
Quaderno programma fino a 128 giornate del quaderno attivo. Abilita le notifiche
Windows per Quaderno. Occorre un PC acceso con sessione attiva all'orario previsto.
Con un account attivo, la X nasconde Quaderno nell'area di notifica.
Il client controlla il server ogni 30 secondi in background e segnala i nuovi
impegni, aggiornando i promemoria. Clic sull'icona per aprire, tasto destro
→ Esci completamente per fermare i controlli. Dopo il riavvio del PC occorre
avviare Quaderno. Gli avvisi già programmati restano affidati a Windows.
Le scadenze aggiunte dopo le 18 non ricevono l'avviso anticipato.
Il riepilogo di oggi resta disponibile con app aperta.

## Aggiornamenti e build

Electron controlla GitHub Releases all'avvio, ogni 24 ore e da Dati →
Cerca aggiornamenti. Conferma prima il download e poi Aggiorna e riavvia.
Se scegli Più tardi, puoi riprendere da Dati. Il progresso del download
appare nella barra delle applicazioni. L'installer 1.2.0 è privo di firma
digitale e Windows può indicare che l'autore è sconosciuto.
Per installazioni in Program Files il client copia il pacchetto in una nuova
cartella Quaderno-* in Download e controlla SHA-512 prima di richiedere
l'autorizzazione Windows. Dopo l'aggiornamento la copia si può eliminare.

Con Node e npm nel PATH esegui `npm.cmd ci` e `npm.cmd run dist`.
Il frontend è già incluso. Per riallinearlo al progetto web, se disponibile
in `../unified`, usa `npm.cmd run sync` e `npm.cmd run check:renderer`.
La build locale non pubblica nulla. Per distribuire una versione crea una
bozza GitHub con tag `vX.Y.Z` sul commit Windows. Allega dalla stessa build
`dist/Quaderno-Setup.exe`, `dist/Quaderno-Setup.exe.blockmap` e
`dist/latest.yml`. Verifica versione, dimensioni e hash prima di pubblicare
la release stabile come Latest.

Per node smoke.cjs avviare separatamente una copia del server unificato
su 127.0.0.1:18291 con database temporaneo vuoto e registrazione libera.
Richiede Edge. Il test usa un profilo isolato e un account casuale.
