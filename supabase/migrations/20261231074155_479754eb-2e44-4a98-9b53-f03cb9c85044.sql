DO $$
DECLARE tab text;
BEGIN
 FOREACH tab IN ARRAY ARRAY['daily_activities','device_push_tokens','weekly_nutrition_plans','athlete_profile','announcement_dismissals','bike_components','training_blocks','push_subscriptions','readiness_entries','intervals_activities','emergency_contacts','glucose_entries','garmin_devices','bikes','beacon_points','safety_beacons','coach_alerts','workouts','hrv_entries','competitions','strava_activities'] LOOP
  EXECUTE format('CREATE POLICY "Active account inserts" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.deactivated_at IS NULL))', tab);
  EXECUTE format('CREATE POLICY "Active account updates" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.deactivated_at IS NULL)) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.deactivated_at IS NULL))', tab);
  EXECUTE format('CREATE POLICY "Active account deletes" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.deactivated_at IS NULL))', tab);
 END LOOP;
END $$;
ALTER POLICY "Users manage own training blocks" ON public.training_blocks WITH CHECK (auth.uid() = user_id AND (competition_id IS NULL OR EXISTS (SELECT 1 FROM public.competitions c WHERE c.id = training_blocks.competition_id AND c.user_id = auth.uid())));
ALTER POLICY "Users manage own readiness" ON public.readiness_entries WITH CHECK (auth.uid() = user_id AND (workout_id IS NULL OR EXISTS (SELECT 1 FROM public.workouts w WHERE w.id = readiness_entries.workout_id AND w.user_id = auth.uid())));
CREATE FUNCTION public.protect_athlete_computed_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF current_user NOT IN ('postgres','service_role','supabase_admin') THEN
  IF TG_OP = 'INSERT' THEN NEW.computed_at := NULL; ELSE NEW.computed_at := OLD.computed_at; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_athlete_computed_at BEFORE INSERT OR UPDATE ON public.athlete_profile FOR EACH ROW EXECUTE FUNCTION public.protect_athlete_computed_at();
CREATE FUNCTION public.protect_garmin_linked_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF current_user NOT IN ('postgres','service_role','supabase_admin') THEN NEW.linked_at := OLD.linked_at; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_garmin_linked_at BEFORE UPDATE ON public.garmin_devices FOR EACH ROW EXECUTE FUNCTION public.protect_garmin_linked_at();
CREATE FUNCTION public.require_active_activity_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.user_id AND p.deactivated_at IS NULL) THEN
  RAISE EXCEPTION 'Account is inactive' USING ERRCODE = '42501';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_athlete_computed_at(), public.protect_garmin_linked_at(), public.require_active_activity_owner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER require_active_activity_owner BEFORE INSERT OR UPDATE ON public.intervals_activities FOR EACH ROW EXECUTE FUNCTION public.require_active_activity_owner();