/** Starting catalogue. Safe to run again: every row is upserted by its unique key. */

export const CATEGORY_TREE = [
  { name: 'Electronics', slug: 'electronics', children: ['Laptops', 'Phones', 'Accessories', 'Televisions', 'Cameras', 'Gaming', 'Audio'] },
  { name: 'Fashion', slug: 'fashion', children: ['Bags', 'Clothing', 'Shoes', 'Watches & Eyewear'] },
  { name: 'Home & Furniture', slug: 'home', children: ['Furniture', 'Kitchen', 'Decor & Lighting'] },
  { name: 'Kids & Baby', slug: 'kids', children: ['Bikes & ride-ons', 'Toys', 'Baby gear'] },
  { name: 'Sports & Fitness', slug: 'sports', children: ['Fitness'] },
] as const;

export const CONDITIONS = [
  { name: 'New', rank: 1 },
  { name: 'Like new', rank: 2 },
  { name: 'Good', rank: 3 },
  { name: 'Used', rank: 4 },
  { name: 'Fair', rank: 5 },
  { name: 'Refurbished', rank: 6 },
] as const;

export const BRANDS = ['Apple', 'Samsung', 'Nike', 'Adidas', 'IKEA', 'Generic'] as const;

export const SIZE_GROUPS = {
  clothing: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  shoes: ['38', '39', '40', '41', '42', '43', '44', '45', '46'],
} as const;

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
