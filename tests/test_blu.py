from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import secrets

from fastapi.testclient import TestClient
import jdatetime
from openpyxl import load_workbook
import pytest

from server import app as api, blu, ledger


@pytest.fixture
def owner(tmp_path, monkeypatch):
    password = secrets.token_urlsafe(20)
    monkeypatch.setattr(api, 'PASSWORD', password)
    monkeypatch.setattr(api, 'HOST', 'ledger.test')
    monkeypatch.setattr(ledger, 'DB_PATH', tmp_path / 'ledger.sqlite3')
    with TestClient(api.app, base_url='https://ledger.test', headers={'X-PoolomKoo':'1'}) as c:
        c.auth = ('poolomkoo', password)
        yield c


def link(c, automatic=True, platform='android'):
    r = c.put('/api/blu/phone', json={'platform': platform, 'automatic': automatic})
    assert r.status_code == 200 and r.headers['cache-control'] == 'no-store'
    key = r.json()['key']
    assert len(key) == 43 and key.encode() not in ledger.DB_PATH.read_bytes()
    return TestClient(api.app, base_url='https://ledger.test', headers={'Authorization':'Bearer ' + key})


def sample(key='1', **fields):
    day = jdatetime.date.fromgregorian(date=datetime.now(blu.TEHRAN).date())
    return {'id':sha256(key.encode()).hexdigest(), 'amount':'۱٬۰۲۳٬۴۵۶', 'unit':'ریال',
            'direction':'از حساب شما پرید', 'time':'۰۹:۱۵', 'date':day.strftime('%Y.%m.%d'), **fields}


def state(c):
    return c.get('/api/blu/status').json()


def phone_url(c):
    return '/api/blu/phone/' + state(c)['phone']['id']


def book(c):
    return c.get('/api/ledger').json()


def send(c, **fields):
    return c.post('/api/blu/alerts', json=sample(**fields))


def test_separate_permissions_and_revocation(owner):
    assert state(owner)['phone'] is None
    assert send(owner).status_code == 401
    phone = link(owner)
    assert owner.put('/api/blu/phone',json={'platform':'ios','automatic':True}).status_code == 409
    for path in ('ledger', 'blu/status', 'blu/download/ios', 'blu/download/android', 'export.xlsx'):
        assert phone.get('/api/'+path).status_code == 401
    assert phone.delete(phone_url(owner)).status_code == 401
    assert phone.put('/api/ledger', json=book(owner)).status_code == 401
    assert phone.put('/api/blu/review',json={}).status_code == 401
    assert phone.post('/api/blu/alerts', headers={'Origin':'https://other.test'}, json=sample()).status_code == 403
    assert phone.post('/api/blu/alerts',json={'test':'ping'}).json() == {'ok':True}
    assert state(owner)['phone']['lastSeen'] and state(owner)['phone']['lastEvent'] is None
    assert book(owner)['revision'] == 0
    previous = phone_url(owner)
    assert owner.request('DELETE',previous,content=b'').status_code == 200
    assert state(owner)['phone'] is None and send(phone).status_code == 401
    replacement = link(owner,platform='ios')
    assert owner.delete(previous).status_code == 409
    assert send(phone).status_code == 401 and send(replacement).status_code == 200


def test_companion_downloads_require_dashboard_access(owner, tmp_path, monkeypatch):
    monkeypatch.setattr(blu, 'BUNDLES', tmp_path)
    assert state(owner)['downloads'] == []
    phone = link(owner)
    with TestClient(api.app, base_url='https://ledger.test') as guest:
        for platform, filename in blu.DOWNLOADS.items():
            path = '/api/blu/download/' + platform
            assert owner.get(path).status_code == 404
            payload = b'fixture-' + platform.encode()
            (tmp_path / filename).write_bytes(payload)
            for client in (guest, phone):
                denied = client.get(path)
                assert denied.status_code == 401 and 'no-store' in denied.headers['cache-control']
            response = owner.get(path)
            assert response.status_code == 200 and response.content == payload
            assert response.headers['cache-control'] == 'no-store'
            assert response.headers['content-disposition'] == f'attachment; filename="{filename}"'
    assert set(state(owner)['downloads']) == {'android', 'ios'}
    assert owner.get('/api/blu/download/ledger.sqlite3').status_code == 422


def test_alert_matching_an_imported_statement_goes_to_review(owner):
    phone = link(owner)
    tx = {'id':'row-1', 'source':'blu', 'bankKey':'statement-row-1', 'amount':1023456,
          'date':datetime.now(blu.TEHRAN).date().isoformat(), 'type':'expense',
          'title':'خرید', 'category':'سایر هزینه‌ها'}
    saved = owner.put('/api/ledger', json={**book(owner), 'transactions':[tx]})
    assert saved.status_code == 200
    for _ in range(2):
        assert send(phone).status_code == 200
    assert book(owner) == saved.json()
    pending = state(owner)['pending']
    assert len(pending) == 1 and pending[0]['source'] == 'blu-alert'
    assert pending[0]['amount'] == tx['amount']
    decision = {'event':pending[0]['bankKey'], 'accept':False, 'revision':saved.json()['revision']}
    assert owner.put('/api/blu/review', json=decision).status_code == 200
    assert not state(owner)['pending'] and book(owner) == saved.json()


