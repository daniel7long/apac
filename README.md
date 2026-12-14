# AlikeAudience data test

Daniel Long's submission for the AlikeAudience Data Engineer skill test.

- **Task 1:** a tested Python pipeline (`pipeline/`) that cleans, enriches, quality-scores and anonymises the 100,000-row file, plus a React site that presents the pipeline, features, example segments, fraud and quality flags, privacy layer and market coverage.
- **Task 2:** the same site explains why each choice was made and what could be done with more data or tools.

## Run the site

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

The site reads only `src/data/results.json`, an aggregates file with no user-level rows.

## Re-run the pipeline

The raw CSV is not in this repo. Put it anywhere and pass its path.

```bash
pip install -r pipeline/requirements.txt
python -I pipeline/run.py path/to/alikeaudience_data_test.csv
npm run test:pipeline      # 34 unit tests
```

Outputs:

| Output | What it is | In Git? |
|---|---|---|
| `src/data/results.json` | Aggregates for the website | yes |
| `pipeline/out/clean/` | Parquet partitioned by country and date: hashed id, truncated IP, k-anonymous cell, device and quality features | no |

## Pipeline steps

1. Parse and validate. `lat_long` is stored as `longitude latitude`; the parser swaps it and range-checks.
2. Parse the user agent: OS, version, brand, model, device kind, in-app or browser, price tier.
3. Offline reverse geocoding (`reverse_geocoder`) and time zones (`timezonefinder`) give country, city and local time.
4. Quality score from five row-level flags. Two feed-level flags (unroutable IP, US-carrier model seen in Asia) are reported but not scored, because they fire on about half of all rows.
5. Privacy: salted hash of the user id, IP cut to /24 or /48, location published only in geohash cells holding at least 50 users.
6. Publish Parquet and the aggregates file.

## Deploy

Vercel settings: framework preset Vite, build command `npm run build`, output directory `dist`. No environment variables are needed.
