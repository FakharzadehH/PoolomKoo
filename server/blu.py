"""One write-only phone connection. No bank credentials or raw messages."""
from contextlib import closing
from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
import re
import secrets
import sqlite3
from typing import Literal
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import HTTPException, Request
from fastapi.responses import FileResponse
import jdatetime
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from starlette.concurrency import run_in_threadpool

from . import ledger

TEHRAN = ZoneInfo('Asia/Tehran')
BUNDLES = Path(__file__).resolve().parents[1] / 'phone' / 'build'
DOWNLOADS = {'android': 'PoolomKoo.apk', 'ios': 'PoolomKoo.shortcut'}
DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩يك', '01234567890123456789یک')


def initialize(db):
    db.executescript('''
        BEGIN IMMEDIATE;
        CREATE TABLE IF NOT EXISTS blu_phone (
            singleton INTEGER PRIMARY KEY CHECK(singleton=1), digest TEXT NOT NULL, phone_id TEXT NOT NULL,
            platform TEXT NOT NULL, automatic INTEGER NOT NULL,
            last_seen TEXT, last_event TEXT
        );
        CREATE TABLE IF NOT EXISTS blu_receipts (
            event_key TEXT PRIMARY KEY, received TEXT NOT NULL, pending TEXT
        );
        CREATE INDEX IF NOT EXISTS blu_recent ON blu_receipts(received);
        CREATE INDEX IF NOT EXISTS blu_review ON blu_receipts(received) WHERE pending IS NOT NULL;
        COMMIT;
    ''')


def connect():
    db = ledger.connect()
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='blu_receipts'").fetchone():
        initialize(db)
    return db


def status():
    with closing(connect()) as db:
        db.execute('BEGIN')
        phone = db.execute('SELECT platform, automatic, last_seen, last_event, phone_id FROM blu_phone').fetchone()
        revision = db.execute('SELECT revision FROM ledger WHERE id=1').fetchone()[0]
        pending = [json.loads(row[0]) for row in db.execute(
            'SELECT pending FROM blu_receipts WHERE pending IS NOT NULL ORDER BY received DESC')]
    return {'revision': revision, 'pending': pending,
            'downloads': [k for k, filename in DOWNLOADS.items() if (BUNDLES / filename).is_file()],
            'phone': {'id': phone[4], 'platform': phone[0], 'automatic': bool(phone[1]),
                      'lastSeen': phone[2], 'lastEvent': phone[3]} if phone else None}


def download(platform: Literal['android', 'ios']):
    name = DOWNLOADS[platform]
    if not (BUNDLES / name).is_file():
        raise HTTPException(404)
    mime = 'application/vnd.android.package-archive' if platform == 'android' else 'application/octet-stream'
    return FileResponse(BUNDLES / name, filename=name, media_type=mime)


