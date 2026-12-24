import { PropertyCard } from "@/components/PropertyCard";
import { listings } from "@/lib/listings";

export default function Home() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Homes for sale</h1>
        <p className="mt-2 text-muted">
          {listings.length} sample listings created for this demo. They are not real properties.
        </p>
      </header>
      <section aria-label="Listings" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((l) => <PropertyCard key={l.id} listing={l} />)}
      </section>
    </main>
  );
}
