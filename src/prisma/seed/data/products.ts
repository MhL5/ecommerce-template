import type { Product, ProductOption, ProductVariant } from "../types";
import { getProductImages } from "./product-images";

type ProductInput = Omit<Product, "images">;

/** Every product ships three real photos: see `product-images.ts`. */
function withImages(input: ProductInput): Product {
  return {
    ...input,
    images: getProductImages(input.slug),
  };
}

const productInputs: ProductInput[] = [
  // Electronics
  {
    id: "p01",
    slug: "aurora-wireless-headphones",
    name: "Aurora Wireless Headphones",
    brand: "Auralis",
    categoryId: "electronics",
    description:
      "Over-ear headphones with adaptive noise cancelling, a warm tuned sound profile and memory-foam cushions you can wear all day. Fold them flat into the included case for travel.",
    highlights: [
      "Adaptive active noise cancelling",
      "40-hour battery with fast charge",
      "Multipoint Bluetooth 5.3",
      "Foldable design with hard case",
    ],
    specs: [
      { label: "Battery life", value: "Up to 40 hours" },
      { label: "Connectivity", value: "Bluetooth 5.3, USB-C audio" },
      { label: "Weight", value: "254 g" },
      { label: "Drivers", value: "40 mm dynamic" },
    ],
    price: 5_000_000,
    compareAtPrice: 6_250_000,
    rating: 4.7,
    reviewCount: 1284,
    stock: 42,
    tags: ["audio", "wireless", "noise cancelling"],
    featured: true,
    createdAt: "2026-08-14T09:00:00.000Z",
  },
  {
    id: "p02",
    slug: "pulse-smartwatch",
    name: "Pulse Smartwatch",
    brand: "Voltix",
    categoryId: "electronics",
    description:
      "A lightweight smartwatch with an always-on AMOLED display, heart-rate and sleep tracking, and GPS for runs without your phone.",
    highlights: [
      '1.4" always-on AMOLED display',
      "Built-in GPS and heart-rate sensor",
      "Water resistant to 50 m",
      "7-day battery life",
    ],
    specs: [
      { label: "Display", value: '1.4" AMOLED, 454×454' },
      { label: "Battery life", value: "Up to 7 days" },
      { label: "Water resistance", value: "5 ATM" },
      { label: "Case", value: "42 mm aluminium" },
    ],
    price: 6_220_000,
    rating: 4.4,
    reviewCount: 862,
    stock: 18,
    tags: ["wearable", "fitness", "gps"],
    featured: true,
    createdAt: "2026-09-02T09:00:00.000Z",
  },
  {
    id: "p03",
    slug: "echo-bluetooth-speaker",
    name: "Echo Portable Speaker",
    brand: "Auralis",
    categoryId: "electronics",
    description:
      "A rugged, splash-proof speaker with 360° sound that fills a room or a campsite. Pair two for stereo.",
    highlights: [
      "360° sound with passive bass radiator",
      "IP67 dust and water resistance",
      "18-hour battery",
      "Stereo pairing",
    ],
    specs: [
      { label: "Battery life", value: "Up to 18 hours" },
      { label: "Rating", value: "IP67" },
      { label: "Weight", value: "540 g" },
      { label: "Connectivity", value: "Bluetooth 5.2" },
    ],
    price: 2_250_000,
    compareAtPrice: 2_750_000,
    rating: 4.5,
    reviewCount: 540,
    stock: 64,
    tags: ["audio", "portable", "outdoor"],
    featured: false,
    createdAt: "2026-05-21T09:00:00.000Z",
  },
  {
    id: "p04",
    slug: "nova-mechanical-keyboard",
    name: "Nova Mechanical Keyboard",
    brand: "Keyform",
    categoryId: "electronics",
    description:
      "A compact 75% mechanical keyboard with hot-swappable switches, a gasket-mounted plate and PBT keycaps. Connects over USB-C, Bluetooth or 2.4 GHz.",
    highlights: [
      "Hot-swappable tactile switches",
      "Tri-mode wireless connectivity",
      "Gasket mount for a softer feel",
      "Double-shot PBT keycaps",
    ],
    specs: [
      { label: "Layout", value: "75%, 84 keys" },
      { label: "Switches", value: "Tactile, hot-swappable" },
      { label: "Battery", value: "4000 mAh" },
      { label: "Connectivity", value: "USB-C, Bluetooth, 2.4 GHz" },
    ],
    price: 3_220_000,
    rating: 4.8,
    reviewCount: 412,
    stock: 25,
    tags: ["keyboard", "desk setup", "wireless"],
    featured: true,
    createdAt: "2026-09-18T09:00:00.000Z",
  },
  {
    id: "p05",
    slug: "orbit-wireless-mouse",
    name: "Orbit Wireless Mouse",
    brand: "Keyform",
    categoryId: "electronics",
    description:
      "An ergonomic wireless mouse with a silent click, a precise 8K DPI sensor and a battery that lasts up to 70 days on a charge.",
    highlights: [
      "Silent primary clicks",
      "8000 DPI optical sensor",
      "70-day battery",
      "Works on glass",
    ],
    specs: [
      { label: "Sensor", value: "8000 DPI optical" },
      { label: "Battery life", value: "Up to 70 days" },
      { label: "Buttons", value: "6 programmable" },
      { label: "Weight", value: "99 g" },
    ],
    price: 1_480_000,
    rating: 4.3,
    reviewCount: 318,
    stock: 0,
    tags: ["mouse", "desk setup", "wireless"],
    featured: false,
    createdAt: "2026-04-09T09:00:00.000Z",
  },
  {
    id: "p06",
    slug: "lumen-4k-webcam",
    name: "Lumen 4K Webcam",
    brand: "Voltix",
    categoryId: "electronics",
    description:
      "A 4K webcam with auto-framing, low-light correction and dual noise-reducing microphones, so you look and sound sharp on every call.",
    highlights: [
      "4K at 30 fps, 1080p at 60 fps",
      "AI auto-framing",
      "Low-light correction",
      "Privacy shutter",
    ],
    specs: [
      { label: "Resolution", value: "4K / 30 fps" },
      { label: "Field of view", value: "90°" },
      { label: "Microphones", value: "Dual, noise-reducing" },
      { label: "Mount", value: "Monitor clip + tripod thread" },
    ],
    price: 3_480_000,
    compareAtPrice: 3_980_000,
    rating: 4.2,
    reviewCount: 207,
    stock: 7,
    tags: ["camera", "work from home"],
    featured: false,
    createdAt: "2026-07-01T09:00:00.000Z",
  },

  // Clothing
  {
    id: "p07",
    slug: "classic-cotton-tee",
    name: "Classic Organic Cotton Tee",
    brand: "Northfold",
    categoryId: "clothing",
    description:
      "A heavyweight crew-neck tee cut from 100% organic cotton. Pre-shrunk, garment-dyed and made to soften with every wash.",
    highlights: [
      "100% organic cotton, 220 gsm",
      "Pre-shrunk and garment-dyed",
      "Relaxed regular fit",
      "Ethically made",
    ],
    specs: [
      { label: "Material", value: "100% organic cotton" },
      { label: "Fit", value: "Regular" },
      { label: "Care", value: "Machine wash cold" },
      { label: "Sizes", value: "XS–XXL" },
    ],
    price: 800_000,
    rating: 4.6,
    reviewCount: 2210,
    stock: 120,
    tags: ["basics", "cotton", "unisex"],
    featured: true,
    createdAt: "2026-03-11T09:00:00.000Z",
  },
  {
    id: "p08",
    slug: "everyday-overshirt",
    name: "Everyday Twill Overshirt",
    brand: "Northfold",
    categoryId: "clothing",
    description:
      "A structured cotton-twill overshirt that layers over a tee in spring and under a coat in winter. Two chest pockets and corozo buttons.",
    highlights: [
      "Brushed cotton twill",
      "Two flap chest pockets",
      "Corozo buttons",
      "Boxy, layerable fit",
    ],
    specs: [
      { label: "Material", value: "100% cotton twill" },
      { label: "Fit", value: "Relaxed" },
      { label: "Care", value: "Machine wash 30°C" },
      { label: "Sizes", value: "S–XXL" },
    ],
    price: 2_220_000,
    compareAtPrice: 2_750_000,
    rating: 4.5,
    reviewCount: 389,
    stock: 34,
    tags: ["layers", "cotton"],
    featured: false,
    createdAt: "2026-09-25T09:00:00.000Z",
  },
  {
    id: "p09",
    slug: "merino-crew-sweater",
    name: "Merino Crew Sweater",
    brand: "Fjell & Co",
    categoryId: "clothing",
    description:
      "Fine-gauge extra-fine merino that regulates temperature, resists odour and stays soft against the skin. A wardrobe staple for three seasons.",
    highlights: [
      "Extra-fine 18.5 micron merino",
      "Naturally odour resistant",
      "Fine-gauge knit",
      "Ribbed cuffs and hem",
    ],
    specs: [
      { label: "Material", value: "100% merino wool" },
      { label: "Fit", value: "Regular" },
      { label: "Care", value: "Hand wash or wool cycle" },
      { label: "Sizes", value: "XS–XL" },
    ],
    price: 2_980_000,
    rating: 4.7,
    reviewCount: 645,
    stock: 22,
    tags: ["knitwear", "wool"],
    featured: true,
    createdAt: "2026-10-01T09:00:00.000Z",
  },
  {
    id: "p10",
    slug: "relaxed-jogger-pants",
    name: "Relaxed Fleece Joggers",
    brand: "Fjell & Co",
    categoryId: "clothing",
    description:
      "Brushed-back fleece joggers with a tapered leg, deep pockets and an adjustable drawcord waist. Built for lounging and errands alike.",
    highlights: [
      "Brushed-back cotton fleece",
      "Tapered leg with cuffs",
      "Zip back pocket",
      "Adjustable drawcord",
    ],
    specs: [
      { label: "Material", value: "80% cotton, 20% recycled polyester" },
      { label: "Fit", value: "Tapered" },
      { label: "Care", value: "Machine wash cold" },
      { label: "Sizes", value: "XS–XXL" },
    ],
    price: 1_620_000,
    rating: 4.4,
    reviewCount: 931,
    stock: 58,
    tags: ["loungewear", "cotton"],
    featured: false,
    createdAt: "2026-06-17T09:00:00.000Z",
  },
  {
    id: "p11",
    slug: "canvas-low-top-sneakers",
    name: "Canvas Low-Top Sneakers",
    brand: "Strider",
    categoryId: "clothing",
    description:
      "Timeless low-tops with an organic-canvas upper, a natural rubber cupsole and a cushioned cork footbed.",
    highlights: [
      "Organic cotton canvas upper",
      "Natural rubber cupsole",
      "Cork and latex footbed",
      "Recycled laces",
    ],
    specs: [
      { label: "Upper", value: "Organic canvas" },
      { label: "Sole", value: "Natural rubber" },
      { label: "Fit", value: "True to size" },
      { label: "Sizes", value: "EU 36–47" },
    ],
    price: 1_950_000,
    rating: 4.3,
    reviewCount: 1022,
    stock: 46,
    tags: ["shoes", "canvas", "unisex"],
    featured: false,
    createdAt: "2026-02-20T09:00:00.000Z",
  },
  {
    id: "p12",
    slug: "ribbed-wool-beanie",
    name: "Ribbed Wool Beanie",
    brand: "Fjell & Co",
    categoryId: "clothing",
    description:
      "A chunky ribbed beanie in a soft wool blend with a fold-over cuff. Warm without being itchy.",
    highlights: [
      "Soft wool–cashmere blend",
      "Fold-over cuff",
      "One size fits most",
      "Made in Portugal",
    ],
    specs: [
      { label: "Material", value: "70% wool, 30% cashmere" },
      { label: "Size", value: "One size" },
      { label: "Care", value: "Hand wash" },
      { label: "Origin", value: "Portugal" },
    ],
    price: 880_000,
    compareAtPrice: 1_120_000,
    rating: 4.8,
    reviewCount: 274,
    stock: 3,
    tags: ["winter", "wool", "hats"],
    featured: false,
    createdAt: "2026-10-10T09:00:00.000Z",
  },

  // Home & Kitchen
  {
    id: "p13",
    slug: "pour-over-coffee-set",
    name: "Pour-Over Coffee Set",
    brand: "Hearth",
    categoryId: "home-kitchen",
    description:
      "Everything for a clean, bright cup: a ceramic dripper, a borosilicate carafe and 100 unbleached filters.",
    highlights: [
      "Ceramic V-shaped dripper",
      "600 ml borosilicate carafe",
      "100 unbleached paper filters",
      "Dishwasher safe",
    ],
    specs: [
      { label: "Capacity", value: "600 ml" },
      { label: "Materials", value: "Ceramic, borosilicate glass" },
      { label: "Includes", value: "Dripper, carafe, 100 filters" },
      { label: "Care", value: "Dishwasher safe" },
    ],
    price: 1_350_000,
    rating: 4.7,
    reviewCount: 488,
    stock: 31,
    tags: ["coffee", "kitchen"],
    featured: true,
    createdAt: "2026-08-03T09:00:00.000Z",
  },
  {
    id: "p14",
    slug: "stoneware-dinnerware-set",
    name: "Stoneware Dinnerware Set",
    brand: "Hearth",
    categoryId: "home-kitchen",
    description:
      "A 12-piece reactive-glaze stoneware set for four: dinner plates, side plates and bowls. Each piece varies slightly in tone.",
    highlights: [
      "12 pieces, serves four",
      "Reactive glaze — no two alike",
      "Microwave and dishwasher safe",
      "Chip-resistant stoneware",
    ],
    specs: [
      { label: "Pieces", value: "12" },
      { label: "Material", value: "Stoneware" },
      { label: "Care", value: "Dishwasher and microwave safe" },
      { label: "Dinner plate", value: "27 cm" },
    ],
    price: 3_220_000,
    compareAtPrice: 4_220_000,
    rating: 4.6,
    reviewCount: 156,
    stock: 12,
    tags: ["tableware", "ceramics"],
    featured: false,
    createdAt: "2026-06-05T09:00:00.000Z",
  },
  {
    id: "p15",
    slug: "linen-duvet-cover",
    name: "Stonewashed Linen Duvet Cover",
    brand: "Haven",
    categoryId: "home-kitchen",
    description:
      "Breathable European flax linen, stonewashed for a lived-in softness from the first night. Includes two matching pillowcases.",
    highlights: [
      "100% European flax linen",
      "Stonewashed for softness",
      "Two pillowcases included",
      "Hidden button closure",
    ],
    specs: [
      { label: "Material", value: "100% linen" },
      { label: "Size", value: "Queen, 230 × 220 cm" },
      { label: "Includes", value: "Duvet cover, 2 pillowcases" },
      { label: "Care", value: "Machine wash 40°C" },
    ],
    price: 4_720_000,
    rating: 4.5,
    reviewCount: 302,
    stock: 15,
    tags: ["bedroom", "linen"],
    featured: true,
    createdAt: "2026-07-22T09:00:00.000Z",
  },
  {
    id: "p16",
    slug: "cast-iron-skillet",
    name: "Pre-Seasoned Cast Iron Skillet",
    brand: "Hearth",
    categoryId: "home-kitchen",
    description:
      "A 26 cm cast iron skillet that sears, bakes and lasts a lifetime. Pre-seasoned with flaxseed oil and ready to cook.",
    highlights: [
      "Pre-seasoned and ready to use",
      "Works on all hobs incl. induction",
      "Oven safe to 260°C",
      "Helper handle",
    ],
    specs: [
      { label: "Diameter", value: "26 cm" },
      { label: "Weight", value: "2.4 kg" },
      { label: "Hob", value: "All, including induction" },
      { label: "Oven safe", value: "Up to 260°C" },
    ],
    price: 1_220_000,
    rating: 4.9,
    reviewCount: 1760,
    stock: 80,
    tags: ["cookware", "kitchen"],
    featured: false,
    createdAt: "2026-01-14T09:00:00.000Z",
  },
  {
    id: "p17",
    slug: "electric-gooseneck-kettle",
    name: "Electric Gooseneck Kettle",
    brand: "Hearth",
    categoryId: "home-kitchen",
    description:
      "Precise pour control and temperature presets from 40–100°C for coffee and tea. Holds temperature for up to an hour.",
    highlights: [
      "Variable temperature 40–100°C",
      "Hold mode up to 60 minutes",
      "Precision gooseneck spout",
      "Stainless steel body",
    ],
    specs: [
      { label: "Capacity", value: "0.9 L" },
      { label: "Power", value: "1200 W" },
      { label: "Material", value: "Stainless steel" },
      { label: "Temperature", value: "40–100°C" },
    ],
    price: 2_480_000,
    compareAtPrice: 2_980_000,
    rating: 4.6,
    reviewCount: 699,
    stock: 0,
    tags: ["coffee", "tea", "kitchen"],
    featured: false,
    createdAt: "2026-05-02T09:00:00.000Z",
  },
  {
    id: "p18",
    slug: "arc-desk-lamp",
    name: "Arc LED Desk Lamp",
    brand: "Lumen & Co",
    categoryId: "home-kitchen",
    description:
      "A dimmable LED desk lamp with adjustable colour temperature and a weighted base. Gentle on the eyes for late-night work.",
    highlights: [
      "Stepless dimming",
      "2700–6500 K colour temperature",
      "Flicker-free LED",
      "USB-C charging port in base",
    ],
    specs: [
      { label: "Brightness", value: "Up to 800 lm" },
      { label: "Colour temperature", value: "2700–6500 K" },
      { label: "Power", value: "12 W" },
      { label: "Height", value: "45 cm" },
    ],
    price: 1_980_000,
    rating: 4.4,
    reviewCount: 233,
    stock: 27,
    tags: ["lighting", "desk setup"],
    featured: false,
    createdAt: "2026-09-08T09:00:00.000Z",
  },

  // Sports & Outdoors
  {
    id: "p19",
    slug: "trail-running-shoes",
    name: "Ridge Trail Running Shoes",
    brand: "Strider",
    categoryId: "sports-outdoors",
    description:
      "Grippy, protective and light. A rock plate and 5 mm lugs keep you steady on technical ground, while a responsive foam keeps the miles easy.",
    highlights: [
      "5 mm multidirectional lugs",
      "Flexible rock plate",
      "Responsive EVA midsole",
      "Gusseted tongue keeps debris out",
    ],
    specs: [
      { label: "Drop", value: "6 mm" },
      { label: "Weight", value: "290 g (EU 42)" },
      { label: "Lug depth", value: "5 mm" },
      { label: "Sizes", value: "EU 36–48" },
    ],
    price: 3_620_000,
    compareAtPrice: 4_120_000,
    rating: 4.6,
    reviewCount: 811,
    stock: 38,
    tags: ["running", "trail", "shoes"],
    featured: true,
    createdAt: "2026-08-28T09:00:00.000Z",
  },
  {
    id: "p20",
    slug: "pro-yoga-mat",
    name: "Pro Grip Yoga Mat",
    brand: "Peakform",
    categoryId: "sports-outdoors",
    description:
      "A 5 mm natural rubber mat with a polyurethane top layer that grips even when you sweat. Alignment lines help with positioning.",
    highlights: [
      "Natural rubber base",
      "Sweat-proof PU grip layer",
      "Laser-etched alignment lines",
      "Carry strap included",
    ],
    specs: [
      { label: "Thickness", value: "5 mm" },
      { label: "Size", value: "183 × 68 cm" },
      { label: "Weight", value: "2.5 kg" },
      { label: "Material", value: "Natural rubber, PU" },
    ],
    price: 2_200_000,
    rating: 4.7,
    reviewCount: 1342,
    stock: 50,
    tags: ["yoga", "training"],
    featured: false,
    createdAt: "2026-04-23T09:00:00.000Z",
  },
  {
    id: "p21",
    slug: "insulated-steel-bottle",
    name: "Insulated Steel Bottle 750 ml",
    brand: "Peakform",
    categoryId: "sports-outdoors",
    description:
      "Double-wall vacuum insulation keeps drinks cold for 24 hours or hot for 12. Leak-proof lid with a carry loop.",
    highlights: [
      "Cold 24 h / hot 12 h",
      "18/8 stainless steel",
      "Leak-proof lid",
      "Fits most cup holders",
    ],
    specs: [
      { label: "Capacity", value: "750 ml" },
      { label: "Material", value: "18/8 stainless steel" },
      { label: "Weight", value: "380 g" },
      { label: "BPA free", value: "Yes" },
    ],
    price: 850_000,
    rating: 4.8,
    reviewCount: 2876,
    stock: 140,
    tags: ["hydration", "outdoor"],
    featured: false,
    createdAt: "2026-03-30T09:00:00.000Z",
  },
  {
    id: "p22",
    slug: "summit-hiking-backpack",
    name: "Summit 30L Hiking Backpack",
    brand: "Ridgeline",
    categoryId: "sports-outdoors",
    description:
      "A ventilated 30-litre daypack with an adjustable back system, hip-belt pockets and an integrated rain cover.",
    highlights: [
      "Ventilated trampoline back panel",
      "Integrated rain cover",
      "Hydration sleeve",
      "Hip-belt pockets",
    ],
    specs: [
      { label: "Volume", value: "30 L" },
      { label: "Weight", value: "1.1 kg" },
      { label: "Material", value: "Recycled ripstop nylon" },
      { label: "Back length", value: "Adjustable, 42–52 cm" },
    ],
    price: 3_980_000,
    rating: 4.5,
    reviewCount: 404,
    stock: 19,
    tags: ["hiking", "bags", "outdoor"],
    featured: true,
    createdAt: "2026-07-12T09:00:00.000Z",
  },
  {
    id: "p23",
    slug: "adjustable-dumbbell-pair",
    name: "Adjustable Dumbbell Pair",
    brand: "Peakform",
    categoryId: "sports-outdoors",
    description:
      "Replace a rack of weights with one pair. Twist the dial to choose from 2–24 kg in seconds.",
    highlights: [
      "2–24 kg per dumbbell",
      "15 weight settings",
      "Quick-twist selector dial",
      "Storage trays included",
    ],
    specs: [
      { label: "Weight range", value: "2–24 kg each" },
      { label: "Increments", value: "15 settings" },
      { label: "Includes", value: "2 dumbbells, 2 trays" },
      { label: "Warranty", value: "2 years" },
    ],
    price: 8_720_000,
    compareAtPrice: 9_980_000,
    rating: 4.6,
    reviewCount: 588,
    stock: 6,
    tags: ["strength", "training", "home gym"],
    featured: false,
    createdAt: "2026-02-08T09:00:00.000Z",
  },
  {
    id: "p24",
    slug: "two-person-camping-tent",
    name: "Two-Person Backpacking Tent",
    brand: "Ridgeline",
    categoryId: "sports-outdoors",
    description:
      "A freestanding three-season tent that pitches in minutes, with two doors, two vestibules and a packed weight under 2 kg.",
    highlights: [
      "Freestanding, pitches in 5 minutes",
      "Two doors and vestibules",
      "3000 mm waterproof flysheet",
      "Packed weight 1.9 kg",
    ],
    specs: [
      { label: "Capacity", value: "2 people" },
      { label: "Seasons", value: "3" },
      { label: "Packed weight", value: "1.9 kg" },
      { label: "Waterproofing", value: "3000 mm HH" },
    ],
    price: 6_980_000,
    rating: 4.4,
    reviewCount: 129,
    stock: 9,
    tags: ["camping", "outdoor"],
    featured: false,
    createdAt: "2026-06-26T09:00:00.000Z",
  },

  // Beauty
  {
    id: "p25",
    slug: "hydrating-face-serum",
    name: "Hydrating Hyaluronic Serum",
    brand: "Solstice",
    categoryId: "beauty",
    description:
      "A lightweight serum with three weights of hyaluronic acid and panthenol to plump and calm skin. Fragrance free.",
    highlights: [
      "Multi-weight hyaluronic acid",
      "Vitamin B5 (panthenol)",
      "Fragrance free",
      "Suitable for sensitive skin",
    ],
    specs: [
      { label: "Size", value: "30 ml" },
      { label: "Skin type", value: "All, incl. sensitive" },
      { label: "Key ingredients", value: "Hyaluronic acid, panthenol" },
      { label: "Vegan", value: "Yes" },
    ],
    price: 700_000,
    rating: 4.6,
    reviewCount: 3120,
    stock: 210,
    tags: ["skincare", "serum", "vegan"],
    featured: true,
    createdAt: "2026-09-12T09:00:00.000Z",
  },
  {
    id: "p26",
    slug: "daily-mineral-sunscreen",
    name: "Daily Mineral Sunscreen SPF 50",
    brand: "Solstice",
    categoryId: "beauty",
    description:
      "A sheer zinc-oxide sunscreen that leaves no white cast. Broad-spectrum SPF 50 that wears well under make-up.",
    highlights: [
      "Broad-spectrum SPF 50",
      "Sheer zinc oxide, no white cast",
      "Reef-friendly formula",
      "Works under make-up",
    ],
    specs: [
      { label: "Size", value: "50 ml" },
      { label: "SPF", value: "50, broad spectrum" },
      { label: "Filter", value: "Zinc oxide" },
      { label: "Finish", value: "Satin" },
    ],
    price: 600_000,
    compareAtPrice: 750_000,
    rating: 4.5,
    reviewCount: 1488,
    stock: 95,
    tags: ["skincare", "spf"],
    featured: false,
    createdAt: "2026-05-15T09:00:00.000Z",
  },
  {
    id: "p27",
    slug: "botanical-repair-shampoo",
    name: "Botanical Repair Shampoo",
    brand: "Verdant",
    categoryId: "beauty",
    description:
      "A sulfate-free shampoo with oat protein and rosemary that cleans gently and strengthens dry, coloured hair.",
    highlights: [
      "Sulfate and silicone free",
      "Oat protein and rosemary",
      "Colour safe",
      "Refillable aluminium bottle",
    ],
    specs: [
      { label: "Size", value: "300 ml" },
      { label: "Hair type", value: "Dry, coloured" },
      { label: "Scent", value: "Rosemary & cedar" },
      { label: "Vegan", value: "Yes" },
    ],
    price: 550_000,
    rating: 4.3,
    reviewCount: 712,
    stock: 70,
    tags: ["haircare", "vegan"],
    featured: false,
    createdAt: "2026-04-02T09:00:00.000Z",
  },
  {
    id: "p28",
    slug: "soft-bristle-makeup-brushes",
    name: "Soft-Bristle Make-up Brush Set",
    brand: "Velora",
    categoryId: "beauty",
    description:
      "Seven essential brushes with ultra-soft synthetic bristles and bamboo handles, in a roll-up vegan-leather case.",
    highlights: [
      "7 essential brushes",
      "Cruelty-free synthetic bristles",
      "Bamboo handles",
      "Roll-up travel case",
    ],
    specs: [
      { label: "Pieces", value: "7 brushes + case" },
      { label: "Bristles", value: "Synthetic" },
      { label: "Handles", value: "Bamboo" },
      { label: "Cruelty free", value: "Yes" },
    ],
    price: 980_000,
    rating: 4.4,
    reviewCount: 455,
    stock: 44,
    tags: ["make-up", "tools"],
    featured: false,
    createdAt: "2026-08-19T09:00:00.000Z",
  },
  {
    id: "p29",
    slug: "botanical-facial-oil",
    name: "Night Botanical Facial Oil",
    brand: "Verdant",
    categoryId: "beauty",
    description:
      "A nourishing blend of squalane, rosehip and jojoba oils that restores skin overnight without clogging pores.",
    highlights: [
      "Squalane, rosehip and jojoba",
      "Non-comedogenic",
      "Cold-pressed oils",
      "Glass dropper bottle",
    ],
    specs: [
      { label: "Size", value: "30 ml" },
      { label: "Skin type", value: "Dry, normal" },
      { label: "Key ingredients", value: "Squalane, rosehip oil" },
      { label: "Vegan", value: "Yes" },
    ],
    price: 900_000,
    compareAtPrice: 1_050_000,
    rating: 4.7,
    reviewCount: 268,
    stock: 4,
    tags: ["skincare", "vegan"],
    featured: false,
    createdAt: "2026-10-05T09:00:00.000Z",
  },
  {
    id: "p30",
    slug: "cedar-eau-de-parfum",
    name: "Cedar & Fig Eau de Parfum",
    brand: "Velora",
    categoryId: "beauty",
    description:
      "A warm, woody fragrance with notes of green fig, cedarwood and a soft musk base. Long-lasting without being loud.",
    highlights: [
      "Top: green fig, bergamot",
      "Heart: cedarwood, iris",
      "Base: musk, vetiver",
      "8–10 hour wear",
    ],
    specs: [
      { label: "Size", value: "50 ml" },
      { label: "Concentration", value: "Eau de parfum" },
      { label: "Family", value: "Woody" },
      { label: "Longevity", value: "8–10 hours" },
    ],
    price: 2_380_000,
    rating: 4.5,
    reviewCount: 190,
    stock: 23,
    tags: ["fragrance"],
    featured: true,
    createdAt: "2026-09-29T09:00:00.000Z",
  },

  // Accessories
  {
    id: "p31",
    slug: "leather-bifold-wallet",
    name: "Slim Leather Bifold Wallet",
    brand: "Atelier Ro",
    categoryId: "accessories",
    description:
      "A slim bifold in full-grain vegetable-tanned leather that develops a rich patina. Holds 8 cards and folded notes.",
    highlights: [
      "Full-grain veg-tan leather",
      "Holds 8 cards + notes",
      "RFID-blocking lining",
      "Hand-stitched edges",
    ],
    specs: [
      { label: "Material", value: "Full-grain leather" },
      { label: "Capacity", value: "8 cards" },
      { label: "Size", value: "11 × 9 cm" },
      { label: "RFID blocking", value: "Yes" },
    ],
    price: 1_720_000,
    rating: 4.6,
    reviewCount: 538,
    stock: 37,
    tags: ["leather", "wallets"],
    featured: false,
    createdAt: "2026-03-03T09:00:00.000Z",
  },
  {
    id: "p32",
    slug: "polarized-sunglasses",
    name: "Polarized Acetate Sunglasses",
    brand: "Atelier Ro",
    categoryId: "accessories",
    description:
      "Hand-polished acetate frames with polarized, UV400 lenses that cut glare on water and roads.",
    highlights: [
      "Polarized UV400 lenses",
      "Hand-polished acetate frame",
      "Five-barrel hinges",
      "Includes case and cloth",
    ],
    specs: [
      { label: "Lens", value: "Polarized, UV400" },
      { label: "Frame", value: "Acetate" },
      { label: "Lens width", value: "51 mm" },
      { label: "Includes", value: "Case, cloth" },
    ],
    price: 3_120_000,
    compareAtPrice: 3_750_000,
    rating: 4.4,
    reviewCount: 221,
    stock: 14,
    tags: ["eyewear", "summer"],
    featured: true,
    createdAt: "2026-06-11T09:00:00.000Z",
  },
  {
    id: "p33",
    slug: "minimalist-field-watch",
    name: "Minimalist Field Watch",
    brand: "Tempo",
    categoryId: "accessories",
    description:
      "A 38 mm field watch with a sapphire crystal, Japanese quartz movement and a quick-release leather strap.",
    highlights: [
      "Sapphire crystal",
      "Japanese quartz movement",
      "Quick-release leather strap",
      "Water resistant to 100 m",
    ],
    specs: [
      { label: "Case", value: "38 mm stainless steel" },
      { label: "Movement", value: "Japanese quartz" },
      { label: "Crystal", value: "Sapphire" },
      { label: "Water resistance", value: "10 ATM" },
    ],
    price: 4_720_000,
    rating: 4.8,
    reviewCount: 347,
    stock: 11,
    tags: ["watches", "leather"],
    featured: false,
    createdAt: "2026-08-08T09:00:00.000Z",
  },
  {
    id: "p34",
    slug: "waxed-canvas-tote",
    name: "Waxed Canvas Tote",
    brand: "Atelier Ro",
    categoryId: "accessories",
    description:
      'A roomy tote in water-resistant waxed canvas with leather handles and an inside zip pocket. Fits a 15" laptop.',
    highlights: [
      "Water-resistant waxed canvas",
      "Leather handles",
      "Interior zip pocket",
      'Fits a 15" laptop',
    ],
    specs: [
      { label: "Material", value: "Waxed cotton canvas, leather" },
      { label: "Size", value: "40 × 36 × 14 cm" },
      { label: "Laptop", value: 'Up to 15"' },
      { label: "Closure", value: "Magnetic snap" },
    ],
    price: 2_450_000,
    rating: 4.5,
    reviewCount: 296,
    stock: 28,
    tags: ["bags", "canvas"],
    featured: false,
    createdAt: "2026-05-28T09:00:00.000Z",
  },
  {
    id: "p35",
    slug: "everyday-leather-belt",
    name: "Everyday Leather Belt",
    brand: "Atelier Ro",
    categoryId: "accessories",
    description:
      "A 35 mm belt cut from a single strip of bridle leather with a solid brass buckle. Built to outlast your jeans.",
    highlights: [
      "Single-strip bridle leather",
      "Solid brass buckle",
      "Screw-fastened for easy resizing",
      "Lifetime guarantee",
    ],
    specs: [
      { label: "Width", value: "35 mm" },
      { label: "Material", value: "Bridle leather" },
      { label: "Buckle", value: "Solid brass" },
      { label: "Sizes", value: "80–110 cm" },
    ],
    price: 1_380_000,
    rating: 4.7,
    reviewCount: 183,
    stock: 0,
    tags: ["leather", "belts"],
    featured: false,
    createdAt: "2026-01-27T09:00:00.000Z",
  },
  {
    id: "p36",
    slug: "sterling-pendant-necklace",
    name: "Sterling Silver Pendant Necklace",
    brand: "Tempo",
    categoryId: "accessories",
    description:
      "A delicate recycled sterling silver chain with a small hammered disc pendant. Adjustable between 40 and 45 cm.",
    highlights: [
      "Recycled 925 sterling silver",
      "Hand-hammered pendant",
      "Adjustable 40–45 cm",
      "Gift box included",
    ],
    specs: [
      { label: "Material", value: "925 sterling silver" },
      { label: "Length", value: "40–45 cm" },
      { label: "Pendant", value: "12 mm disc" },
      { label: "Includes", value: "Gift box" },
    ],
    price: 1_850_000,
    compareAtPrice: 2_220_000,
    rating: 4.6,
    reviewCount: 142,
    stock: 20,
    tags: ["jewellery", "gifts"],
    featured: false,
    createdAt: "2026-10-14T09:00:00.000Z",
  },
];

