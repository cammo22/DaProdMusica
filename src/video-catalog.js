// Catalogo video del canale @DaProdMusica, verificato il 2026-12-10
// (18 video: 17 lunghi e 1 Short). È un'istantanea: ogni nuovo caricamento
// sul canale va aggiunto qui finché non ci sarà la lettura via API YouTube.
// I brani collegati sono gli id di public/catalog.json; "probabile" segnala
// gli abbinamenti da confermare con Cammo (titoli abbreviati o artisti diversi).
export const CHANNEL_URL = 'https://www.youtube.com/@DaProdMusica';

export const VIDEOS = Object.freeze([
  {id:'k4-J-zg8oE4',title:'Reginella - Vesuvio Quantico - DaProd',publishedAt:'2026-12-09',kind:'video',trackId:'38029c8631a60257',trackTitle:'Reginella ft libero bovio e mario abbate',album:'vesuvio quantico'},
  {id:'cNa-QEuEu_M',title:'BootSequence - SintetiCOM - DaProd #Shorts',publishedAt:'2026-12-09',kind:'short',trackId:'b5b925bc7cb605db',trackTitle:'SinteticoMC - "BOOT SEQUENCE"',album:'sistema.exe'},
  {id:'X9E-humV2bg',title:'Poco dopo lo Zer0 - DaProdOriginal',publishedAt:'2026-11-23',kind:'video',trackId:null,trackTitle:null,album:null},
  {id:'Oobiq_9GIzk',title:'SintetiCOM - Lost Function - DaProdOriginal',publishedAt:'2026-11-23',kind:'video',trackId:null,trackTitle:null,album:null},
  {id:'tNeFYW1JHxk',title:'Tienilo, non buttarlo via - DaProdOriginal - DaProd',publishedAt:'2026-11-20',kind:'video',trackId:null,trackTitle:null,album:null},
  {id:'ub7DBGR9Ing',title:'Palle di Metallo - SintetiCOM - DaProd',publishedAt:'2026-11-20',kind:'video',trackId:null,trackTitle:null,album:null},
  {id:'g1FJO7rO2I0',title:'BootSequence - SintetiCOM - DaProd',publishedAt:'2026-11-19',kind:'video',trackId:'b5b925bc7cb605db',trackTitle:'SinteticoMC - "BOOT SEQUENCE"',album:'sistema.exe'},
  {id:'-4Ti7lcb8W4',title:'Che Sbandata - DaProdProduzioni - Testo di Patrizio',publishedAt:'2026-11-17',kind:'video',trackId:'aec113e914d71bee',trackTitle:'Na Sbandata ft Patrizio',album:'vesuvio quantico',note:'Uno dei due caricamenti di Che Sbandata: da decidere quale tenere come riferimento.'},
  {id:'jhhiHfr11Z0',title:'Malafemmena - DaProdProduzioni - Testo di Totò',publishedAt:'2026-11-14',kind:'video',trackId:'6a51d5d5cb83c011',trackTitle:'Malafemmina ft Toto',album:'vesuvio quantico'},
  {id:'N32wAzKzth0',title:'Midnight Pulse - DaProdInternational',publishedAt:'2026-11-14',kind:'video',trackId:'38a028d7f1edb9ee',trackTitle:'Midnight Pulse',album:'DaProdSelecta'},
  {id:'PhjbZ8txiVo',title:'Ragione e Sentimento - DaProdMusica - Testo di Maria nazionale',publishedAt:'2026-11-08',kind:'video',trackId:'30bd03c2b5eabaa5',trackTitle:'Ragione e Sentimento Testo di Maria Nazionale (Remix)',album:'vesuvio quantico'},
  {id:'hhWQrTjeMI8',title:'Infermiera di notte - Remaster DaProd - Testo di Gianni Celeste',publishedAt:'2025-06-04',kind:'video',trackId:'636a4553a92cbc10',trackTitle:'Infermiera di notte GianniCeleste',album:'vesuvio quantico'},
  {id:'RhjZHy90jSk',title:'Che Femmina! - Remaster DaProd - Testo di Aurelio Fierro',publishedAt:'2025-05-23',kind:'video',trackId:'022a895588d8ff0c',trackTitle:'ueue che femmina ft aurelio fierro',album:'vesuvio quantico',note:'Abbinamento probabile: il titolo del video è abbreviato.'},
  {id:'rtN5PTFfWzU',title:'7 - Se viene Stasera - Remaster DaProd - Testo di Alessio',publishedAt:'2025-04-21',kind:'video',trackId:'1c6a45779c6e7263',trackTitle:'Ma se viene stasera ft alessio',album:'vesuvio quantico'},
  {id:'b0xwUUtLY1A',title:'11 - Treno - Remaster DaProd - Testo di Franco Ricciardi',publishedAt:'2025-04-09',kind:'video',trackId:'05abbe53ef7091d5',trackTitle:'treno ft francoricciardi',album:'vesuvio quantico'},
  {id:'jexuwfBA0Fo',title:'6 - Fumo negli occhi - Remaster DaProd - Testo di Franco Staco',publishedAt:'2025-03-25',kind:'video',trackId:'f38840502530c3f9',trackTitle:'Fumo negli occhi ft FrancoBruno',album:'vesuvio quantico',note:'Da verificare: nel catalogo l’artista è FrancoBruno, nel video Franco Staco.'},
  {id:'mXyZzCB0ba8',title:'Una sera di Maggio - Remaster DaProd - Di Sergio Bruni',publishedAt:'2025-03-20',kind:'video',trackId:'dfc2602f08e961aa',trackTitle:"NA SERA 'E MAGGIO ft SERGIO BRUNI",album:'vesuvio quantico'},
  {id:'XYIkNkon4gQ',title:'5 - Che Sbandata - Remaster DaProd',publishedAt:'2025-03-14',kind:'video',trackId:'aec113e914d71bee',trackTitle:'Na Sbandata ft Patrizio',album:'vesuvio quantico',note:'Uno dei due caricamenti di Che Sbandata: da decidere quale tenere come riferimento.'}
]);

