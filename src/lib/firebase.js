import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, collection, doc, getDocs, setDoc, addDoc, deleteDoc, updateDoc, arrayUnion, query, orderBy, limit } from "firebase/firestore";

// Firebase web settings are public by design. firestore.rules protects the data.
const config = {
  apiKey: "AIzaSyB1bp4D9WQHDOy3_pMUIwVqWpQvzRKgCPg",
  authDomain: "vybe-5e0d1.firebaseapp.com",
  projectId: "vybe-5e0d1",
  appId: "1:20802916567:web:d652fd672d8a45efcd2092"
};
export const hasFirebase = true;
const app = initializeApp(config);
const auth = getAuth(app);
// Keeps a copy of the library on the device so it can be read offline.
const db = initializeFirestore(app, { localCache: persistentLocalCache() });
const list = (uid, name) => collection(db, "users", uid, name);
const item = (uid, name, id) => doc(db, "users", uid, name, id);
const clean = s => ({ id: s.id, title: s.title || "", artist: s.artist || "", thumbnail: s.thumbnail || "" });
const read = async q => (await getDocs(q)).docs.map(d => ({ ...d.data(), docId: d.id }));
const toSession = user => user && { user: { id: user.uid, email: user.email, user_metadata: { display_name: user.displayName } } };

export const watchSession = callback => onAuthStateChanged(auth, user => callback(toSession(user)));
export const logIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export async function signUp(email, password, name) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  return toSession(auth.currentUser);
}
export const logOut = () => signOut(auth);

export async function loadLibrary(uid) {
  const [favorites, playlists, recents] = await Promise.all([
    read(list(uid, "favorites")),
    read(query(list(uid, "playlists"), orderBy("created", "desc"))),
    read(query(list(uid, "recents"), orderBy("played", "desc"), limit(20)))
  ]);
  return { favorites, recents, playlists: playlists.map(p => ({ ...p, id: p.docId })) };
}
export const saveRecent = (uid, song) => setDoc(item(uid, "recents", song.id), { ...clean(song), played: Date.now() });
export const addFavorite = (uid, song) => setDoc(item(uid, "favorites", song.id), { ...clean(song), video_id: song.id });
export const removeFavorite = (uid, id) => deleteDoc(item(uid, "favorites", id));
export async function createList(uid, name) {
  const data = { name, songs: [], created: Date.now() };
  const ref = await addDoc(list(uid, "playlists"), data);
  return { ...data, id: ref.id };
}
export const addSong = (uid, playlistId, song) => updateDoc(item(uid, "playlists", playlistId), { songs: arrayUnion(clean(song)) });
export const setSongs = (uid, playlistId, songs) => updateDoc(item(uid, "playlists", playlistId), { songs: songs.map(clean) });
export const deleteList = (uid, playlistId) => deleteDoc(item(uid, "playlists", playlistId));
