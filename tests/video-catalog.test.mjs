import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {VIDEOS,validateVideoCatalog,searchVideos,videosForTrack,tracksWithoutVideo,summarizeVideos,videoUrl,videoThumbnail,embedUrl,downloadInfo,validateUploadDraft,buildUploadRequest,DEFAULT_PRIVACY_STATUS} from '../src/video-catalog.js';

test('Il catalogo video contiene i 18 video verificati del canale, senza duplicati',()=>{
  assert.equal(validateVideoCatalog(VIDEOS).length,18);
  assert.equal(new Set(VIDEOS.map(v=>v.id)).size,18);
  const summary=summarizeVideos();
  assert.equal(summary.total,18);
  assert.equal(summary.shorts,1);
  assert.equal(summary.catalogTracks,12);
  assert.equal(summary.originals,4);
});

test('Ogni video collegato a un brano punta a un id reale del catalogo musicale',async()=>{
  const catalog=JSON.parse(await readFile(new URL('../public/catalog.json',import.meta.url),'utf8'));
  const trackIds=new Set(catalog.albums.flatMap(a=>a.tracks.map(t=>t.id)));
  for(const video of VIDEOS)if(video.trackId)assert.ok(trackIds.has(video.trackId),`${video.title} -> ${video.trackId}`);
  const allTracks=catalog.albums.flatMap(a=>a.tracks);
  assert.equal(tracksWithoutVideo(allTracks).length,35);
});

test('URL, miniature ed embed sono coerenti con l’id YouTube',()=>{
  const reginella=VIDEOS.find(v=>v.id==='k4-J-zg8oE4');
  assert.equal(videoUrl(reginella),'https://www.youtube.com/watch?v=k4-J-zg8oE4');
  assert.equal(videoThumbnail(reginella),'https://i.ytimg.com/vi/k4-J-zg8oE4/hqdefault.jpg');
  assert.match(embedUrl(reginella),/^https:\/\/www\.youtube-nocookie\.com\/embed\/k4-J-zg8oE4/);
  const short=VIDEOS.find(v=>v.kind==='short');
  assert.equal(videoUrl(short),`https://www.youtube.com/shorts/${short.id}`);
});

test('La ricerca trova video per titolo, brano e album',()=>{
  assert.equal(searchVideos('reginella').length,1);
  assert.equal(searchVideos('BOOT SEQUENCE').length,2);
  assert.ok(searchVideos('vesuvio quantico').length>=10);
  assert.equal(searchVideos('').length,18);
  assert.equal(searchVideos('brano che non esiste').length,0);
});

test('Che Sbandata ha due caricamenti collegati allo stesso brano',()=>{
  const videos=videosForTrack('aec113e914d71bee');
  assert.equal(videos.length,2);
  assert.deepEqual(videos.map(v=>v.id).sort(),['-4Ti7lcb8W4','XYIkNkon4gQ']);
});

test('Il download non finge un file diretto: apre la pagina YouTube ufficiale',()=>{
  const info=downloadInfo(VIDEOS[0]);
  assert.equal(info.canDownloadDirectly,false);
  assert.equal(info.action,'apri-youtube');
  assert.match(info.url,/youtube\.com\/watch/);
  assert.match(info.reason,/non consente il download diretto/);
});

const validDraft={fileName:'vesuvio-di-notte.mp4',fileSize:42_000_000,title:'Vesuvio di notte - DaProd',description:'Nuovo video DaProd Musica.',tags:'DaProd, Vesuvio Quantico',privacyStatus:'unlisted'};

test('Una bozza di caricamento valida passa con visibilità non in elenco',()=>{
  const result=validateUploadDraft(validDraft);
  assert.equal(result.ok,true,result.errors.join('; '));
  assert.deepEqual(result.draft.tags,['DaProd','Vesuvio Quantico']);
  assert.equal(result.draft.privacyStatus,'unlisted');
  assert.equal(DEFAULT_PRIVACY_STATUS,'unlisted');
});

test('La visibilità va scelta in modo esplicito: senza scelta la bozza non passa',()=>{
  const result=validateUploadDraft({...validDraft,privacyStatus:undefined});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(e=>/visibilità/.test(e)));
});

test('Pubblico richiede conferma esplicita',()=>{
  assert.equal(validateUploadDraft({...validDraft,privacyStatus:'public'}).ok,false);
  assert.equal(validateUploadDraft({...validDraft,privacyStatus:'public',confirmPublic:true}).ok,true);
});

test('La pubblicazione programmata richiede privato e una data futura',()=>{
  const now=new Date('2026-12-12T10:00:00Z');
  assert.equal(validateUploadDraft({...validDraft,privacyStatus:'private',publishAt:'2026-12-20T18:00:00Z'},now).ok,true);
  assert.equal(validateUploadDraft({...validDraft,privacyStatus:'unlisted',publishAt:'2026-12-20T18:00:00Z'},now).ok,false);
  assert.equal(validateUploadDraft({...validDraft,privacyStatus:'private',publishAt:'2026-12-01T18:00:00Z'},now).ok,false);
});

test('File, titolo e tag fuori dai limiti YouTube vengono rifiutati con errori in italiano',()=>{
  const result=validateUploadDraft({fileName:'video.txt',fileSize:0,title:'x'.repeat(101),tags:'a'.repeat(31),privacyStatus:'unlisted'});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(e=>/Formato non supportato/.test(e)));
  assert.ok(result.errors.some(e=>/100 caratteri/.test(e)));
  assert.ok(result.errors.some(e=>/30 caratteri/.test(e)));
});

test('La richiesta di caricamento dichiara OAuth e non contiene credenziali',()=>{
  const {draft}=validateUploadDraft(validDraft);
  const request=buildUploadRequest(draft);
  assert.equal(request.requiresOAuth,true);
  assert.match(request.endpoint,/upload\/youtube\/v3\/videos/);
  assert.equal(request.resource.snippet.categoryId,'10');
  assert.equal(request.resource.status.privacyStatus,'unlisted');
  assert.equal(request.resource.status.selfDeclaredMadeForKids,false);
  assert.ok(!('publishAt' in request.resource.status));
  assert.match(request.missing,/OAuth/);
  assert.doesNotMatch(JSON.stringify(request),/client_secret|access_token|refresh_token/i);
});
