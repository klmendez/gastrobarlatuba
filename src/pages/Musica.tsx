import { useState, type FormEvent } from "react";
import { ChevronLeft, Music2 } from "lucide-react";
import { Link } from "react-router-dom";
import MusicRequestList from "../components/MusicRequestList";
import { submitMusicRequest, useMusicRequests } from "../hooks/useMusicRequests";

const field = "mt-2 w-full rounded-lg border border-rojo/25 bg-white px-4 py-3 text-stone-900 focus:border-rojo";

export default function Musica() {
  const [song, setSong] = useState("");
  const [artist, setArtist] = useState("");
  const { requests, loading, error, addRequest } = useMusicRequests();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !song.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      addRequest(await submitMusicRequest(song, artist));
      setSong("");
      setArtist("");
      setMessage("Tu canción se agregó a la lista.");
    } catch {
      setMessage("No pudimos agregar la canción. Intenta otra vez.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-[65dvh] bg-crema px-5 pb-16 pt-24 sm:pt-32">
      <div className="mx-auto max-w-lg">
        <Link to="/" className="mb-5 inline-flex items-center gap-1 text-sm font-semibold text-rojo hover:underline">
          <ChevronLeft size={16} aria-hidden="true" /> Inicio
        </Link>
        <h1 className="font-serif text-4xl text-rojo-dark">Elige tu música</h1>
        <form className="mt-6 space-y-5 rounded-xl border border-rojo/15 bg-white/50 p-5 sm:p-7" onSubmit={submit}>
          <label className="block text-sm font-semibold text-rojo-dark">
            Canción
            <input className={field} required disabled={saving} maxLength={120} value={song} onChange={event => setSong(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-rojo-dark">
            Artista <span className="font-normal text-stone-600">(opcional)</span>
            <input className={field} disabled={saving} maxLength={120} value={artist} onChange={event => setArtist(event.target.value)} />
          </label>
          <button disabled={!song.trim() || saving} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-rojo px-5 py-3 text-sm font-semibold text-white transition hover:bg-rojo-dark disabled:opacity-50">
            <Music2 size={18} aria-hidden="true" /> {saving ? "Agregando…" : "Pedir canción"}
          </button>
          {message && <p role="status" className="text-sm text-rojo-dark">{message}</p>}
        </form>
        <section aria-labelledby="music-requests" className="mt-8">
          <h2 id="music-requests" className="font-serif text-2xl text-rojo-dark">Canciones pedidas</h2>
          <MusicRequestList requests={requests} loading={loading} error={error} />
        </section>
      </div>
    </main>
  );
}
