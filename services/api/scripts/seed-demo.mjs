// Demo data for local development. Drives the running API (DEV_MOCKS=true) through real flows, so the data is
// consistent: ledger entries, order states, shipments and payouts all come from the same code paths the app uses.
//
//   DEV_MOCKS=true npm run dev:start    (API on API_BASE, default http://localhost:3000)
//   DATABASE_URL=... npm run db:seed:demo
//
// Safe to run twice: it stops if the demo sellers already have listings. Pass --force to add more anyway.

import { deflateSync } from 'node:zlib';
import { PrismaClient } from '@prisma/client';

const API = process.env.API_BASE ?? 'http://localhost:3000';
const force = process.argv.includes('--force');
const prisma = new PrismaClient();
const log = (...args) => console.log('[demo]', ...args);

// ---------------------------------------------------------------------------
// Demo people. Sellers each have a pickup address in their state.
// ---------------------------------------------------------------------------

const SELLERS = [
  { email: 'ada@demo.sokoni.test', name: 'Ada Nwosu', shop: 'Ada Thrift', phone: '08031110001', state: 'Lagos', city: 'Yaba', street: '12 Herbert Macaulay Way' },
  { email: 'chidi@demo.sokoni.test', name: 'Chidi Okeke', shop: 'Okeke Gadgets', phone: '08031110002', state: 'Lagos', city: 'Surulere', street: '4 Adeniran Ogunsanya St' },
  { email: 'ibrahim@demo.sokoni.test', name: 'Ibrahim Musa', shop: 'Musa Kids & Home', phone: '08031110003', state: 'Kano', city: 'Nassarawa', street: '9 Zoo Road' },
  { email: 'tola@demo.sokoni.test', name: 'Tola Ogunleye', shop: 'Tola Bags', phone: '08031110004', state: 'Oyo', city: 'Ibadan', street: '22 Ring Road' },
  { email: 'ngozi@demo.sokoni.test', name: 'Ngozi Eze', shop: 'Ngozi Home', phone: '08031110005', state: 'Enugu', city: 'Independence Layout', street: '7 Ogui Road' },
  { email: 'kemi@demo.sokoni.test', name: 'Kemi Bello', shop: 'Kemi Style', phone: '08031110006', state: 'FCT', city: 'Wuse 2', street: '31 Aminu Kano Crescent' },
];

const BUYERS = [
  { email: 'tunde@demo.sokoni.test', name: 'Tunde Adeyemi', phone: '08031110101', state: 'Lagos', city: 'Victoria Island', street: '14 Adeola Odeku Street' },
  { email: 'amara@demo.sokoni.test', name: 'Amara Obi', phone: '08031110102', state: 'Enugu', city: 'GRA', street: '3 Chime Avenue' },
  { email: 'fatima@demo.sokoni.test', name: 'Fatima Yusuf', phone: '08031110103', state: 'Kano', city: 'Bompai', street: '18 Murtala Road' },
  { email: 'dayo@demo.sokoni.test', name: 'Dayo Ajayi', phone: '08031110104', state: 'FCT', city: 'Maitama', street: '5 Yakubu Gowon Crescent' },
];

// ---------------------------------------------------------------------------
// Listings: [seller index, title, category, condition, price in naira, state, colour, description]
// ---------------------------------------------------------------------------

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

// Listings with a special status. Index refers to the LISTINGS array.
const FEATURED = [0, 5, 11, 22, 40, 27];
const BOOSTED = [1, 6, 12, 17, 31];
const HIDDEN = [16, 36];
const DRAFT_ONLY = [{ seller: 3, title: 'Tote bag with laptop pocket', price: 33000, state: 'Oyo' }];

