/**
 * Slug URL untuk kejadian gempa.
 *
 * ID internal memakai ":" (mis. `usgs:us7000abcd`, `demo:bmkg:0`) yang aman
 * sebagai key tetapi merepotkan sebagai nama folder pada hosting statis
 * (GitHub Pages men-decode path, sedangkan `next build` menulis folder dengan
 * bentuk ter-encode). Slug ini membuang semua karakter non-alfanumerik.
 *
 * Hasilnya deterministik — dipakai untuk tautan, pencarian balik, dan
 * generateStaticParams.
 */
export function eventSlug(id: string): string {
  return id
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

/** Cari kejadian dari id mentah ATAU slug URL. */
export function findEvent<T extends { id: string }>(events: T[], key: string): T | undefined {
  const decoded = safeDecode(key);
  return (
    events.find((e) => e.id === decoded) ??
    events.find((e) => e.id === key) ??
    events.find((e) => eventSlug(e.id) === decoded) ??
    events.find((e) => eventSlug(e.id) === eventSlug(decoded))
  );
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
