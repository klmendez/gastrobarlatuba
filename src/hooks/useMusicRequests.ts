import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const musicRequestsEndpoint = "/api/musica";
export type MusicRequest = { id: string | number; song: string; artist: string };

async function listMusicRequests(signal: AbortSignal): Promise<MusicRequest[]> {
  if (import.meta.env.DEV) {
    const response = await fetch(musicRequestsEndpoint, { signal });
    if (!response.ok) throw new Error();
    return response.json();
  }
  if (!supabase) throw new Error();
  const { data, error } = await supabase.from("music_requests").select("id,song,artist").order("id").abortSignal(signal);
  if (error) throw error;
  return data;
}

export async function submitMusicRequest(song: string, artist: string): Promise<MusicRequest> {
  const item = { song: song.trim(), artist: artist.trim() };
  if (import.meta.env.DEV) {
    const response = await fetch(musicRequestsEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    if (!response.ok) throw new Error();
    return response.json();
  }
  if (!supabase) throw new Error();
  const { data, error } = await supabase.from("music_requests").insert(item).select("id,song,artist").single();
  if (error) throw error;
  return data;
}

export function useMusicRequests() {
  const [requests, setRequests] = useState<MusicRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const revision = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy) return;
      busy = true;
      const snapshot = revision.current;
      try {
        const data = await listMusicRequests(controller.signal);
        if (!controller.signal.aborted && snapshot === revision.current) {
          setRequests(data);
          setError("");
        }
      } catch {
        if (!controller.signal.aborted) setError("No pudimos actualizar la lista. Estamos reintentando.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
        busy = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 3000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  function addRequest(request: MusicRequest) {
    revision.current++;
    setRequests(current => current.some(item => item.id === request.id) ? current : [...current, request]);
  }

  return { requests, loading, error, addRequest };
}
