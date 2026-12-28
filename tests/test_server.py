from io import BytesIO
import wave

from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook
import pytest

from server import app as api
from server import ledger


def ledger_payload(revision=0, title='خرید روزانه'):
    return {
        'revision': revision,
        'transactions': [{
            'id': 'tx-1',
            'date': '2026-12-27',
            'title': title,
            'category': 'سایر',
            'type': 'expense',
            'amount': 1000,
            'source': 'manual',
            'bankKey': None,
            'note': '',
        }],
        'budgets': [],
        'goals': [],
    }


def silence_wav(seconds=1):
    stream = BytesIO()
    with wave.open(stream, 'wb') as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(16000)
        output.writeframes(b'\0\0' * 16000 * seconds)
    return stream.getvalue()


@pytest.fixture
def test_client(tmp_path, monkeypatch):
    monkeypatch.setattr(ledger, 'DB_PATH', tmp_path / 'ledger.sqlite3')
    monkeypatch.setattr(api, 'PASSWORD', None)
    monkeypatch.setattr(api, 'HOST', None)
    return TestClient(api.app, base_url='http://127.0.0.1',
                      client=('127.0.0.1', 41000), headers={'X-PoolomKoo': '1'})


def test_starts_empty_and_rejects_stale_or_invalid_ledger(test_client):
    empty = test_client.get('/api/ledger')
    assert empty.status_code == 200
    assert empty.json() == {'revision': 0, 'transactions': [], 'budgets': [], 'goals': []}

    saved = test_client.put('/api/ledger', json=ledger_payload())
    assert saved.status_code == 200
    assert saved.json()['revision'] == 1

    stale = test_client.put('/api/ledger', json=ledger_payload())
    assert stale.status_code == 409

    invalid = ledger_payload()
    invalid['transactions'][0]['unexpected'] = True
    assert test_client.put('/api/ledger', json=invalid).status_code == 422

    invalid_date = ledger_payload()
    invalid_date['transactions'][0]['date'] = '1900-01-01'
    assert test_client.put('/api/ledger', json=invalid_date).status_code == 422


def test_private_host_and_origin_checks(test_client):
    remote = TestClient(api.app, base_url='http://example.test',
                        client=('127.0.0.1', 41000), headers={'X-PoolomKoo': '1'})
    assert remote.get('/api/ledger').status_code == 403

    cross_origin = test_client.put('/api/ledger', json=ledger_payload(),
                                   headers={'Origin': 'http://example.test'})
    assert cross_origin.status_code == 403


def test_statement_uploads_accept_xlsx_and_csv(test_client):
    book = Workbook()
    sheet = book.active
    sheet.append(['exported by Blu'])
    sheet.append(['تاریخ', 'شرح', 'مبلغ'])
    sheet.append(['۱۴۰۵/۱۰/۰۷', 'خرید', 250000])
    stream = BytesIO()
    book.save(stream)

    xlsx = test_client.post('/api/statement/xlsx', content=stream.getvalue())
    assert xlsx.status_code == 200
    assert xlsx.json()[1] == ['تاریخ', 'شرح', 'مبلغ']
    assert xlsx.json()[2][2] == '250000'

    csv = test_client.post('/api/statement/csv', content='تاریخ,شرح\n۱۴۰۵/۱۰/۰۷,حقوق\n'.encode())
    assert csv.status_code == 200
    assert csv.json() == [['تاریخ', 'شرح'], ['۱۴۰۵/۱۰/۰۷', 'حقوق']]


def test_export_keeps_user_text_literal(test_client):
    title = '=HYPERLINK("https://example.com","open")'
    assert test_client.put('/api/ledger', json=ledger_payload(title=title)).status_code == 200
    response = test_client.get('/api/export.xlsx')
    assert response.status_code == 200

    book = load_workbook(BytesIO(response.content), data_only=False)
    cell = book['تراکنش‌ها']['B2']
    assert cell.value == title
    assert cell.data_type == 's'


def test_transcription_reports_invalid_audio_and_uses_persian_language(test_client, monkeypatch):
    invalid = test_client.post('/api/transcribe', content=b'not audio')
    assert invalid.status_code == 400

    class EmptyRecognizer:
        def transcribe(self, samples, **kwargs):
            return iter(()), None

    monkeypatch.setattr(api.voice, 'model', lambda: EmptyRecognizer())
    silent = test_client.post('/api/transcribe', content=silence_wav())
    assert silent.status_code == 422

    calls = {}

    class PersianRecognizer:
        def transcribe(self, samples, **kwargs):
            calls.update(kwargs)
            return iter([type('Segment', (), {'text': 'امروز خرید کردم'})()]), None

    monkeypatch.setattr(api.voice, 'model', lambda: PersianRecognizer())
    heard = test_client.post('/api/transcribe', content=silence_wav())
    assert heard.status_code == 200
    assert heard.json()['text'] == 'امروز خرید کردم'
    assert calls['language'] == 'fa'
    assert calls['task'] == 'transcribe'
