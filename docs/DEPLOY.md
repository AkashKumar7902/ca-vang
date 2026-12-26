# Putting the app on Vercel

Run everything from the repository's top folder, in this order. Written 26 Dec 2026 from the help of the installed CLI (69.10.0) and the Vercel docs of that day. **As of that day none of these commands has been run**; the status table in the [README](../README.md) says where the public address stands now. Steps marked **(unverified)** rest on something the docs leave open.

## 1. Log in and link the project

```bash
vercel login
vercel whoami
vercel link
vercel project inspect
```

`vercel link` asks for the team and the project; answer "no" to linking an existing project and name the new one `ca-vang`. It writes `.vercel/`, which git ignores. Check that `vercel project inspect` names the right owner and project before going on. If any command offers to pull environment variables into `.env.local`, say no: the local dev server reads that file.

## 2. The store for lessons, reports and counters

```bash
vercel blob create-store ca-vang-store --access private --environment production --environment preview
vercel storage status
```

- If it asks whether to connect the store to this project, say yes. `vercel storage status` must then show it connected to Production and Preview. **(unverified)** that naming the environments leaves no other question.
- Connecting sets `BLOB_STORE_ID`. The app then signs in with the short-lived token Vercel gives each request (OIDC). No Blob key needs to be copied anywhere.
- Do not connect Development: the CLI would then write the store's credentials into `.env.local`, which the running dev server loads, and local work could end up in the real store. The dev server keeps using `.data/`.
- Preview deployments share this store with production, so what is made on a preview is real data and uses the same quota.
- Leave the region alone. The store and the functions both default to `iad1`, and they should stay together.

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

These lines pass the key to Vercel without showing it. `scripts/with-key.sh` reads it from `.env.local`, which git ignores; with the key in another file, put `CAVANG_KEYFILE=/path/to/file` in front of both commands. Do not use `--value`: it would leave the key in the shell history.

```bash
scripts/with-key.sh sh -c 'test -n "$ANTHROPIC_API_KEY" && echo "key found"'
scripts/with-key.sh sh -c 'printf %s "$ANTHROPIC_API_KEY"' | vercel env add ANTHROPIC_API_KEY --environment production --sensitive
vercel env ls
```

Go on to the second line only if the first says `key found`. `--sensitive` means the value cannot be read back from Vercel later. `vercel env ls` shows the name, not the value (do not add `--json`, which prints readable values).

## 4. Optional settings

Each command asks for the value. A changed setting takes effect with the next deploy.

| Variable | Without it |
| --- | --- |
| `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE` | The room for online classes links only tabs of one browser. Where to get them: [AGORA.md](AGORA.md) |
| `CAVANG_CAP_LIVE` | 3000 live readings a day, about US$1.50 |
| `CAVANG_CAP_AUDIT` | 250 re-reads a day, about US$3.75: one before each quiz, one for each class session added to the board |
| `CAVANG_CAP_LESSON` | 40 lessons made a day, about US$1.20 |
| `CAVANG_CAP_REPORT` | 150 pupils' reports stored a day, one for each pupil of a class session too. No model cost; it protects the Blob quota |
| `CAVANG_STORE` | `blob` when a store is connected, otherwise `memory` |

```bash
vercel env add AGORA_APP_ID --environment production
vercel env add AGORA_APP_CERTIFICATE --environment production --sensitive
vercel env add CAVANG_CAP_LIVE --environment production --no-sensitive
```

A cap of `0` switches that kind of call off. The day starts at midnight in Vietnam. With several server instances the caps are approximate; `src/lib/server/store-blob.ts` says by how much.

## 5. Deploy

```bash
vercel deploy --dry
vercel deploy --prod
```

The first line uploads nothing and shows which files would go: `public/deck.pdf` (the pitch deck, which the site serves at `/deck.pdf`) must be among them, `.data/` and any `.env` file must not. The second prints the deployment's address. Give people the project's production domain (`vercel project inspect` or the dashboard), not that long generated address: under Vercel's Standard Protection the generated one asks for a Vercel login.

## 6. Check the live address

```bash
curl -s https://YOUR-DOMAIN/api/health
```

- [ ] It says `"model":"connected"` and `"store":"blob"`, and `dailyCapLeft` is 3000 or a little less. This does **not** prove the store works: `"blob"` only means the variables are set, and counter errors are not shown. The script below is the proof.
  - `"memory"`: the store is not connected to Production. Connect it, then deploy again.
  - `"file"`: the project hides Vercel's own variables. Tick "Enable access to System Environment Variables" under Environment Variables in the dashboard, then deploy again.
- [ ] `https://YOUR-DOMAIN/deck.pdf` opens the deck. That address goes into the contest text ([SUBMISSION.md](SUBMISSION.md)).
- [ ] The try-out button on the first screen reaches a marked paper.
- [ ] Make a lesson from a text, and one from a phone photo.
- [ ] Open the class link in a private window. The lesson is there.
- [ ] In that window, teach a few sentences and finish the quiz.
- [ ] Open the class board from the first window. The session is on it.
- [ ] From the board, teach it with the whole class on one screen: type two sentences, finish the quiz, tap "Add to the class board". The pupils are on the board, marked "taught in class".
- [ ] Wait ten minutes and open the class link and the board again. Both are still there.
- [ ] The store itself works. The script below tries it on the real store: two lessons with the same id, two reports at once, a changed report read again, a counter written and listed. It cleans up after itself and costs about fifteen advanced operations. Every line must say `ok`. **(unverified)**

```bash
vercel env run -e preview -- npx tsx scripts/check-blob.mts
```

If it says there is no credential, or the store refuses it (**(unverified)** whether a token pulled this way is accepted for a store not connected to Development), take `BLOB_READ_WRITE_TOKEN` from the store's page in the dashboard, if it has one, and give it to this one run without putting it in a file or the shell history:

```bash
read -rs BLOB_READ_WRITE_TOKEN && export BLOB_READ_WRITE_TOKEN
npx tsx scripts/check-blob.mts; unset BLOB_READ_WRITE_TOKEN
```

If something fails, `vercel logs --help` shows how to read the server's messages; the app's own start with `[route]` or `[store]`.
