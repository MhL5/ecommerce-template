import type { User } from "../types";

/**
 * Demo accounts. The seed creates Better Auth credential accounts for them.
 *
 *   Customer: demo@northstar.test  / demo1234
 *   Admin:    admin@northstar.test / admin1234
 *
 * The login page offers buttons that fill these in.
 */
const DEMO_ACCOUNTS = {
  customer: { email: "demo@northstar.test", password: "demo1234" },
  admin: { email: "admin@northstar.test", password: "admin1234" },
} as const;

const seedUsers: User[] = [
  {
    id: "u-demo",
    name: "Alex Morgan",
    email: DEMO_ACCOUNTS.customer.email,
    role: "customer",
    password: DEMO_ACCOUNTS.customer.password,
    createdAt: "2025-11-02T10:00:00.000Z",
  },
  {
    id: "u-admin",
    name: "Sam Rivera",
    email: DEMO_ACCOUNTS.admin.email,
    role: "admin",
    password: DEMO_ACCOUNTS.admin.password,
    createdAt: "2025-06-15T10:00:00.000Z",
  },
];

/**
 * Background shoppers so the admin's customers and orders pages have data.
 * They have no password, so nobody can sign in as them.
 */
const demoShoppers: {
  id: string;
  name: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  joined: string;
}[] = [
  {
    id: "u-c01",
    name: "Jordan Lee",
    city: "Seattle",
    region: "WA",
    postalCode: "98101",
    country: "US",
    joined: "2025-12-04",
  },
  {
    id: "u-c02",
    name: "Priya Shah",
    city: "Toronto",
    region: "ON",
    postalCode: "M5V 2T6",
    country: "CA",
    joined: "2026-01-18",
  },
  {
    id: "u-c03",
    name: "Mateo García",
    city: "Madrid",
    region: "MD",
    postalCode: "28013",
    country: "ES",
    joined: "2026-02-09",
  },
  {
    id: "u-c04",
    name: "Emma Larsen",
    city: "Stockholm",
    region: "AB",
    postalCode: "111 22",
    country: "SE",
    joined: "2026-03-22",
  },
  {
    id: "u-c05",
    name: "Kwame Mensah",
    city: "London",
    region: "LND",
    postalCode: "SE1 9SG",
    country: "GB",
    joined: "2026-04-30",
  },
  {
    id: "u-c06",
    name: "Sophie Bauer",
    city: "Berlin",
    region: "BE",
    postalCode: "10115",
    country: "DE",
    joined: "2026-05-14",
  },
  {
    id: "u-c07",
    name: "Hiro Tanaka",
    city: "Melbourne",
    region: "VIC",
    postalCode: "3000",
    country: "AU",
    joined: "2026-06-27",
  },
  {
    id: "u-c08",
    name: "Nora Okafor",
    city: "Dublin",
    region: "D",
    postalCode: "D02 X285",
    country: "IE",
    joined: "2026-08-11",
  },
];

function shopperEmail(name: string) {
  return `${name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, ".")}@example.test`;
}

seedUsers.push(
  ...demoShoppers.map((shopper): User => ({
    id: shopper.id,
    name: shopper.name,
    email: shopperEmail(shopper.name),
    role: "customer",
    password: null,
    createdAt: `${shopper.joined}T09:00:00.000Z`,
  })),
);

export { DEMO_ACCOUNTS, demoShoppers, seedUsers, shopperEmail };