export function videoUrl(video){
  return video.kind==='short'?`https://www.youtube.com/shorts/${video.id}`:`https://www.youtube.com/watch?v=${video.id}`;
}
export function videoThumbnail(video){
  return `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
}
export function embedUrl(video){
  // youtube-nocookie: niente cookie di tracciamento finché il video non parte.
  return `https://www.youtube-nocookie.com/embed/${video.id}?rel=0`;
}

export function validateVideoCatalog(videos=VIDEOS){
  if(!Array.isArray(videos)||!videos.length)throw Error('Catalogo video vuoto.');
  const seen=new Set();
  for(const video of videos){
    if(!/^[A-Za-z0-9_-]{6,20}$/.test(video.id||''))throw Error(`Id video non valido: ${video.id}`);
    if(seen.has(video.id))throw Error(`Video duplicato nel catalogo: ${video.id}`);
    seen.add(video.id);
    if(!video.title?.trim())throw Error(`Video senza titolo: ${video.id}`);
    if(!['video','short'].includes(video.kind))throw Error(`Tipo video non valido: ${video.id}`);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(video.publishedAt||'')||Number.isNaN(Date.parse(video.publishedAt)))throw Error(`Data video non valida: ${video.id}`);
    if(video.trackId!==null&&!/^[a-f0-9]{16}$/.test(video.trackId))throw Error(`Brano collegato non valido: ${video.id}`);
  }
  return videos;
}

export function searchVideos(query,videos=VIDEOS){
  const needle=String(query||'').trim().toLowerCase();
  if(!needle)return [...videos];
  return videos.filter(v=>`${v.title} ${v.trackTitle||''} ${v.album||''}`.toLowerCase().includes(needle));
}

export function videosForTrack(trackId,videos=VIDEOS){
  return videos.filter(v=>v.trackId===trackId);
}

export function tracksWithoutVideo(tracks,videos=VIDEOS){
  const covered=new Set(videos.map(v=>v.trackId).filter(Boolean));
  return tracks.filter(t=>!covered.has(t.id));
}

export function summarizeVideos(videos=VIDEOS){
  const covered=new Set(videos.map(v=>v.trackId).filter(Boolean));
  return {
    total:videos.length,
    shorts:videos.filter(v=>v.kind==='short').length,
    catalogTracks:covered.size,
    originals:videos.filter(v=>!v.trackId).length
  };
}

// YouTube non offre un download diretto dei file: scaricare i video fuori
// dalle funzioni ufficiali violerebbe i termini del servizio. Perciò
// "Scarica" apre la pagina del video, dove valgono le opzioni ufficiali
// (per esempio il download offline di YouTube Premium). Se Cammo vuole i
// file offline dentro l'app, servono i file sorgente originali, non YouTube.
export function downloadInfo(video){
  return {
    canDownloadDirectly:false,
    action:'apri-youtube',
    url:videoUrl(video),
    reason:'YouTube non consente il download diretto del file: apro la pagina del video, dove puoi usare le opzioni ufficiali di YouTube.'
  };
}

