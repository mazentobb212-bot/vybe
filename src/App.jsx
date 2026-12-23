import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines, Home, Search, Library, Heart, Plus, Play, Pause, SkipBack,
  SkipForward, Volume2, VolumeX, Menu, X, LogOut, UserRound, Music2,
  Disc3, ListMusic, Shuffle, Repeat, Trash2, FolderOpen, Clock3, Sparkles, ChevronDown, ExternalLink, Youtube
} from "lucide-react";
import * as fb from "./lib/firebase";
import MyFiles from "./MyFiles";

const demoSongs = [
  { id:"kXYiU_JCYtU", title:"Numb", artist:"Linkin Park", thumbnail:"https://i.ytimg.com/vi/kXYiU_JCYtU/hqdefault.jpg" },
  { id:"hT_nvWreIhg", title:"Counting Stars", artist:"OneRepublic", thumbnail:"https://i.ytimg.com/vi/hT_nvWreIhg/hqdefault.jpg" },
  { id:"JGwWNGJdvx8", title:"Shape of You", artist:"Ed Sheeran", thumbnail:"https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg" },
  { id:"fRh_vgS2dFE", title:"Sorry", artist:"Justin Bieber", thumbnail:"https://i.ytimg.com/vi/fRh_vgS2dFE/hqdefault.jpg" },
  { id:"CevxZvSJLk8", title:"Roar", artist:"Katy Perry", thumbnail:"https://i.ytimg.com/vi/CevxZvSJLk8/hqdefault.jpg" },
  { id:"2Vv-BfVoq4g", title:"Perfect", artist:"Ed Sheeran", thumbnail:"https://i.ytimg.com/vi/2Vv-BfVoq4g/hqdefault.jpg" },
  { id:"OPf0YbXqDm0", title:"Uptown Funk", artist:"Mark Ronson ft. Bruno Mars", thumbnail:"https://i.ytimg.com/vi/OPf0YbXqDm0/hqdefault.jpg" },
  { id:"dQw4w9WgXcQ", title:"Never Gonna Give You Up", artist:"Rick Astley", thumbnail:"https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" }
];