class Settings(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    platform: Literal['android', 'ios']
    automatic: bool


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def pair(settings: Settings):
    key = secrets.token_urlsafe(32)
    phone_id = uuid4().hex
    with closing(connect()) as db, db:
        try:
            db.execute('INSERT INTO blu_phone(singleton,digest,phone_id,platform,automatic) VALUES(1,?,?,?,?)',
                       (digest(key), phone_id, settings.platform, settings.automatic))
        except sqlite3.IntegrityError:
            raise HTTPException(409, 'Disconnect the current phone first.') from None
    return {'key': key, 'id': phone_id}


def revoke(phone_id: str):
    with closing(connect()) as db, db:
        if not db.execute('DELETE FROM blu_phone WHERE phone_id=?', (phone_id,)).rowcount:
            raise HTTPException(409, 'This phone has already been disconnected.')
    return {'ok': True}


def number(text):
    return text.translate(DIGITS).strip()


class Alert(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    id: str = Field(pattern=r'^[a-fA-F0-9]{64}$')
    amount: str = Field(max_length=24)
    unit: str = Field(max_length=8)
    direction: str = Field(max_length=40)
    date: str = Field(default='', max_length=10)
    time: str = Field(default='', max_length=8)

    def transaction(self, now):
        amount = number(self.amount)
        if not re.fullmatch(r'(?:[0-9]+|[0-9]{1,3}(?:[,،٬][0-9]{3})+)', amount):
            raise ValueError('amount')
        scale = {'ریال': 1, 'تومان': 10, 'تومن': 10}.get(number(self.unit))
        direction = ' '.join(number(self.direction).split())
        if direction in ('از حساب شما پرید', 'از حساب شما کسر شد', 'از حساب شما برداشت شد', 'expense'):
            kind = 'expense'
        elif direction in ('به حساب شما نشست', 'به حساب شما واریز شد', 'income'):
            kind = 'income'
        else:
            raise ValueError('direction')
        if not scale:
            raise ValueError('currency')
        rials = int(re.sub('[,،٬]', '', amount)) * scale
        day = now.date()
        if self.date:
            raw = number(self.date)
            if not re.fullmatch(r'[0-9]{4}[./-][0-9]{1,2}[./-][0-9]{1,2}', raw):
                raise ValueError('date')
            y, m, d = map(int, re.split('[./-]', raw))
            day = jdatetime.date(y, m, d).togregorian() if 1300 <= y <= 1550 else date(y, m, d)
            if not now.date() - timedelta(days=31) <= day <= now.date():
                raise ValueError('date outside delivery window')
        clock = number(self.time) if self.time else now.strftime('%H:%M')
        if not re.fullmatch(r'(?:[01]?[0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?', clock):
            raise ValueError('time')
        return ledger.Transaction(id=str(uuid4()), date=day, type=kind, amount=rials,
                                  title='برداشت بلو' if kind == 'expense' else 'واریز بلو',
                                  category='سایر هزینه‌ها' if kind == 'expense' else 'سایر درآمدها',
                                  source='blu-alert', bankKey='alert:' + self.id.lower(), note=clock.zfill(8 if clock.count(':') == 2 else 5))


def current(db):
    return ledger.Ledger.model_validate_json(db.execute('SELECT content FROM ledger WHERE id=1').fetchone()[0])


def append(db, book, tx):
    try:
        updated = ledger.Ledger(revision=book.revision + 1, transactions=[tx, *book.transactions],
                                budgets=book.budgets, goals=book.goals)
    except ValidationError:
        raise HTTPException(422, 'Cannot append transaction.') from None
    db.execute('UPDATE ledger SET revision=?,content=? WHERE id=1',
               (updated.revision, updated.model_dump_json()))


def receive(key, body):
    with closing(connect()) as db, db:
        # Authenticate, check replay and merge with the latest ledger in the same write transaction.
        db.execute('BEGIN IMMEDIATE')
        now = datetime.now(TEHRAN)
        stamp = now.isoformat(timespec='milliseconds')
        phone = db.execute('SELECT digest,automatic FROM blu_phone').fetchone()
        if not phone or not secrets.compare_digest(phone[0], digest(key)):
            raise HTTPException(401, 'Invalid phone key.')
        try:
            data = json.loads(body.decode('utf-8'))
            if isinstance(data, dict) and len(data) == 1 and data.get('test') == 'ping':
                db.execute('UPDATE blu_phone SET last_seen=?', (stamp,))
                return {'ok': True}
            tx = Alert.model_validate(data).transaction(now)
        except (ValueError, OverflowError, RecursionError):
            # Do not echo submitted data in validation errors.
            raise HTTPException(422, 'Invalid Blu transaction fields.') from None
        if db.execute('SELECT 1 FROM blu_receipts WHERE event_key=?', (tx.bankKey,)).fetchone():
            return {'ok': True}
        if db.execute('SELECT count(*) FROM blu_receipts WHERE received >= ?',
                      ((now - timedelta(hours=1)).isoformat(),)).fetchone()[0] >= 120:
            raise HTTPException(429, 'Too many deliveries.')
        book = current(db)
        exists = any(r.bankKey == tx.bankKey for r in book.transactions)
        match = any((r.date, r.type, r.amount) == (tx.date, tx.type, tx.amount) for r in book.transactions)
        pending = None
        if not exists:
            if phone[1] and not match:
                append(db, book, tx)
            else:
                if db.execute('SELECT count(*) FROM blu_receipts WHERE pending IS NOT NULL').fetchone()[0] >= 100:
                    raise HTTPException(429, 'Review waiting alerts first.')
                pending = tx.model_dump_json()
        db.execute('INSERT INTO blu_receipts VALUES(?,?,?)', (tx.bankKey, stamp, pending))
        db.execute('UPDATE blu_phone SET last_seen=?,last_event=?', (stamp, stamp))
    return {'ok': True}


async def ingest(request: Request):
    header = request.headers.get('authorization', '')
    if not re.fullmatch(r'Bearer [A-Za-z0-9_-]{43}', header):
        raise HTTPException(401, 'Phone key required.')
    if request.headers.get('content-type', '').split(';')[0].lower() != 'application/json':
        raise HTTPException(415)
    length = request.headers.get('content-length', '0')
    if not length.isdigit() or len(length) > 8 or int(length) > 1024:
        raise HTTPException(413)
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 1024:
            raise HTTPException(413)
        body.extend(chunk)
    return await run_in_threadpool(receive, header[7:], body)


class Decision(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    event: str = Field(pattern=r'^alert:[0-9a-f]{64}$')
    accept: bool
    revision: int


def review(decision: Decision):
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row = db.execute('SELECT pending FROM blu_receipts WHERE event_key=?', (decision.event,)).fetchone()
        if not row or not row[0]:
            raise HTTPException(409, 'Alert already handled.')
        if decision.accept:
            book = current(db)
            if decision.revision != book.revision:
                raise HTTPException(409, 'Ledger changed.')
            if not any(r.bankKey == decision.event for r in book.transactions):
                append(db, book, ledger.Transaction.model_validate_json(row[0]))
        db.execute('UPDATE blu_receipts SET pending=NULL WHERE event_key=?', (decision.event,))
    return {'ok': True}
