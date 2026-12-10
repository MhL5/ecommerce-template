import type { OrderAddress, User } from "../types";

/**
 * Demo accounts. Accounts are identified by their mobile number (ADR 0002);
 * the email is an optional profile field.
 *
 *   Customer: 09121111111 / password demo1234
 *   Admin:    09120000000 / password admin1234
 *
 * In development the fake SMS provider's Verification Code is always
 * `SMS_FAKE_CODE` (11111), and the login page's demo buttons sign in with it.
 * The passwords work everywhere.
 */
const DEMO_ACCOUNTS = {
  customer: {
    mobile: "09121111111",
    email: "demo@northstar.test",
    password: "demo1234",
  },
  admin: {
    mobile: "09120000000",
    email: "admin@northstar.test",
    password: "admin1234",
  },
} as const;

const seedUsers: User[] = [
  {
    id: "u-demo",
    name: "Alex Morgan",
    mobile: DEMO_ACCOUNTS.customer.mobile,
    email: DEMO_ACCOUNTS.customer.email,
    role: "customer",
    password: DEMO_ACCOUNTS.customer.password,
    createdAt: "2025-11-02T10:00:00.000Z",
  },
  {
    id: "u-admin",
    name: "Sam Rivera",
    mobile: DEMO_ACCOUNTS.admin.mobile,
    email: DEMO_ACCOUNTS.admin.email,
    role: "admin",
    password: DEMO_ACCOUNTS.admin.password,
    createdAt: "2025-06-15T10:00:00.000Z",
  },
];

/**
 * Background shoppers so the admin's customers and orders pages have data.
 * Their mobile number is the one on their address. They have no password,
 * so outside development (where any seeded number signs in with the fake
 * code) nobody can sign in as them.
 */
const demoShoppers: {
  id: string;
  name: string;
  /** Their saved home address and the one their seeded orders ship to. */
  address: Omit<OrderAddress, "recipientName">;
  joined: string;
}[] = [
  {
    id: "u-c01",
    name: "Jordan Lee",
    address: {
      recipientMobile: "09121234501",
      province: "تهران",
      city: "تهران",
      streetAddress:
        "خیابان ولیعصر، بالاتر از پارک ساعی، کوچه نیلوفر، پلاک ۱۲، واحد ۳",
      postalCode: "1511734581",
    },
    joined: "2025-12-04",
  },
  {
    id: "u-c02",
    name: "Priya Shah",
    address: {
      recipientMobile: "09131234502",
      province: "اصفهان",
      city: "اصفهان",
      streetAddress: "خیابان چهارباغ بالا، کوچه ارغوان، پلاک ۸",
      postalCode: "8174673145",
    },
    joined: "2026-01-18",
  },
  {
    id: "u-c03",
    name: "Mateo García",
    address: {
      recipientMobile: "09151234503",
      province: "خراسان رضوی",
      city: "مشهد",
      streetAddress: "بلوار سجاد، سجاد ۱۴، پلاک ۲۷، طبقه دوم",
      postalCode: "9187654312",
    },
    joined: "2026-02-09",
  },
  {
    id: "u-c04",
    name: "Emma Larsen",
    address: {
      recipientMobile: "09171234504",
      province: "فارس",
      city: "شیراز",
      streetAddress: "خیابان زند، کوچه ۱۸، پلاک ۵",
      postalCode: "7134857961",
    },
    joined: "2026-03-22",
  },
  {
    id: "u-c05",
    name: "Kwame Mensah",
    address: {
      recipientMobile: "09141234505",
      province: "آذربایجان شرقی",
      city: "تبریز",
      streetAddress: "خیابان امام، کوچه شهید بهشتی، پلاک ۴۱",
      postalCode: "5163745893",
    },
    joined: "2026-04-30",
  },
  {
    id: "u-c06",
    name: "Sophie Bauer",
    address: {
      recipientMobile: "09121234506",
      province: "البرز",
      city: "کرج",
      streetAddress: "گوهردشت، بلوار موذن، خیابان ۱۲ غربی، پلاک ۹، واحد ۶",
      postalCode: "3197649375",
    },
    joined: "2026-05-14",
  },
  {
    id: "u-c07",
    name: "Hiro Tanaka",
    address: {
      recipientMobile: "09111234507",
      province: "گیلان",
      city: "رشت",
      streetAddress: "خیابان معلم، کوچه گلباران، پلاک ۳",
      postalCode: "4193815647",
    },
    joined: "2026-06-27",
  },
  {
    id: "u-c08",
    name: "Nora Okafor",
    address: {
      recipientMobile: "09131234508",
      province: "یزد",
      city: "یزد",
      streetAddress: "بلوار جمهوری، کوچه ۱۵، پلاک ۲۲",
      postalCode: "8915834761",
    },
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
    mobile: shopper.address.recipientMobile,
    email: shopperEmail(shopper.name),
    role: "customer",
    password: null,
    createdAt: `${shopper.joined}T09:00:00.000Z`,
  })),
);

export { DEMO_ACCOUNTS, demoShoppers, seedUsers, shopperEmail };
