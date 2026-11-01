"use client";

import { orpc } from "@/lib/orpc/orpc";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-7xl pt-20">
      <h1>Mission Control</h1>

      <h2>Planets</h2>
      <Suspense fallback={<p>Loading planets...</p>}>
        <PlanetList />
      </Suspense>
      <h2>Discovery feed</h2>
      <Suspense fallback={<p>Loading discovery feed...</p>}>
        <DiscoveryFeed />
      </Suspense>
    </main>
  );
}

function PlanetList() {
  const { data: planets } = useSuspenseQuery(orpc.planet.list.queryOptions());

  return (
    <ul>
      {planets.map((planet) => (
        <li key={planet.id}>
          <strong>{planet.name}</strong> {planet.description}
        </li>
      ))}
    </ul>
  );
}

function DiscoveryFeed() {
  const { data: events = [] } = useQuery(
    orpc.planet.feed.streamedOptions({
      queryFnOptions: { maxChunks: 10 }, // keep only the 10 newest events
      retry: true, // reconnect forever if the stream drops
    }),
  );

  if (events.length === 0) {
    return <p>Scanning the sky...</p>;
  }

  return (
    <ul>
      {events.map((event) => (
        <li key={event.id}>
          Discovered <strong>{event.name}</strong> at {event.at.toISOString()}
        </li>
      ))}
    </ul>
  );
}
