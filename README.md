# PoolomKoo

PoolomKoo is a self-hosted personal finance app in Persian. Its design draws on [Moniqo](https://moniqoai.ir/). The app opens directly to your ledger at `/app`.

The app keeps its ledger in a local SQLite file. It accepts manual entries, Persian text, Persian speech, Blu transaction alerts and statement files. Every voice or file entry goes through a review step before it reaches the ledger.

## What it includes

- An RTL Persian dashboard with monthly totals, transaction search, category breakdowns, six-month reports, budgets, savings goals, and a personal financial health score.
- Offline Persian speech recognition with [Persian Lombalo](docs/persian-speech.md) on the server CPU. Shenava and Whisper are also available. The app processes recordings in memory.
- Persian amount and date parsing for text such as `دیروز دویست هزار تومن برای تاکسی دادم`.
- Optional [Blu transaction alerts](phone/README.md) from an Android notification or iPhone text message. Choose automatic entry or review. The dashboard checks for changes every three seconds while visible.
- Blu Bank statement import for `.xlsx`, `.xls`, and `.csv` files. The importer shows detected columns, lets you set the currency and transaction direction, flags possible duplicates, and waits for approval.
- Excel export and JSON backup and restore.
- A loopback-only server by default, with optional HTTP Basic Auth for a private host or reverse proxy.

This is a single-user private ledger. It does not include phone OTP login, subscriptions, a public account system, cloud sync, or a direct Blu Bank connection. See [`docs/blubank-integration.md`](docs/blubank-integration.md) for the bank research and the path for a future approved API connection.

## Requirements

- Node.js 20.19.x or 22.12 and newer
- Python 3.12
- [`uv`](https://docs.astral.sh/uv/)
- A Chromium, Safari, or Firefox browser with microphone permission if you want voice capture

The speech model needs disk space and CPU time. The model is downloaded once and stored in `.models/`.

## Install

Clone the repository and install the dependencies.

```sh
git clone https://github.com/FakharzadehH/PoolomKoo.git
cd PoolomKoo
npm ci
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r server/requirements-dev.txt
```

The default speech model is [Persian Lombalo](https://huggingface.co/lombalo/persian-lombalo). Its weights and voice detector total about 37 MB. The [TinyASR Python wheels](https://github.com/yshalsager/tinyasr-python) support macOS 14+ on Apple Silicon and Linux x86-64 with glibc 2.28+.

Download Lombalo once and start the server.

```sh
HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_IMPLICIT_TOKEN=1 .venv/bin/python -m server.voice
npm run build
npm start
```

On subsequent starts, run `npm start`. The server only reads local model files during transcription. If the configured model is missing, voice entry reports an error and you can still type.

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) for the landing page or [http://127.0.0.1:8000/app](http://127.0.0.1:8000/app) for the ledger.

For frontend development, keep the API server on port 8000 and run Vite in a second terminal.

```sh
npm run dev
```

The Vite server proxies `/api` to `http://127.0.0.1:8000`.

## Voice entry

Choose «ثبت با صدا» on the dashboard. Record one transaction, upload audio, or type a sentence. PoolomKoo sends recordings to `/api/transcribe` on your own server. Review the transcript, then check the proposed amount in tomans, date and category before saving. You can edit every value.

The server accepts audio clips up to 40 seconds and request bodies up to 12 MiB. A clear sentence with an explicit amount gives the best result. The app warns when it hears an ambiguous amount or has to infer the scale of a colloquial phrase such as `تومن`.

To try Shenava Rizeh, set `POOLOMKOO_MODEL=shenava` for both the download and server commands. To use Whisper, install the optional runtime and select `small` or `turbo`. For example, these commands select Whisper Small.

```sh
uv pip install --python .venv/bin/python -r server/requirements-whisper.txt
POOLOMKOO_MODEL=small .venv/bin/python -m server.voice
POOLOMKOO_MODEL=small npm start
```

## Live Blu alerts

On a phone, open the HTTPS dashboard at /app#bank and select Android or iPhone. The [phone guide](phone/README.md) explains pairing, building the signed downloads and revoking the key. Alerts cover supported incoming notifications. For missing or older transactions, import the bank statement. PoolomKoo never signs in to Blu.

## Blu Bank files

In the Blu app, open the statement screen from the home page, choose a date range, and request an Excel statement. In PoolomKoo, open `بلو و پشتیبان` and upload the `.xlsx` file. The first worksheet is read. The importer supports a metadata row above the headers, Persian and English column names, split debit and credit columns, and a single signed amount column when you choose a direction rule.

PoolomKoo stores exact integer rials. The dashboard displays amounts in tomans. The importer asks for the unit when the file does not make it clear. PDF statements are not imported yet.

## Private hosting

`npm start` listens on `127.0.0.1:8000`. Anyone with local access to that port can open the ledger by default. Set `POOLOMKOO_PASSWORD` in the server environment to enable HTTP Basic authentication. Sign in as `poolomkoo`. Store the password outside this repository.

For access from another computer, keep the server on loopback and use an SSH tunnel. Replace `user@your-host` with your SSH destination. Run this command on the computer where you want to open PoolomKoo.

```sh
ssh -N -L 127.0.0.1:8000:127.0.0.1:8000 user@your-host
```

Then visit [the ledger](http://127.0.0.1:8000/app) on that computer. For a private HTTPS reverse proxy, set both `POOLOMKOO_PASSWORD` and `POOLOMKOO_HOST` (hostname only). Preserve the original `Host` header, forward to loopback and restrict access to your own devices. Keep the Vite development server private.

An HTTPS proxy such as Cloudflare that terminates TLS can read the login, phone key, audio, alert and ledger requests it forwards. Use the SSH tunnel if you want to keep them off the proxy. The database, JSON backups and Excel exports are unencrypted. Keep them in private storage. Restoring a JSON backup replaces the current ledger.

Set `POOLOMKOO_DB` when you want the database somewhere else.

```sh
POOLOMKOO_DB=/private/path/PoolomKoo.sqlite3 npm start
```

The browser must use a secure context for microphone capture when the app is served from a non-loopback hostname. HTTPS provides that context.

## Checks

```sh
npm test
npm run build
```

The test suite covers the Persian parser, phone pairing, revocation, concurrent alerts, statement detection and deduplication, ledger validation, revision conflicts, private access checks, spreadsheet parsing, literal Excel text, and the voice API contract without downloading a model during the test run.

## Data files

- `data/ledger.sqlite3` holds the single ledger by default.
- `.models/` holds downloaded speech models.
- `PoolomKoo-backup.json` contains the saved ledger in plain text. Phone settings, event receipts and pending alerts stay in SQLite.

The `.gitignore` file excludes these private files from version control.
