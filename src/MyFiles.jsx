import { useEffect, useRef, useState } from "react";

// Audio files the user adds are kept in this browser (IndexedDB), so they play offline.
function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("vybe-files", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("songs", { keyPath: "id", autoIncrement: true });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function run(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("songs", mode);
    const request = action(tx.objectStore("songs"));
    tx.oncomplete = () => { db.close(); resolve(request?.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export default function MyFiles({ visible, youtubePlaying, pauseYoutube }) {
  const [songs, setSongs] = useState([]);
  const [current, setCurrent] = useState(null);
  const [src, setSrc] = useState("");
  const [shuffle, setShuffle] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const audio = useRef(null);

  const load = () => run("readonly", store => store.getAll()).then(setSongs).catch(() => setError("This browser could not open your saved files."));
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!current) { setSrc(""); return; }
    const url = URL.createObjectURL(current.file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [current]);

  useEffect(() => { if (youtubePlaying) audio.current?.pause(); }, [youtubePlaying]);

  async function add(event) {
    navigator.storage?.persist?.();
    const files = [...event.target.files];
    event.target.value = "";
    try {
      await run("readwrite", store => files.forEach(file => store.add({ name: file.name.replace(/\.[^.]+$/, ""), file })));
      setError("");
    } catch { setError("Could not save those files. Your device may be out of space."); }
    load();
  }

  async function remove(id) {
    await run("readwrite", store => store.delete(id));
    if (current?.id === id) setCurrent(null);
    load();
  }

  function next() {
    if (!songs.length) return;
    const i = songs.findIndex(s => s.id === current?.id);
    let j = (i + 1) % songs.length;
    if (shuffle && songs.length > 1) do { j = Math.floor(Math.random() * songs.length); } while (j === i);
    setCurrent({ ...songs[j] });
  }

  useEffect(() => {
    if (!current || !navigator.mediaSession) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: current.name, artist: "My files" });
    navigator.mediaSession.setActionHandler("nexttrack", next);
    return () => navigator.mediaSession.setActionHandler("nexttrack", null);
  }, [current, songs, shuffle]);

  return <section className="section-block page-section" hidden={!visible && !current}>
    {visible && <>
      <h1 className="page-title">My files</h1>
      <p className="muted">Add music files from your device. They stay on this device and play without internet.</p>
      <label className="hero-button">Add music<input type="file" accept="audio/*" multiple hidden onChange={add}/></label>
      {error && <div className="notice">{error}</div>}
      <input className="file-filter" placeholder="Search my files" value={filter} onChange={e => setFilter(e.target.value)}/>
      {songs.filter(s => s.name.toLowerCase().includes(filter.toLowerCase())).map(s => <div className="file-row" key={s.id}>
        <button className="file-name" onClick={() => setCurrent({ ...s })}>{current?.id === s.id ? "▶ " : ""}{s.name}</button>
        <button className="see-all" onClick={() => remove(s.id)}>Remove</button>
      </div>)}
    </>}
    <div className="file-player" hidden={!current}>
      <span className="muted">{current?.name}</span>
      <audio ref={audio} src={src || undefined} controls autoPlay onPlay={pauseYoutube} onEnded={next}/>
      <button className="see-all" onClick={next}>Next</button>
      <button className="see-all" onClick={() => setShuffle(!shuffle)}>Shuffle {shuffle ? "on" : "off"}</button>
    </div>
  </section>;
}
