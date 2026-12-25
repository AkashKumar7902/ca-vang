import { hasKey } from "@/lib/model/call";
import { dailyCapLeft } from "@/lib/server/guard";
import { safely } from "@/lib/server/http";
import { getStore } from "@/lib/server/store";
import type { Health } from "@/lib/types";

export async function GET(request: Request) {
  return safely(async () => {
    // Reading the request keeps Next from answering with a page made at build time
    // (cacheComponents is on), which would report the build machine's settings.
    void request.headers.get("host");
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
