DELETE FROM public.garmin_pairing_codes WHERE pairing_code !~ '^[A-Z0-9]{6}$';
ALTER TABLE public.garmin_pairing_codes DROP CONSTRAINT IF EXISTS garmin_pairing_codes_pairing_code_check;
ALTER TABLE public.garmin_pairing_codes ADD CONSTRAINT garmin_pairing_codes_pairing_code_check CHECK (pairing_code ~ '^[A-Z0-9]{6}$');