import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const service=await readFile(new URL('../src-tauri/plugins/music/android/src/main/java/PlaybackService.kt',import.meta.url),'utf8');
const plugin=await readFile(new URL('../src-tauri/plugins/music/android/src/main/java/MusicPlugin.kt',import.meta.url),'utf8');
const manifest=await readFile(new URL('../src-tauri/plugins/music/android/src/main/AndroidManifest.xml',import.meta.url),'utf8');
const config=JSON.parse(await readFile(new URL('../src-tauri/tauri.conf.json',import.meta.url),'utf8'));

test('Rimuovere l’app dalle recenti non pausa la musica che sta suonando',()=>{
  const body=service.match(/override fun onTaskRemoved[\s\S]*?\n \}/)[0];
  assert.match(body,/if\(player\.isPlaying\|\|player\.playWhenReady\)/);
  assert.doesNotMatch(body,/player\.pause\(\)/);
  assert.match(body,/stopSelf\(\)/);
});

test('La sessione Media3 è registrata nel servizio, così notifica e foreground esistono',()=>{
  assert.match(service,/addSession\(it\)/);
  assert.match(service,/MediaSessionService/);
});

test('I comandi che fanno suonare avviano il servizio in foreground',()=>{
  assert.match(plugin,/startForegroundService\(intent\)/);
  assert.match(plugin,/"play","queue","next","prev"/);
});

test('Il permesso notifiche Android 13+ è dichiarato e chiesto senza bloccare la musica',()=>{
  assert.match(manifest,/android\.permission\.POST_NOTIFICATIONS/);
  assert.match(plugin,/Manifest\.permission\.POST_NOTIFICATIONS/);
  assert.match(plugin,/requestPermissions/);
  assert.doesNotMatch(plugin,/POST_NOTIFICATIONS[\s\S]{0,200}throw/);
});

test('Ripetizione, volume e origine della coda sono persistiti e in snapshot',()=>{
  assert.match(service,/putBoolean\("repeat"/);
  assert.match(service,/putFloat\("volume"/);
  assert.match(service,/putString\("queueOrigin"/);
  assert.match(service,/getBoolean\("repeat"/);
  assert.match(service,/\.put\("repeat",p\.repeatMode!=Player\.REPEAT_MODE_OFF\)/);
  assert.match(service,/\.put\("volume",p\.volume\.toDouble\(\)\)/);
  assert.match(service,/\.put\("systemQueue",queueOrigin=="sistema"\)/);
});

test('La coda di sistema non è più mescolata a caso e gli eventi non salvano a raffica',()=>{
  assert.doesNotMatch(service,/tracks\.shuffle\(\)/);
  assert.match(service,/"sistema"\)/);
  assert.match(service,/EVENT_MEDIA_ITEM_TRANSITION/);
  assert.match(service,/now-lastPersistAt>=2000/);
});

test('Operazioni sconosciute danno un errore chiaro invece di essere ignorate',()=>{
  assert.match(plugin,/Operazione player sconosciuta/);
  assert.match(plugin,/comando '\$\{args\.op\}' non riuscito/);
});

test('La CSP consente solo i domini YouTube necessari alla sezione Video',()=>{
  const csp=config.app.security.csp;
  assert.match(csp,/img-src[^;]*https:\/\/i\.ytimg\.com/);
  assert.match(csp,/frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/);
  assert.match(csp,/connect-src[^;]*https:\/\/www\.googleapis\.com/);
  assert.doesNotMatch(csp,/(^|[\s;])\*([\s;]|$)/);
});
