import base64
import os
from pathlib import Path
import secrets
from typing import Literal

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from . import blu, ledger, voice
from .spreadsheets import export_book, read_table

DIST = Path(__file__).resolve().parents[1] / 'dist'
PASSWORD = os.getenv('POOLOMKOO_PASSWORD')
HOST = os.getenv('POOLOMKOO_HOST')
LOOPBACK = {'localhost', '127.0.0.1', '::1'}
MAX_BODY = 12 * 1024**2
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware('http')
async def private_access(request: Request, call_next):
    host = request.url.hostname
    if host not in LOOPBACK and not (HOST and host == HOST and PASSWORD):
        return Response(status_code=403)
    if not PASSWORD and (not request.client or request.client.host not in LOOPBACK):
        return Response(status_code=403)
    delivery = request.method == 'POST' and request.scope['path'] == '/api/blu/alerts'
    if PASSWORD and not delivery:
        expected = b'Basic ' + base64.b64encode(('poolomkoo:' + PASSWORD).encode())
        if not secrets.compare_digest(request.headers.get('authorization', '').encode(), expected):
            return Response(status_code=401, headers={
                'WWW-Authenticate': 'Basic realm="PoolomKoo", charset="UTF-8"',
                'Cache-Control': 'private, no-store',
            })
    if request.method not in ('HEAD', 'GET'):
        origin = request.headers.get('origin')
        authority = request.headers['host']
        if origin and origin not in ('http://' + authority, 'https://' + authority):
            return Response(status_code=403)
        if not delivery and request.headers.get('x-poolomkoo') != '1':
            return Response(status_code=403)
        size = request.headers.get('content-length', '0' if request.method == 'DELETE' else '')
        if not delivery and (not size.isdigit() or int(size) > MAX_BODY):
            return Response(status_code=413)
    response = await call_next(request)
    response.headers.update({
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self), camera=()',
        'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    })
    return response


# The device endpoint checks a separate append-only bearer key. Every other route
# retains the dashboard login and same-origin write checks.
app.post('/api/blu/alerts')(blu.ingest)
app.get('/api/blu/status')(blu.status)
app.get('/api/blu/download/{platform}')(blu.download)
app.put('/api/blu/phone')(blu.pair)
app.delete('/api/blu/phone/{phone_id}')(blu.revoke)
app.put('/api/blu/review')(blu.review)


@app.get('/api/ledger')
def get_ledger():
    return ledger.load()


@app.put('/api/ledger')
def put_ledger(data: ledger.Ledger):
    return ledger.save(data)


@app.get('/api/export.xlsx')
def export():
    return Response(content=export_book(ledger.load()),
                    media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    headers={'Content-Disposition': 'attachment; filename="PoolomKoo.xlsx"'})


@app.post('/api/statement/{fmt}')
async def statement(fmt: Literal['xls', 'xlsx', 'csv'], request: Request):
    try:
        return await run_in_threadpool(read_table, await request.body(), fmt)
    except Exception as error:
        raise HTTPException(400, 'unreadable statement') from error


@app.post('/api/transcribe')
async def transcribe(request: Request):
    return await run_in_threadpool(voice.transcribe, await request.body())


@app.get('/app')
def dashboard():
    return FileResponse(DIST / 'index.html')


if DIST.exists():
    app.mount('/', StaticFiles(directory=DIST, html=True))
