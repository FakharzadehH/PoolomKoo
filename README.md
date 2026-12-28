# PoolomKoo

PoolomKoo is a self-hosted personal finance app in Persian. Its design draws on [Moniqo](https://moniqoai.ir/). The app opens directly to your ledger at `/app`.

The app keeps its ledger in a local SQLite file. It accepts manual entries, Persian text, Persian speech, and bank statement files. Every voice or file entry goes through a review step before it reaches the ledger.

## What it includes

- An RTL Persian dashboard with monthly totals, transaction search, category breakdowns, six-month reports, budgets, savings goals, and a personal financial health score.
- Persian speech transcription with a local CPU `faster-whisper` model. Audio stays on the PoolomKoo server and is never sent to a browser speech service.
- Persian amount and date parsing for text such as `دیروز دویست هزار تومن برای تاکسی دادم`.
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

Download the default Persian-capable model.

```sh
HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_IMPLICIT_TOKEN=1 .venv/bin/python -m server.voice
```

The download command is safe to repeat. An already downloaded model remains in `.models/`.

Build the frontend and start the private server.

```sh
npm run build
npm start
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) for the landing page or [http://127.0.0.1:8000/app](http://127.0.0.1:8000/app) for the ledger.

For frontend development, keep the API server on port 8000 and run Vite in a second terminal.

```sh
npm run dev
```

The Vite server proxies `/api` to `http://127.0.0.1:8000`.

## Voice entry

Open the voice entry dialog from the dashboard, record a short Persian sentence, or type it into the same field. PoolomKoo sends the audio to `/api/transcribe`, where the local Whisper model transcribes it with `language='fa'`. The parser then proposes a date, amount, type, title, and category. You can edit every value before saving.

The server accepts audio clips up to 40 seconds and request bodies up to 12 MiB. A clear sentence with an explicit amount gives the best result. The app warns when it hears an ambiguous amount or has to infer the scale of a colloquial phrase such as `تومن`.

The default is `turbo`. Use `POOLOMKOO_MODEL` to select a model already present in `.models/` when you need a smaller download or lower CPU use.

```sh
POOLOMKOO_MODEL=small .venv/bin/python -m server.voice
POOLOMKOO_MODEL=small npm start
```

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

The database, JSON backups and Excel exports are unencrypted. Keep them in private storage. Restoring a JSON backup replaces the current ledger.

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

The test suite covers the Persian parser, statement detection and deduplication, ledger validation, revision conflicts, private access checks, spreadsheet parsing, literal Excel text, and the voice API contract without downloading a model during the test run.

## Data files

- `data/ledger.sqlite3` holds the single ledger by default.
- `.models/` holds downloaded Whisper models.
- `PoolomKoo-backup.json` is a complete, unencrypted client-side backup when you use the dashboard backup button.

The `.gitignore` file excludes these private files from version control.
