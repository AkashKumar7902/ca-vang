# Putting the app on Vercel

The site is public at https://ca-vang.vercel.app. It was deployed on 26 Dec 2026 with the installed CLI (69.10.0): project `ca-vang`, Hobby plan, Node 26.x, not connected to Git. This page is the order of the steps, corrected from what that deployment found. A step marked **(unverified)** was not proven that day.

**What is left for the builder:** the model key (section 3), then one more production deployment (section 5), then the checks of section 6. Until then `/api/health` says `"model":"no_key"` and the try-out plays a recorded session.

Deploy from a clean copy of the pushed commit, not from the working folder, and run every command below in that copy. A fresh clone needs `npm ci` before any script runs.

## 1. Log in and link the project

```bash
vercel login
vercel whoami
vercel link --yes --scope <scope> --project ca-vang
vercel project ls --query ca-vang
```

With `--yes`, the scope and the project name, `vercel link` asks nothing. It writes `.vercel/`, which git ignores. **It also writes `.env.local` with `VERCEL_OIDC_TOKEN`, without asking.** So never run it in a folder whose dev server reads `.env.local`: that is the second reason for the clean copy. Check that `vercel project ls --query ca-vang` names the right owner and project before going on.

## 2. The store for lessons, reports and counters

```bash
vercel blob create-store ca-vang-store --access private --environment production --environment preview
vercel storage update ca-vang-store --auth oidc --environment production --environment preview --yes
vercel storage status
```

- The first command asked nothing and connected the store to Production and Preview. But it set a long-lived `BLOB_READ_WRITE_TOKEN`. The second command put that right: it removed the token variable, and the app now signs in with the short-lived token Vercel gives each request (OIDC). The connection sets `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY`. No Blob key is copied anywhere.
- As it stands: store `ca-vang-store`, private, region `iad1`, connected to Production and Preview only.
- Do not connect Development: the CLI would then write the store's credentials into `.env.local`, which a running dev server loads, and local work could end up in the real store. The dev server keeps using `.data/`.
- Preview deployments share this store with production, so what is made on a preview is real data and uses the same quota.
- Leave the region alone. The store and the functions both default to `iad1`, and they should stay together.
- The account holds another Blob store. If the free monthly allowance is counted for the account, the two share it. Not checked.

### What the free Blob plan allows

