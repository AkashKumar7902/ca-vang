import { notFound } from "next/navigation";
import { Bowl } from "@/components/Bowl";
import type { Mood } from "@/lib/types";

// Development sheet, "not found" in a production build: every mood and water level side by side, so the drawing
// can be judged by eye after each change. Not linked from the product.
const MOODS: Mood[] = ["idle", "listening", "thinking", "curious", "confused", "delighted", "sleepy", "deaf"];

export default function FishSheet() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="cv-dev">
      {MOODS.map((mood, i) => (
        <figure key={mood}>
          <Bowl
            mood={mood}
            known={i % 7}
            total={6}
            label={mood}
            pebbles={Array.from({ length: i % 7 }, (_, j) => ({
              id: `p${j}`,
              tone: mood === "delighted" ? (j === 2 ? "wrong" : "right") : mood === "sleepy" && j > 1 ? "fading" : "plain",
            }))}
          />
          <figcaption>
            {mood} · has been taught {i % 7} of 6 things
          </figcaption>
        </figure>
      ))}
    </main>
  );
}
