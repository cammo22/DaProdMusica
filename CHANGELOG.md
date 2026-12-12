# Changelog

## 0.7.0 — Musica a schermo spento e sezione Video (2026-12-12)

Cammo ha segnalato tre cose: l'app piena di errori, l'integrazione col player Android che non convinceva, e la musica che si spegneva a schermo spento. In più voleva i video dentro l'app: vederli, scaricarli e caricarli. Questa voce raccoglie il lavoro fatto su quei punti. Cammo ha scelto la 0.7.0, perché la sezione Video è un passo avanti e non solo una correzione; la versione è stata allineata in `package.json`, `tauri.conf.json`, `src-tauri/Cargo.toml` e `src/core.js`. Restano da ricostruire dai commit le voci 0.5.0 e 0.6.0, perché questo changelog si fermava a 0.4.0 mentre l'app dichiarava già 0.6.0.

- **Schermo spento e background Android**: rimuovere l'app dalle recenti non mette più in pausa la musica che sta suonando; il servizio si chiude solo da fermo. La sessione Media3 ora è registrata nel servizio (`addSession`), così notifica media, lock screen e passaggio in foreground non restano affidati al caso, e i comandi che fanno suonare avviano il servizio con `startForegroundService`.
- **Permesso notifiche**: aggiunto `POST_NOTIFICATIONS` per Android 13+, chiesto al primo play; un rifiuto non blocca la riproduzione, toglie solo i controlli in notifica.
- **Player nativo senza ripieghi silenziosi**: il rilevamento Android in WebView guarda user agent, platform, userAgentData e il marcatore `wv`; se su Android il plugin nativo non risponde, l'errore si vede in Diagnostica audio invece di partire col player web che a schermo spento viene sospeso.
- **Stato coerente tra UI, notifica e widget**: ripetizione e volume vengono salvati, ripristinati e riportati nello stato; la coda di sistema per la ripresa da notifica non è più mescolata a caso e dichiara la sua origine; salvataggi e aggiornamenti widget avvengono sui cambi reali, non a ogni evento del player.
- **Errori più chiari**: operazioni sconosciute e comandi falliti danno messaggi in italiano col nome del comando, invece di essere ignorati o ridotti a un generico "Errore player".
- **Sezione Video**: nuova pagina con i 18 video verificati del canale @DaProdMusica (miniature, data, album e brano collegato, note sugli abbinamenti da confermare), visione dentro l'app tramite embed senza cookie, apertura su YouTube e pulsante Scarica che apre la pagina ufficiale del video: YouTube non consente il download diretto del file, quindi non fingiamo un download che violerebbe i suoi termini.
- **Caricamento video**: form in italiano con scelta del file, titolo, descrizione, tag e visibilità sempre esplicita (non in elenco consigliata per la prova, privato con pubblicazione programmata, pubblico solo con conferma). La bozza si valida e si salva in locale; il caricamento vero richiede l'accesso OAuth al canale tramite DaProd Postiz, e nessuna credenziale sta nel codice.
- **Sicurezza**: la CSP apre solo i domini YouTube/Google necessari a miniature, embed e API, senza aprire tutto.
- **Prove**: nuove prove su catalogo video, validazione del caricamento, rilevamento nativo Android e regressioni del background Android. La prova decisiva resta sul telefono: schermo spento per dieci minuti, lock screen, notifica, widget, rimozione dalle recenti, cuffie e Bluetooth.
- **Prova UI Android più robusta**: la run di release ha mostrato che un singolo tocco fisico perso dall'emulatore (`pointercancel` o frame saltato) faceva fallire l'espansione del mini player a intermittenza, in job diversi della stessa run. Il test ora riprova il tocco fisico fino a tre volte prima di dichiarare il fallimento, conservando la traccia di input: un player che davvero non si espande continua a far fallire la prova. La run successiva ha confermato la correzione sul mini player e ha mostrato lo stesso profilo sull'apertura delle Impostazioni, quindi il ritocco è stato esteso a tutte le aperture idempotenti (mini player, Impostazioni, Effetti), mai ai controlli a interruttore.

