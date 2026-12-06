import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { buildFtpTestPlan, ftpTestHrRef } from "./ftp-test-plan";

const FtpTestInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  basis: z.enum(["power", "hr"]),
});

/** Programar el Test de FTP en el calendario (+ Intervals.icu) */
export const scheduleFtpTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FtpTestInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { requireGenerationAccess } = await import("./subscription-access.server");
    await requireGenerationAccess(supabase, userId);
    const { data: profile } = await supabase
      .from("profiles")
      .select("ftp,max_hr,lthr,intervals_athlete_id")
      .eq("id", userId)
      .maybeSingle();

    const ftp = profile?.ftp && profile.ftp > 0 ? profile.ftp : 200;
    const built = buildFtpTestPlan(data.basis, ftp, ftpTestHrRef(profile as any));
    const plan = { ...built.plan, scheduled_date: data.date };

    const { data: inserted, error } = await supabase
      .from("workouts")
      .insert({
        user_id: userId,
        training_type: "intervalos",
        bike_type: "carretera",
        duration_minutes: built.minutes,
        plan,
        status: "pending",
      })
      .select()
      .maybeSingle();
    if (error) throw new Error(error.message);

    let synced = false;
    if (profile?.intervals_athlete_id) {
      const { syncWorkoutEvent } = await import("./intervals.server");
      synced = !!(await syncWorkoutEvent(supabase, userId, inserted));
    }
    return { ok: true, workout: inserted, intervals_synced: synced };
  });
