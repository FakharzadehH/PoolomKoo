from contextlib import closing
from datetime import date as Date
import os
from pathlib import Path
import sqlite3
from typing import Annotated, Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

DB_PATH = Path(os.getenv('POOLOMKOO_DB', Path(__file__).resolve().parents[1] / 'data' / 'ledger.sqlite3'))
Money = Annotated[int, Field(gt=0, le=999_999_999_999_999, strict=True)]
Name = Annotated[str, Field(min_length=1, max_length=180)]


class Record(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    id: str = Field(min_length=1, max_length=80)


class Transaction(Record):
    date: Date = Field(ge=Date(1921, 1, 1), le=Date(2170, 12, 31))
    title: Name
    category: Name
    type: Literal['expense', 'income']
    amount: Money  # Integer rials, including when the UI shows tomans.
    source: Literal['manual', 'text', 'voice', 'blu', 'blu-alert']
    bankKey: str | None = Field(default=None, max_length=600)
    note: str = Field(default='', max_length=500)


class Goal(Record):
    title: Name
    target: Money
    saved: int = Field(ge=0, le=999_999_999_999_999, strict=True)


class Budget(Record):
    month: str = Field(pattern=r'^1\d{3}-(0[1-9]|1[0-2])$')
    category: Name
    amount: Money


class Ledger(BaseModel):
    model_config = ConfigDict(extra='forbid')
    revision: int = Field(ge=0)
    transactions: list[Transaction]
    budgets: list[Budget]
    goals: list[Goal]

    @model_validator(mode='after')
    def validate_keys(self):
        for rows in (self.transactions, self.budgets, self.goals):
            if len({r.id for r in rows}) != len(rows):
                raise ValueError('duplicate id')
        if len({(b.month, b.category) for b in self.budgets}) != len(self.budgets):
            raise ValueError('duplicate budget')
        keys = [r.bankKey for r in self.transactions if r.bankKey]
        if len(keys) != len(set(keys)):
            raise ValueError('duplicate statement row')
        if sum(r.amount for r in self.transactions) > 2**53 - 1:
            raise ValueError('ledger exceeds exact integer range')
        return self


def connect():
    DB_PATH.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=5)
    # Status polling only reads the revision. Avoid taking a write lock on each poll.
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ledger'").fetchone():
        if db.execute('SELECT 1 FROM ledger WHERE id=1').fetchone():
            return db
    with db:
        db.execute('CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY, revision INTEGER, content TEXT)')
        initial = Ledger(revision=0, transactions=[], budgets=[], goals=[])
        db.execute('INSERT OR IGNORE INTO ledger VALUES(1, 0, ?)', (initial.model_dump_json(),))
    return db


def load() -> Ledger:
    with closing(connect()) as db:
        data = db.execute('SELECT content FROM ledger WHERE id = 1').fetchone()[0]
    return Ledger.model_validate_json(data)


def save(ledger: Ledger) -> Ledger:
    # Compare and swap so two tabs cannot silently overwrite one another.
    updated = ledger.model_copy(update={'revision': ledger.revision + 1})
    with closing(connect()) as db, db:
        cursor = db.execute('UPDATE ledger SET revision = ?, content = ? WHERE id = 1 AND revision = ?',
                            (updated.revision, updated.model_dump_json(), ledger.revision))
        if cursor.rowcount != 1:
            raise HTTPException(409, 'stale revision')
    return updated
