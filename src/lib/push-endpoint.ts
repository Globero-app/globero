/** Servicios push de navegador admitidos: el servidor nunca contacta otras URL guardadas como suscripción. */
const HOSTS = ["fcm.googleapis.com", "android.googleapis.com"];
const SUFFIXES = [".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com"];

export function isAllowedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== "string" || endpoint.length > 2048) return false;
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
    const h = u.hostname.toLowerCase();
    return HOSTS.includes(h) || SUFFIXES.some((s) => h.endsWith(s));
  } catch {
    return false;
  }
}
