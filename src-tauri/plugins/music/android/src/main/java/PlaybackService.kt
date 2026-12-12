package io.github.cammo22.music

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import androidx.media3.common.*
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.*
import androidx.media3.exoplayer.audio.*
import androidx.media3.session.*
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.*

@UnstableApi
class PlaybackService:MediaSessionService(){
 companion object { var instance:PlaybackService?=null }
 lateinit var player:ExoPlayer
 private var session:MediaSession?=null
 private var rows=JSONArray()
 // Origine della coda: "utente" se l'ha scelta l'interfaccia, "sistema" se
 // l'ha caricata il servizio per la ripresa da notifica/widget. L'interfaccia
 // la legge da snapshot() e non deve confondere le due cose.
 var queueOrigin="sistema"
 private var lastPersistKey=""
 private var lastPersistAt=0L
 private var lastWidgetKey=""
 var error:String?=null
 @Volatile var features=JSONObject()
 @Volatile var analysisEnabled=false
 private var featureSequence=0L
 private val pending=AtomicReference<FloatArray?>(null)
 private val worker=Executors.newSingleThreadScheduledExecutor()
 private var rate=48000
 private var previous=FloatArray(64)
 private var beatAverage=0.0
 private var lastBeat=0L
 private var beatCount=0
 private val fftReal=DoubleArray(2048)
 private val fftImag=DoubleArray(2048)
 private val fftWindow=DoubleArray(2048){.5-.5*cos(2*PI*it/2047)}
 private val fftCos=DoubleArray(1024){cos(-2*PI*it/2048)}
 private val fftSin=DoubleArray(1024){sin(-2*PI*it/2048)}
 private val bandLevels=DoubleArray(64)
 private val bandAverage=DoubleArray(3){.1}
 private val main=android.os.Handler(android.os.Looper.getMainLooper())
 private val checkpoint=object:Runnable{override fun run(){if(::player.isInitialized&&player.isPlaying)persist();main.postDelayed(this,10000)}}
 override fun onCreate(){
  super.onCreate();instance=this
  val tap=object:BaseAudioProcessor(){
   private var samples=FloatArray(2048);private var cursor=0
   override fun onConfigure(input:AudioProcessor.AudioFormat):AudioProcessor.AudioFormat {cursor=0;pending.set(null);rate=input.sampleRate;return if(input.encoding==C.ENCODING_PCM_16BIT)input else AudioProcessor.AudioFormat.NOT_SET}
   override fun queueInput(input:ByteBuffer){
    // Media3 also queues empty buffers while draining. Replacing our output
    // buffer then would clear and copy the same recycled buffer into itself.
    if(!input.hasRemaining())return
    val copy=input.duplicate().order(ByteOrder.LITTLE_ENDIAN)
    val channels=inputAudioFormat.channelCount
    if(analysisEnabled)while(copy.remaining()>=channels*2){var sample=0f;repeat(channels){sample+=copy.short/32768f};samples[cursor++]=sample/channels;if(cursor==samples.size){pending.set(samples.copyOf());System.arraycopy(samples,1024,samples,0,1024);cursor=1024}}else cursor=0
    val output=replaceOutputBuffer(input.remaining());output.put(input);output.flip()
   }
   override fun onFlush(){cursor=0;pending.set(null)}
  }
  val renderers=object:DefaultRenderersFactory(this){
   override fun buildAudioSink(context:android.content.Context,enableFloatOutput:Boolean,enableAudioTrackPlaybackParams:Boolean):AudioSink = DefaultAudioSink.Builder(context).setEnableFloatOutput(false).setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams).setAudioProcessors(arrayOf(tap)).build()
  }
  player=ExoPlayer.Builder(this,renderers).build()
  player.setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(),true)
  player.setHandleAudioBecomingNoisy(true);player.setWakeMode(C.WAKE_MODE_LOCAL)
  val launch=packageManager.getLaunchIntentForPackage(packageName)!!
  val intent=PendingIntent.getActivity(this,0,launch,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  session=MediaSession.Builder(this,player).setSessionActivity(intent).setCallback(object:MediaSession.Callback{
   override fun onPlaybackResumption(session:MediaSession,controller:MediaSession.ControllerInfo,isForPlayback:Boolean):com.google.common.util.concurrent.ListenableFuture<MediaSession.MediaItemsWithStartPosition>{
    ensureQueue()
    val items=(0 until player.mediaItemCount).map{player.getMediaItemAt(it)}
    return com.google.common.util.concurrent.Futures.immediateFuture(MediaSession.MediaItemsWithStartPosition(items,player.currentMediaItemIndex.coerceAtLeast(0),player.currentPosition))
   }
  }).build()
  // Senza addSession la sessione esiste ma il servizio non la pubblica:
  // notifica media, lock screen e passaggio in foreground restano affidati
  // al caso. Media3 vuole la sessione registrata nel servizio.
  session?.let{addSession(it)}
  player.addListener(object:Player.Listener{
   override fun onEvents(p:Player,events:Player.Events){
    // onEvents scatta per quasi tutto, anche per cambi che non toccano
    // stato salvato o widget: scrivere SharedPreferences e ridisegnare il
    // widget a ogni evento consuma batteria e può far scattare l'UI.
    // Salviamo solo sui cambi reali, con un minimo di distanza tra salvataggi.
    val relevant=events.containsAny(Player.EVENT_MEDIA_ITEM_TRANSITION,Player.EVENT_IS_PLAYING_CHANGED,Player.EVENT_PLAYBACK_STATE_CHANGED,Player.EVENT_REPEAT_MODE_CHANGED,Player.EVENT_VOLUME_CHANGED,Player.EVENT_POSITION_DISCONTINUITY,Player.EVENT_MEDIA_METADATA_CHANGED)
    if(!relevant)return
    val key="${p.currentMediaItem?.mediaId}|${p.isPlaying}|${p.playbackState}|${p.repeatMode}|${p.volume}"
    val now=android.os.SystemClock.elapsedRealtime()
    if(key!=lastPersistKey||now-lastPersistAt>=2000){lastPersistKey=key;lastPersistAt=now;persist()}
    if(key!=lastWidgetKey){lastWidgetKey=key;PlaybackWidget.update(this@PlaybackService)}
   }
   override fun onPlayerError(e:PlaybackException){error=generateSequence(e as Throwable?){it.cause}.joinToString("\n"){"${it.javaClass.simpleName}: ${it.message}"};android.util.Log.e("DaProdPlayback","Playback failed",e)}
  })
  val saved=getSharedPreferences("dap-playback",MODE_PRIVATE)
  // Leggiamo tutto prima di toccare il player: impostare ripetizione o
  // volume fa scattare onEvents, che salva lo stato corrente e
  // sovrascriverebbe la coda salvata prima di averla letta.
  val savedRaw=saved.getString("queue",null)
  val savedIndex=saved.getInt("index",0)
  val savedPosition=saved.getLong("position",0)
  val savedRepeat=saved.getBoolean("repeat",true)
  val savedVolume=saved.getFloat("volume",1f).coerceIn(0f,1f)
  queueOrigin=saved.getString("queueOrigin","sistema")?:"sistema"
  // Ripetizione e volume devono sopravvivere al riavvio del servizio,
  // altrimenti UI, notifica e widget ripartono da valori diversi.
  player.repeatMode=if(savedRepeat)Player.REPEAT_MODE_ALL else Player.REPEAT_MODE_OFF
  player.volume=savedVolume
  try{if(savedRaw!=null)setQueue(JSONArray(savedRaw),savedIndex,false,savedPosition,queueOrigin)}catch(_:Exception){}
  ensureQueue()
  worker.scheduleAtFixedRate({val frame=pending.getAndSet(null);if(analysisEnabled&&frame!=null)analyse(frame)},0,24,TimeUnit.MILLISECONDS)
  main.postDelayed(checkpoint,10000)
 }
 fun ensureQueue(){
  if(player.mediaItemCount>0)return
  try{val catalog=JSONObject(assets.open("catalog.json").bufferedReader().use{it.readText()});val albums=catalog.getJSONArray("albums");val tracks=ArrayList<JSONObject>()
   for(a in 0 until albums.length()){val album=albums.getJSONObject(a);val list=album.getJSONArray("tracks");for(i in 0 until list.length()){val row=list.getJSONObject(i);row.put("album",album.getString("title"));row.put("albumId",album.getString("id"));tracks.add(row)}}
   // Coda di sistema per la ripresa da notifica/widget: ordine del catalogo,
   // non mescolato a caso. Prima era shuffle casuale e lo stato nativo poteva
   // divergere da album e coda mostrati in UI senza che nessuno lo sapesse.
   setQueue(JSONArray(tracks),0,false,0,"sistema")
  }catch(e:Exception){android.util.Log.w("DaProdPlayback","Catalog unavailable",e)}
 }
 override fun onTaskRemoved(rootIntent:Intent?){
  // Rimuovere l'app dalle recenti non deve uccidere la musica che sta
  // suonando: è esattamente lo scenario "schermo spento / background".
  // Il servizio resta foreground finché il player suona o è pronto a suonare;
  // si chiude solo da fermo, così non resta un servizio zombie in pausa.
  if(player.isPlaying||player.playWhenReady){persist();PlaybackWidget.update(this);return}
  persist();stopSelf()
 }
 fun setQueue(items:JSONArray,index:Int,play:Boolean=true,position:Long=0,origin:String="utente"){
  val list=ArrayList<MediaItem>()
  for(i in 0 until items.length()){
   val row=items.getJSONObject(i);val src=row.getString("src")
   require(src.matches(Regex("media/[a-f0-9]+/[a-f0-9]+\\.(mp3|wav|flac|ogg|m4a)")))
   val metadata=MediaMetadata.Builder().setTitle(row.getString("title")).setArtist(row.optString("artist","DaProd")).setAlbumTitle(row.optString("album"))
   val art=row.optString("artwork")
   if(art.matches(Regex("artwork/[a-f0-9]+\\.(jpg|png|webp)")))try{metadata.setArtworkData(assets.open(art).use{it.readBytes()},MediaMetadata.PICTURE_TYPE_FRONT_COVER)}catch(_:Exception){}
   list.add(MediaItem.Builder().setMediaId(row.getString("id")).setUri(Uri.parse("asset:///$src")).setMediaMetadata(metadata.build()).build())
  }
  require(list.isNotEmpty());rows=items;queueOrigin=origin;error=null;player.setMediaItems(list,index.coerceIn(0,list.lastIndex),position);player.prepare();player.playWhenReady=play;persist()
 }
 fun snapshot():JSONObject{
  val p=player;val item=p.currentMediaItem
  return JSONObject().put("native",true).put("id",item?.mediaId?:"").put("index",p.currentMediaItemIndex).put("playing",p.isPlaying).put("position",p.currentPosition/1000.0).put("duration",max(0,p.duration)/1000.0).put("queue",rows).put("queueOrigin",queueOrigin).put("systemQueue",queueOrigin=="sistema").put("repeat",p.repeatMode!=Player.REPEAT_MODE_OFF).put("volume",p.volume.toDouble()).put("features",if(p.isPlaying)features else JSONObject()).put("error",error)
 }
 private fun persist(){if(!::player.isInitialized)return;getSharedPreferences("dap-playback",MODE_PRIVATE).edit().putString("queue",rows.toString()).putInt("index",max(0,player.currentMediaItemIndex)).putLong("position",player.currentPosition).putBoolean("repeat",player.repeatMode!=Player.REPEAT_MODE_OFF).putFloat("volume",player.volume).putString("queueOrigin",queueOrigin).apply()}
 private fun analyse(x:FloatArray){
  // Radix-2 FFT on a worker; audio callback only copies PCM into a bounded mailbox.
  val n=x.size;val re=fftReal;val im=fftImag;for(i in 0 until n){re[i]=x[i]*fftWindow[i];im[i]=0.0}
  var j=0
  for(i in 1 until n){var bit=n shr 1;while((j and bit)!=0){j=j xor bit;bit=bit shr 1};j=j xor bit;if(i<j){val v=re[i];re[i]=re[j];re[j]=v}}
  var length=2
  while(length<=n){val stride=n/length;val half=length/2;var start=0;while(start<n){for(k in 0 until half){val c=fftCos[k*stride];val s=fftSin[k*stride];val b=start+k+half;val a=start+k;val vr=re[b]*c-im[b]*s;val vi=re[b]*s+im[b]*c;re[b]=re[a]-vr;im[b]=im[a]-vi;re[a]+=vr;im[a]+=vi};start+=length};length*=2}
  val bands=bandLevels;var flux=0.0;var weighted=0.0;var total=0.0
  for(i in bands.indices){val low=max(1,(30*600.0.pow(i/64.0)*n/rate).toInt());val high=min(n/2,max(low+1,(30*600.0.pow((i+1)/64.0)*n/rate).toInt()));var level=0.0;for(k in low until high)level=max(level,sqrt(re[k]*re[k]+im[k]*im[k])/n);level=((20*log10(max(.00001,level))+72)/72).coerceIn(0.0,1.0).pow(1.35);bands[i]=level.coerceIn(0.0,1.0);flux+=max(0.0,bands[i]-previous[i]);previous[i]=(previous[i]*.45+bands[i]*.55).toFloat();weighted+=bands[i]*i/63;total+=bands[i]}
  flux/=64;val now=android.os.SystemClock.elapsedRealtime();val beat=flux>max(.009,beatAverage*1.55)&&now-lastBeat>180;beatAverage+=(flux-beatAverage)*.035;if(beat){lastBeat=now;beatCount++}
  fun response(a:Int,b:Int,channel:Int):Double{
   var level=0.0;for(i in a..b)level+=bands[i];level/=(b-a+1)
   val baseline=bandAverage[channel];bandAverage[channel]+=(level-baseline)*.012
   // Absolute energy plus a short/long level ratio preserves kicks on compressed songs.
   val relative=((level-baseline*.58)/(baseline*.65+.025)).coerceIn(0.0,1.0)
   return (level*.45+relative*.55).coerceIn(0.0,1.0)
  }
  val wave=JSONArray();for(i in 0 until 256)wave.put(((x[i*n/256]+1)*127.5).toInt().coerceIn(0,255))
  val spectrum=JSONArray();bands.forEach{spectrum.put((it*255).toInt())}
  val rms=sqrt(x.sumOf{it.toDouble()*it}/n)
  features=JSONObject().put("sequence",++featureSequence).put("capturedAt",android.os.SystemClock.elapsedRealtime()).put("bass",response(0,19,0)).put("mid",response(20,42,1)).put("treble",response(43,63,2)).put("rms",rms).put("peak",x.maxOf{abs(it)}).put("energy",total/64).put("centroid",if(total>0)weighted/total else 0).put("beat",if(beat)1 else 0).put("beatCount",beatCount).put("onset",min(1.0,flux*22)).put("bands",spectrum).put("waveform",wave)
 }
 override fun onGetSession(info:MediaSession.ControllerInfo):MediaSession?=session
 override fun onDestroy(){main.removeCallbacks(checkpoint);persist();worker.shutdownNow();player.release();session?.release();instance=null;PlaybackWidget.update(this);super.onDestroy()}
}


