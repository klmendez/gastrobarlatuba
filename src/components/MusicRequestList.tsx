import { ExternalLink } from "lucide-react";
import { useMusicRequests, type MusicRequest } from "../hooks/useMusicRequests";

export default function MusicRequestList({ requests, loading, error, showYoutube = false }: {
  requests: MusicRequest[];
  loading: boolean;
  error: string;
  showYoutube?: boolean;
}) {
  return <>
    {loading && <p role="status" className="mt-3 text-sm text-stone-600">Cargando canciones…</p>}
    {error && <p role="status" className="mt-3 text-sm text-stone-600">{error}</p>}
    {!loading && !error && !requests.length && <p className="mt-3 text-sm text-stone-600">Aún no hay canciones en la lista.</p>}
    {requests.length > 0 && <ol aria-label="Canciones pedidas en orden de llegada" className="mt-3 divide-y divide-rojo/15 rounded-xl border border-rojo/15 bg-white/50">
      {requests.map(request => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 break-words">
          <strong className="block text-rojo-dark">{request.song}</strong>
          {request.artist && <span className="text-sm text-stone-600">{request.artist}</span>}
        </div>
        {showYoutube && <a
          href={`https://www.youtube.com/results?${new URLSearchParams({ search_query: [request.song, request.artist].filter(Boolean).join(" ") })}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buscar ${request.song} en YouTube (abre en otra pestaña)`}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md bg-[#743c20] px-3 py-2 text-sm font-semibold text-white! hover:bg-[#552812] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#743c20]"
        >
          Buscar en YouTube <ExternalLink size={15} aria-hidden="true" />
        </a>}
      </li>)}
    </ol>}
  </>;
}

export function LiveMusicRequestList() {
  const { requests, loading, error } = useMusicRequests();
  return <MusicRequestList requests={requests} loading={loading} error={error} showYoutube />;
}