// --- Caricamento -----------------------------------------------------------
// La bozza si prepara e si valida tutta in locale. Il caricamento vero usa
// l'API YouTube (videos.insert, upload resumable) e richiede l'OAuth del
// canale @DaProdMusica tramite DaProd Postiz: nessuna credenziale sta nel
// codice, l'app prepara la richiesta e dichiara cosa manca.
export const PRIVACY_STATUSES = Object.freeze(['unlisted','private','public']);
export const DEFAULT_PRIVACY_STATUS = 'unlisted';
export const VIDEO_EXTENSIONS = Object.freeze(['mp4','mov','webm','mkv','avi','wmv','flv','3gp','mpeg','mpg','m4v']);
export const MAX_UPLOAD_BYTES = 256*1024*1024*1024; // limite YouTube: 256 GB

export function parseTags(value){
  const raw=Array.isArray(value)?value:String(value||'').split(',');
  return raw.map(t=>String(t).trim()).filter(Boolean);
}

export function validateUploadDraft(input={},now=new Date()){
  const errors=[];
  const fileName=String(input.fileName||'').trim();
  const extension=fileName.includes('.')?fileName.split('.').pop().toLowerCase():'';
  if(!fileName)errors.push('Scegli il file video da caricare.');
  else if(!VIDEO_EXTENSIONS.includes(extension))errors.push(`Formato non supportato da YouTube: .${extension||'?'}. Usa MP4, MOV o WebM.`);
  const fileSize=Number(input.fileSize);
  if(fileName&&(!Number.isFinite(fileSize)||fileSize<=0))errors.push('Il file video sembra vuoto.');
  if(Number.isFinite(fileSize)&&fileSize>MAX_UPLOAD_BYTES)errors.push('Il file supera il limite YouTube di 256 GB.');
  const title=String(input.title||'').trim();
  if(!title)errors.push('Dai un titolo al video.');
  if(title.length>100)errors.push('Il titolo YouTube può avere al massimo 100 caratteri.');
  const description=String(input.description||'').trim();
  if(description.length>5000)errors.push('La descrizione YouTube può avere al massimo 5000 caratteri.');
  const tags=parseTags(input.tags);
  if(tags.some(t=>t.length>30))errors.push('Ogni tag YouTube può avere al massimo 30 caratteri.');
  if(tags.join(',').length>500)errors.push('I tag insieme possono avere al massimo 500 caratteri.');
  // La visibilità va sempre scelta in modo esplicito: dal 2026 il default
  // dell'API è pubblico, e un video DaProd non deve uscire pubblico per sbaglio.
  const privacyStatus=input.privacyStatus;
  if(!PRIVACY_STATUSES.includes(privacyStatus))errors.push('Scegli la visibilità del video: non in elenco (consigliata per la prova), privato o pubblico.');
  if(privacyStatus==='public'&&input.confirmPublic!==true)errors.push('Per pubblicare in pubblico conferma esplicitamente la scelta.');
  let publishAt=null;
  if(input.publishAt){
    publishAt=new Date(input.publishAt);
    if(Number.isNaN(publishAt.getTime()))errors.push('La data di pubblicazione programmata non è valida.');
    else if(publishAt<=now)errors.push('La pubblicazione programmata deve essere nel futuro.');
    if(privacyStatus!=='private')errors.push('La pubblicazione programmata richiede visibilità privata: YouTube la rende pubblica alla data scelta.');
  }
  const draft={fileName,fileSize:Number.isFinite(fileSize)?fileSize:0,title,description,tags,privacyStatus:PRIVACY_STATUSES.includes(privacyStatus)?privacyStatus:DEFAULT_PRIVACY_STATUS,publishAt:publishAt&&!Number.isNaN(publishAt.getTime())?publishAt.toISOString():null};
  return {ok:errors.length===0,errors,draft};
}

export function buildUploadRequest(draft){
  const status={privacyStatus:draft.privacyStatus,selfDeclaredMadeForKids:false};
  if(draft.publishAt)status.publishAt=draft.publishAt;
  return {
    endpoint:'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    requiresOAuth:true,
    oauthScope:'https://www.googleapis.com/auth/youtube.upload',
    resource:{
      snippet:{title:draft.title,description:draft.description,tags:draft.tags,categoryId:'10'},
      status
    },
    missing:'Serve l’accesso OAuth al canale @DaProdMusica tramite DaProd Postiz: l’app prepara titolo, descrizione, tag e visibilità, il caricamento vero parte solo con le credenziali di Cammo, che non stanno nel codice.'
  };
}
