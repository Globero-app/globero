-- 1) has_role: cuenta activa y solo sobre el propio usuario (salvo llamadas de servidor)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT (coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') OR _user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.deactivated_at IS NOT NULL)
$function$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
DROP POLICY IF EXISTS "Admins manage all roles" ON public.user_roles;
CREATE POLICY "Admins manage all roles" ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins update config" ON public.app_config;
CREATE POLICY "Admins update config" ON public.app_config FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2) Totales de IA: solo servidor
REVOKE ALL ON FUNCTION public.ai_usage_by_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_by_user() TO service_role;

-- 3) Baliza pública: no se muestra si la cuenta está dada de baja
CREATE OR REPLACE FUNCTION public.get_live_beacon(_token text)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'name', b.name, 'status', b.status, 'expires_at', b.expires_at, 'last_seen_at', b.last_seen_at,
    'last_lat', b.last_lat, 'last_lon', b.last_lon, 'battery_pct', b.battery_pct,
    'points', COALESCE((SELECT jsonb_agg(jsonb_build_array(p.lat, p.lon) ORDER BY p.recorded_at)
      FROM (SELECT lat, lon, recorded_at FROM public.beacon_points WHERE beacon_id = b.id ORDER BY recorded_at DESC LIMIT 2000) p), '[]'::jsonb))
  FROM public.safety_beacons b
  WHERE b.share_token = _token AND length(_token) >= 32 AND b.expires_at > now() AND b.status <> 'ended' AND b.ended_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = b.user_id AND pr.deactivated_at IS NOT NULL)
$function$;
REVOKE ALL ON FUNCTION public.get_live_beacon(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_beacon(text) TO anon, authenticated, service_role;

-- 4) Perfiles: sin acceso directo de administradores y sin edición tras la baja
DROP POLICY IF EXISTS "Admins see all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id AND deactivated_at IS NULL)
  WITH CHECK (auth.uid() = id);

-- 5) Telegram: el chat de destino solo lo fija el servidor
CREATE OR REPLACE FUNCTION public.protect_telegram_chat_id()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.telegram_chat_id := NULL;
    ELSIF NEW.telegram_chat_id IS NOT NULL AND NEW.telegram_chat_id IS DISTINCT FROM OLD.telegram_chat_id THEN
      RAISE EXCEPTION 'Telegram chat is server managed' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END; $function$;
DROP TRIGGER IF EXISTS protect_telegram_chat_id ON public.profiles;
CREATE TRIGGER protect_telegram_chat_id BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_telegram_chat_id();

-- 6) Componentes: solo en bicis propias
DROP POLICY IF EXISTS "Users manage own components" ON public.bike_components;
CREATE POLICY "Users manage own components" ON public.bike_components FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.bikes b WHERE b.id = bike_id AND b.user_id = auth.uid()));

-- 7) Récords de potencia: lectura propia; escritura solo del servidor
DROP POLICY IF EXISTS "Users manage own power peaks" ON public.power_peaks;
CREATE POLICY "Users read own power peaks" ON public.power_peaks FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.power_peaks FROM authenticated, anon;