## 0.4.0 — Player Android corretto e UI semplificata

- Risolto `Unexpected runtime error` durante la riproduzione: guardia sui buffer PCM vuoti. Il test Android riproduceva il guasto prima della correzione.
- Pagine separate Galassia / Album / Preferiti, senza slogan o testi duplicati.
- Galassia sferica ruotabile con le copertine reali.
- Player compatto espandibile con tap o trascinamento, titolo solo in alto nell'espanso.
- Pulsante Effetti: tap casuale, pressione lunga per attivare/disattivare l'automatico.
- Interazioni differenziate per gli effetti, colori delle copertine e preset iniziali legati ai brani.
- Icone native Android copiate esplicitamente nel packaging.
- 47 brani offline e bozze karaoke locali con tempi per parola.

La build APK richiede il superamento del test Android di riproduzione, background e PiP; controlla anche firma, manifest e librerie native a 16KB. Le prove automatiche su emulatore non certificano comportamento del launcher o prestazioni di ogni telefono.


## 0.3.0 — Universi sonori (anteprima)

- Home a galassia con le immagini reali incorporate negli MP3 e accesso shuffle all'intera libreria.
- Portali album distinti: Vesuvio nostalgico Frutiger/Y2K, Sistema high tech, DaProdSelecta archivio postnucleare.
- Icona originale in vetro e cromo, layout mobile, safe area e controlli touch.
- Tutti gli 11 effetti DaProdSuite, incluse le scene a particelle/corolle, e 11 nuovi effetti.
- Evoluzione procedurale, semi riproducibili, salvataggio e import/export universi.
- Android: player Media3 in servizio, MediaSession, focus/cuffie, checkpoint della coda e PiP nativo animato opzionale.
- 47 brani offline. La cartella contiene due brani in più rispetto ai 45 delle precedenti release.
- Tutti i 47 brani elaborati localmente con Whisper Small sulla RTX4060: karaoke con tempi per parola, marcato come bozza.
- Verifiche GLSL, test, firma APK, checksum e ispezione asset/manifest. Prove fisiche Android ancora da eseguire; pillola e transizioni dipendono dal sistema.

Scarica l'APK ARM64 su Android 8+ oppure l'installer Windows. È un'anteprima: segnala modello del telefono e problema osservato. Nessun aggiornamento si installa silenziosamente; l'app apre la release GitHub. Flatpak e hosting pubblico browser restano fuori da questa versione.


## 0.2.0 — Android e shader DaProdSuite

- Cinque effetti GPU della Suite, scie e interazione touch.
- Analisi audio a 64 bande, waveform e rilevamento transienti.
- Layout mobile e build Android senza Studio/modello karaoke.
- Workflow per APK ARM64 firmato e installer Windows con tutti i 45 brani.
- Verifica shader, integrità del catalogo, firma APK e checksum dei pacchetti.
- Restano da provare i dispositivi reali; audio Android in background e installazione interna degli aggiornamenti non ancora implementati.

## 0.1.0 — Prima anteprima locale

- Tre album e 45 brani importati senza modificare i file originali.
- Player browser/Windows con tre visualizzazioni interattive originali.
- Ricerca, preferiti, volume, seek, navigazione, shuffle e ripetizione.
- Studio per bozze karaoke locali, Whisper Tiny e cataloghi LRC/JSON.
- Controllo delle nuove release e link a DapGalleria.
- Protezione contro richieste di riproduzione concorrenti, preferenze corrotte e perdita di righe LRC non sincronizzate.
- Configurazioni di compilazione Android e Flatpak, ancora da verificare sulle rispettive piattaforme.

Non inclusi: distribuzione pubblica, auto-installazione degli aggiornamenti, sincronizzazione remota dei contenuti, audio Android in background.


