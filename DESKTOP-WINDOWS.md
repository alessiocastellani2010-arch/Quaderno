# Quaderno Windows x64

Il frontend unificato incluso usa lo stesso archivio ospite offline e online.
Le richieste /api/ raggiungono si.castellanis.org via HTTPS.
Nel browser originale scegli Dati → Esporta backup JSON. Apri un ospite vuoto
in Quaderno e scegli Dati → Importa backup JSON. Sostituisce il quaderno aperto.
Windows ricorda alle 18 locali gli impegni aperti di domani anche dopo l'uscita.
Quaderno programma fino a 128 giornate del quaderno attivo. Abilita le notifiche
Windows per Quaderno. Occorre un PC acceso con sessione attiva all'orario previsto.
Le modifiche web arrivano alla prossima sincronizzazione con l'app aperta.
Le scadenze aggiunte dopo le 18 non ricevono l'avviso anticipato.
Il riepilogo di oggi resta disponibile con app aperta.

Con Node e npm nel PATH esegui npm.cmd ci e npm.cmd run dist.
Il risultato dist/Quaderno-Setup.exe è senza firma e non viene pubblicato.
Electron controlla GitHub Releases all'avvio e ogni 24 ore e installa al termine
della sessione. Per distribuire dopo approvazione incrementare la versione,
firmare la build e allegare latest.yml, exe e relativo blockmap alla release
vX.Y.Z. Prima della distribuzione configurare anche la verifica del firmatario.
La build di prova non verifica l'identità di un editore Authenticode.

Per node smoke.cjs avviare separatamente una copia del server unificato
su 127.0.0.1:18291 con database temporaneo vuoto e registrazione libera.
Richiede Edge. Il test usa un profilo isolato e un account casuale.
