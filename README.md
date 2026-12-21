[![Quaderno — Diario scolastico. Con una media di 5,75 su due voti serve un 6,5 per arrivare a 6.](docs/quaderno.svg)](https://si.castellanis.org/?lang=it)

<p align="center">
  <strong><a href="https://si.castellanis.org/?lang=it">Apri Quaderno</a>　 ·　 <a href="https://alessiocastellani2010-arch.github.io/Quaderno/?demo=1">Prova la demo</a>　 ·　 <a href="#english">English</a></strong>
</p>

**Che voto ti serve alla prossima verifica?** Quaderno calcola quanto ti manca per raggiungere la media che vuoi e ti aiuta a organizzare lo studio prima della consegna. È gratuito, in italiano e inglese, e puoi iniziare senza registrarti.

## Provalo in un minuto

Apri la [demo con dati di esempio](https://alessiocastellani2010-arch.github.io/Quaderno/?demo=1) e scegli **Matematica**. Troverai un **5,5** e un **6**. La media è **5,75** e tra due giorni c’è una verifica sulle funzioni.

1. Imposta **6** come media obiettivo e **1** come numero di prossimi voti.
2. Ti serve **6,5** alla verifica. Con tre voti dello stesso peso, la media diventa esattamente 6.
3. Prova a cambiare il numero di voti in **2**. Ora basta una media di **6,25** nelle prossime due prove.

## Organizza la settimana

| Quando vuoi… | Cosa puoi fare in Quaderno |
| --- | --- |
| Capire come stai andando | Registra voti da 1 a 10, materia, data e tipo di prova. Aggiungi una nota con l’argomento da ripassare. |
| Preparare un recupero | Scegli la media desiderata e confronta quanto ti serve con una o più prove a disposizione. |
| Decidere cosa studiare oggi | Annota compiti, verifiche e interrogazioni con scadenza e difficoltà. Aggiorna lo stato man mano che procedi. |
| Condividere un risultato | Sul sito principale, usa **Amici** per invitare una persona e scegliere cosa mostrarle. La condivisione è disattivata all’inizio. |

## Dove restano i tuoi dati?

**Come ospite**, lavori nel browser che stai usando. Prima di cancellare i dati del sito o cambiare dispositivo, esporta un backup JSON da **Dati**.

**Con un account gratuito**, sincronizzi voti e impegni tra dispositivi. Se hai iniziato come ospite sul [sito principale](https://si.castellanis.org/), accedi a un account vuoto nello stesso browser e scegli di copiare i dati ospite. La copia locale rimane disponibile.

<details>
<summary><strong>Hai usato la vecchia versione su GitHub Pages?</strong></summary>

Apri il [vecchio quaderno locale](https://alessiocastellani2010-arch.github.io/Quaderno/?local=1) nel browser originale. Scegli **Dati → Esporta backup JSON** e importa il file in un quaderno vuoto sul sito principale.

**L’importazione sostituisce i dati di destinazione.** Se hai già inserito voti sul nuovo sito, esportali prima di procedere.

</details>

<details>
<summary><strong>Come avviare la demo in locale</strong></summary>

Questo repository contiene il diario locale originale e la demo. Gli account e la sincronizzazione sono disponibili sul sito principale.

Con Python 3, dalla cartella del progetto esegui `python -m http.server 8000 --bind 127.0.0.1` e apri [la demo locale](http://127.0.0.1:8000/?demo=1).

</details>

## English

[Open Quaderno in English](https://si.castellanis.org/?lang=en) · [Try the demo](https://alessiocastellani2010-arch.github.io/Quaderno/?demo=1&lang=en)

Quaderno is a free school planner for grades on a 1–10 scale, homework and exams. Pick a target average and see what you need on your next test. In the demo, a **6.5** after a **5.5** and a **6** brings your math average to **6**.

Guest data stays in your browser. A free account syncs your planner across devices and lets you share selected results with friends. Sharing is off by default. To copy guest data, sign in to an empty account in the same browser on the main site and select **Copy guest data**.

Moving from [GitHub Pages](https://alessiocastellani2010-arch.github.io/Quaderno/?local=1)? Export a JSON backup under **Data** and import it into an empty planner on the main site. **Import replaces the destination data.**

---

[Segnala un problema / Report a bug](https://github.com/alessiocastellani2010-arch/Quaderno/issues) · Usa solo esempi inventati. Never post real grades, backups or account details.
