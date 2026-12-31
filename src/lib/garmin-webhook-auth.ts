/** Fail closed before reading account identifiers or using stored Garmin credentials. */
export function rejectUnauthenticatedGarminWebhook(request: Request, secret: string | undefined): Response | null {
  if (!secret) return new Response("Webhook authentication not configured", { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return null;
}