import bcrypt from "bcryptjs";
import { prismaClient, disconnectDb } from "../src/db/prisma.ts";
import { slugify } from "../src/lib/slug.ts";

// Placeholder catalogue for the luxury Assam store. Prices, stock and
// images are stand-ins to be replaced with real supplier data before
// launch. Re-running is safe: upserts are keyed on category slug and
// product SKU, and stockQuantity is only set on creation (re-seeding
// must never resurrect sold stock).

const categories = [
  { slug: "handloom-traditional-clothing", name: "Handloom & Traditional Clothing", sortOrder: 1, description: "Mekhela chadors, gamusas and dokhonas woven on Assam's traditional looms." },
  { slug: "tea-assam-grown-pantry", name: "Tea & Assam-Grown Pantry", sortOrder: 2, description: "Second-flush teas, Joha and black rice, Raja Mirchi pickle and wild honey from Assam's gardens and farms." },
  { slug: "bell-metal-brasscraft", name: "Bell-Metal & Brasscraft", sortOrder: 3, description: "Hand-cast bell-metal xorai, lota and surai from Sarthebari's artisan workshops." },
  { slug: "cane-bamboo-craft", name: "Cane & Bamboo Craft", sortOrder: 4, description: "Jaapis, lamps, baskets and trays woven from Assam's cane and bamboo." },
  { slug: "assamese-jewellery", name: "Assamese Jewellery", sortOrder: 5, description: "Gamkharu bangles and traditional gold-plated sets inspired by Assamese motifs." },
  { slug: "home-decor-heirlooms", name: "Home Decor & Heirlooms", sortOrder: 6, description: "Terracotta, clay tea sets and handloom textiles for slow, considered homes." },
];

interface SeedProduct {
  name: string;
  sku: string;
  categorySlug: string;
  price: number;
  compareAtPrice?: number;
  tags: string[];
  description: string;
  shortStory: string;
  material: string;
  originDistrict: string;
  care: string;
  stock: number;
  lowStockThreshold?: number;
  featured?: boolean;
}

const CLOTHING_CARE = "Dry clean only. Store wrapped in muslin away from moisture to protect the weave and zari.";
const PANTRY_CARE = "Store in an airtight container, cool and dry, away from sunlight.";
const METAL_CARE = "Wash with mild detergent, dry immediately. Polish occasionally with a soft cloth to keep the lustre.";
const CRAFT_CARE = "Wipe with a dry or slightly damp cloth. Keep away from prolonged moisture and direct rain.";
const JEWELLERY_CARE = "Keep in the provided pouch, away from perfume and moisture. Wipe with a soft dry cloth after use.";
const DECOR_CARE = "Wipe with a soft, dry cloth. Terracotta and clay are fragile — handle with care.";

const H = "handloom-traditional-clothing";
const P = "tea-assam-grown-pantry";
const B = "bell-metal-brasscraft";
const C = "cane-bamboo-craft";
const J = "assamese-jewellery";
const D = "home-decor-heirlooms";

