import type { Prisma } from '@prisma/client';

/** Everything a listing response needs. Keep this in step with toListingView. */
export const listingInclude = {
  images: { orderBy: { position: 'asc' } },
  category: { include: { parent: true } },
  brand: true,
  size: true,
  condition: true,
  seller: { include: { sellerProfile: true } },
} satisfies Prisma.ListingInclude;

export type ListingRecord = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

export interface ListingView {
  id: string;
  title: string;
  description: string;
  status: string;
  priceKobo: number;
  colour: string | null;
  weightGrams: number;
  parcelSize: string;
  state: string;
  category: { id: string; name: string; parentName: string | null };
  brand: { id: string; name: string } | null;
  size: { id: string; label: string } | null;
  condition: { id: string; name: string };
  images: { id: string; url: string; position: number }[];
  seller: { id: string; name: string; shopName: string | null; initials: string };
  isOwner: boolean;
  favourited: boolean;
  featured: boolean;
  boosted: boolean;
  createdAt: string;
  publishedAt: string | null;
}

export function toListingView(
  listing: ListingRecord,
  imageUrl: (storageKey: string) => string,
  viewerId: string | undefined,
  favourited: boolean,
): ListingView {
  const name = listing.seller.fullName ?? listing.seller.email ?? 'Sokoni seller';
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    status: listing.status,
    priceKobo: Number(listing.priceKobo),
    colour: listing.colour,
    weightGrams: listing.weightGrams,
    parcelSize: listing.parcelSize,
    state: listing.state,
    category: {
      id: listing.category.id,
      name: listing.category.name,
      parentName: listing.category.parent?.name ?? null,
    },
    brand: listing.brand ? { id: listing.brand.id, name: listing.brand.name } : null,
    size: listing.size ? { id: listing.size.id, label: listing.size.label } : null,
    condition: { id: listing.condition.id, name: listing.condition.name },
    images: listing.images.map((image) => ({
      id: image.id,
      url: imageUrl(image.storageKey),
      position: image.position,
    })),
    seller: {
      id: listing.seller.id,
      name,
      shopName: listing.seller.sellerProfile?.shopName ?? null,
      initials: initialsOf(name),
    },
    isOwner: viewerId === listing.sellerId,
    favourited,
    featured: listing.featuredAt !== null,
    boosted: listing.boostedUntil !== null && listing.boostedUntil.getTime() > Date.now(),
    createdAt: listing.createdAt.toISOString(),
    publishedAt: listing.publishedAt?.toISOString() ?? null,
  };
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase() || 'S';
}
