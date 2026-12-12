import test from 'node:test';import assert from 'node:assert/strict';import {AudioEngine,detectAndroidNative} from '../src/audio-engine.js';
class FakeAudio extends EventTarget{constructor(){super();this.paused=true;this.currentTime=0;this.duration=120;this.history=[];}play(){this.paused=false;this.history.push(this.src);this.dispatchEvent(new Event('play'));return Promise.resolve();}pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}}
globalThis.Audio=FakeAudio;
const a={id:'a',src:'a.mp3',title:'A'},b={id:'b',src:'b.mp3',title:'B'};
test('The actual browser engine keeps the last selection when setup resolves out of order',async()=>{const engine=new AudioEngine();const pending=[];engine.setup=()=>new Promise(resolve=>pending.push(resolve));const first=engine.setQueue([a]),second=engine.setQueue([b]);pending[1]();await second;pending[0]();await first;assert.equal(engine.current.id,'b');assert.deepEqual(engine.audio.history,['b.mp3']);});
test('The native adapter never starts HTML audio and ignores stale queue replies',async()=>{const engine=new AudioEngine();engine.native=true;engine.schedule=()=>{};const calls=[];engine.command=(op,args)=>new Promise(resolve=>calls.push({op,args,resolve}));const first=engine.setQueue([a]),second=engine.setQueue([b]);calls[1].resolve({queue:[b],index:0,playing:true});await second;calls[0].resolve({queue:[a],index:0,playing:true});await first;assert.equal(engine.current.id,'b');assert.deepEqual(engine.audio.history,[]);assert.ok(calls[1].args.requestId>calls[0].args.requestId);});
test('The browser engine stops sound at the end of a non-repeating queue',async()=>{const engine=new AudioEngine();engine.setup=async()=>{};await engine.setQueue([a]);engine.repeat=false;await engine.next();assert.equal(engine.audio.paused,true);assert.equal(engine.playing,false);});
test('Native state reattaches to the existing ordered queue',()=>{const engine=new AudioEngine();engine.native=true;engine.apply({queue:[b,a],index:1,position:42,duration:120,playing:true});assert.equal(engine.current.id,'a');assert.equal(engine.position,42);engine.apply({index:0,position:3,playing:true});assert.equal(engine.current.id,'b');assert.equal(engine.queue.length,2);});


test('A native poll started before selecting another album cannot overwrite the new queue',async()=>{
 const engine=new AudioEngine();engine.native=true;engine.polling=true;
 const savedTimer=globalThis.setTimeout,savedDocument=globalThis.document,timers=[];
 globalThis.document={hidden:false};globalThis.setTimeout=fn=>{timers.push(fn);return 1;};
 try{
  let reply;engine.command=op=>op==='state'?new Promise(resolve=>reply=resolve):Promise.resolve({queue:[b],index:0,playing:true});
  engine.schedule();const polling=timers.shift()();
  await engine.setQueue([b]);reply({queue:[a],index:0,playing:false});await polling;
  assert.equal(engine.current.id,'b');assert.equal(engine.playing,true);
 }finally{globalThis.setTimeout=savedTimer;globalThis.document=savedDocument;}
});

test('Il rilevamento nativo Android usa più segnali e non ripiega in silenzio',()=>{
 assert.equal(detectAndroidNative({tauri:true,userAgent:'Mozilla/5.0 (Linux; Android 14)'}).native,true);
 assert.equal(detectAndroidNative({tauri:true,userAgent:'Mozilla/5.0 (Linux; wv) AppleWebKit'}).native,true);
 assert.equal(detectAndroidNative({tauri:true,userAgent:'Mozilla/5.0',platform:'Linux armv8l',userAgentDataPlatform:'Android'}).native,true);
 assert.equal(detectAndroidNative({tauri:true,userAgent:'Mozilla/5.0 (Windows NT 10.0)'}).native,false);
 assert.equal(detectAndroidNative({tauri:false,userAgent:'Mozilla/5.0 (Linux; Android 14)'}).native,false);
 assert.match(detectAndroidNative({tauri:true,userAgent:'Mozilla/5.0 (Linux; wv)'}).reason,/wv/);
});

test('Lo stato nativo porta ripetizione, volume e origine della coda in UI',()=>{
 const engine=new AudioEngine();engine.native=true;
 engine.apply({queue:[a],index:0,playing:true,repeat:false,volume:.35,queueOrigin:'sistema'});
 assert.equal(engine.repeat,false);
 assert.equal(engine.volume,.35);
 assert.equal(engine.queueOrigin,'sistema');
 engine.apply({index:0,playing:false,repeat:true,volume:1,queueOrigin:'utente'});
 assert.equal(engine.repeat,true);
 assert.equal(engine.queueOrigin,'utente');
});
