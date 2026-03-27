const MAX_WORDS_PER_PAGE = 3000;

/** Browserless REST host (no path). Override if your account uses a regional host, e.g. https://production-sfo.browserless.io */
const DEFAULT_BROWSERLESS_BASE = "https://chrome.browserless.io";

function htmlToVisibleText(html: string): string {
  let text = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ");
  text = text.replace(/<[^>]+>/g, " ");
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text;
}

function takeFirstWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return words.slice(0, maxWords).join(" ");
}

function contentApiUrl(apiKey: string): string {
  const base = (process.env.BROWSERLESS_BASE_URL ?? DEFAULT_BROWSERLESS_BASE).replace(/\/$/, "");
  const u = new URL(`${base}/content`);
  u.searchParams.set("token", apiKey);
  return u.toString();
}

async function scrapeSingleUrl(url: string, apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(contentApiUrl(apiKey), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url,
        gotoOptions: {
          waitUntil: "domcontentloaded",
          timeout: 90_000,
        },
        bestAttempt: true,
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const bodyText = await res.text();
    if (!res.ok) {
      console.error(`[scraper] Browserless ${url}: ${res.status} ${bodyText.slice(0, 400)}`);
      return null;
    }

    const siteCode = res.headers.get("x-response-code");
    if (siteCode) {
      const n = Number(siteCode);
      if (Number.isFinite(n) && n >= 400) {
        const statusText = res.headers.get("x-response-status") ?? "";
        console.error(`[scraper] Target site ${url}: HTTP ${siteCode} ${statusText}`.trim());
        return null;
      }
    }

    const visible = htmlToVisibleText(bodyText);
    const trimmed = takeFirstWords(visible, MAX_WORDS_PER_PAGE);
    return trimmed.length > 0 ? trimmed : null;
  } catch (e) {
    console.error(`[scraper] Failed URL ${url}:`, e);
    return null;
  }
}

/**
 * Scrape URLs via Browserless.io /content (token in query string per docs).
 * Set BROWSERLESS_BASE_URL if your token is tied to a regional host.
 */
export async function scrapeUrls(urls: string[]): Promise<string> {
  const apiKey = process.env.BROWSERLESS_API_KEY;
  if (!apiKey || apiKey === "placeholder") {
    throw new Error("BROWSERLESS_API_KEY is not configured");
  }

  const chunks: string[] = [];
  for (const url of urls) {
    const text = await scrapeSingleUrl(url, apiKey);
    if (text) {
      chunks.push(text);
    }
  }

  if (chunks.length === 0) {
    throw new Error(
      "Failed to scrape any of the provided URLs. Check BROWSERLESS_API_KEY, optional BROWSERLESS_BASE_URL " +
        "(e.g. https://production-sfo.browserless.io), and that targets are reachable.",
    );
  }

  return chunks.join("\n\n---\n\n");
}
