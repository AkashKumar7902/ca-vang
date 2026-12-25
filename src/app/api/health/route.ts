import { hasKey } from "@/lib/model/call";
import { dailyCapLeft } from "@/lib/server/guard";
import { safely } from "@/lib/server/http";
import { getStore } from "@/lib/server/store";
import type { Health } from "@/lib/types";
import { connection } from "next/server";

export async function GET() {
  // Without this Next could answer with a page made at build time (cacheComponents is
  // on), which would report the build machine's settings. Outside safely(): at build
  // time this never returns.
  await connection();
  return safely(async () => {
    const store = getStore();
    const health: Health = {
      model: hasKey() ? "connected" : "no_key",
      store: store.kind,
      agora: process.env.AGORA_APP_ID ? "set" : "not_set",
      dailyCapLeft: await dailyCapLeft(store, Date.now()),
    };
    return Response.json(health, { headers: { "Cache-Control": "no-store" } });
  });
}
