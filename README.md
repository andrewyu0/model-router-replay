# Model Router Replay

Replay the same synthetic request log through three LLM routing policies to see when retries erase the savings from a cheaper first call.

**All prices, outcomes, and metrics are simulated. This is not a model benchmark.** The demo runs entirely in the browser with vanilla JavaScript. It needs no API keys, backend, or package installation.

[**Live demo**](https://andrewyu.co/model-router-replay/)

[Demo HTML](./public/index.html) · [UI source](./public/app.mjs) · [Replay engine](./public/replay.mjs) · [Synthetic log](./public/requests.mjs) · [Tests](./test/replay.test.mjs)

## Run locally

From the repository root, run the tests and serve the static files.

```sh
node --test
python3 -m http.server 8793 --bind 127.0.0.1 --directory public
```

Open [the local demo](http://127.0.0.1:8793/). Set **Max retries** to **2**, choose **Run replay**, and inspect **REQ-14**.

## How the replay works

Each request specifies a simulated price in cents and the call number on which each model passes verification. A `null` outcome means that model never passes. **Fixed Lite** and **Fixed Pro** retry the same model. **Two-tier** starts with Lite and uses Pro for every retry. Each model counts its own calls. All policies stop at the first pass or when the retry budget runs out.

- **Quality** is the share of requests that pass verification.
- **Retries** count every call after a request's first attempt, including a switch to Pro.
- **Cost per verified pass** divides the cost of all attempts by the number of verified requests. Failed attempts and requests that never pass still incur cost. With zero passes, the ratio is undefined (`null`).

## Why the cheaper call loses

With two retries allowed, Fixed Lite spends the least overall. Fixed Pro passes six more requests, so it costs less per verified pass.

| Simulated policy | Quality | Retries | Total cost | Cost / verified pass |
| --- | ---: | ---: | ---: | ---: |
| Fixed Lite | 17/24 (70.8%) | 22 | $1.81 | $0.106 |
| Fixed Pro | 23/24 (95.8%) | 5 | $2.13 | $0.093 |
| Two-tier | 23/24 (95.8%) | 17 | $2.27 | $0.099 |

For simulated request **REQ-14**, Lite fails twice before passing. Three calls at $0.03 cost **$0.09 per pass**. Pro passes immediately for **$0.07**. Two-tier pays $0.03 for the failed Lite call and $0.07 for Pro, totaling **$0.10**. On **REQ-15**, all three policies spend money without a pass. The demo shows a dash for that request's cost per pass.

Reproduce that trace from the repository root with Node.js.

```sh
node --input-type=module <<'JS'
import { replay } from './public/replay.mjs';
import { requests } from './public/requests.mjs';

const log = requests.filter(request => request.id === 'REQ-14');
for (const policy of ['lite', 'pro', 'tiered']) {
  const result = replay(log, policy, 2);
  console.log(policy, result.traces[0].attempts, result.costPerPass, 'simulated cents/pass');
}
JS
```

**Limitation.** The log fixes the outcome of each attempt in advance, so rerunning a policy cannot estimate how often a real model would recover on retry.

## Publish to GitHub Pages

Select **GitHub Actions** under **Settings → Pages → Build and deployment → Source**. Push to `main` or run the [Pages workflow](./.github/workflows/pages.yml) manually. It runs `node --test` before deploying only `public/`.
