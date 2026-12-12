import { randomUUID } from "node:crypto";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function localMusicRequests(): Plugin {
  const requests: { id: string; song: string; artist: string }[] = [];

  return {
    name: "local-music-requests",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/musica", async (request, response, next) => {
        if (request.url !== "/" && request.url !== "") return next();
        const send = (status: number, body: object) => {
          response.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          });
          response.end(JSON.stringify(body));
        };

        if (request.method === "GET") return send(200, requests);
        if (request.method !== "POST") {
          response.setHeader("Allow", "GET, POST");
          return send(405, { error: "Método no disponible." });
        }
        if (!request.headers["content-type"]?.startsWith("application/json")) {
          return send(415, { error: "Formato de solicitud inválido." });
        }

        let body = "";
        try {
          request.setEncoding("utf8");
          for await (const chunk of request) {
            body += chunk;
            if (body.length > 4096) {
              send(413, { error: "La solicitud es demasiado larga." });
              return;
            }
          }
          const data = JSON.parse(body);
          const song = typeof data?.song === "string" ? data.song.trim() : "";
          const artist = typeof data?.artist === "string" ? data.artist.trim() : "";
          if (!song || song.length > 120 || artist.length > 120) {
            return send(400, { error: "Escribe una canción y revisa que cada campo tenga hasta 120 caracteres." });
          }
          const item = { id: randomUUID(), song, artist };
          requests.push(item);
          send(201, item);
        } catch {
          if (!response.headersSent && !response.destroyed) send(400, { error: "La solicitud es inválida." });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localMusicRequests()],
});
