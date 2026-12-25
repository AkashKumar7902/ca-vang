"use client";
// Whether listening is known to be impossible before the first sentence is said.
import { useEffect, useState } from "react";
import type { RouteError } from "@/lib/types";
import { getHealth, isRouteError } from "./api";

type Out = Extract<RouteError["code"], "no_key" | "daily_cap">;

/** Null while unknown and when all is well. A health call that fails says nothing about the model. */
export function useModelOut(ask: boolean): Out | null {
  const [out, setOut] = useState<Out | null>(null);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    void getHealth().then((health) => {
      if (!live) return;
      if (isRouteError(health)) setOut(health.code === "no_key" || health.code === "daily_cap" ? health.code : null);
      else setOut(health.model === "no_key" ? "no_key" : health.dailyCapLeft <= 0 ? "daily_cap" : null);
    });
    return () => {
      live = false;
    };
  }, [ask]);
  return out;
}
