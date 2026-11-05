// Demo content for the live database: six demo sellers and their listings, so the app's screens have something to show.
// Every seller, shop name and listing is marked as demo. Demo sellers have no password and no Google sign-in,
// so nobody can log in as them. Listing data mirrors scripts/seed-demo.mjs.
//
// Refuses to run without --live. Stops if demo sellers already exist; --force adds more.
// Photos go to UPLOAD_DIR, which must be the same volume the API serves (/data/uploads on Railway).
//
//   railway ssh -s api -- sh -c "cd /app/services/api && node scripts/seed-live-demo.mjs --live"

import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const log = (...args) => console.log('[demo]', ...args);

const SELLERS = [
  { email: 'ada@demo.sokoni.test', name: 'Ada Nwosu', shop: 'Ada Thrift', phone: '08031110001', state: 'Lagos', city: 'Yaba', street: '12 Herbert Macaulay Way' },
  { email: 'chidi@demo.sokoni.test', name: 'Chidi Okeke', shop: 'Okeke Gadgets', phone: '08031110002', state: 'Lagos', city: 'Surulere', street: '4 Adeniran Ogunsanya St' },
  { email: 'ibrahim@demo.sokoni.test', name: 'Ibrahim Musa', shop: 'Musa Kids & Home', phone: '08031110003', state: 'Kano', city: 'Nassarawa', street: '9 Zoo Road' },
  { email: 'tola@demo.sokoni.test', name: 'Tola Ogunleye', shop: 'Tola Bags', phone: '08031110004', state: 'Oyo', city: 'Ibadan', street: '22 Ring Road' },
  { email: 'ngozi@demo.sokoni.test', name: 'Ngozi Eze', shop: 'Ngozi Home', phone: '08031110005', state: 'Enugu', city: 'Independence Layout', street: '7 Ogui Road' },
  { email: 'kemi@demo.sokoni.test', name: 'Kemi Bello', shop: 'Kemi Style', phone: '08031110006', state: 'FCT', city: 'Wuse 2', street: '31 Aminu Kano Crescent' },
];

