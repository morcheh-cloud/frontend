import { connection } from "next/server"

// Tells the browser the backend's address from the container's API_URL, read
// on every request. Never cached, so a changed API_URL reaches everyone on
// their next page load (the address used to be written into the JavaScript
// chunks, which browsers keep for a year). Empty when API_URL isn't set:
// `apiUrl()` then falls back to the address baked in at build time.
export async function GET() {
  await connection()
  const url = (process.env.API_URL ?? "").trim().replace(/\/+$/, "")
  const ok = /^https?:\/\/[^\s]+$/.test(url)
  return new Response(
    ok ? `window.__MORCHE_API_URL__=${JSON.stringify(url)};\n` : "",
    {
      headers: {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
      },
    },
  )
}