A month on the free (Hobby) plan, from the [pricing page](https://vercel.com/docs/vercel-blob/usage-and-pricing) read 26 Dec 2026: 1 GB stored, 10 GB of transfer, **10,000 simple operations** (reads that miss the cache) and **2,000 advanced operations** (every write and every list). Going over costs nothing, but **Blob then stops for 30 days**.

What the app uses, worked out from the code and not measured:

| What happens | Advanced | Simple |
| --- | --- | --- |
| A lesson is made | 1 | about 2 |
| A pupil's report is sent (stored even if the list is slow or fails) | 1, plus one list per lesson every 10 minutes on each server instance | 0 or 1 |
| A lesson is opened by its code | 0 | 0 or 1, up to 2 for a code that does not exist; one address may ask 90 times per 10 minutes on each instance |
| A read fails with a network error or a 5xx | 0 | 1 more (one retry) |
| A class session is added to the board, P pupils stored | P, plus 1 for the list of reports | as for opening the board |
| The class board is opened, N reports | 1; none again on the same instance for 15 seconds | N the first time on an instance, then only new or changed reports |
| 20 counted calls (listening, lessons, reports) | about 2 | 1 for each other instance that has written since |

A class of 30 (12 live readings, one re-read and one report each) makes 420 counted calls: 42 operations for the counters, 30 for the reports and a few lists, so **about 75 advanced operations, or 26 such classes a month**. A board with 30 reports costs 1 advanced and up to 31 simple operations.

The daily report cap slows abuse but does not make the quota safe: 150 reports a day is about 165 advanced operations, which uses up a month in twelve days. If that happens, lower `CAVANG_CAP_REPORT` or move to the Pro plan. Browsing the store in the dashboard counts too. The limit on opening lessons slows someone guessing codes but does not stop them using up the simple operations in a day. While the store does not answer, each instance also asks for the counters again every minute.

Time limits: a new instance waits at most 2.5 seconds for the other instances' counters, a report at most 2 seconds for the list, and `POST /api/report` answers within 10 seconds (the write may finish after that).

## 3. The model key

These lines pass the key to Vercel without showing it. `scripts/with-key.sh` reads it from `.env.local`, which git ignores, or from the file named in `CAVANG_KEYFILE`. In the clean copy `.env.local` holds only what `vercel link` wrote, so put `CAVANG_KEYFILE=/path/to/file` in front of both commands. Do not use `--value`: it would leave the key in the shell history.

```bash
scripts/with-key.sh sh -c 'test -n "$ANTHROPIC_API_KEY" && echo "key found"'
scripts/with-key.sh sh -c 'printf %s "$ANTHROPIC_API_KEY"' | vercel env add ANTHROPIC_API_KEY --environment production --sensitive
vercel env ls
```

Go on to the second line only if the first says `key found`. `--sensitive` means the value cannot be read back from Vercel later. `vercel env ls` shows the name, not the value (do not add `--json`, which prints readable values).

This step is the builder's, and it had not been done on 26 Dec. **The key takes effect only after another production deployment** (section 5).

## 4. Optional settings

With the value piped in there is no prompt. A changed setting takes effect with the next deploy. The dollar figures in the table are the caps multiplied by the cost of one call as measured on 26 Dec ([evals/cost/README.md](../evals/cost/README.md)): a re-read of 12 sentences, and a live reading at its average size. Listening, re-reading and lesson caps used up in one day come to about US$8.60, and the two drawing caps at most about US$6 more. The comment beside the caps in `src/lib/server/guard.ts` still gives the earlier, lower estimates. The model names are fixed in `src/lib/model/config.ts` and need no variable.

| Variable | Without it |
| --- | --- |
| `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE` | The room for online classes links only tabs of one browser. Where to get them: [AGORA.md](AGORA.md) |
| `CAVANG_CAP_LIVE` | 3000 live readings a day, about US$1.20. Set to 3000 for Production |
| `CAVANG_CAP_AUDIT` | 250 re-reads a day, about US$5.50: one before each quiz, one for each class session added to the board. Set to 250 |
| `CAVANG_CAP_LESSON` | 40 lessons made a day, about US$1.90 if each is made from a photo. Set to 40 |
| `CAVANG_CAP_REPORT` | 150 pupils' reports stored a day, one for each pupil of a class session too. No model cost; it protects the Blob quota. Set to 150 |
| `CAVANG_CAP_DRAW` | 1500 drawings a day by the small model, typically about US$1 |
| `CAVANG_CAP_DRAWFINE` | 200 first-screen drawings a day by the larger model, about US$2; after that the small one draws |
| `CAVANG_STORE` | `blob` when a store is connected, otherwise `memory` |

```bash
printf %s 3000 | vercel env add CAVANG_CAP_LIVE --environment production --no-sensitive
vercel env add AGORA_APP_ID --environment production
vercel env add AGORA_APP_CERTIFICATE --environment production --sensitive
```

The two Agora lines ask for the value; neither has been run. A cap of `0` switches that kind of call off. The day starts at midnight in Vietnam. With several server instances the caps are approximate; `src/lib/server/store-blob.ts` says by how much.

## 5. Deploy

```bash
vercel deploy --dry
vercel deploy --prod --yes
vercel project ls --query ca-vang
```

The first line uploads nothing and shows which files would go (as JSON when it is not run in a terminal): `public/deck.pdf` (the pitch deck, which the site serves at `/deck.pdf`) must be among them, `.data/` and any `.env` file must not. The second prints the production address. The third shows the production domain; `vercel project inspect` does not. Give people that domain, https://ca-vang.vercel.app, not the long generated address of one deployment: protection is left at Standard, so the production address needs no login and the generated one redirects to a Vercel login.

Deploy again after the model key is set, and after `public/deck.pdf` changes.

## 6. Check the live address

```bash
curl -s https://ca-vang.vercel.app/api/health
```

**Seen on 26 Dec, signed out, with plain requests:** `/`, `/teach/NUOC-1001?try=1`, `/room/NUOC-1001?key=sample`, `/board/NUOC-1001?key=sample`, `/make`, `/deck.pdf`, `/icon.svg` and `/api/health` answered 200, and `/dev/board` answered 404. Health, before the key: `{"model":"no_key","store":"blob","agora":"not_set","dailyCapLeft":3000}`. Reading from the store works: an unknown lesson code gives a clean 404. **Writing to the store and listing it were not proven that day**, so every box below from "Make a lesson" on is still to tick.

- [ ] Health says `"model":"connected"` and `"store":"blob"`, and `dailyCapLeft` is 3000 or a little less. This does **not** prove the store works: `"blob"` only means the variables are set, and counter errors are not shown.
  - `"no_key"`: the model key is not set, or no production deployment has been made since it was.
  - `"memory"`: the store is not connected to Production. Connect it, then deploy again.
  - `"file"`: the project hides Vercel's own variables. Tick "Enable access to System Environment Variables" under Environment Variables in the dashboard, then deploy again.
- [ ] `https://ca-vang.vercel.app/deck.pdf` opens the deck, and it is the newest one.
- [ ] The try-out button on the first screen reaches a marked paper. Then a wrong sentence of your own is written down.
- [ ] Make a lesson from a text, and one from a phone photo.
- [ ] Open the class link in a private window. The lesson is there.
- [ ] In that window, teach a few sentences and finish the quiz.
- [ ] Open the class board from the first window. The session is on it.
- [ ] From the board, teach it with the whole class on one screen: type two sentences, finish the quiz, tap "Add to the class board". The pupils are on the board, marked "taught in class".
- [ ] Wait ten minutes and open the class link and the board again. Both are still there.

When these have passed, take the limit headed "The public address" out of the contest text, the README and the deck ([SUBMISSION.md](SUBMISSION.md), "Before sending").

**The store script cannot pass as things are.** `scripts/check-blob.mts` tries the real store: two lessons with the same id, two reports at once, a changed report read again, a counter written and listed. But `vercel env run -e preview` (and `-e production`) hands the script a token marked `development`, and Development is not connected to the store, on purpose: the script's first read gets a 403. The boxes above are the proof instead. To run the script all the same, take `BLOB_READ_WRITE_TOKEN` from the store's page in the dashboard, if it has one, and give it to this one run without putting it in a file or the shell history **(unverified)**:

```bash
read -rs BLOB_READ_WRITE_TOKEN && export BLOB_READ_WRITE_TOKEN
npx tsx scripts/check-blob.mts; unset BLOB_READ_WRITE_TOKEN
```

If something fails, `vercel logs --help` shows how to read the server's messages; the app's own start with `[route]` or `[store]`.
