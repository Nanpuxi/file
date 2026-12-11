export default async function handler() {
  return new Response(
    JSON.stringify({ ok: true, service: "file-vault", time: new Date().toISOString() }),
    { headers: { "content-type": "application/json" } }
  );
}
