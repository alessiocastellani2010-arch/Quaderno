# Quaderno Windows x64

Il frontend unificato incluso usa lo stesso archivio ospite offline e online.
Le richieste /api/ raggiungono si.castellanis.org via HTTPS.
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

Con Node e npm nel PATH esegui npm.cmd ci e npm.cmd run dist.
Il risultato dist/Quaderno-Setup.exe è senza firma e non viene pubblicato.
Electron controlla GitHub Releases all'avvio, ogni 24 ore e da Dati →
Cerca aggiornamenti. Conferma prima il download e poi Aggiorna e riavvia.
Se scegli Più tardi, puoi riprendere da Dati. Il progresso del download
appare nella barra delle applicazioni. Per distribuire incrementare la versione,
firmare la build e allegare latest.yml, exe e relativo blockmap alla release
vX.Y.Z. Prima della distribuzione configurare anche la verifica del firmatario.
La build di prova non verifica l'identità di un editore Authenticode.
Per installazioni in Program Files il client copia il pacchetto in una nuova
cartella Quaderno-* in Download e controlla SHA-512 prima di richiedere
l'autorizzazione Windows. Dopo l'aggiornamento la copia si può eliminare.

Per node smoke.cjs avviare separatamente una copia del server unificato
su 127.0.0.1:18291 con database temporaneo vuoto e registrazione libera.
Richiede Edge. Il test usa un profilo isolato e un account casuale.