const products: SeedProduct[] = [
  // --- Handloom & Traditional Clothing ---
  { name: "Golden Muga Mekhela Chador", sku: "ASM-HTC-0001", categorySlug: H, price: 18500, compareAtPrice: 22000, stock: 3, featured: true,
    tags: ["muga", "mekhela", "silk", "sualkuchi", "bridal"],
    description: "Assam's golden muga silk mekhela chador with traditional woven motifs, loom-woven in Sualkuchi.",
    shortStory: "Muga silk, prized for its natural golden sheen that deepens with age, is woven by hand in Sualkuchi — the Manchester of the East.",
    material: "Pure golden muga silk", originDistrict: "Sualkuchi", care: CLOTHING_CARE },
  { name: "Pat Silk Mekhela Chador", sku: "ASM-HTC-0002", categorySlug: H, price: 12999, stock: 5, featured: true,
    tags: ["pat silk", "mekhela", "silk", "sualkuchi"],
    description: "Mulberry pat silk mekhela chador with classic Assamese butis along the border.",
    shortStory: "Pat silk from Sualkuchi's pit looms, chosen for its lustre and the crisp drape prized for festive wear.",
    material: "Pat (mulberry) silk", originDistrict: "Sualkuchi", care: CLOTHING_CARE },
  { name: "Assamese Handloom Gamusa — Pair", sku: "ASM-HTC-0003", categorySlug: H, price: 999, stock: 40, lowStockThreshold: 10,
    tags: ["gamusa", "handloom", "cotton", "daily"],
    description: "A pair of handloom cotton gamusas with woven borders — the everyday emblem of Assamese hospitality.",
    shortStory: "Woven on household looms across the Brahmaputra valley, the gamusa is offered to guests and elders as a mark of respect.",
    material: "Handloom cotton", originDistrict: "Nagaon", care: "Machine wash cold on gentle. Dry in shade." },
  { name: "Eri Peace Silk Shawl", sku: "ASM-HTC-0004", categorySlug: H, price: 3499, stock: 12,
    tags: ["eri silk", "shawl", "peace silk", "handloom"],
    description: "Warm eri (peace) silk shawl with a soft matte finish, from expert weavers of Kokrajhar.",
    shortStory: "Eri silk is harvested without harming the silkworm — a peaceful fibre with the warmth of wool and the hand-feel of cotton.",
    material: "Eri peace silk", originDistrict: "Kokrajhar", care: CLOTHING_CARE },
  { name: "Traditional Dokhona", sku: "ASM-HTC-0005", categorySlug: H, price: 6999, stock: 6,
    tags: ["dokhona", "bodo", "handloom", "traditional"],
    description: "Traditional Bodo dokhona with vibrant woven borders, loomed in the Bodoland region.",
    shortStory: "The dokhona, wrapped gracefully around the body, carries the colours and geometry of Bodo weaving heritage.",
    material: "Cotton-silk blend", originDistrict: "Kokrajhar", care: CLOTHING_CARE },
  { name: "Cotton Mekhela Chador — Everyday", sku: "ASM-HTC-0006", categorySlug: H, price: 2999, stock: 18,
    tags: ["mekhela", "cotton", "handloom", "everyday"],
    description: "Breathable handloom cotton mekhela chador for everyday elegance in Assam's humid climate.",
    shortStory: "Cool, honest cotton woven for the rhythm of daily life — Bihu mornings, market days and long afternoons.",
    material: "Handloom cotton", originDistrict: "Barpeta", care: "Machine wash cold on gentle. Dry in shade." },

  // --- Tea & Assam-Grown Pantry ---
  { name: "Orthodox Second Flush Assam Tea — 250g", sku: "ASM-TAP-0001", categorySlug: P, price: 649, stock: 50, lowStockThreshold: 10, featured: true,
    tags: ["tea", "second flush", "orthodox", "whole leaf"],
    description: "Whole-leaf orthodox second-flush tea from a single upper-Assam estate — malty, amber and brisk.",
    shortStory: "From the misty estates of upper Assam, the summer second flush is prized for its full-bodied, honeyed cup.",
    material: "Whole-leaf black tea, 250g", originDistrict: "Dibrugarh", care: PANTRY_CARE },
  { name: "Assam Masala Tea Blend — 250g", sku: "ASM-TAP-0002", categorySlug: P, price: 399, stock: 45, lowStockThreshold: 10,
    tags: ["tea", "masala chai", "blend"],
    description: "A robust Assam CTC base blended with warming spices for a proper masala chai.",
    shortStory: "Blended for strong milk tea — the kind poured at every Assamese household, at dawn and dusk alike.",
    material: "CTC tea with spices, 250g", originDistrict: "Jorhat", care: PANTRY_CARE },
  { name: "Loose Leaf Assam Black Tea — 500g", sku: "ASM-TAP-0003", categorySlug: P, price: 899, stock: 30,
    tags: ["tea", "black tea", "loose leaf", "value pack"],
    description: "Loose-leaf Assam black tea in a 500g pack — the household staple for daily brewing.",
    shortStory: "Estate-fresh leaves from the Brahmaputra valley, plucked and rolled the orthodox way.",
    material: "Loose black tea, 500g", originDistrict: "Tinsukia", care: PANTRY_CARE },
  { name: "Joha Rice — Aromatic, 5kg", sku: "ASM-TAP-0004", categorySlug: P, price: 549, stock: 25,
    tags: ["joha rice", "aromatic rice", "nagaon", "paddy"],
    description: "GI-tagged Joha, Assam's fragrant short-grain rice, for pulaos, payasam and everyday meals.",
    shortStory: "Joha's delicate aroma has seasoned Assamese kitchens for generations — small grains, unforgettable scent.",
    material: "Joha aromatic rice, 5kg", originDistrict: "Nagaon", care: PANTRY_CARE },
  { name: "Kala (Black) Rice — 2kg", sku: "ASM-TAP-0005", categorySlug: P, price: 449, stock: 20,
    tags: ["black rice", "kala rice", "heritage grain"],
    description: "Nutrient-rich black rice with a nutty bite, grown in Assam's heritage paddies.",
    shortStory: "Once reserved for royalty, kala rice's deep purple bran and earthy flavour make it a modern heirloom grain.",
    material: "Black rice, 2kg", originDistrict: "Nalbari", care: PANTRY_CARE },
  { name: "Raja Mirchi Pickle — 200g", sku: "ASM-TAP-0006", categorySlug: P, price: 299, stock: 30,
    tags: ["raja mirchi", "bhut jolokia", "pickle", "spicy"],
    description: "Fiery pickle made from the Raja Mirchi (king chilli), among the hottest chillies in the world.",
    shortStory: "Grown in Assam's warm soils, the Raja Mirchi delivers slow-building heat beloved across the Northeast.",
    material: "Raja Mirchi chilli pickle, 200g", originDistrict: "Nagaon", care: PANTRY_CARE },
  { name: "Wild Forest Honey — 500g", sku: "ASM-TAP-0007", categorySlug: P, price: 799, stock: 18,
    tags: ["honey", "wild", "raw", "forest"],
    description: "Raw, unprocessed honey collected from forest apiaries on the edge of Assam's woodlands.",
    shortStory: "Sun-warmed hives at the forest's edge give this honey its wildflower depth — never heated, never blended.",
    material: "Raw wild honey, 500g", originDistrict: "Kaziranga fringe", care: PANTRY_CARE },

  // --- Bell-Metal & Brasscraft ---
  { name: "Bell Metal Xorai — Large", sku: "ASM-BMB-0001", categorySlug: B, price: 4999, stock: 4, featured: true,
    tags: ["xorai", "bell metal", "sarthebari", "offering", "heirloom"],
    description: "Hand-cast bell-metal xorai from Sarthebari, the centuries-old metalcraft village of Assam.",
    shortStory: "In Sarthebari, artisans still pour molten bell metal the way their ancestors did — the xorai remains Assam's sacred offering tray.",
    material: "Hand-cast bell metal", originDistrict: "Sarthebari", care: METAL_CARE },
  { name: "Bell Metal Lota", sku: "ASM-BMB-0002", categorySlug: B, price: 1899, stock: 9,
    tags: ["lota", "bell metal", "sarthebari", "vessel"],
    description: "A hand-hammered bell-metal lota for water, puja and the centre of a well-set table.",
    shortStory: "The lota's perfect curve is raised by hammer from a single sheet — no seams, just generations of practice.",
    material: "Hand-cast bell metal", originDistrict: "Sarthebari", care: METAL_CARE },
  { name: "Brass Diya Set — Pair", sku: "ASM-BMB-0003", categorySlug: B, price: 999, stock: 20, lowStockThreshold: 5,
    tags: ["diya", "brass", "puja", "festive"],
    description: "A pair of hand-turned brass diyas for namghar evenings and festive light.",
    shortStory: "Turned on the lathe and polished by hand in Sarthebari, these diyas carry the warmth of a thousand evenings.",
    material: "Hand-turned brass", originDistrict: "Sarthebari", care: METAL_CARE },
  { name: "Bell Metal Surai (Water Pot)", sku: "ASM-BMB-0004", categorySlug: B, price: 2999, stock: 6,
    tags: ["surai", "bell metal", "water pot"],
    description: "Traditional bell-metal surai that keeps drinking water naturally cool.",
    shortStory: "Kept beside the doorway in Assamese homes, the surai's cool lip has welcomed travellers for centuries.",
    material: "Hand-cast bell metal", originDistrict: "Sarthebari", care: METAL_CARE },

  // --- Cane & Bamboo Craft ---
  { name: "Jaapi — Decorative Hat", sku: "ASM-CBC-0001", categorySlug: C, price: 1299, stock: 14,
    tags: ["jaapi", "bamboo", "cane", "decor", "bihu"],
    description: "A woven bamboo-and-cane jaapi — Assam's iconic hat, made presentable for your wall.",
    shortStory: "Woven from bamboo strips and cane, the jaapi shades the paddy worker by day and crowns the Bihu dancer by night.",
    material: "Bamboo and cane", originDistrict: "Morigaon", care: CRAFT_CARE },
  { name: "Bamboo Table Lamp", sku: "ASM-CBC-0002", categorySlug: C, price: 1599, stock: 8,
    tags: ["lamp", "bamboo", "lighting", "decor"],
    description: "A soft-glowing bamboo table lamp that throws woven shadows across the room.",
    shortStory: "Split bamboo bent and bound by hand — light filtered the Assamese way, gently.",
    material: "Bamboo, cane binding", originDistrict: "Goalpara", care: CRAFT_CARE },
  { name: "Cane Storage Baskets — Set of 3", sku: "ASM-CBC-0003", categorySlug: C, price: 1299, stock: 13,
    tags: ["cane", "baskets", "storage", "home"],
    description: "Three nesting cane baskets for linens, yarn and market-fresh produce.",
    shortStory: "Cane from Assam's riverine forests, woven tight enough to hold grain, beautiful enough to hold anything.",
    material: "Woven cane", originDistrict: "Barpeta", care: CRAFT_CARE },
  { name: "Bamboo Tea Serving Tray", sku: "ASM-CBC-0004", categorySlug: C, price: 899, stock: 15,
    tags: ["tray", "bamboo", "tea", "serveware"],
    description: "A flat-woven bamboo tray sized for a teapot and six cups — chai, served properly.",
    shortStory: "In Assam, hospitality begins with tea; this tray carries the ritual from kitchen to veranda.",
    material: "Woven bamboo", originDistrict: "Darrang", care: CRAFT_CARE },

  // --- Assamese Jewellery ---
  { name: "Gold-Plated Gamkharu Bangle", sku: "ASM-AJ-0001", categorySlug: J, price: 3499, stock: 10, featured: true,
    tags: ["gamkharu", "bangle", "gold plated", "traditional"],
    description: "The iconic gamkharu — a broad, hollow bangle in gold plate with traditional engraving.",
    shortStory: "Worn since Ahom times, the gamkharu's bold curve announces itself before its wearer speaks.",
    material: "Gold-plated alloy", originDistrict: "Guwahati", care: JEWELLERY_CARE },
  { name: "Traditional Assamese Necklace Set", sku: "ASM-AJ-0002", categorySlug: J, price: 5999, stock: 5, featured: true,
    tags: ["necklace", "gold plated", "bridal", "traditional"],
    description: "A statement necklace set with earrings, modelled on heirloom Assamese bridal jewellery.",
    shortStory: "Motifs borrowed from temple jewellery of the Ahom court, made to be handed down, not just worn.",
    material: "Gold-plated alloy", originDistrict: "Guwahati", care: JEWELLERY_CARE },
  { name: "Silver Filigree Earrings", sku: "ASM-AJ-0003", categorySlug: J, price: 1999, stock: 9,
    tags: ["earrings", "silver", "filigree"],
    description: "Feather-light silver filigree earrings, each swirl soldered by hand.",
    shortStory: "Filigree — fine silver wire coaxed into lace — is among Assam's most patient crafts.",
    material: "925 silver", originDistrict: "Sualkuchi", care: JEWELLERY_CARE },

  // --- Home Decor & Heirlooms ---
  { name: "Terracotta Vase Set", sku: "ASM-HDH-0001", categorySlug: D, price: 2499, stock: 7,
    tags: ["terracotta", "vases", "pottery", "decor"],
    description: "Three wheel-thrown terracotta vases from Kumarpara, Guwahati's potter's quarter.",
    shortStory: "Kumarpara's potters have shaped river clay for generations — these vases keep that earthy lineage on your shelf.",
    material: "Fired terracotta", originDistrict: "Guwahati (Kumarpara)", care: DECOR_CARE },
  { name: "Assam Clay Tea Set — 6 Cups", sku: "ASM-HDH-0002", categorySlug: D, price: 2799, stock: 6,
    tags: ["tea set", "clay", "pottery", "serveware"],
    description: "A six-cup clay tea set with kettle, glazed inside and left earthy outside.",
    shortStory: "Clay holds the heat of second-flush tea a little longer — this set was made for slow, Assamese afternoons.",
    material: "Glazed earthenware", originDistrict: "Majuli", care: DECOR_CARE },
  { name: "Handloom Cushion Covers — Pair", sku: "ASM-HDH-0003", categorySlug: D, price: 1499, stock: 16,
    tags: ["cushion", "handloom", "cotton", "home"],
    description: "A pair of handloom cotton cushion covers with woven Assamese border motifs.",
    shortStory: "Offcuts of the loom become the softest seat in the house — weaving heritage you can lean on.",
    material: "Handloom cotton", originDistrict: "Nalbari", care: "Dry clean or gentle hand wash. Dry in shade." },
];