// [seller index, title, category, condition, price in naira, state, colour, description]
const LISTINGS = [
  [0, 'Apple MacBook Air 2025 M4', 'Laptops', 'Like new', 1850000, 'Lagos', [58, 92, 84], '16GB RAM, 256GB SSD. Used for about 1 year and 8 months. Charger and box included.'],
  [0, 'MacBook Air 13" M1', 'Laptops', 'Good', 1250000, 'Lagos', [80, 96, 110], '8GB RAM, 256GB. Battery health above 90%. Minor scratches on the base.'],
  [0, 'Standing desk, adjustable', 'Furniture', 'Good', 185000, 'Lagos', [176, 150, 112], 'Electric height adjustment, 140cm top. Barely used, no wobble.'],
  [0, 'Leather tote bag', 'Bags', 'Good', 40000, 'Lagos', [120, 80, 52], 'Genuine brown leather, two inner pockets. Shoulder strap included.'],
  [0, 'Ankara wrap dress, size M', 'Clothing', 'New', 28000, 'Lagos', [196, 96, 40], 'Hand-tailored, never worn. Waist tie and side zip.'],
  [1, 'iPhone 12 Pro 128GB', 'Phones', 'Used', 280000, 'Lagos', [46, 62, 78], 'Graphite. 89% battery health. Screen protector fitted since day one.'],
  [1, 'Samsung Galaxy S23', 'Phones', 'Like new', 520000, 'Lagos', [28, 42, 60], '256GB, unlocked. Box, cable and original charger included.'],
  [1, 'MacBook Pro 14" M1 Pro', 'Laptops', 'Good', 980000, 'Lagos', [70, 70, 74], '16GB, 512GB. Keyboard in great shape. Charger included.'],
  [1, '13" MacBook sleeve', 'Accessories', 'New', 18000, 'Lagos', [150, 140, 130], 'Padded neoprene sleeve, fits 13-inch laptops.'],
  [1, 'MacBook 67W charger', 'Accessories', 'Used', 35000, 'Lagos', [200, 200, 200], 'Original Apple USB-C charger. Works perfectly.'],
  [1, 'Wireless earbuds with case', 'Audio', 'Like new', 45000, 'Lagos', [40, 40, 44], 'Active noise cancelling. Charged cases, both buds working.'],
  [1, 'Sony 55" 4K television', 'Televisions', 'Good', 410000, 'Lagos', [20, 20, 24], 'Smart TV with remote. Picture is sharp, wall-mount bracket included.'],
  [2, 'Kids bike, 16 inch', 'Bikes & ride-ons', 'Used', 65000, 'Kano', [230, 60, 60], 'Red frame, training wheels removed. Good tyres and brakes.'],
  [2, 'Wooden toy kitchen set', 'Toys', 'Good', 52000, 'Kano', [160, 110, 70], 'Solid wood with a sink and stove. Suitable for ages 3 to 7.'],
  [2, 'Electric kettle 1.7L', 'Kitchen', 'New', 22000, 'Kano', [210, 210, 214], 'Stainless steel, auto switch-off. Boxed.'],
  [2, 'Dining table for six', 'Furniture', 'Good', 240000, 'Kano', [140, 100, 66], 'Solid mahogany top with six chairs. Minor marks on one leg.'],
  [2, 'Pressure cooker, 6 litres', 'Kitchen', 'Used', 38000, 'Kano', [120, 120, 124], 'Aluminium, safety valve checked. Works well.'],
  [3, 'Crocodile-print handbag', 'Bags', 'Good', 75000, 'Oyo', [102, 74, 44], 'Structured shape with gold hardware. Dust bag included.'],
  [3, 'Men\'s leather shoes, size 42', 'Shoes', 'Good', 35000, 'Oyo', [60, 40, 30], 'Brown derby style. Resoled once, very comfortable.'],
  [3, 'Adidas running trainers, size 41', 'Shoes', 'Used', 28000, 'Oyo', [30, 60, 130], 'Lightly worn for a few runs. Good grip left.'],
  [3, 'Canvas backpack', 'Bags', 'New', 19000, 'Oyo', [90, 110, 80], 'Water-resistant canvas, laptop sleeve inside. Never used.'],
  [3, 'Designer sunglasses', 'Watches & Eyewear', 'Like new', 32000, 'Oyo', [30, 30, 30], 'UV protection, original case. Almost no wear.'],
  [4, 'Ceramic dinner set, 24 pieces', 'Kitchen', 'New', 85000, 'Enugu', [236, 236, 230], 'Plates, bowls and mugs. Complete set, boxed.'],
  [4, 'Queen bed frame', 'Furniture', 'Good', 165000, 'Enugu', [110, 84, 60], 'Wooden frame with headboard. Mattress not included.'],
  [4, 'Cast iron skillet, 28cm', 'Kitchen', 'Used', 26000, 'Enugu', [50, 50, 54], 'Pre-seasoned, one owner. Handle is solid.'],
  [4, 'Floor lamp with linen shade', 'Decor & Lighting', 'Good', 42000, 'Enugu', [220, 205, 180], 'Brass base, adjustable arm. Works on standard bulbs.'],
  [4, 'Set of 4 dining chairs', 'Furniture', 'Good', 120000, 'Enugu', [150, 120, 90], 'Upholstered seats in grey. Solid legs.'],
  [5, 'Samsung 43" Smart TV', 'Televisions', 'Used', 240000, 'FCT', [24, 24, 28], 'Full HD, two HDMI ports. Remote and stand included.'],
  [5, 'Bluetooth speaker, waterproof', 'Audio', 'Like new', 38000, 'FCT', [24, 90, 120], '20 hour battery. Used twice, original box.'],
  [5, 'Gaming console, 1TB', 'Gaming', 'Good', 310000, 'FCT', [20, 20, 40], 'Two controllers and three games. All cables present.'],
  [5, 'Designer dress, size 12', 'Clothing', 'Like new', 58000, 'FCT', [170, 40, 70], 'Worn once to an event. Dry cleaned and boxed.'],
  [5, 'Hard-shell suitcase, 65cm', 'Bags', 'Good', 62000, 'FCT', [60, 80, 90], 'Four spinner wheels, TSA lock. Light scuffs on corners.'],
  [0, 'Canon DSLR camera body', 'Cameras', 'Used', 390000, 'Lagos', [50, 50, 50], 'Shutter count under 12,000. Strap and battery included.'],
  [1, 'Office chair, mesh back', 'Furniture', 'Good', 95000, 'Lagos', [40, 40, 44], 'Adjustable lumbar support and armrests. Smooth wheels.'],
  [1, 'Air fryer, 5.5 litres', 'Kitchen', 'Like new', 78000, 'Lagos', [30, 30, 30], 'Used for a month. Basket and accessories complete.'],
  [2, 'Stroller, folding', 'Baby gear', 'Good', 73000, 'Kano', [200, 200, 170], 'Lightweight and folds in one motion. Rain cover included.'],
  [2, 'Children\'s picture books, set of 10', 'Toys', 'Good', 15000, 'Kano', [245, 220, 120], 'Age 3 to 6. Clean, no torn pages.'],
  [3, 'Ladies\' gold-plated watch', 'Watches & Eyewear', 'New', 54000, 'Oyo', [215, 180, 90], 'Water resistant, with extra strap. Box and papers.'],
  [3, 'Electric blender, 1.5L', 'Kitchen', 'Used', 27000, 'Oyo', [70, 70, 80], 'Three speeds and a pulse function. Clean blades.'],
  [4, 'Kids school bag', 'Bags', 'New', 12000, 'Enugu', [30, 100, 160], 'Two compartments and padded straps. Tag still attached.'],
  [4, 'Coffee table, glass top', 'Furniture', 'Good', 88000, 'Enugu', [200, 200, 200], 'Chrome frame, tempered glass. No chips.'],
  [5, 'Yoga mat and blocks set', 'Fitness', 'Like new', 22000, 'FCT', [120, 160, 110], 'Non-slip surface, two foam blocks and a strap.'],
  [5, 'Men\'s tailored suit, size 40', 'Clothing', 'Good', 145000, 'FCT', [40, 40, 52], 'Two-piece navy suit. Dry cleaned, minor alteration done.'],
  [0, 'Mirror, round, 60cm', 'Decor & Lighting', 'New', 36000, 'Lagos', [226, 226, 222], 'Gold frame, wall-mount hardware included.'],
  [1, 'Bluetooth keyboard and mouse set', 'Accessories', 'Used', 24000, 'Lagos', [60, 60, 66], 'Compact layout, both work with laptops and tablets.'],
  [2, 'Bunk bed with mattresses', 'Furniture', 'Good', 340000, 'Kano', [170, 130, 90], 'Solid pine. Ladder and guard rail. Two mattresses included.'],
];