// Orders, by listing index. Each entry sets the state the order ends in.
const ORDERS = [
  { listing: 2, buyer: 0, end: 'COMPLETED', review: { rating: 5, comment: 'Exactly as described, packed well.' } },
  { listing: 5, buyer: 1, end: 'COMPLETED', review: { rating: 4, comment: 'Phone is in great shape. Delivery took two days.' } },
  { listing: 12, buyer: 2, end: 'COMPLETED' },
  { listing: 18, buyer: 3, end: 'IN_TRANSIT' },
  { listing: 22, buyer: 0, end: 'IN_TRANSIT' },
  { listing: 27, buyer: 1, end: 'DELIVERED' },
  { listing: 13, buyer: 2, end: 'AWAITING_SHIPMENT' },
  { listing: 24, buyer: 3, end: 'AWAITING_SHIPMENT' },
  { listing: 30, buyer: 0, end: 'PENDING_PAYMENT' },
  { listing: 33, buyer: 1, end: 'PENDING_PAYMENT' },
  { listing: 9, buyer: 2, end: 'CANCELLED' },
];

// Offers: [listing index, buyer index, naira amount, status after seeding]
const OFFERS = [
  [0, 1, 1700000, 'PENDING'],
  [0, 2, 1650000, 'DECLINED'],
  [6, 0, 480000, 'PENDING'],
  [11, 3, 380000, 'PENDING'],
  [19, 1, 60000, 'PENDING'],
  [23, 0, 70000, 'PENDING'],
  [28, 3, 250000, 'PENDING'],
  [34, 2, 50000, 'PENDING'],
];

// Favourites: buyer index -> listing indexes
const FAVOURITES = {
  0: [1, 6, 11, 22, 27, 40],
  1: [0, 13, 18, 33],
  2: [4, 11, 24, 28, 35],
  3: [2, 17, 21, 30, 38],
};

// Conversations: [buyer index, listing index, messages as [fromBuyer, text]]
const CONVERSATIONS = [
  [0, 0, [[true, 'Hi, is the MacBook still available?'], [false, 'Hi! Yes, it is.'], [true, 'Would you take ₦1,700,000?'], [false, 'Too low for me. I can do ₦1,780,000.']]],
  [1, 6, [[true, 'Is the S23 unlocked for all networks?'], [false, 'Yes, fully unlocked.'], [true, 'Great, can you deliver to Enugu?']]],
  [2, 12, [[true, 'Does the bike fit a 7 year old?'], [false, 'Yes, 16 inch is ideal for ages 6 to 9.']]],
  [3, 17, [[true, 'Are the shoes true to size?'], [false, 'Yes, they run true to size.'], [true, 'Thanks, I will order.']]],
  [0, 33, [[true, 'Is the air fryer still under warranty?'], [false, 'Six months left on it.']]],
];

// Withdrawals from completed sales, in naira. Each must stay within the seller's available balance.
const PAYOUT_REQUESTS = [{ seller: 0, amount: 100000 }, { seller: 1, amount: 200000 }];

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

async function call(method, path, token, body) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API}${path}`, { method, headers, body: payload });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${data?.message ?? text}`);
  return data;
}

async function signIn(email, name) {
  const { accessToken, user } = await call('POST', '/auth/google', undefined, { idToken: `dev:${email}|${name}` });
  return { token: accessToken, id: user.id };
}

// ---------------------------------------------------------------------------
// Photos: a flat colour with a lighter band, so listings look distinct without image assets.
// ---------------------------------------------------------------------------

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

