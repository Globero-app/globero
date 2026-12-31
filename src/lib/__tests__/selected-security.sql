-- Live database regression checks. Every successful write rolls back in its subtransaction.
DO $$
DECLARE inactive uuid; owner_id uuid; foreign_id uuid; tab text; affected bigint;
        old_stamp timestamptz; new_stamp timestamptz;
BEGIN
 SELECT id INTO STRICT inactive FROM public.profiles WHERE deactivated_at IS NOT NULL LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', inactive, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  FOREACH tab IN ARRAY ARRAY['daily_activities','device_push_tokens','weekly_nutrition_plans','athlete_profile','announcement_dismissals','bike_components','training_blocks','push_subscriptions','readiness_entries','intervals_activities','emergency_contacts','glucose_entries','garmin_devices','bikes','beacon_points','safety_beacons','coach_alerts','workouts','hrv_entries','competitions','strava_activities'] LOOP
   BEGIN
    EXECUTE format('UPDATE public.%I SET user_id=user_id WHERE user_id=$1', tab) USING inactive;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Inactive account updated %', tab; END IF;
   EXCEPTION WHEN insufficient_privilege THEN NULL;
   END;
  END LOOP;
  BEGIN
   INSERT INTO public.daily_activities(user_id, activity_id, date) VALUES(inactive, 'security-regression', current_date);
   RAISE EXCEPTION 'Inactive account inserted activity';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE EXCEPTION USING ERRCODE='PT001', MESSAGE='rollback test';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;
 BEGIN
  INSERT INTO public.intervals_activities(id,user_id) VALUES('security-regression',inactive);
  RAISE EXCEPTION 'Service imported activity for inactive account';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;

 SELECT p.id INTO STRICT owner_id FROM public.profiles p WHERE p.deactivated_at IS NULL LIMIT 1;
 SELECT id INTO STRICT foreign_id FROM public.competitions WHERE user_id<>owner_id LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  BEGIN
   INSERT INTO public.training_blocks(user_id,start_date,focus,week_index,competition_id)
    VALUES(owner_id,'2099-12-31','security-regression',1,foreign_id);
   RAISE EXCEPTION 'Cross-owner competition accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.training_blocks(user_id,start_date,focus,week_index,competition_id)
   VALUES(owner_id,'2099-12-31','security-regression',1,NULL);
  RAISE EXCEPTION USING ERRCODE='PT001', MESSAGE='rollback test';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;
 SELECT id INTO STRICT foreign_id FROM public.workouts WHERE user_id<>owner_id LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  BEGIN
   INSERT INTO public.readiness_entries(user_id,entry_date,score,workout_id) VALUES(owner_id,'2099-12-31',3,foreign_id);
   RAISE EXCEPTION 'Cross-owner workout accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.readiness_entries(user_id,entry_date,score,workout_id) VALUES(owner_id,'2099-12-31',3,NULL);
  RAISE EXCEPTION USING ERRCODE='PT001', MESSAGE='rollback test';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;

 SELECT a.user_id,a.computed_at INTO STRICT owner_id,old_stamp FROM public.athlete_profile a JOIN public.profiles p ON p.id=a.user_id WHERE p.deactivated_at IS NULL LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  UPDATE public.athlete_profile SET computed_at='2099-12-31' WHERE user_id=owner_id RETURNING computed_at INTO STRICT new_stamp;
  IF new_stamp IS DISTINCT FROM old_stamp THEN RAISE EXCEPTION 'Calculation timestamp changed'; END IF;
  RAISE EXCEPTION USING ERRCODE='PT001', MESSAGE='rollback test';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;
 SELECT g.user_id,g.linked_at INTO STRICT owner_id,old_stamp FROM public.garmin_devices g JOIN public.profiles p ON p.id=g.user_id WHERE p.deactivated_at IS NULL LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  UPDATE public.garmin_devices SET linked_at='2099-12-31' WHERE user_id=owner_id RETURNING linked_at INTO STRICT new_stamp;
  IF new_stamp IS DISTINCT FROM old_stamp THEN RAISE EXCEPTION 'Connection timestamp changed'; END IF;
  RAISE EXCEPTION USING ERRCODE='PT001', MESSAGE='rollback test';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;
 RAISE NOTICE 'Selected security regression checks passed; test writes rolled back';
END $$;