// Listing indexes shown in the featured sections.
const FEATURED = [0, 5, 11, 22, 40, 27];

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// A plain placeholder photo: one colour with a light block, so listings look different from each other.
function png([r, g, b], size = 240) {
  const raw = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    row[0] = 0;
    const band = y > size * 0.62 && y < size * 0.7;
    for (let x = 0; x < size; x++) {
      const light = band || (x > size * 0.3 && x < size * 0.5 && y > size * 0.2 && y < size * 0.45);
      const i = 1 + x * 3;
      row[i] = light ? Math.min(255, r + 60) : r;
      row[i + 1] = light ? Math.min(255, g + 60) : g;
      row[i + 2] = light ? Math.min(255, b + 60) : b;
    }
    raw.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(raw))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function main() {
  if (!process.argv.includes('--live')) {
    throw new Error('Refusing to write demo content without --live.');
  }
  const force = process.argv.includes('--force');
  const uploadDir = process.env.UPLOAD_DIR ?? 'uploads';

  const existing = await prisma.user.count({ where: { email: { endsWith: '@demo.sokoni.test' } } });
  if (existing > 0 && !force) {
    log(`Demo sellers already exist (${existing} demo users). Use --force to add more.`);
    return;
  }

  const categories = new Map((await prisma.category.findMany()).map((c) => [c.name, c.id]));
  const conditions = new Map((await prisma.condition.findMany()).map((c) => [c.name, c.id]));
  await mkdir(uploadDir, { recursive: true });

  const sellers = [];
  for (const s of SELLERS) {
    const user = await prisma.user.create({
      data: { email: s.email, fullName: `${s.name} (demo)`, status: 'ACTIVE' },
    });
    const pickup = await prisma.address.create({
      data: {
        userId: user.id, label: 'Shop', isDefault: true, fullName: s.name, phone: s.phone,
        street: s.street, lga: 'Central', city: s.city, state: s.state,
      },
    });
    await prisma.sellerProfile.create({
      data: { userId: user.id, shopName: `[DEMO] ${s.shop}`, pickupAddressId: pickup.id },
    });
    sellers.push(user);
  }
  log(`Created ${sellers.length} demo sellers`);

  for (let i = 0; i < LISTINGS.length; i++) {
    const [sellerIndex, title, category, condition, naira, state, colour, description] = LISTINGS[i];
    const categoryId = categories.get(category);
    const conditionId = conditions.get(condition);
    if (!categoryId) throw new Error(`Unknown category ${category}`);
    if (!conditionId) throw new Error(`Unknown condition ${condition}`);

    const listing = await prisma.listing.create({
      data: {
        sellerId: sellers[sellerIndex].id,
        title: `[DEMO] ${title}`,
        description: `DEMO LISTING, sample content, not for sale. ${description}`,
        categoryId,
        conditionId,
        colour: colour.map((c) => c.toString(16).padStart(2, '0')).join(''),
        priceKobo: BigInt(naira * 100),
        weightGrams: 400 + ((i * 370) % 9000),
        parcelSize: naira > 150000 ? 'LARGE' : naira > 40000 ? 'MEDIUM' : 'SMALL',
        state,
        status: 'ACTIVE',
        publishedAt: new Date(),
        featuredAt: FEATURED.includes(i) ? new Date() : null,
      },
    });

    const photoCount = i % 3 === 0 ? 2 : 1;
    for (let p = 0; p < photoCount; p++) {
      const shade = colour.map((c, k) => Math.max(0, Math.min(255, c + (p === 0 ? 0 : 35) - k * 6)));
      const storageKey = `${randomUUID()}.png`;
      await writeFile(join(uploadDir, storageKey), png(shade));
      await prisma.listingImage.create({ data: { listingId: listing.id, storageKey, position: p } });
    }
  }
  log(`Created ${LISTINGS.length} demo listings with photos in ${uploadDir}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
