// Firestore clients use the same document owner IDs across auth providers.
import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@6";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, x-client-info, content-type",
  "Cache-Control": "no-store",
};
Deno.serve(async (req) => {
  // The production app uses Firebase directly. Keep migration access opt-in.
  if (Deno.env.get("FG_AUTH_MIGRATION_ENABLED") !== "true")
    return new Response(null, { status: 410, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST")
    return new Response(null, { status: 405, headers });
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!bearer) return new Response(null, { status: 401, headers });
  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  );
  const {
    data: { user },
    error,
  } = await sb.auth.getUser(bearer);
  if (error || !user) return new Response(null, { status: 401, headers });
  const signer = JSON.parse(Deno.env.get("FG_FIRESTORE_SIGNER")!);
  const key = await importPKCS8(signer.private_key, "RS256");
  const uid = user.app_metadata.firebase_uid || user.id;
  const token = await new SignJWT({
    uid,
    claims: { fg_verified: !!user.email_confirmed_at },
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(signer.client_email)
    .setSubject(signer.client_email)
    .setAudience(
      "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
    )
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
  return Response.json({ token }, { headers });
});
