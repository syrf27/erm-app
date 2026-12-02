const GROQ_KEY_NAMES = ["GROQ_API_KEY", "GROQ_API_KEY_2", "GROQ_API_KEY_3"] as const;

export function configuredGroqKeys(): string[] {
  return Array.from(new Set(GROQ_KEY_NAMES.map((name) => process.env[name]?.trim()).filter((key): key is string => Boolean(key))));
}

export async function fetchGroq(url: string, init: RequestInit): Promise<Response> {
  const keys = configuredGroqKeys();
  if (!keys.length) throw new Error("Groq API key is not configured");

  for (let index = 0; index < keys.length; index++) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${keys[index]}`);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(url, { ...init, headers });
        if ((response.status === 401 || response.status === 403) && index < keys.length - 1) {
          await response.body?.cancel();
          break;
        }
        // Groq rate limits are organization-wide. Another key cannot bypass a 429.
        if (response.status === 429 || response.status < 500 || attempt === 1) return response;
        await response.body?.cancel();
      } catch (error) {
        if (attempt === 1 || init.signal?.aborted) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  throw new Error("Groq request failed");
}
