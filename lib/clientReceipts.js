/* Client-side receipt storage in localStorage ("bsa_receipts") so returning buyers
 * can re-open and print purchased lesson packets or export 300-DPI wall art anytime.
 */

export const RECEIPTS_STORAGE_KEY = "bsa_receipts";
export const RECEIPTS_EVENT = "bsa-receipts-updated";

export function getStoredReceipts() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECEIPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const nowSec = Math.floor(Date.now() / 1000);
    return parsed.filter(
      (r) =>
        r &&
        typeof r.receipt === "string" &&
        typeof r.sku === "string" &&
        (!r.exp || r.exp > nowSec)
    );
  } catch {
    return [];
  }
}

export function saveStoredReceipt(entry) {
  if (typeof window === "undefined" || !entry?.receipt) return [];
  try {
    const existing = getStoredReceipts();
    const slug = String(entry.slug || "all").toLowerCase();
    const filtered = existing.filter(
      (r) => !(r.sku === entry.sku && String(r.slug || "all").toLowerCase() === slug)
    );
    const next = [
      {
        receipt: entry.receipt,
        sku: entry.sku,
        slug,
        kind: entry.kind || "topic",
        verseRef: entry.verseRef || "",
        exp: entry.exp || Math.floor(Date.now() / 1000) + 365 * 86400,
        savedAt: new Date().toISOString(),
      },
      ...filtered,
    ];
    window.localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(RECEIPTS_EVENT, { detail: entry }));
    return next;
  } catch {
    return [];
  }
}

export function findLessonReceipt(slug) {
  const receipts = getStoredReceipts();
  const target = String(slug || "").toLowerCase();
  return (
    receipts.find((r) => r.sku === "church_pass") ||
    receipts.find((r) => r.sku === "lesson_pack" && (r.slug === target || r.slug === "all")) ||
    null
  );
}

export function findWallArtReceipt(slug) {
  const receipts = getStoredReceipts();
  const target = String(slug || "").toLowerCase();
  return (
    receipts.find((r) => r.sku === "church_pass") ||
    receipts.find(
      (r) => r.sku === "wall_art" && (!target || r.slug === target || r.slug === "all")
    ) ||
    null
  );
}

export function hasChurchPass() {
  return getStoredReceipts().some((r) => r.sku === "church_pass");
}

export async function startStripeCheckout({ sku, slug, kind = "topic", verseRef = "", returnPath }) {
  const currentPath =
    returnPath || (typeof window !== "undefined" ? window.location.pathname : "/");
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sku,
      slug: slug || "general",
      kind,
      verseRef,
      returnPath: currentPath,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || "Unable to start checkout right now. Please try again.");
  }
  if (typeof window !== "undefined") {
    window.location.assign(data.url);
  }
  return data;
}
