import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getGarminDevice = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("garmin_devices")
      .select("id, garmin_device_id, linked_at, status")
      .eq("user_id", context.userId)
      .eq("status", "active")
      .order("linked_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data ?? null;
  });

export const claimGarminCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { code: string }) => z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await context.supabase.from("profiles").select("id").eq("id", context.userId).is("deactivated_at", null).maybeSingle();
    if (!profile) return { ok: false as const, reason: "invalid" as const };
    const { data: row } = await supabaseAdmin
      .from("garmin_pairing_codes")
      .select("id, garmin_device_id, user_id, expires_at, secret_hash")
      .eq("pairing_code", data.code)
      .maybeSingle();
    if (!row || !row.garmin_device_id) return { ok: false as const, reason: "invalid" as const };
    if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false as const, reason: "expired" as const };
    if (row.user_id && row.user_id !== context.userId) return { ok: false as const, reason: "invalid" as const };
    if (!(row as any).secret_hash) return { ok: false as const, reason: "invalid" as const };
    const { data: existing } = await supabaseAdmin.from("garmin_devices").select("user_id")
      .eq("garmin_device_id", row.garmin_device_id).maybeSingle(); // cualquier estado: un enlace inactivo ajeno no se reasigna
    if (existing && existing.user_id !== context.userId) return { ok: false as const, reason: "invalid" as const };
    if (!row.user_id) {
      // Reclamación atómica: solo gana quien actualiza la fila aún libre y vigente
      const { data: claimed } = await supabaseAdmin.from("garmin_pairing_codes").update({ user_id: context.userId })
        .eq("id", row.id).is("user_id", null).gt("expires_at", new Date().toISOString()).select("id");
      if (!claimed?.length) return { ok: false as const, reason: "invalid" as const };
    }
    const { error } = await supabaseAdmin.from("garmin_devices").upsert(
      { user_id: context.userId, garmin_device_id: row.garmin_device_id, status: "active", linked_at: new Date().toISOString(), secret_hash: (row as any).secret_hash } as any,
      { onConflict: "garmin_device_id" },
    );
    if (error) return { ok: false as const, reason: "error" as const };
    return { ok: true as const };
  });

export const unlinkGarminDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("garmin_devices").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("No se pudo desvincular");
    return { ok: true };
  });
