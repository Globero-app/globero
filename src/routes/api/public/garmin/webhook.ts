// Webhook de Garmin (modo PING): recibe avisos de actividades y desautorizaciones.
// Las actividades se descargan desde la callbackURL de Garmin con el token del usuario (no se confía en el payload).
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/garmin/webhook")({
  server: {
    handlers: {
      GET: async () => new Response("ok"),
      POST: async ({ request }) => {
        const { rejectUnauthenticatedGarminWebhook } = await import("@/lib/garmin-webhook-auth");
        const denied = rejectUnauthenticatedGarminWebhook(request, process.env["GARMIN_WEBHOOK_SECRET"]);
        if (denied) return denied;
        let body: any;
        try {
          body = await request.json();
        } catch {
          return new Response("bad request", { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { garminTokenFor, storeGarminActivities } = await import("@/lib/devices.server");
        const { isGarminActivityCallback } = await import("@/lib/garmin-callback");

        for (const d of (body?.deregistrations ?? []) as any[]) {
          if (!d?.userId || !/^[A-Za-z0-9_-]{1,64}$/.test(String(d.userId))) continue;
          // El aviso no está firmado: solo se desconecta si Garmin rechaza de forma definitiva
          // la credencial guardada. Sin credencial o con fallo de red no se toca la cuenta.
          const token = await garminTokenFor(supabaseAdmin, String(d.userId));
          if (!token) continue;
          const r = await fetch("https://apis.garmin.com/wellness-api/rest/user/id", { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
          if (!r || (r.status !== 401 && r.status !== 403)) continue;
          await supabaseAdmin
            .from("profiles")
            .update({ garmin_user_id: null, garmin_access_token: null, garmin_refresh_token: null, garmin_token_expires_at: null } as any)
            .eq("garmin_user_id" as any, String(d.userId));
        }

        const pings = [...((body?.activities ?? []) as any[]), ...((body?.activityDetails ?? []) as any[])];
        for (const p of pings) {
          try {
            if (!p?.userId || !p?.callbackURL || !/^[A-Za-z0-9_-]{1,64}$/.test(String(p.userId))) continue;
            if (!isGarminActivityCallback(p.callbackURL)) continue;
            const cb = new URL(p.callbackURL);
            const token = await garminTokenFor(supabaseAdmin, String(p.userId));
            if (!token) continue;
            const r = await fetch(cb.toString(), { headers: { Authorization: `Bearer ${token}` } });
            if (!r.ok) continue;
            const data = await r.json();
            const acts = (Array.isArray(data) ? data : [data]).map((a: any) => a?.summary ?? a);
            await storeGarminActivities(supabaseAdmin, String(p.userId), acts);
          } catch (e) {
            console.error("[garmin webhook]", e);
          }
        }
        return new Response("ok");
      },
    },
  },
});
