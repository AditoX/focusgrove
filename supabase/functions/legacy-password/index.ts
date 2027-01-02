import { createClient } from "npm:@supabase/supabase-js@2";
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
  const { email, password } = await req.json().catch(() => ({}));
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !password.length ||
    new TextEncoder().encode(password).length > 72 ||
    email.length > 320
  )
    return new Response(null, { status: 400, headers });
  const endpoint = "https://identitytoolkit.googleapis.com/v1/accounts:";
  const key = "?key=AIzaSyDkDoP6B2PC5AgK8l9jl7nGccQ1Elyo5vI";
  const send = (method: string, body: object) =>
    fetch(endpoint + method + key, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const proof = await send("signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
  if (!proof.ok) return new Response(null, { status: 401, headers });
  const { idToken } = await proof.json();
  const lookup = await send("lookup", { idToken });
  const account = lookup.ok && (await lookup.json()).users?.[0];
  if (!account || account.disabled)
    return new Response(null, { status: 401, headers });
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data, error } = await admin.rpc("adopt_focus_password", {
    old_uid: account.localId,
    old_email: account.email,
    pass: password,
    verified: !!account.emailVerified,
  });
  return Response.json(
    { adopted: data === true },
    { status: error ? 503 : 200, headers },
  );
});