function App() {
  const [session, setSession] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [authError, setAuthError] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [active, setActive] = useState(demoSongs[0]);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState("home");
  const [favorites, setFavorites] = useState([]);
  const [recents, setRecents] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [currentPlaylist, setCurrentPlaylist] = useState(null);
  const [volume, setVolume] = useState(70);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState("");
  const latestSearch = useRef(0);
  const [upNext, setUpNext] = useState([]);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); if (!navigator.onLine) setView("files"); };
    window.addEventListener("online", update); window.addEventListener("offline", update);
    if (!navigator.onLine) setView("files");
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  function queueSong(song) { setUpNext(old => [...old, song]); notify("Added to queue"); }

  useEffect(() => {
    if (!fb.hasFirebase) return;
    return fb.watchSession(setSession);
  }, []);

  useEffect(() => {
    if (session) loadUserData();
    else { setFavorites([]); setPlaylists([]); setRecents([]); }
  }, [session]);

  async function loadUserData() {
    try {
      const data = await fb.loadLibrary(session.user.id);
      setFavorites(data.favorites); setPlaylists(data.playlists); setRecents(data.recents);
    } catch { notify("Could not load your library."); }
  }

  function notify(message) {
    setToast(message);
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setToast(""), 2600);
  }

  async function authenticate(e) {
    e.preventDefault(); setAuthError("");
    if (!fb.hasFirebase) { setAuthError("Accounts are not set up yet."); return; }
    try {
      if (authMode === "signup") setSession(await fb.signUp(email, password, username));
      else await fb.logIn(email, password);
      setAuthOpen(false); setEmail(""); setPassword(""); setUsername(""); notify("Welcome to VYBE!");
    } catch (error) { setAuthError(error.message); }
  }

  async function searchMusic(term = query, autoPlay = false) {
    const clean = term.trim();
    if (!clean) { setSearchResults([]); setView("home"); return; }
    const requestId = ++latestSearch.current;
    setView("search"); setSearching(true); setSearchError(""); setSearchResults([]);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(clean)}`);
      const data = await response.json();
      if (requestId !== latestSearch.current) return;
      if (!response.ok) throw new Error(data.error || "Search failed");
      setSearchResults(data.items || []);
      if (autoPlay && data.items?.length) playSong(data.items[0]);
      if (!data.items?.length) setSearchError("No results found. Try another search.");
    } catch (error) {
      if (requestId !== latestSearch.current) return;
      setSearchResults([]);
      setSearchError(error.message.includes("Failed to fetch")
        ? "Live search works after deploying to Vercel or running the included API locally with a serverless adapter. Demo tracks are available on Home."
        : error.message);
    } finally { if (requestId === latestSearch.current) setSearching(false); }
  }

  function onSearchChange(value) {
    setQuery(value);
    if (!value.trim()) { setSearchResults([]); setSearchError(""); setView("home"); }
  }

  async function playSong(song) {
    setActive(song); setPlaying(true);
    setRecents(old => [song, ...old.filter(x => x.id !== song.id)].slice(0, 20));
    if (session) fb.saveRecent(session.user.id, song).catch(() => {});
  }

  async function toggleFavorite(song) {
    if (!fb.hasFirebase) { notify("Saving songs is coming soon."); return; }
    if (!session) { setAuthOpen(true); notify("Create a free account to save favorites."); return; }
    try {
      if (favorites.some(x => x.video_id === song.id)) {
        await fb.removeFavorite(session.user.id, song.id);
        setFavorites(old => old.filter(x => x.video_id !== song.id));
      } else {
        await fb.addFavorite(session.user.id, song);
        setFavorites(old => [{ ...song, video_id: song.id }, ...old]);
      }
    } catch { notify("Could not save that. Try again."); }
  }

  async function createPlaylist() {
    if (!fb.hasFirebase) { notify("Playlists are coming soon."); return; }
    if (!session) { setAuthOpen(true); return; }
    const name = window.prompt("Give your playlist a name:");
    if (!name?.trim()) return;
    try {
      const created = await fb.createList(session.user.id, name.trim().slice(0, 60));
      setPlaylists(old => [created, ...old]); notify("Playlist created!");
    } catch { notify("Could not create the playlist."); }
  }

  async function addToPlaylist(song, playlist) {
    try {
      await fb.addSong(session.user.id, playlist.id, song);
      setPlaylists(old => old.map(p => p.id !== playlist.id || p.songs.some(x => x.id === song.id) ? p : { ...p, songs: [...p.songs, song] }));
      notify(`Added to ${playlist.name}`);
    } catch { notify("Could not add that song."); }
  }

  function openPlaylist(playlist) { setCurrentPlaylist(playlist); setView("playlist"); }

  async function removeFromPlaylist(song) {
    const songs = currentPlaylist.songs.filter(x => x.id !== song.id);
    try {
      await fb.setSongs(session.user.id, currentPlaylist.id, songs);
      setCurrentPlaylist({ ...currentPlaylist, songs });
      setPlaylists(old => old.map(p => p.id === currentPlaylist.id ? { ...p, songs } : p));
    } catch { notify("Could not remove that song."); }
  }

  async function deletePlaylist() {
    if (!window.confirm(`Delete "${currentPlaylist.name}"?`)) return;
    try {
      await fb.deleteList(session.user.id, currentPlaylist.id);
      setPlaylists(old => old.filter(p => p.id !== currentPlaylist.id)); setCurrentPlaylist(null); setView("home");
    } catch { notify("Could not delete the playlist."); }
  }

  async function logout() { await fb.logOut(); notify("Signed out."); }

  const isFavorite = song => favorites.some(x => x.video_id === song.id);
  const visibleSongs = view === "search" ? searchResults : view === "favorites" ? favorites.map(x => ({ ...x, id:x.video_id })) : view === "recent" ? recents : view === "playlist" ? (currentPlaylist?.songs || []) : demoSongs;
  const displayName = session?.user?.user_metadata?.display_name || session?.user?.email?.split("@")[0] || "Listener";

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
      <div className="brand"><span className="brand-mark"><AudioLines size={23}/></span><span>VYBE</span><button className="mobile-close icon-btn" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="nav-label">MENU</div>
      <nav>
        <button className={view==="home"?"nav-item selected":"nav-item"} onClick={()=>{setView("home");setMobileNav(false)}}><Home/>Home</button>
        <button className={view==="search"?"nav-item selected":"nav-item"} onClick={()=>{document.querySelector("#searchbox")?.focus();setMobileNav(false)}}><Search/>Search</button>
        <button className={view==="favorites"?"nav-item selected":"nav-item"} onClick={()=>{setView("favorites");setMobileNav(false)}}><Heart/>Liked songs</button>
        <button className={view==="recent"?"nav-item selected":"nav-item"} onClick={()=>{setView("recent");setMobileNav(false)}}><Clock3/>Recently played</button>
        <button className={view==="files"?"nav-item selected":"nav-item"} onClick={()=>{setView("files");setMobileNav(false)}}><FolderOpen/>My files (offline)</button>
      </nav>
      <div className="library-head"><span className="nav-label">YOUR LIBRARY</span><button className="icon-btn small" onClick={createPlaylist} title="Create playlist"><Plus size={17}/></button></div>
      <div className="playlist-list">
        {playlists.map(p=><button className="playlist-link" key={p.id} onClick={()=>openPlaylist(p)}><ListMusic size={17}/>{p.name}</button>)}
        {!playlists.length && <p className="muted tiny">Your playlists will appear here.</p>}
      </div>
      <div className="sidebar-bottom">
        {fb.hasFirebase&&<div className="free-card"><Sparkles size={18}/><b>Your music, your way.</b><p>Build your library and share your favorite finds.</p><button onClick={()=>session?notify("You're already part of VYBE!"):setAuthOpen(true)}>{session?"YOUR ACCOUNT":"JOIN VYBE — FREE"}</button></div>}
        <div className="sidebar-user">
          <div className="avatar">{session?displayName[0]?.toUpperCase():"V"}</div>
          <div className="user-copy"><b>{session?displayName:"Guest listener"}</b><span>{session?"Free account":"Listening as guest"}</span></div>
          {session && <button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17}/></button>}
        </div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button>
        <div className="search-wrap"><Search size={19}/><input id="searchbox" value={query} onChange={e=>onSearchChange(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchMusic(query, true)} placeholder="Type a song and press Enter"/>{query&&<button className="icon-btn small" onClick={()=>{setQuery("");setSearchResults([]);setView("home")}}><X size={16}/></button>}</div>
        <div className="top-actions">{!fb.hasFirebase?null:session?<button className="profile-pill" onClick={()=>notify(`Signed in as ${session.user.email}`)}><span className="avatar mini">{displayName[0]?.toUpperCase()}</span>{displayName}</button>:<><button className="text-btn" onClick={()=>{setAuthMode("signup");setAuthOpen(true)}}>Sign up</button><button className="login-btn" onClick={()=>{setAuthMode("login");setAuthOpen(true)}}>Log in</button></>}</div>
      </header>

      <div className="content">
        {!online&&<div className="notice">You’re offline. Music in My files still plays.</div>}
        {view==="home" && <>
          <section className="hero">
            <div className="hero-copy"><span className="eyebrow"><span className="live-dot"/> YOUR SOUNDTRACK STARTS HERE</span><h1>Find your<br/><span>next VYBE.</span></h1><p>New sounds, familiar favorites, and everything in between. Your next favorite song is one search away.</p><button className="hero-button" onClick={()=>document.querySelector("#searchbox")?.focus()}><Search size={17}/> Explore music</button></div>
            <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="vinyl"><div className="vinyl-label"><AudioLines size={32}/></div></div><div className="floating-note note-one">♫</div><div className="floating-note note-two">♪</div><div className="art-tag">PLAY YOUR WORLD</div></div>
          </section>
          <section className="section-block"><div className="section-heading"><div><span className="eyebrow">HANDPICKED FOR YOU</span><h2>Popular right now</h2></div><button className="see-all" onClick={()=>{setQuery("popular music");searchMusic("popular music")}}>Explore all <ExternalLink size={14}/></button></div><SongGrid onQueue={queueSong} onToggle={()=>setPlaying(p=>!p)} songs={demoSongs.slice(0,4)} active={active} playing={playing} onPlay={playSong} onLike={toggleFavorite} isFavorite={isFavorite} onAdd={()=>session?notify("Choose a playlist from your library."):setAuthOpen(true)} onAddSong={addToPlaylist} playlists={playlists}/></section>
          <section className="section-block"><div className="section-heading"><div><span className="eyebrow">KEEP THE VIBE GOING</span><h2>Made for every mood</h2></div></div><div className="mood-grid">{[["Chill mode","#263b45","☁"],["Main character"," #4b2945","✦"],["Late night"," #29304c","☾"],["Good energy"," #4a3b20","⚡"]].map(([t,c,s])=><button className="mood-card" style={{background:c}} key={t} onClick={()=>{setQuery(t);searchMusic(t)}}><span>{s}</span><b>{t}</b><small>Explore the mood <span>↗</span></small></button>)}</div></section>
        </>}
        <MyFiles visible={view==="files"} youtubePlaying={playing} pauseYoutube={()=>setPlaying(false)}/>
        {view!=="home" && view!=="files" && <section className="section-block page-section">
          <span className="eyebrow">{view==="search"?"DISCOVER SOMETHING NEW":view==="favorites"?"YOUR PERSONAL COLLECTION":view==="recent"?"PICK UP WHERE YOU LEFT OFF":"YOUR COLLECTION"}</span>
          <h1 className="page-title">{view==="search"?"Search results":view==="favorites"?"Liked songs":view==="recent"?"Recently played":currentPlaylist?.name}</h1>
          {view==="playlist"&&<p className="muted">{currentPlaylist?.description||"Your own soundtrack."}</p>}
          {view==="playlist"&&currentPlaylist&&<button className="see-all" onClick={deletePlaylist}><Trash2 size={14}/> Delete playlist</button>}
          {searching&&<div className="loading-line">Finding your next favorite…</div>}
          {searchError&&<div className="notice">{searchError}</div>}
          {!searching&&!searchError&&!visibleSongs.length&&<div className="empty-state"><Disc3 size={38}/><h3>{view==="favorites"?"No liked songs yet":"Nothing here yet"}</h3><p>Explore music and start building your collection.</p><button className="hero-button" onClick={()=>setView("home")}>Discover music</button></div>}
          {!!visibleSongs.length&&<SongGrid onQueue={queueSong} onToggle={()=>setPlaying(p=>!p)} songs={visibleSongs} active={active} playing={playing} onPlay={playSong} onLike={toggleFavorite} isFavorite={isFavorite} onRemove={view==="playlist"?removeFromPlaylist:null} onAddSong={addToPlaylist} playlists={playlists}/>}
        </section>}
        <footer className="footer"><span>© 2026 VYBE</span><span>Made for music lovers. <span className="accent">Keep the music moving.</span></span><a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube terms</a></footer>
      </div>
    </main>

    <Player upNext={upNext} setUpNext={setUpNext} song={active} queue={visibleSongs.length ? visibleSongs : demoSongs} onSelectSong={playSong} playing={playing} setPlaying={setPlaying} volume={volume} setVolume={setVolume}/>
    {authOpen&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setAuthOpen(false)}><div className="auth-modal"><button className="modal-close icon-btn" onClick={()=>setAuthOpen(false)}><X/></button><div className="auth-logo"><AudioLines size={24}/> VYBE</div><h2>{authMode==="signup"?"Join the VYBE.":"Welcome back."}</h2><p>{authMode==="signup"?"Create your free account and make music yours.":"Log in to get back to your music."}</p><form onSubmit={authenticate}>{authMode==="signup"&&<label>Username<input value={username} onChange={e=>setUsername(e.target.value)} minLength="3" required placeholder="yourname"/></label>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required placeholder="At least 6 characters"/></label>{authError&&<div className="form-error">{authError}</div>}<button className="login-btn full" type="submit">{authMode==="signup"?"Create free account":"Log in"}</button></form><div className="auth-switch">{authMode==="signup"?"Already have an account?":"New to VYBE?"} <button onClick={()=>{setAuthMode(authMode==="signup"?"login":"signup");setAuthError("")}}>{authMode==="signup"?"Log in":"Sign up"}</button></div><small className="auth-legal">By continuing, you agree to use YouTube playback in accordance with its terms and policies.</small></div></div>}
    {toast&&<div className="toast">{toast}</div>}
  </div>;
}

function SongGrid({songs,active,playing,onToggle,onPlay,onQueue,onLike,isFavorite,onAddSong,playlists,onRemove}) {
  return <div className="song-grid">{songs.map((song,i)=><article className={`song-card ${active?.id===song.id?"is-active":""}`} key={song.id}><div className="cover-wrap"><img src={song.thumbnail||`https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`} alt="" loading="lazy"/><button className="cover-play" onClick={()=>active?.id===song.id?onToggle():onPlay(song)} aria-label="Play or pause">{active?.id===song.id&&playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button><span className="track-number">{String(i+1).padStart(2,"0")}</span></div><div className="song-meta"><div className="song-text"><b title={song.title}>{song.title}</b><span>{song.artist}</span></div><div className="song-actions"><button className="see-all" onClick={()=>onQueue(song)}>Queue</button><button className={`icon-btn ${isFavorite(song)?"liked":""}`} onClick={()=>onLike(song)} title="Like"><Heart size={17} fill={isFavorite(song)?"currentColor":"none"}/></button>{playlists.length>0&&<select className="add-select" aria-label="Add to playlist" value="" onChange={e=>{const p=playlists.find(x=>x.id===e.target.value);if(p)onAddSong(song,p)}}><option value="">+</option>{playlists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>}{onRemove&&<button className="icon-btn" title="Remove from playlist" onClick={()=>onRemove(song)}><Trash2 size={16}/></button>}</div></div></article>)}</div>;
}

function Player({upNext,setUpNext,song,queue,onSelectSong,playing,setPlaying,volume,setVolume}) {
  const [playerReady,setPlayerReady] = useState(false);
  const [showVideo,setShowVideo] = useState(true);
  const songIdRef = useRef(song.id);
  songIdRef.current = song.id;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const [muted,setMuted] = useState(false);
  const playerRef = useRef(null);
  const [shuffle,setShuffle] = useState(false);
  const [repeat,setRepeat] = useState(false);
  const endedRef = useRef(null);
  const [time,setTime] = useState(0);
  const [length,setLength] = useState(0);
  const [showQueue,setShowQueue] = useState(false);
  useEffect(()=>{
    const timer=window.setInterval(()=>{const p=playerRef.current;if(p?.getCurrentTime){setTime(p.getCurrentTime()||0);setLength(p.getDuration()||0);}},500);
    return ()=>window.clearInterval(timer);
  },[]);
  const clock = t => `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,"0")}`;
  function step(direction) {
    if (direction > 0 && upNext.length) { setUpNext(upNext.slice(1)); onSelectSong(upNext[0]); return; }
    if (!queue.length) return;
    const i = queue.findIndex(x => x.id === song.id);
    let j = (i + direction + queue.length) % queue.length;
    if (shuffle && queue.length > 1) do { j = Math.floor(Math.random() * queue.length); } while (j === i);
    onSelectSong(queue[j] || song);
  }
  endedRef.current = () => {
    if (repeat && playerRef.current) { playerRef.current.seekTo(0); playerRef.current.playVideo(); }
    else if (upNext.length || queue.length > 1 || queue[0]?.id !== song.id) step(1);
  };
  const iframeId = "vybe-youtube-player";
  useEffect(()=>{
    let cancelled=false;
    if(!window.YT?.Player) {
      if(!document.querySelector('script[data-youtube-api]')) {
        const s=document.createElement("script");s.src="https://www.youtube.com/iframe_api";s.dataset.youtubeApi="true";document.body.appendChild(s);
      }
      const old=window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady=()=>{old?.();if(!cancelled)createPlayer();};
    } else createPlayer();
    function createPlayer() {
      if(cancelled||playerRef.current)return;
      playerRef.current=new window.YT.Player(iframeId,{height:"100%",width:"100%",videoId:song.id,playerVars:{autoplay:0,controls:1,rel:0,playsinline:1},events:{
        onReady:e=>{e.target.setVolume(volume);if(e.target.getVideoData()?.video_id!==songIdRef.current){if(playingRef.current)e.target.loadVideoById(songIdRef.current);else e.target.cueVideoById(songIdRef.current);}setPlayerReady(true);},
        onError:()=>setPlaying(false),
        onStateChange:e=>{if(e.data===window.YT.PlayerState.PLAYING)setPlaying(true);if(e.data===window.YT.PlayerState.PAUSED||e.data===window.YT.PlayerState.ENDED)setPlaying(false);if(e.data===window.YT.PlayerState.ENDED)endedRef.current();}
      }});
    }
    return ()=>{cancelled=true;};
  },[]);
  useEffect(()=>{
    if(!playerRef.current||!playerReady)return;
    if(playerRef.current.getVideoData()?.video_id===song.id)return;
    if(playing)playerRef.current.loadVideoById(song.id);else playerRef.current.cueVideoById(song.id);
  },[song.id]);
  useEffect(()=>{if(playerReady&&playerRef.current){if(playing)playerRef.current.playVideo();else playerRef.current.pauseVideo();}},[playing,playerReady]);
  useEffect(()=>{if(playerReady&&playerRef.current)playerRef.current.setVolume(muted?0:volume);},[volume,muted,playerReady]);
  return <div className="bottom-player">
    <div className="now-playing"><img src={song.thumbnail||`https://i.ytimg.com/vi/${song.id}/default.jpg`} alt=""/><div className="now-copy"><b>{song.title}</b><span>{song.artist}</span></div><button className="youtube-link" title="Open on YouTube" onClick={()=>window.open(`https://www.youtube.com/watch?v=${song.id}`,"_blank","noopener,noreferrer")}><Youtube size={19}/></button></div>
    <div className="player-center"><div className="player-controls"><button className={`control-btn ${shuffle?"on":""}`} onClick={()=>setShuffle(!shuffle)} title="Shuffle" aria-pressed={shuffle}><Shuffle size={16}/></button><button className="control-btn" onClick={()=>step(-1)} title="Previous"><SkipBack size={18} fill="currentColor"/></button><button className="play-main" onClick={()=>setPlaying(!playing)}>{playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}</button><button className="control-btn" onClick={()=>step(1)} title="Next"><SkipForward size={18} fill="currentColor"/></button><button className={`control-btn ${repeat?"on":""}`} onClick={()=>setRepeat(!repeat)} title="Repeat song" aria-pressed={repeat}><Repeat size={16}/></button></div><div className="seek"><span>{clock(time)}</span><input type="range" aria-label="Seek" min="0" max={length||0} value={Math.min(time,length)} onChange={e=>{const t=Number(e.target.value);setTime(t);playerRef.current?.seekTo?.(t,true)}}/><span>{clock(length)}</span></div><div className="player-status"><span>{playing?"NOW PLAYING":"READY TO PLAY"}</span><span className="player-note">Playback is provided by YouTube</span></div></div>
    <div className="player-right"><button className="see-all" onClick={()=>setShowQueue(!showQueue)}>Queue ({upNext.length})</button><button className="icon-btn" onClick={()=>setShowVideo(!showVideo)} title="Show video"><Youtube size={18}/></button><button className="icon-btn" onClick={()=>setMuted(!muted)}>{muted||volume===0?<VolumeX size={18}/>:<Volume2 size={18}/>}</button><input aria-label="Volume" type="range" min="0" max="100" value={muted?0:volume} onChange={e=>{setMuted(false);setVolume(Number(e.target.value))}}/><span className="volume-number">{muted?0:volume}</span></div>
    {showQueue&&<div className="queue-panel"><b>Next in queue</b>{!upNext.length&&<p className="muted">Press “Queue” on any song.</p>}{upNext.map((s,i)=><div className="file-row" key={i}><span>{s.title}</span><button className="see-all" onClick={()=>setUpNext(upNext.filter((_,j)=>j!==i))}>Remove</button></div>)}</div>}
    <div className={`youtube-player ${showVideo?"video-visible":""}`}><div id={iframeId}/></div>
  </div>;
}
export default App;