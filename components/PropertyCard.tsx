import { formatBedrooms, formatPrice, viewLabel, type Listing } from "@/lib/listings";
import { PropertyArt } from "./PropertyArt";

export function PropertyCard({ listing: l }: { listing: Listing }) {
  const facts = [
    formatBedrooms(l.bedrooms),
    `${l.areaSqft.toLocaleString("en-IN")} sq ft ${l.areaType}`,
    `${l.bathrooms} bath${l.bathrooms > 1 ? "s" : ""}`,
    l.balconies ? `${l.balconies} balcon${l.balconies > 1 ? "ies" : "y"}` : "No balcony",
  ];
  return (
    <article className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="aspect-video">
        <PropertyArt view={l.view} seed={Number(l.id.slice(1))} />
      </div>
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xl font-semibold tabular-nums">{formatPrice(l.price)}</p>
          <p className="text-sm text-accent">{viewLabel[l.view]}</p>
        </div>
        <h2 className="mt-1 font-medium">{l.title}</h2>
        <p className="text-sm text-muted">{l.locality}, {l.city}</p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {facts.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
          Floor {l.floor} of {l.totalFloors}, {l.furnishing.toLowerCase()}
        </p>
      </div>
    </article>
  );
}
