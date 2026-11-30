type AppCheckConfig = { apiKey: string; appId: string; projectId: string };

type FetchResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

type FetchAppCheck = (url: string, init: RequestInit) => Promise<FetchResponse>;

export async function exchangeAppCheckDebugToken(
  config: AppCheckConfig,
  debugToken: string,
  request: FetchAppCheck = fetch
): Promise<{ token: string; expireTimeMillis: number }> {
  if (!debugToken) throw new Error("The private judge App Check token is missing.");
  const response = await request(
    `https://content-firebaseappcheck.googleapis.com/v1/projects/${config.projectId}/apps/${config.appId}:exchangeDebugToken?key=${encodeURIComponent(config.apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debug_token: debugToken })
    }
  );
  if (!response.ok) throw new Error(`App Check token exchange failed (${response.status}).`);
  const payload = await response.json() as { token?: unknown; ttl?: unknown };
  const seconds = typeof payload.ttl === "string" && /^\d+(?:\.\d+)?s$/.test(payload.ttl)
    ? Number.parseFloat(payload.ttl)
    : Number.NaN;
  if (typeof payload.token !== "string" || !payload.token || !Number.isFinite(seconds)) {
    throw new Error("App Check returned an invalid token response.");
  }
  return { token: payload.token, expireTimeMillis: Date.now() + seconds * 1000 };
}
