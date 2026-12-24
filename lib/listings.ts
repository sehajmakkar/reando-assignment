import data from "@/data/listings.json";

export type View = "sea" | "lake" | "garden" | "city";

export type Listing = {
  id: string;
  title: string;
  locality: string;
  city: string;
  /** Rupees */
  price: number;
  areaSqft: number;
  areaType: "carpet" | "built-up" | "super built-up";
  /** 0 means studio */
  bedrooms: number;
  bathrooms: number;
  largestBathroomSqft: number | null;
  balconies: number;
  view: View;
  floor: number;
  totalFloors: number;
  furnishing: string;
  parking: number;
  ageYears: number;
  amenities: string[];
  tags: string[];
  nearby: string[];
  source: "sample" | "marketplace";
};

export const listings = data as Listing[];

export function formatPrice(rupees: number) {
  const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, "");
  return rupees >= 1e7 ? `₹${trim(rupees / 1e7)} Cr` : `₹${trim(rupees / 1e5)} Lakh`;
}

export const formatBedrooms = (n: number) => (n === 0 ? "Studio" : `${n} BHK`);

export const viewLabel: Record<View, string> = {
  sea: "Sea view",
  lake: "Lake view",
  garden: "Garden view",
  city: "City view",
};
