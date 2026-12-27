// Adds up what the model calls of a script cost, from the one line callModel logs for each, at
// the list prices in evals/cost/README.md. The lines themselves are not printed.
const PRICE: Record<string, [number, number]> = { "claude-opus-5-6": [4, 20], "claude-haiku-5-5": [0.1, 0.5] }; // US$ per million tokens, in and out

export function meter() {
  let usd = 0;
  let calls = 0;
  let unpriced = 0;
  const info = console.info;
  console.info = (...args: unknown[]) => {
    const m = /^\[model\] \S+ (\S+) .*?(?:in=(\d+) out=(\d+))?$/.exec(String(args[0]));
    if (!m) return info(...args);
    calls++;
    const price = PRICE[m[1]];
    if (price && m[2]) usd += (Number(m[2]) * price[0] + Number(m[3]) * price[1]) / 1e6;
    else unpriced++;
  };
  return {
    usd: () => usd,
    done(): string {
      console.info = info;
      return `${calls} model calls, US$${usd.toFixed(3)}${unpriced ? `, ${unpriced} without a count` : ""}`;
    },
  };
}
