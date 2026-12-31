import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";


/** Desactiva la cuenta del usuario actual: corta conexiones y detiene automatismos. */
export const deactivateMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("profiles")
      .update({
        deactivated_at: new Date().toISOString(),
        telegram_chat_id: null,
        linking_code: null,
        intervals_api_key: null,
        intervals_athlete_id: null,
        intervals_oauth: false,
        intervals_refresh_token: null,
        intervals_token_expires_at: null,
        wahoo_user_id: null,
        wahoo_access_token: null,
        wahoo_refresh_token: null,
        wahoo_token_expires_at: null,
        garmin_user_id: null,
        garmin_access_token: null,
        garmin_refresh_token: null,
        garmin_token_expires_at: null,
        weekly_auto_enabled: false,
        nutrition_plan_enabled: false,
        readiness_push_enabled: false,
        notify_daily_brief: false,
        notify_fatigue_alerts: false,
        notify_training_push: false,
        notify_prerace_push: false,
        notify_maintenance_push: false,
        notify_strava_push: false,
      })
      .eq("id", userId);
    if (error) throw new Error(error.message);
    // La cuenta ya está inactiva: la limpieza verificada necesita el cliente de servidor.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (const table of ["push_subscriptions", "device_push_tokens"] as const) {
      const { error: cleanupError } = await supabaseAdmin.from(table).delete().eq("user_id", userId);
      if (cleanupError) throw new Error("No se pudo completar la baja");
    }
    const { error: deviceError } = await supabaseAdmin.from("garmin_devices").update({ status: "inactive" }).eq("user_id", userId);
    if (deviceError) throw new Error("No se pudo completar la baja");
    // La baja corta también el enlace público de cualquier baliza en curso.
    const { error: beaconError } = await supabaseAdmin.from("safety_beacons").update({ status: "ended", ended_at: new Date().toISOString() }).eq("user_id", userId).is("ended_at", null);
    if (beaconError) throw new Error("No se pudo completar la baja");
    return { ok: true };
  });