def test_auto_exact_units_export_and_duplicate_replay(owner):
    phone = link(owner)
    stale = book(owner)
    assert send(phone).json() == {'ok':True}
    assert send(phone).json() == {'ok':True}
    assert owner.put('/api/ledger',json=stale).status_code == 409
    assert send(phone,key='pay',amount='۱,۲۳۴',unit='تومان',direction='به حساب شما نشست').status_code == 200
    b = book(owner)
    assert state(owner)['revision'] == b['revision'] == 2
    assert [(t['type'],t['amount']) for t in b['transactions']] == [('income',12340),('expense',1023456)]
    tx = b['transactions'][1]
    assert tx['date'] == datetime.now(blu.TEHRAN).date().isoformat()
    assert tx['note'] == '09:15' and tx['source'] == 'blu-alert'
    out = load_workbook(BytesIO(owner.get('/api/export.xlsx').content))
    assert out['تراکنش‌ها']['G2'].value == 'اعلان بلو'
    assert owner.put('/api/ledger',json={**b,'transactions':[]}).status_code == 200
    assert send(phone).status_code == 200 and not book(owner)['transactions']


def test_review_similar_and_manual_mode(owner):
    phone = link(owner,False)
    assert send(phone).status_code == 200
    assert send(phone).status_code == 200
    assert not book(owner)['transactions']
    queue = state(owner)['pending']
    assert len(queue) == 1
    decision = {'event':queue[0]['bankKey'], 'accept':True, 'revision':0}
    assert owner.put('/api/blu/review',json={**decision,'revision':8}).status_code == 409
    assert owner.put('/api/blu/review',json=decision).status_code == 200
    assert owner.put('/api/blu/review',json=decision).status_code == 409
    assert book(owner)['revision'] == 1 and not state(owner)['pending']
    assert owner.delete(phone_url(owner)).status_code == 200
    phone = link(owner)
    assert send(phone,key='two',time='13:03').status_code == 200
    pending = state(owner)['pending']
    assert len(pending) == 1 and book(owner)['revision'] == 1
    assert owner.delete(phone_url(owner)).status_code == 200
    assert state(owner)['pending'] == pending
    assert owner.put('/api/blu/review',json={'event':pending[0]['bankKey'],'accept':False,'revision':1}).status_code == 200
    assert not state(owner)['pending'] and book(owner)['revision'] == 1


def test_concurrent_phone_deliveries(owner):
    phone = link(owner)
    events = [sample(str(i),amount=str(15000+i)) for i in range(8)]
    with ThreadPoolExecutor(max_workers=6) as pool:
        replies=list(pool.map(lambda e:phone.post('/api/blu/alerts',json=e).status_code,events*2))
    assert replies == [200]*16
    assert book(owner)['revision'] == 8 and len(book(owner)['transactions']) == 8
    assert not state(owner)['pending']


@pytest.mark.parametrize('update', [
    {'body':'unexpected input'}, {'balance':'12345'}, {'amount':'12,34'}, {'amount':'-300'}, {'amount':1.5},
    {'unit':'USD'}, {'amount':'۰'}, {'amount':'1000000000000000'}, {'direction':'در حال بررسی'},
    {'time':'25:20'}, {'date':'۱۴۰۵.۱۳.۰۴'}, {'date':'0000-01-01'}, {'id':'repeat'},
    {'date':(datetime.now(blu.TEHRAN).date()+timedelta(days=2)).isoformat()},
])
def test_reject_invalid_fields_without_echo(owner,update):
    phone = link(owner)
    r = send(phone,**update)
    assert r.status_code == 422 and r.json()=={'detail':'Invalid Blu transaction fields.'}
    assert not state(owner)['pending'] and book(owner)['revision'] == 0


def test_reject_large_or_raw_message(owner):
    phone = link(owner)
    assert phone.post('/api/blu/alerts',content='raw text').status_code == 415
    assert phone.post('/api/blu/alerts',json={'raw':'A'*2000}).status_code == 413
    assert phone.post('/api/blu/alerts',content=b'{}',headers={'Content-Type':'text/html'}).status_code == 415
    assert phone.post('/api/blu/alerts',content=b'not JSON',headers={'Content-Type':'application/json'}).status_code == 422
    assert book(owner)['revision'] == 0


def test_ios_filter_and_submission(owner):
    phone = link(owner,platform='ios')
    script = Path('phone/ios/PoolomKoo.cherri').read_text()
    pattern = lambda name: re.search("const "+name+" = matchText\\('([^']+)'",script)[1]
    def read(text):
        if re.search(pattern('excluded'),text):
            return None
        found = re.fullmatch(pattern('alertLine'),text)
        if not found:
            return None
        keys = ('amount','unit','direction','time','date')
        return {'id':sha256(text.encode()).hexdigest(), **dict(zip(keys,found.groups()))}
    msg = 'بلو\nواریز پول\nعلی عزیز، 1,234,567ریال به حساب شما نشست.\nموجودی: 9,000,000 ریال\n13:11\n' + sample()['date']
    assert read(msg)['amount'] == '1,234,567'
    for bad in (msg+'\nرمز ورود',msg.replace('علی','کد'),msg.replace('واریز پول','در حال بررسی'),msg.replace('نشست','مسدود شد')):
        assert read(bad) is None
    assert phone.post('/api/blu/alerts',json=read(msg)).status_code == 200
    assert book(owner)['transactions'][0]['amount'] == 1234567
