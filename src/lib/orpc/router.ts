import { os } from "@orpc/server";
import * as z from "zod";

const PLANETS = [
  { id: 1, name: "Earth", description: "Home, for now" },
  { id: 2, name: "Mars", description: "The backup plan" },
  { id: 3, name: "Venus", description: "Pretty from a distance" },
];

const listPlanets = os.handler(async () => {
  // replace with your database query
  return PLANETS;
});

const planetFeed = os.handler(async function* ({ signal }) {
  const names = ["Kepler-186f", "TRAPPIST-1e", "Proxima b", "Gliese 581g"];

  for (let i = 0; ; i++) {
    signal?.throwIfAborted();
    yield { id: i, name: names[i % names.length], at: new Date() };
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
});

const planetTelemetry = os
  .input(z.object({ planet: z.string() }))
  .handler(async function* ({ input, signal }) {
    while (true) {
      signal?.throwIfAborted();
      yield {
        planet: input.planet,
        temperature: Math.round(15 + Math.random() * 10),
        at: new Date(),
      };
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  });

export const router = {
  planet: {
    list: listPlanets,
    feed: planetFeed,
    telemetry: planetTelemetry,
  },
};
