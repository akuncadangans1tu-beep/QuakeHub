import { relativeTime, formatJakarta } from "@/lib/geo";
import { SOURCES, type SourceId } from "@/lib/types";
import { useNowValue } from "./now-context";

/** Label waktu relatif yang ikut memperbarui diri. */
export function TimeAgo({
  iso,
  className,
  long = false,
}: {
  iso: string;
  className?: string;
  long?: boolean;
}) {
  const now = useNowValue();
  return (
    <time
      dateTime={iso}
      title={formatJakarta(iso)}
      className={className}
      suppressHydrationWarning
    >
      {relativeTime(iso, now)}
      {long ? "" : ""}
    </time>
  );
}

export function SourceBadge({
  source,
  className = "",
  dotOnly = false,
}: {
  source: SourceId;
  className?: string;
  dotOnly?: boolean;
}) {
  const meta = SOURCES[source];
  if (dotOnly) {
    return (
      <span
        className={`inline-block size-1.5 rounded-full ${className}`}
        style={{ background: meta.accent }}
        title={meta.fullName}
      />
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${className}`}
      style={{
        color: meta.accent,
        borderColor: `${meta.accent}33`,
        background: `${meta.accent}12`,
      }}
      title={meta.fullName}
    >
      <span className="size-1 rounded-full" style={{ background: meta.accent }} />
      {meta.name}
    </span>
  );
}
