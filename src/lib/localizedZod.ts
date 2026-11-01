import z from "zod";

type Zod = typeof z;

z.config(z.locales["en"]());

const localizedZod = z;

export { localizedZod, type Zod };
