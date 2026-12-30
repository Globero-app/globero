/** Solo se siguen avisos de Garmin que apuntan a sus servicios de actividades. */
export function isGarminActivityCallback(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  return url.protocol === "https:" && url.hostname === "apis.garmin.com" && !url.port && !url.username && !url.password
    && /^\/wellness-api\/rest\/(activities|activityDetails)$/.test(url.pathname);
}