function placeholderImage(p: SeedProduct): string {
  return `https://placehold.co/1200x900/14261c/f5efe0/png?text=${encodeURIComponent(p.sku)}`;
}

async function main() {
  const categoryIdBySlug = new Map<string, number>();
  for (const cat of categories) {
    const row = await prismaClient.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, sortOrder: cat.sortOrder, isActive: true },
      create: cat,
    });
    categoryIdBySlug.set(cat.slug, row.id);
  }

  for (const p of products) {
    const categoryId = categoryIdBySlug.get(p.categorySlug);
    if (!categoryId) throw new Error(`Unknown category slug: ${p.categorySlug}`);
    const imageUrl = placeholderImage(p);
    const base = {
      name: p.name,
      slug: slugify(p.name),
      description: p.description,
      shortStory: p.shortStory,
      material: p.material,
      originDistrict: p.originDistrict,
      care: p.care,
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      tags: p.tags.join(","),
      categoryId,
      image_url: imageUrl,
      lowStockThreshold: p.lowStockThreshold ?? 3,
      isFeatured: p.featured ?? false,
      isActive: true,
    };

    await prismaClient.products.upsert({
      where: { sku: p.sku },
      // stockQuantity intentionally excluded on update: re-seeding must
      // never overwrite live stock levels. Adjust via PATCH /products/:id/stock.
      update: base,
      create: {
        ...base,
        sku: p.sku,
        stockQuantity: p.stock,
        images: { create: { url: imageUrl, pathname: null, sortOrder: 0 } },
        ...(p.stock > 0
          ? { stockMovements: { create: { quantityDelta: p.stock, reason: "RESTOCK" as const, note: "Opening stock (seed)" } } }
          : {}),
      },
    });
  }

  // Backfill a gallery row for any product created before images existed
  // (upsert update path above does not touch images).
  const withoutImages = await prismaClient.products.findMany({
    where: { images: { none: {} } },
    select: { id: true, image_url: true },
  });
  for (const prod of withoutImages) {
    if (prod.image_url) {
      await prismaClient.productImage.create({
        data: { productId: prod.id, url: prod.image_url, pathname: null, sortOrder: 0 },
      });
    }
  }

  // Optional admin account, only when explicitly configured via env.
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const hashed = await bcrypt.hash(adminPassword, 10);
    await prismaClient.users.upsert({
      where: { email: adminEmail },
      update: { role: "ADMIN" },
      create: { email: adminEmail, password: hashed, role: "ADMIN", name: "Store Admin" },
    });
    console.log(`Seed: admin user ${adminEmail} ensured.`);
  } else {
    console.log("Seed: SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD not set — skipping admin user (existing accounts untouched).");
  }

  const [categoryCount, productCount, movementCount] = await Promise.all([
    prismaClient.category.count(),
    prismaClient.products.count(),
    prismaClient.stockMovement.count(),
  ]);
  console.log(`Seed complete: ${categoryCount} categories, ${productCount} products, ${movementCount} stock movements.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDb();
  });