function png([r, g, b], size = 240) {
  const row = Buffer.alloc(1 + size * 3);
  const raw = [];
  for (let y = 0; y < size; y++) {
    row[0] = 0;
    const band = y > size * 0.62 && y < size * 0.7;
    for (let x = 0; x < size; x++) {
      const light = band || (x > size * 0.3 && x < size * 0.5 && y > size * 0.2 && y < size * 0.45);
      const i = 1 + x * 3;
      row[i] = light ? Math.min(255, r + 60) : r;
      row[i + 1] = light ? Math.min(255, g + 60) : g;
      row[i + 2] = light ? Math.min(255, b + 60) : b;
    }
    raw.push(Buffer.from(row));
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

// ---------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------

async function main() {
  const catalogue = await call('GET', '/catalogue');
  const categoryId = (name) => {
    const c = catalogue.categories.find((x) => x.name === name);
    if (!c) throw new Error(`Unknown category ${name}`);
    return c.id;
  };
  const conditionId = (name) => {
    const c = catalogue.conditions.find((x) => x.name === name);
    if (!c) throw new Error(`Unknown condition ${name}`);
    return c.id;
  };

  const sellers = [];
  for (const s of SELLERS) {
    const session = await signIn(s.email, s.name);
    sellers.push({ ...s, ...session });
  }

  const existing = await call('GET', '/me/listings', sellers[0].token);
  if (existing.length > 0 && !force) {
    log(`Demo listings already exist for ${SELLERS[0].name} (${existing.length}). Use --force to add more.`);
    return;
  }

  // Sellers: profile, pickup address, bank account.
  for (const s of sellers) {
    await call('PATCH', '/me', s.token, { fullName: s.name, phone: s.phone });
    const pickup = await call('POST', '/me/addresses', s.token, {
      label: 'Shop', fullName: s.name, phone: s.phone, street: s.street, lga: 'Central', city: s.city, state: s.state, isDefault: true,
    });
    await call('PUT', '/me/seller-profile', s.token, { shopName: s.shop, pickupAddressId: pickup.id });
    await call('POST', '/me/bank-accounts', s.token, { bankCode: '058', accountNumber: `01${s.phone.slice(-8)}` }).catch(() => undefined);
  }

  // Buyers: profile and delivery address.
  const buyers = [];
  for (const b of BUYERS) {
    const session = await signIn(b.email, b.name);
    await call('PATCH', '/me', session.token, { fullName: b.name, phone: b.phone });
    const address = await call('POST', '/me/addresses', session.token, {
      label: 'Home', fullName: b.name, phone: b.phone, street: b.street, lga: 'Central', city: b.city, state: b.state, isDefault: true,
    });
    buyers.push({ ...b, ...session, addressId: address.id });
  }
  log(`Created ${sellers.length} sellers and ${buyers.length} buyers`);

  // Listings: create, photograph, publish. Each listing gets one or two photos.
  const listingIds = [];
  for (let i = 0; i < LISTINGS.length; i++) {
    const [sellerIndex, title, category, condition, naira, state, colour, description] = LISTINGS[i];
    const seller = sellers[sellerIndex];
    const created = await call('POST', '/listings', seller.token, {
      title,
      description,
      categoryId: categoryId(category),
      conditionId: conditionId(condition),
      priceKobo: naira * 100,
      weightGrams: 400 + ((i * 370) % 9000),
      parcelSize: naira > 150000 ? 'LARGE' : naira > 40000 ? 'MEDIUM' : 'SMALL',
      state,
      colour: colour.map((c) => c.toString(16).padStart(2, '0')).join(''),
    });
    const photoCount = i % 3 === 0 ? 2 : 1;
    for (let p = 0; p < photoCount; p++) {
      const shade = colour.map((c, k) => Math.max(0, Math.min(255, c + (p === 0 ? 0 : 35) - k * 6)));
      const form = new FormData();
      form.append('file', new Blob([png(shade)], { type: 'image/png' }), `photo-${i}-${p}.png`);
      await call('POST', `/listings/${created.id}/images`, seller.token, form);
    }
    await call('POST', `/listings/${created.id}/publish`, seller.token);
    listingIds.push(created.id);
  }
  for (const i of HIDDEN) await call('POST', `/listings/${listingIds[i]}/hide`, sellers[LISTINGS[i][0]].token);

  // Draft listings that are not published yet.
  for (const d of DRAFT_ONLY) {
    const seller = sellers[d.seller];
    await call('POST', '/listings', seller.token, {
      title: d.title,
      description: 'Still deciding on the photos. Saved as a draft.',
      categoryId: categoryId('Bags'),
      conditionId: conditionId('New'),
      priceKobo: d.price * 100,
      weightGrams: 600,
      parcelSize: 'SMALL',
      state: d.state,
    });
  }

  // Promotions. Set directly, as the Sokoni team would from the admin tools.
  const now = Date.now();
  for (const i of FEATURED) await prisma.listing.update({ where: { id: listingIds[i] }, data: { featuredAt: new Date(now - i * 3600_000) } });
  for (const i of BOOSTED) await prisma.listing.update({ where: { id: listingIds[i] }, data: { boostedUntil: new Date(now + 7 * 86_400_000) } });
  log(`Published ${listingIds.length - HIDDEN.length} listings, ${FEATURED.length} featured, ${BOOSTED.length} boosted, ${HIDDEN.length} hidden, ${DRAFT_ONLY.length} draft`);

  // Favourites.
  for (const [buyerIndex, indexes] of Object.entries(FAVOURITES)) {
    for (const i of indexes) await call('PUT', `/listings/${listingIds[i]}/favourite`, buyers[Number(buyerIndex)].token);
  }

  // Offers. Accepted offers are not used here, so they stay open for buyers to act on.
  for (const [i, buyerIndex, naira, status] of OFFERS) {
    // Offers never exceed the listed price.
    const amount = Math.min(naira, LISTINGS[i][4] - 1);
    const offer = await call('POST', `/listings/${listingIds[i]}/offers`, buyers[buyerIndex].token, { amountKobo: amount * 100 });
    if (status === 'DECLINED') await call('POST', `/offers/${offer.id}/decline`, sellers[LISTINGS[i][0]].token);
  }

  // Orders, driven through checkout, payment and shipping.
  const orderIds = [];
  for (const o of ORDERS) {
    const buyer = buyers[o.buyer];
    const listing = LISTINGS[o.listing];
    const seller = sellers[listing[0]];
    // Quotes come first: a listing is only quotable while it is active, and checkout reserves it.
    const quotes = await call('POST', '/shipping/quotes', buyer.token, { listingId: listingIds[o.listing], deliveryAddressId: buyer.addressId });
    const order = await call('POST', '/orders', buyer.token, { listingId: listingIds[o.listing] });
    await call('PATCH', `/orders/${order.id}/delivery`, buyer.token, { shippingQuoteId: quotes[0].quoteId });
    orderIds.push({ id: order.id, ...o });
    if (o.end === 'CANCELLED') {
      await call('POST', `/orders/${order.id}/cancel`, buyer.token);
      continue;
    }
    if (o.end === 'PENDING_PAYMENT') continue;

    const checkout = await call('POST', `/orders/${order.id}/payment`, buyer.token);
    await call('POST', `/dev/payments/${checkout.txRef}/complete`);
    if (o.end === 'AWAITING_SHIPMENT') continue;

    const sent = await call('POST', `/shipping/orders/${order.id}/send`, seller.token);
    if (o.end === 'LABEL_CREATED') continue;
    await call('POST', `/dev/shipments/${sent.providerShipmentId}/status`, undefined, { status: 'in-transit' });
    await call('GET', `/shipping/orders/${order.id}/tracking`, buyer.token);
    if (o.end === 'IN_TRANSIT') continue;

    await call('POST', `/dev/shipments/${sent.providerShipmentId}/status`, undefined, { status: 'delivered' });
    await call('GET', `/shipping/orders/${order.id}/tracking`, buyer.token);
    if (o.end === 'DELIVERED') continue;

    await call('POST', `/orders/${order.id}/confirm-delivery`, buyer.token);
    if (o.review) await call('POST', `/orders/${order.id}/review`, buyer.token, o.review);
  }
  log(`Created ${orderIds.length} orders across every status`);

  // Conversations and messages.
  for (const [buyerIndex, listingIndex, messages] of CONVERSATIONS) {
    const buyer = buyers[buyerIndex];
    const conversation = await call('POST', `/listings/${listingIds[listingIndex]}/conversation`, buyer.token);
    for (const [fromBuyer, text] of messages) {
      const who = fromBuyer ? buyer : sellers[LISTINGS[listingIndex][0]];
      await call('POST', `/conversations/${conversation.id}/messages`, who.token, { body: text });
    }
  }
  log(`Created ${CONVERSATIONS.length} conversations`);

  // Withdrawals for sellers with completed sales.
  for (const p of PAYOUT_REQUESTS) {
    const seller = sellers[p.seller];
    const accounts = await call('GET', '/me/bank-accounts', seller.token);
    if (accounts.length === 0) continue;
    await call('POST', '/me/payouts', seller.token, { bankAccountId: accounts[0].id, amountKobo: p.amount * 100 }).catch((error) => log('payout skipped:', error.message));
  }
  log('Demo data ready. Sign in as tunde@demo.sokoni.test or ada@demo.sokoni.test (dev sign-in).');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
