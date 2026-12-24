import type { View } from "@/lib/listings";

const sky: Record<View, string> = { sea: "#cfe6ee", lake: "#d8e8e4", garden: "#e3ead3", city: "#f1ddcb" };
const ground: Record<View, string> = { sea: "#2f7f96", lake: "#4c958c", garden: "#6f8f4e", city: "#a9806a" };

/** Illustration of the view from the home. Used because sample listings have no photos. */
export function PropertyArt({ view, seed }: { view: View; seed: number }) {
  const sunX = 60 + ((seed * 47) % 200);
  const towers = Array.from({ length: 7 }, (_, i) => 28 + ((seed * 31 + i * 43) % 62));
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="180" fill={sky[view]} />
      <circle cx={sunX} cy="52" r="17" fill="#fff" opacity="0.85" />
      {towers.map((h, i) => (
        <rect key={i} x={i * 48 - 6} y={122 - h * (view === "city" ? 1 : 0.45)} width="34" height={h} fill={ground[view]} opacity={view === "city" ? 0.55 : 0.28} />
      ))}
      <rect y="120" width="320" height="60" fill={ground[view]} />
      {(view === "sea" || view === "lake") &&
        [134, 146].map((y, i) => (
          <path key={y} d={`M${20 + i * 40} ${y}h70M${170 + i * 20} ${y}h50`} stroke="#fff" strokeWidth="2" opacity="0.45" />
        ))}
      {view === "garden" &&
        [40, 120, 210, 285].map((x) => <circle key={x} cx={x} cy="118" r="20" fill="#54743a" />)}
      <path d="M0 160H320M0 178H320" stroke="#26332f" strokeWidth="4" />
      {Array.from({ length: 17 }, (_, i) => (
        <path key={i} d={`M${i * 20} 160V180`} stroke="#26332f" strokeWidth="2" />
      ))}
    </svg>
  );
}