/**
 * Products sold in options. Their `stock` is split across the variants;
 * the listed titles start sold out.
 */
const variantPlans: Record<
  string,
  { options: ProductOption[]; soldOut?: string[] }
> = {
  p07: {
    options: [
      {
        name: "Color",
        values: [
          { value: "White", swatch: "#f5f5f4" },
          { value: "Black", swatch: "#1c1917" },
          { value: "Navy", swatch: "#1e3a8a" },
        ],
      },
      {
        name: "Size",
        values: [
          { value: "S" },
          { value: "M" },
          { value: "L" },
          { value: "XL" },
        ],
      },
    ],
    soldOut: ["Navy / XL"],
  },
  p09: {
    options: [
      {
        name: "Color",
        values: [
          { value: "Oatmeal", swatch: "#d6cbb5" },
          { value: "Charcoal", swatch: "#3f3f46" },
        ],
      },
      {
        name: "Size",
        values: [{ value: "S" }, { value: "M" }, { value: "L" }],
      },
    ],
    soldOut: ["Charcoal / L"],
  },
  p19: {
    options: [
      {
        name: "Size",
        values: ["US 8", "US 9", "US 10", "US 11", "US 12"].map((value) => ({
          value,
        })),
      },
    ],
    soldOut: ["US 12"],
  },
};

