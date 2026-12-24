import { Chat } from "@/components/Chat";
import { PropertyCard } from "@/components/PropertyCard";
import { listings } from "@/lib/listings";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-[1500px] gap-6 px-5 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(440px,560px)]">
      <div className="h-[calc(100dvh-3rem)] lg:sticky lg:top-6 lg:order-2">
        <Chat />
      </div>
      <div>
        <header className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight">Homes for sale</h1>
          <p className="mt-2 text-muted">
            {listings.length} sample listings created for this demo. They are not real properties.
          </p>
        </header>
        <section aria-label="Listings" className="grid gap-5 sm:grid-cols-2">
          {listings.map((l) => <PropertyCard key={l.id} listing={l} />)}
        </section>
      </div>
    </main>
  );
}
