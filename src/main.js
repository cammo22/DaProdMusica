import {bindEffectButton,bindDialogDismiss} from './gestures.js';
import {createPlayerSheet} from './player-sheet.js';
import {setupCompanion} from './companion.js';
import './player.css';
import {AudioEngine} from './audio-engine.js';
import {Visualizer,PRESETS} from './gpu-visualizer.js';
import {Galaxy} from './galaxy.js';
import {icon} from './icons.js';
import {shuffled} from './evolution.js';
import {effectForTrack,randomEffect} from './effects.js';
import {releaseForUpdates,androidAsset} from './updates.js';
import {effectDescription} from './effect-interactions.js';
import {escapeHTML as esc,time,lyricIndex,validateLyrics,VERSION,newer} from './core.js';
import {setupExternalLinks,openExternal} from './external-links.js';
import {VIDEOS,validateVideoCatalog,searchVideos,videoUrl,videoThumbnail,embedUrl,downloadInfo,validateUploadDraft,buildUploadRequest,summarizeVideos} from './video-catalog.js';
const $=s=>document.querySelector(s),allPresets=PRESETS.map(p=>p.manifest);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const saved=read('dap-favorites',[]),favorites=new Set(Array.isArray(saved)?saved:[]);
const engine=new AudioEngine();let catalog,all=[],album=null,page='galaxy',galaxy,lyrics={},shownId='',lineKey='',expanded=false,shuffleLists=new Map(),errorMessage='';
$('#app').innerHTML=`
<div id="backdrop" aria-hidden="true"></div><div id="effect-stage"><canvas id="visualizer" aria-label="Effetto interattivo"></canvas></div>
<header class="app-header"><div><h1 id="page-title">Galassia</h1></div><div><button id="shuffle-all" class="icon-button" aria-label="Riproduci tutti in shuffle">${icon('shuffle')}</button><button id="settings" class="icon-button" aria-label="Impostazioni">${icon('settings')}</button></div></header>
<main id="content"><section id="galaxy-page" class="page"><canvas id="galaxy" tabindex="0" aria-label="Galassia delle copertine. Trascina per ruotare. Tocca una copertina per riprodurre. Con la tastiera usa le frecce ed Enter."></canvas><div id="accessible-tracks" class="sr-only"></div></section><section id="albums-page" class="page" hidden><div id="album-cards" class="album-grid"></div></section><section id="tracks-page" class="page" hidden><div id="album-header" hidden><button id="back-albums" class="icon-button" aria-label="Torna agli album">${icon('back')}</button><img id="album-art" alt=""><div><h2 id="album-title"></h2><p id="album-count"></p></div><button id="album-play" class="primary-icon" aria-label="Riproduci album in shuffle">${icon('shuffle')}</button></div><label class="search">${icon('search')}<input id="search" type="search" placeholder="Cerca" aria-label="Cerca un brano"></label><div id="tracks"></div></section><section id="videos-page" class="page" hidden><div class="video-head"><p id="video-summary" class="video-summary"></p><button id="upload-open" class="solid-button video-upload-open">${icon('upload')} Carica un video</button></div><label class="search">${icon('search')}<input id="video-search" type="search" placeholder="Cerca un video" aria-label="Cerca un video"></label><div id="videos" class="video-grid"></div><p class="hint video-note">Guarda i video qui o su YouTube. Il download diretto del file non è consentito da YouTube: “Scarica” apre la pagina del video con le opzioni ufficiali. Il caricamento si prepara in app; per pubblicare davvero serve l’accesso al canale tramite DaProd Postiz.</p></section></main>
<nav class="bottom-nav" aria-label="Navigazione"><button data-page="galaxy" class="active">${icon('galaxy')}<span>Galassia</span></button><button data-page="albums">${icon('album')}<span>Album</span></button><button data-page="videos">${icon('video')}<span>Video</span></button><button data-page="favorites">${icon('heart')}<span>Preferiti</span></button></nav>
<section id="mini-player" class="mini-player" aria-label="Player. Tocca o trascina verso l’alto per espandere."><div class="mini-progress"><span id="mini-progress"></span></div><button id="mini-open" class="mini-track"><img id="mini-art" src="./icon.svg" alt=""><span id="mini-title">DaProd Musica</span></button><button data-action="play" class="icon-button" aria-label="Riproduci">${icon('play')}</button><button data-action="next" class="icon-button" aria-label="Brano successivo">${icon('next')}</button></section>
<section id="expanded-player" class="expanded-player" hidden><div id="player-drag-zone" aria-label="Trascina per ridurre il player"></div><div class="player-shade"></div><header id="expanded-header"><button id="collapse" class="icon-button" aria-label="Riduci player">${icon('back')}</button><h2 id="playing-title"></h2><button id="effects-open" class="icon-button" aria-label="Scegli effetti">${icon('sliders')}</button></header><div class="sheet-handle" aria-hidden="true"></div><div id="karaoke" hidden><p id="lyric-prev"></p><h2 id="lyric-current"></h2><p id="lyric-next"></p></div><div class="expanded-controls"><div class="seek"><input id="seek" type="range" min="0" max="1" value="0" step=".1" aria-label="Posizione nel brano"><div><span id="elapsed">0:00</span><span id="duration">0:00</span></div></div><div class="transport"><button id="now-favorite" class="icon-button" aria-label="Preferito" aria-pressed="false">${icon('heart')}</button><button data-action="prev" class="icon-button" aria-label="Brano precedente">${icon('prev')}</button><button data-action="play" class="play-large" aria-label="Riproduci">${icon('play')}</button><button data-action="next" class="icon-button" aria-label="Brano successivo">${icon('next')}</button><button id="effect" class="icon-button effect-button" aria-label="Cambia effetto. Tieni premuto per scegliere." aria-haspopup="dialog">${icon('spark')}<span>Effetti</span><small id="effect-auto" hidden></small></button></div><p id="playback-status" role="status" hidden></p></div></section>
<dialog id="preferences"><div class="dialog-header"><h2>Impostazioni</h2><button data-close="preferences" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><label>Movimento<select id="motion"><option value="full">Fluido</option><option value="reduced">Risparmio energia</option><option value="off">Off</option></select></label><button id="widget-add" class="setting-button" hidden>Aggiungi widget ${icon('widget')}</button><button id="updates" class="setting-button">Aggiornamenti ${icon('download')}</button><button id="gallery-promo" class="gallery-promo"><img class="gallery-mark" src="./dapgalleria-icon.png" alt="Icona DapGalleria"><span><strong>DapGalleria</strong><small>Foto e video, nella tua galleria</small></span>${icon('download')}</button><small>DaProd Musica ${VERSION}</small><p class="hint">I testi karaoke sono bozze automatiche da revisionare sul PC.</p><details><summary>Diagnostica audio</summary><pre id="diagnostics">Nessun errore.</pre></details></dialog>
<dialog id="update-dialog"><div class="dialog-header"><h2>Aggiornamenti</h2><button data-close="update-dialog" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><p class="version-label">Installata ${VERSION}</p><p id="update-status"></p><progress id="update-progress" max="100" value="0" hidden></progress><button id="update-install" class="solid-button" hidden>Scarica aggiornamento</button><p id="update-help" class="hint" hidden>Download nell’app. Android chiederà la conferma per installare.</p><a id="update-download" class="setting-button" href="https://github.com/cammo22/DaProdMusica/releases" target="_blank" rel="noopener">Apri la release ↗</a></dialog><dialog id="effects-dialog" class="effects-sheet"><div class="dialog-header"><h2>Effetti</h2><button data-close="effects-dialog" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><label class="shuffle-setting"><span>${icon('shuffle')} Shuffle</span><input id="effects-shuffle" type="checkbox" role="switch"></label><label class="shuffle-setting"><span>${icon('lock')} Blocca effetto</span><input id="effects-lock" type="checkbox" role="switch"></label><label class="effect-timing">Cambio ogni<select id="effects-interval"><option value="8">8 secondi</option><option value="16">16 secondi</option><option value="24">24 secondi</option></select></label><label class="shuffle-setting"><span>${icon('wave')} Karaoke</span><input id="karaoke-toggle" type="checkbox" role="switch"></label><div id="effect-grid" class="effect-grid"></div></dialog><dialog id="gallery-dialog"><div class="dialog-header"><h2>DapGalleria</h2><button data-close="gallery-dialog" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><img class="companion-icon" src="./dapgalleria-icon.png" alt="DapGalleria"><p id="gallery-status">Scarica DapGalleria sul telefono.</p><progress id="gallery-progress" max="100" value="0" hidden></progress><button id="gallery-install" class="solid-button">Scarica e installa</button><p class="hint">L’installazione richiede la conferma di Android.</p></dialog><dialog id="video-dialog" class="video-dialog"><div class="dialog-header"><h2 id="video-dialog-title">Video</h2><button data-close="video-dialog" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><div class="video-frame"><iframe id="video-frame" title="Video DaProd Musica" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="video-dialog-actions"><button id="video-open-youtube" class="setting-button">Apri su YouTube ${icon('arrow')}</button><button id="video-download" class="setting-button">Scarica ${icon('download')}</button></div><p id="video-dialog-note" class="hint"></p></dialog><dialog id="upload-dialog"><div class="dialog-header"><h2>Carica un video</h2><button data-close="upload-dialog" class="icon-button" aria-label="Chiudi">${icon('close')}</button></div><form id="upload-form" class="upload-form" novalidate><label>File video<input id="upload-file" type="file" accept="video/*,.mkv,.avi,.wmv,.flv,.3gp,.m4v"></label><label>Titolo<input id="upload-title" type="text" maxlength="120" placeholder="Titolo del video"></label><label>Descrizione<textarea id="upload-description" rows="4" maxlength="5200" placeholder="Descrizione per YouTube"></textarea></label><label>Tag, separati da virgola<input id="upload-tags" type="text" placeholder="DaProd, Vesuvio Quantico"></label><label>Visibilità<select id="upload-privacy"><option value="unlisted">Non in elenco (consigliata per la prova)</option><option value="private">Privato</option><option value="public">Pubblico</option></select></label><label id="upload-publish-row" hidden>Pubblica il<input id="upload-publish" type="datetime-local"></label><label id="upload-confirm-row" class="upload-confirm" hidden><input id="upload-confirm-public" type="checkbox"> Confermo: voglio pubblicare questo video in pubblico</label><div id="upload-errors" class="upload-errors" role="alert" hidden></div><div id="upload-ready" class="upload-ready" role="status" hidden></div><button type="submit" class="solid-button">Prepara caricamento</button><button type="button" id="upload-save-draft" class="setting-button">Salva bozza in app ${icon('save')}</button><p class="hint">L’app valida e prepara il caricamento in locale. Per pubblicare su @DaProdMusica serve l’accesso OAuth tramite DaProd Postiz: nessuna credenziale viene salvata nel codice o nella bozza.</p></form></dialog><canvas id="preview-renderer" aria-hidden="true"></canvas><div id="toast" role="status"></div>`;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),5000);}
setupExternalLinks(toast);
const visual=new Visualizer($('#visualizer'),()=>engine.readFeatures(),toast);visual.enabled=false;visual.mode='daprod.fractal-pulse';
let previews;let effectLocked=read('dap-effect-lock',false);
const previewCache=new Map();let previewQueue=[],previewWorking=false,previewObserver,previewFailure;
function updateVisual(){const active=expanded||page==='galaxy';const modal=!!document.querySelector('dialog[open]');visual.enabled=active&&!modal&&$('#motion').value!=='off';$('#effect-stage').classList.toggle('fullscreen',expanded);$('#effect-stage').hidden=!active;document.body.classList.toggle('galaxy-view',!expanded&&page==='galaxy');if(galaxy)galaxy.enabled=!modal&&!expanded&&page==='galaxy';visual.size();if(engine.native)engine.command('analysis',{enabled:visual.enabled}).catch(()=>{});}
function theme(a,t){const color=t?.color||a?.color||'#95d1ba';document.documentElement.style.setProperty('--accent',color);visual.tint=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);document.body.dataset.album=a?.art||'none';$('#backdrop').style.backgroundImage=t?.artwork?`url("${t.artwork}")`:a?.artwork?`url("${a.artwork}")`:'none';}
function navigate(next){page=next;$('#galaxy-page').hidden=next!=='galaxy';$('#albums-page').hidden=next!=='albums';$('#tracks-page').hidden=!['detail','favorites'].includes(next);$('#videos-page').hidden=next!=='videos';$('#page-title').textContent=next==='galaxy'?'Galassia':next==='albums'?'Album':next==='favorites'?'Preferiti':next==='videos'?'Video':'Album';$('#album-header').hidden=next!=='detail';document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===(next==='detail'?'albums':next)));if(galaxy){galaxy.enabled=next==='galaxy';if(next==='galaxy')galaxy.size();}if(next==='detail')theme(album);if(next==='videos')renderVideos();renderTracks();$('#content').scrollTop=0;updateVisual();}
function queue(pool,first){const list=shuffled(pool);if(first){const i=list.findIndex(t=>t.id===first);if(i>=0)list.unshift(...list.splice(i,1));}return list;}
async function play(pool=all,id){try{errorMessage='';$('#playback-status').hidden=true;await engine.setQueue(queue(pool,id));}catch(error){failure(error.message||String(error));}}
function failure(message){errorMessage=message;$('#diagnostics').textContent=message;$('#playback-status').textContent='Riproduzione non riuscita. Riprova con Play.';$('#playback-status').hidden=false;toast('Riproduzione non riuscita. Dettagli in Impostazioni → Diagnostica audio.');}
function renderAlbums(){$('#album-cards').innerHTML=catalog.albums.map(a=>`<button class="album-card" data-album="${a.id}"><img src="${a.artwork||'icon.svg'}" alt="Copertina ${esc(a.title)}"><strong>${esc(a.title)}</strong><span>${a.tracks.length} brani</span></button>`).join('');}
function openAlbum(id){album=catalog.albums.find(a=>a.id===id);$('#album-art').src=album.artwork||'icon.svg';$('#album-art').alt=album.title;$('#album-title').textContent=album.title;$('#album-count').textContent=`${album.tracks.length} brani`;$('#search').value='';navigate('detail');}
function renderTracks(){if(!catalog)return;const query=$('#search').value.trim().toLowerCase();const pool=page==='favorites'?all.filter(t=>favorites.has(t.id)):shuffleLists.get(album?.id)||[];const tracks=pool.filter(t=>`${t.title} ${t.artist}`.toLowerCase().includes(query));$('#tracks').innerHTML=tracks.length?tracks.map(t=>`<div class="track ${engine.current?.id===t.id?'playing':''}"><button data-track="${t.id}" class="track-main"><img src="${t.artwork||'icon.svg'}" alt="" loading="lazy"><span><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span>${engine.current?.id===t.id?icon('wave'):''}</button><button data-favorite="${t.id}" class="icon-button ${favorites.has(t.id)?'on':''}" aria-label="Preferito: ${esc(t.title)}" aria-pressed="${favorites.has(t.id)}">${icon('heart')}</button></div>`).join(''):'<p class="empty">Nessun brano.</p>';}
function favorite(id){if(!id)return;favorites.has(id)?favorites.delete(id):favorites.add(id);store('dap-favorites',[...favorites]);renderTracks();$('#now-favorite').setAttribute('aria-pressed',favorites.has(engine.current?.id));}
let currentVideo=null;
function videoDate(video){return new Date(video.publishedAt+'T12:00:00').toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});}
function renderVideos(){
 try{validateVideoCatalog(VIDEOS);}catch(error){$('#videos').innerHTML='<p class="empty">Catalogo video non valido.</p>';$('#diagnostics').textContent=String(error);return;}
 const summary=summarizeVideos(VIDEOS);
 $('#video-summary').textContent=`${summary.total} video su @DaProdMusica · ${summary.catalogTracks} brani del catalogo con video${summary.shorts?` · ${summary.shorts} Short`:''}`;
 const videos=searchVideos($('#video-search').value);
 $('#videos').innerHTML=videos.length?videos.map(v=>`<article class="video-card"><button class="video-thumb" data-watch="${v.id}" aria-label="Guarda: ${esc(v.title)}"><img src="${videoThumbnail(v)}" alt="" loading="lazy"><span class="video-play">${icon('play')}</span>${v.kind==='short'?'<span class="video-badge">Short</span>':''}</button><strong>${esc(v.title)}</strong><small>${videoDate(v)}${v.album?` · ${esc(v.album)}`:''}</small>${v.trackTitle?`<small>Brano: ${esc(v.trackTitle)}</small>`:''}${v.note?`<small class="video-card-note">${esc(v.note)}</small>`:''}<div class="video-actions"><button data-watch="${v.id}">Guarda</button><button data-youtube="${v.id}">YouTube</button><button data-download="${v.id}">Scarica</button></div></article>`).join(''):'<p class="empty">Nessun video.</p>';
}
async function watchVideo(video){
 currentVideo=video;
 // Video e musica insieme non hanno senso: mettiamo in pausa il player.
 if(engine.playing){try{await engine.toggle();}catch{}}
 $('#video-dialog-title').textContent=video.title;
 $('#video-frame').src=embedUrl(video);
 $('#video-dialog-note').textContent=video.note||'';
 if(!$('#video-dialog').open)$('#video-dialog').showModal();
 updateVisual();
}
async function openVideoExternal(video,download=false){
 const info=downloadInfo(video);
 try{await openExternal(info.url);}catch{toast('Non riesco ad aprire il browser.');return;}
 if(download)toast(info.reason);
}
function uploadDraftFromForm(){
 const file=$('#upload-file').files?.[0];
 return validateUploadDraft({
  fileName:file?.name||'',
  fileSize:file?.size||0,
  title:$('#upload-title').value,
  description:$('#upload-description').value,
  tags:$('#upload-tags').value,
  privacyStatus:$('#upload-privacy').value,
  publishAt:$('#upload-privacy').value==='private'&&$('#upload-publish').value?new Date($('#upload-publish').value).toISOString():'',
  confirmPublic:$('#upload-confirm-public').checked
 });
}
function showUploadResult(result){
 const errors=$('#upload-errors'),ready=$('#upload-ready');
 if(!result.ok){errors.hidden=false;errors.innerHTML=result.errors.map(e=>`<p>${esc(e)}</p>`).join('');ready.hidden=true;return;}
 errors.hidden=true;
 const request=buildUploadRequest(result.draft);
 ready.hidden=false;
 ready.innerHTML=`<p><strong>Caricamento pronto da inviare.</strong></p><p>${esc(result.draft.title)} · visibilità: ${esc(result.draft.privacyStatus)}${result.draft.publishAt?` · pubblicazione: ${esc(new Date(result.draft.publishAt).toLocaleString('it-IT'))}`:''}</p><p>${esc(request.missing)}</p>`;
}
function saveUploadDraft(){
 const result=uploadDraftFromForm();showUploadResult(result);
 if(!result.ok)return;
 const drafts=read('dap-video-drafts',[]);drafts.push({...result.draft,savedAt:new Date().toISOString()});store('dap-video-drafts',drafts);
 toast('Bozza video salvata in app. Il file resta sul dispositivo.');
}
function openState(){expanded=true;$('#expanded-player').hidden=false;document.body.classList.add('expanded');$('#content').inert=true;$('.bottom-nav').inert=true;updateVisual();}
function closeState(){expanded=false;$('#expanded-player').hidden=true;document.body.classList.remove('expanded');$('#content').inert=false;$('.bottom-nav').inert=false;updateVisual();$('#mini-open').focus();}
const sheet=createPlayerSheet({sheet:$('#expanded-player'),stage:$('#effect-stage'),mini:$('#mini-player'),zones:[$('#player-drag-zone'),$('#expanded-header'),$('.sheet-handle'),$('.expanded-controls')],onOpen:openState,onClose:closeState,onDrag:active=>{$('#visualizer').dataset.sheetDragging=String(active);if(active)visual.cancelTouch?.();}});
function expand(){sheet.show();}
function collapse(){sheet.hide();}
function karaoke(){const lines=lyrics[engine.current?.id]||[],i=lyricIndex(lines,engine.position),line=lines[i],key=`${engine.current?.id}:${i}`;if(key!==lineKey){lineKey=key;$('#lyric-prev').textContent=lines[i-1]?.text||'';$('#lyric-next').textContent=lines[i+1]?.text||'';$('#lyric-current').innerHTML=line?.words?.length?line.words.map(w=>`<span data-start="${w.start}" data-end="${w.end}">${esc(w.text)}</span>`).join(' '):esc(line?.text||'');}$('#lyric-current').querySelectorAll('[data-start]').forEach(w=>{w.classList.toggle('sung',engine.position>=Number(w.dataset.start));w.classList.toggle('singing',engine.position>=Number(w.dataset.start)&&engine.position<=Number(w.dataset.end));});}
let previousPlaying=null,lastUiTick=0;
function sync(){const t=engine.current;if(galaxy)galaxy.playing=engine.playing;if(previousPlaying!==engine.playing){previousPlaying=engine.playing;document.body.classList.toggle('is-playing',engine.playing);document.querySelectorAll('[data-action="play"]').forEach(b=>{b.innerHTML=icon(engine.playing?'pause':'play');b.setAttribute('aria-label',engine.playing?'Pausa':'Riproduci');});}const now=performance.now();if(now-lastUiTick<100&&t?.id===shownId)return;lastUiTick=now;$('#elapsed').textContent=time(engine.position);$('#duration').textContent=time(engine.duration);$('#seek').max=engine.duration||1;if(document.activeElement!==$('#seek'))$('#seek').value=engine.position;$('#mini-progress').style.width=`${engine.duration?engine.position/engine.duration*100:0}%`;if(t&&t.id!==shownId){shownId=t.id;$('#mini-art').src=t.artwork||'icon.svg';$('#mini-title').textContent=t.title;$('#playing-title').textContent=t.title;const a=catalog.albums.find(a=>a.id===t.albumId);theme(a,all.find(x=>x.id===t.id)||t);if(!visual.auto&&!effectLocked){visual.mode=effectForTrack(a,t,allPresets);visual.genome=null;visual.transition=1;}if(galaxy)galaxy.selected=t.id;$('#now-favorite').setAttribute('aria-pressed',favorites.has(t.id));renderTracks();}karaoke();}
engine.addEventListener('state',sync);engine.addEventListener('failure',e=>failure(e.detail));
function saveEffect(){store('dap-effect-id',visual.mode);}
function controlsState(){$('#effects-shuffle').checked=visual.auto;$('#effects-lock').checked=effectLocked;$('#effect-auto').hidden=!visual.auto;$('#effects-interval').disabled=!visual.auto;}
function setAutomatic(value){visual.auto=value;if(value){effectLocked=false;store('dap-effect-lock',false);}visual.evolveAt=visual.time+visual.interval;store('dap-effect-shuffle',value);controlsState();}
function nextEffect(){visual.mode=randomEffect(visual.mode,allPresets);visual.genome=null;visual.transition=1;visual.touchAt=-100000;saveEffect();updateVisual();}
function chooseEffect(id){visual.mode=id;visual.genome=null;visual.transition=1;visual.touchAt=-100000;saveEffect();$('#effects-dialog').close();updateVisual();toast(effectDescription(id));}
// Representative spectrum for the actual shader thumbnail, independent of playback.
function previewSignal(){const spectrum=new Uint8Array(256),wave=new Uint8Array(1024);for(let i=0;i<64;i++){const level=100+Math.sin(i*.43)**2*105;spectrum.set([level,level,level,255],i*4);}for(let i=0;i<256;i++){const v=128+Math.sin(i*.12)*70;wave.set([v,v,v,255],i*4);}return {bass:.55,mid:.4,treble:.3,centroid:.42,energy:.4,rms:.35,beat:.2,onset:.12,spectrum,wave};}
async function renderPreview(){
 if(previewWorking)return;previewWorking=true;
 while(previewQueue.length&&$('#effects-dialog').open){
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const img=previewQueue.shift();if(!img?.isConnected||!$('#effects-dialog').open)break;
  try{
   if(!previews){const signal=previewSignal();previews=new Visualizer($('#preview-renderer'),()=>signal,message=>{previewFailure=message;},{manual:true});}
   if(!previews.gl){previews.enabled=false;break;}
   previewFailure=null;previews.mode=img.dataset.preview;previews.enabled=true;previews.time=12;previews.tint=visual.tint;previews.transition=0;previews.genome=null;previews.size();for(let frame=0;frame<6;frame++)previews.frame(performance.now()+frame*33);
   if(previewFailure)throw Error(previewFailure);const data=previews.canvas.toDataURL('image/png');previewCache.set(img.dataset.preview,data);img.onerror=null;img.src=data;
  }catch{img.alt='Anteprima non disponibile';}finally{previews?.releaseScenes?.();}
 }
 previewWorking=false;
}
function showEffects(){
 controlsState();$('#effects-interval').value=String(visual.interval);$('#karaoke-toggle').checked=!$('#karaoke').hidden;
 if(!$('#effects-dialog').open)$('#effects-dialog').showModal();updateVisual();
 previewObserver?.disconnect();previewQueue=[];
 $('#effect-grid').innerHTML=allPresets.map(p=>`<button class="effect-card" data-effect="${p.id}" aria-pressed="${p.id===visual.mode}"><span class="effect-preview"><img alt="" loading="lazy" data-preview="${p.id}" src="${previewCache.get(p.id)||`./effect-previews/${p.id}.png`}"></span><strong>${esc(p.name)}</strong><small>${esc(effectDescription(p.id))}</small></button>`).join('');
 const enqueue=img=>{if(!previewQueue.includes(img)){previewQueue.push(img);renderPreview();}};
 previewObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting&&entry.target.dataset.missing==='true')enqueue(entry.target);}},{root:$('#effects-dialog'),rootMargin:'80px'});
 document.querySelectorAll('[data-preview]').forEach(img=>{img.onerror=()=>{img.dataset.missing='true';const r=img.getBoundingClientRect(),d=$('#effects-dialog').getBoundingClientRect();if(r.top<d.bottom+80&&r.bottom>d.top)enqueue(img);};previewObserver.observe(img);});
}
bindEffectButton($('#effect'),{next:nextEffect,hold:showEffects});
$('#effects-open').onclick=showEffects;
$('#effect-grid').onclick=e=>{const button=e.target.closest('[data-effect]');if(button)chooseEffect(button.dataset.effect);};
$('#effects-shuffle').onchange=e=>setAutomatic(e.target.checked);
$('#effects-lock').onchange=e=>{effectLocked=e.target.checked;if(effectLocked)setAutomatic(false);store('dap-effect-lock',effectLocked);saveEffect();controlsState();};
visual.interval=read('dap-effect-interval',16);if(![8,16,24].includes(visual.interval))visual.interval=16;
$('#effects-interval').onchange=e=>{visual.interval=Number(e.target.value);visual.evolveAt=visual.time+visual.interval;store('dap-effect-interval',visual.interval);};
visual.auto=!effectLocked&&read('dap-effect-shuffle',false);if(effectLocked&&allPresets.some(p=>p.id===read('dap-effect-id','')))visual.mode=read('dap-effect-id','');controlsState();visual.onEvolution=saveEffect;
$('#album-cards').onclick=e=>{const b=e.target.closest('[data-album]');if(b)openAlbum(b.dataset.album);};$('#tracks').onclick=e=>{const f=e.target.closest('[data-favorite]');if(f){favorite(f.dataset.favorite);return;}const b=e.target.closest('[data-track]');if(b)play(page==='favorites'?all.filter(t=>favorites.has(t.id)):shuffleLists.get(album.id),b.dataset.track);};
$('#mini-open').onclick=expand;$('#collapse').onclick=collapse;$('#album-play').onclick=()=>play(shuffleLists.get(album.id));$('#shuffle-all').onclick=()=>play(all);$('#back-albums').onclick=()=>navigate('albums');$('#now-favorite').onclick=()=>favorite(engine.current?.id);$('#search').oninput=renderTracks;$('#video-search').oninput=renderVideos;
$('#videos').onclick=e=>{const watch=e.target.closest('[data-watch]'),youtube=e.target.closest('[data-youtube]'),download=e.target.closest('[data-download]');const id=watch?.dataset.watch||youtube?.dataset.youtube||download?.dataset.download;const video=VIDEOS.find(v=>v.id===id);if(!video)return;if(watch)watchVideo(video);else openVideoExternal(video,!!download);};
$('#video-open-youtube').onclick=()=>{if(currentVideo)openVideoExternal(currentVideo);};
$('#video-download').onclick=()=>{if(currentVideo)openVideoExternal(currentVideo,true);};
$('#video-dialog').addEventListener('close',()=>{$('#video-frame').removeAttribute('src');currentVideo=null;});
$('#upload-open').onclick=()=>{$('#upload-dialog').showModal();updateVisual();};
$('#upload-privacy').onchange=e=>{$('#upload-publish-row').hidden=e.target.value!=='private';$('#upload-confirm-row').hidden=e.target.value!=='public';};
$('#upload-file').onchange=e=>{const file=e.target.files?.[0];if(file&&!$('#upload-title').value.trim())$('#upload-title').value=file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ');};
$('#upload-form').onsubmit=e=>{e.preventDefault();showUploadResult(uploadDraftFromForm());};
$('#upload-save-draft').onclick=saveUploadDraft;
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if(b.dataset.action==='play'){if(engine.current)engine.toggle();else play(all);}else engine.next(b.dataset.action==='prev'?-1:1);});
$('#seek').oninput=e=>engine.seek(Number(e.target.value));$('#settings').onclick=()=>{$('#preferences').showModal();updateVisual();};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).close());
document.querySelectorAll('dialog').forEach(dialog=>{bindDialogDismiss(dialog);dialog.addEventListener('close',()=>{if(dialog.id==='effects-dialog'){previewObserver?.disconnect();previewQueue=[];}updateVisual();});});
$('#motion').value=read('dap-motion',matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full');
$('#motion').onchange=e=>{visual.setMotion?.(e.target.value);visual.reduced=e.target.value==='reduced';engine.visualMode=e.target.value;if(galaxy){galaxy.motion=e.target.value;galaxy.reduce=e.target.value==='reduced';}store('dap-motion',e.target.value);updateVisual();};$('#motion').dispatchEvent(new Event('change'));
$('#karaoke-toggle').onchange=e=>{$('#karaoke').hidden=!e.target.checked;};
$('#widget-add').onclick=()=>engine.command('widget').then(r=>{toast(r.requested?'Conferma l’aggiunta nella schermata del launcher.':r.pinned?'Widget già presente nella Home.':'Tieni premuto sulla Home → Widget → DaProd Musica.');}).catch(()=>toast('Tieni premuto sulla Home → Widget → DaProd Musica.'));
setupCompanion(engine,updateVisual,toast);
let availableAsset=null,downloadStatus='idle',updateTimer;
function downloadUI(s){downloadStatus=s.status;const loading=['downloading','waiting'].includes(s.status),ready=s.status==='ready';$('#update-progress').hidden=!loading;$('#update-progress').value=s.progress||0;$('#update-install').disabled=loading;$('#update-install').hidden=!availableAsset&&!ready;$('#update-install').textContent=ready?'Installa aggiornamento':'Scarica aggiornamento';if(loading)$('#update-status').textContent=s.status==='waiting'?'In attesa della rete…':`Download · ${s.progress||0}%`;if(ready)$('#update-status').textContent='Download verificato. Pronto per installare.';if(s.status==='failed')$('#update-status').textContent='Download non riuscito. Puoi riprovare.';}
async function checkDownload(){if(!engine.native)return;try{downloadUI(await engine.command('updateState'));}catch(e){$('#update-status').textContent=String(e);downloadStatus='failed';$('#update-install').disabled=false;}if($('#update-dialog').open)updateTimer=setTimeout(checkDownload,1500);}
async function updates(show=false){
 if(show){$('#update-dialog').showModal();updateVisual();clearTimeout(updateTimer);}
 $('#update-status').textContent='Controllo…';
 try{const response=await fetch('https://api.github.com/repos/cammo22/DaProdMusica/releases?per_page=10',{signal:AbortSignal.timeout(7000)});if(!response.ok)throw Error();const release=releaseForUpdates(await response.json());if(!release)throw Error();const hasUpdate=newer(release.tag_name);availableAsset=hasUpdate?androidAsset(release):null;$('#update-download').href=release.html_url;$('#update-download').hidden=engine.native;$('#settings').classList.toggle('update-ready',hasUpdate);$('#update-status').textContent=hasUpdate?`Disponibile ${release.tag_name}`:'Sei aggiornato.';$('#update-install').hidden=!engine.native||!availableAsset;$('#update-help').hidden=!engine.native;}
 catch{$('#update-status').textContent='Controllo non disponibile. Riprova più tardi.';}
 if(engine.native&&show)checkDownload();
}
$('#update-install').onclick=async()=>{try{if(downloadStatus==='ready'){const state=await engine.command('updateInstall');if(state.status==='permission')$('#update-status').textContent='Consenti l’installazione, poi torna qui e tocca Installa.';}else if(availableAsset){downloadUI(await engine.command('updateDownload',{url:availableAsset.browser_download_url,digest:availableAsset.digest}));clearTimeout(updateTimer);checkDownload();}}catch(e){$('#update-status').textContent=String(e);}};
$('#update-dialog').addEventListener('close',()=>clearTimeout(updateTimer));
$('#updates').onclick=()=>updates(true);
function back(){const dialogs=[...document.querySelectorAll('dialog[open]')];if(dialogs.length){dialogs.at(-1).close();return;}if(expanded){collapse();return;}if(page==='detail'){navigate('albums');return;}if(page!=='galaxy')navigate('galaxy');}
window.addEventListener('dap-back',back);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();back();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&engine.native){engine.command('state').then(s=>engine.apply(s)).catch(()=>{});updateVisual();}});