function slugifyValue(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Every combination of option values as a variant. `product.stock` is split
 * evenly across the variants that aren't listed in `soldOut`.
 */
function buildVariants(
  product: Pick<Product, "id" | "stock">,
  options: ProductOption[],
  soldOut: string[] = [],
): ProductVariant[] {
  const combos = options.reduce<string[][]>(
    (acc, option) =>
      acc.flatMap((combo) => option.values.map((v) => [...combo, v.value])),
    [[]],
  );
  const titleOf = (values: string[]) => values.join(" / ");
  let available = combos.filter((c) => !soldOut.includes(titleOf(c))).length;
  let remaining = product.stock;

  return combos.map((values) => {
    const title = titleOf(values);
    const stock = soldOut.includes(title)
      ? 0
      : Math.ceil(remaining / Math.max(1, available--));
    remaining -= stock;
    const suffix = values.map(slugifyValue).join("-");
    return {
      id: `${product.id}-${suffix}`,
      title,
      values,
      sku: `NS-${product.id.toUpperCase()}-${suffix.toUpperCase()}`,
      stock,
    };
  });
}

function withVariants(product: Product): Product {
  const plan = variantPlans[product.id];
  if (!plan) return product;
  return {
    ...product,
    options: plan.options,
    variants: buildVariants(product, plan.options, plan.soldOut),
  };
}

const products: Product[] = productInputs.map(withImages).map(withVariants);

export { products };
