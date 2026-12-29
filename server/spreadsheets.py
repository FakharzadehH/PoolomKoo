import csv
from datetime import date, datetime, time
from io import BytesIO, StringIO
from zipfile import ZipFile

import jdatetime
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
import xlrd

from .ledger import Ledger


def cell_text(value):
    if value is None:
        return ''
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()[:500]


def collect(rows):
    output = []
    chars = 0
    for index, row in enumerate(rows):
        if index >= 15000 or len(row) > 100:
            raise ValueError('too many cells')
        cells = list(map(cell_text, row))
        chars += sum(map(len, cells))
        if chars > 5_000_000:
            raise ValueError('too much data')
        if any(cells):
            output.append(cells)
    return output


def read_table(data: bytes, fmt: str):
    if fmt == 'csv':
        encoding = 'utf-16' if data.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig'
        text = data.decode(encoding)
        try:
            dialect = csv.Sniffer().sniff(text[:4096], delimiters=',;\t')
        except csv.Error:
            dialect = csv.excel
        return collect(csv.reader(StringIO(text), dialect))
    if fmt == 'xls':
        book = xlrd.open_workbook(file_contents=data, on_demand=True)
        try:
            sheet = book.sheet_by_index(0)
            return collect([xlrd.xldate_as_datetime(c.value, book.datemode)
                            if c.ctype == xlrd.XL_CELL_DATE else c.value for c in sheet.row(i)]
                           for i in range(sheet.nrows))
        finally:
            book.release_resources()
    if fmt != 'xlsx':
        raise ValueError('unsupported file')
    with ZipFile(BytesIO(data)) as archive:
        if sum(entry.file_size for entry in archive.infolist()) > 48 * 1024**2:
            raise ValueError('oversized workbook')
    book = load_workbook(BytesIO(data), read_only=True, data_only=True, keep_links=False)
    try:
        sheet = book.worksheets[0]
        if (sheet.max_column or 0) > 100:
            raise ValueError('too many columns')
        return collect(sheet.iter_rows(values_only=True))
    finally:
        book.close()


def export_book(ledger: Ledger) -> bytes:
    book = Workbook()
    book.remove(book.active)

    def table(name, headers, rows):
        sheet = book.create_sheet(name)
        sheet.sheet_view.rightToLeft = True
        sheet.freeze_panes = 'A2'
        sheet.append(headers)
        for i, cell in enumerate(sheet[1], 1):
            cell.font = Font(bold=True, color='FFFFFF')
            cell.fill = PatternFill('solid', fgColor='3742FA')
            sheet.column_dimensions[get_column_letter(i)].width = 25
        for row in rows:
            sheet.append(row)
            for cell in sheet[sheet.max_row]:
                if isinstance(cell.value, str):
                    # Bank descriptions and user labels must remain literal Excel text.
                    cell.data_type = 's'
                elif isinstance(cell.value, int):
                    cell.number_format = '#,##0'
        sheet.auto_filter.ref = sheet.dimensions

    sources = {'blu-alert': 'اعلان بلو', 'blu': 'بلو', 'manual': 'دستی', 'voice': 'صوتی', 'text': 'متنی'}
    table('تراکنش‌ها', ['تاریخ', 'شرح', 'دسته', 'برداشت (ریال)', 'واریز (ریال)', 'یادداشت', 'منبع'],
          ((jdatetime.date.fromgregorian(date=r.date).strftime('%Y/%m/%d'), r.title, r.category,
            r.amount if r.type == 'expense' else None, r.amount if r.type == 'income' else None,
            r.note, sources[r.source]) for r in ledger.transactions))
    table('بودجه', ['ماه', 'دسته', 'سقف (ریال)'], ((b.month, b.category, b.amount) for b in ledger.budgets))
    table('صندوق‌ها', ['نام', 'هدف (ریال)', 'پس‌انداز (ریال)'], ((g.title, g.target, g.saved) for g in ledger.goals))
    stream = BytesIO()
    book.save(stream)
    return stream.getvalue()
