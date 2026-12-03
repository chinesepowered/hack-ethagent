/**
 * Live market inputs for the crew: HBAR/USD spot + intraday history (CoinGecko) and crypto
 * headlines (public RSS). Everything is cached briefly so several agents can share one fetch.
 */

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function getJson(url: string) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "capyguard/1.0" } });
    if (res.ok) return res.json();
    if (attempt >= 3) throw new Error(`${url}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

export interface Spot {
  price: number;
  change24hPct: number;
  at: number;
}

export function hbarSpot(): Promise<Spot> {
  return cached("spot", 45_000, async () => {
    const d = await getJson(
      "https://api.coingecko.com/api/v3/simple/price?ids=hedera-hashgraph&vs_currencies=usd&include_24hr_change=true",
    );
    return { price: d["hedera-hashgraph"].usd, change24hPct: d["hedera-hashgraph"].usd_24h_change, at: Date.now() };
  });
}

/** ~5-minute HBAR/USD points for the last 24h. */
export function hbarHistory(): Promise<Array<[number, number]>> {
  return cached("history", 5 * 60_000, async () => {
    const d = await getJson("https://api.coingecko.com/api/v3/coins/hedera-hashgraph/market_chart?vs_currency=usd&days=1");
    return d.prices as Array<[number, number]>;
  });
}

export interface Headline {
  title: string;
  source: string;
  link: string;
  publishedAt: number;
}

const FEEDS: Array<[string, string]> = [
  ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"],
  ["Cointelegraph", "https://cointelegraph.com/rss"],
  ["Decrypt", "https://decrypt.co/feed"],
];

const RELEVANT = /\b(hbar|hedera|crypto|bitcoin|btc|ether|eth|altcoin|market|liquidat|sell-?off|rally|fed|etf|stablecoin|defi|hack|exploit)/i;

export function headlines(limit = 6): Promise<Headline[]> {
  return cached("headlines", 5 * 60_000, async () => {
    const all: Headline[] = [];
    await Promise.all(
      FEEDS.map(async ([source, url]) => {
        try {
          const res = await fetch(url, { headers: { "user-agent": "capyguard/1.0" } });
          if (!res.ok) return;
          all.push(...parseRss(await res.text(), source));
        } catch {
          /* a dead feed never blocks the crew */
        }
      }),
    );
    const seen = new Set<string>();
    return all
      .filter((h) => RELEVANT.test(h.title) && !seen.has(h.title) && seen.add(h.title))
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, limit);
  });
}

export function parseRss(xml: string, source: string): Headline[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? [];
  const pick = (block: string, tag: string) => {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
    return m ? decode(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim()) : "";
  };
  return items.map((block) => ({
    title: pick(block, "title"),
    link: pick(block, "link"),
    source,
    publishedAt: Date.parse(pick(block, "pubDate")) || 0,
  }));
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&#x2019;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