try{const response=await fetch('./catalog.json');if(!response.ok)throw Error();catalog=await response.json();for(const a of catalog.albums){const list=a.tracks.map(t=>({...t,album:a.title,albumId:a.id,artwork:t.artwork||a.artwork}));all.push(...list);shuffleLists.set(a.id,shuffled(list));}album=catalog.albums[0];try{lyrics=validateLyrics(await(await fetch('./lyrics.json')).json());}catch{}renderAlbums();galaxy=new Galaxy($('#galaxy'),all,t=>play(all,t.id),()=>engine.readFeatures());galaxy.motion=$('#motion').value;galaxy.reduce=$('#motion').value==='reduced';$('#accessible-tracks').innerHTML=all.map(t=>`<button data-accessible="${t.id}">${esc(t.title)}</button>`).join('');$('#accessible-tracks').onclick=e=>{const b=e.target.closest('[data-accessible]');if(b)play(all,b.dataset.accessible);};navigate('galaxy');try{await engine.init();if(!engine.native){await engine.setRepeat(true);await engine.setVolume(1);}if(engine.native)$('#widget-add').hidden=false;$('#diagnostics').textContent=engine.native?`Player nativo Android attivo (${engine.nativeDetection.reason}). Coda: ${engine.queueOrigin}. Ripetizione: ${engine.repeat?'sì':'no'}. Volume: ${Math.round(engine.volume*100)}%.`:'Player browser: a schermo spento il sistema può sospenderlo, su Android usa l’app nativa.';updateVisual();}catch(error){failure(String(error));}}catch(error){toast('Catalogo non disponibile.');$('#diagnostics').textContent=String(error);}





if(catalog)updates();

