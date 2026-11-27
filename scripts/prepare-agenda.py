"""Read an Excel agenda without modifying it; emit a private, repeatable import payload.

Requires openpyxl. No customer data is included in this source file.
"""
import argparse
import datetime as dt
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo

import openpyxl


def key(value):
    return ' '.join(unicodedata.normalize('NFC', value).casefold().split())


def date_grid(sheet):
    dates = {}
    header_row = None
    for row in sheet:
        headers = {c.column: c.value.date() for c in row if isinstance(c.value, dt.datetime)}
        if headers:
            dates = headers
            header_row = row[0].row
        for cell in row:
            yield cell, dates.get(cell.column), header_row


def prepare(path):
    values = openpyxl.load_workbook(path, data_only=True)
    formulas = openpyxl.load_workbook(path, data_only=False)
    sheet = values['AGENDA']
    source = []
    entries = []
    time_pattern = re.compile(r'^\s*(\d{1,2})\s*[hH:]\s*(\d{2})?\s*[-–]?\s*(.*)$', re.S)
    for cell, date, header in date_grid(sheet):
        if cell.value is None:
            continue
        raw = str(cell.value)
        formula = formulas['AGENDA'][cell.coordinate].value
        metadata = {'fill': str(cell.fill.fgColor.index), 'comment': cell.comment.text if cell.comment else None}
        source.append({'cell': cell.coordinate, 'value': raw, 'formula': formula if isinstance(formula, str) and formula.startswith('=') else None, **metadata})
        if not isinstance(cell.value, str) or not 3 <= cell.column <= 9:
            continue
        match = time_pattern.match(raw)
        if match and (header is None or cell.row > header + 2):
            hour, minute, body = match.groups()
            hour, minute = int(hour), int(minute or 0)
            name = re.split(r'\s*-\s*\d+\b', body.strip(' -|'), maxsplit=1)[0]
            name = re.sub(r'\s+\d+\s*(?:pg.*|off.*)?$', '', name, flags=re.I)
            name = re.sub(r'\b(pg|off|pres)\b.*$', '', name, flags=re.I).strip(' -|,')
            reason = None
            if date is None:
                reason = 'Coluna sem data: não inferir o dia pelas colunas vizinhas.'
            elif hour > 23 or minute > 59:
                reason = 'Horário inválido na origem.'
            elif len(name) < 2 or key(name) in ['off', 'pres', 'pg']:
                reason = 'Nome não identificado.'
            elif re.search(r'\boff\b', raw, re.I):
                reason = 'Marcação off: confirmar se foi cancelado ou bloqueado.'
            elif '\n' in body or re.search(r'\d{1,2}[hH:]\d{2}',body):
                reason = 'Mais de uma informação ou horário na célula.'
            elif re.search(r'\b(dom|cardiologista|dentista)\b',body,re.I):
                reason = 'Possível compromisso pessoal: revisar data e classificação.'
            start = dt.datetime.combine(date,dt.time(hour,minute),tzinfo=ZoneInfo('America/Sao_Paulo')).isoformat() if date and hour<24 and minute<60 else None
            mode = 'onsite' if re.search(r'\bpres\b',raw,re.I) else 'unknown'
            entries.append({'cell':cell.coordinate,'raw':raw,'name':name,'name_key':key(name),'start':start,'mode':mode,'state':'review','reason':reason,'metadata':metadata})
        elif header is not None and cell.row == header + 2 and date:
            entries.append({'cell':cell.coordinate,'raw':raw,'start':None,'state':'note','reason':'Anotação do cabeçalho da semana / aniversário.','metadata':{'date':date.isoformat(),**metadata}})
        elif date and cell.row > (header or 0) + 2 and not re.search(r'feira|sábado|domingo',raw,re.I):
            entries.append({'cell':cell.coordinate,'raw':raw,'state':'note','reason':'Anotação preservada, sem horário interpretável.','metadata':{'date':date.isoformat(),**metadata}})
    birthdays = []
    seen = set()
    for row in values['Niver']:
        value, names = row[1].value, row[2].value
        if not names or not value:
            continue
        if isinstance(value, dt.datetime):
            month, day = value.month, value.day
        else:
            match = re.search(r'(\d{1,2})\D+(\d{1,2})',str(value))
            if not match:
                continue
            day, month = map(int,match.groups())
        try:
            dt.date(2000,month,day)
        except ValueError:
            continue
        for name in re.split(r'[,\n]+',str(names)):
            name = name.strip()
            if len(name)<2:
                continue
            identity = f'{key(name)}:{month:02}:{day:02}'
            if identity in seen:
                continue
            seen.add(identity)
            birthdays.append({'name':name,'month':month,'day':day,'source_key':f'Niver:{row[2].coordinate}:{hashlib.sha256(identity.encode()).hexdigest()[:16]}','notes':'Dia e mês da aba Niver. O ano da célula não foi tratado como ano de nascimento.'})
    return {'source_hash':hashlib.sha256(path.read_bytes()).hexdigest(),'filename':path.name,'sheet_name':'AGENDA','source_data':{'cells':source,'merged_ranges':[str(r) for r in sheet.merged_cells.ranges]},'entries':entries,'birthdays':birthdays}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('workbook',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    args = parser.parse_args()
    payload = prepare(args.workbook)
    args.output.write_text(json.dumps(payload,ensure_ascii=False,default=str),encoding='utf-8')
    args.output.chmod(0o600)
    print(json.dumps({'cells':len(payload['source_data']['cells']),'entries':len(payload['entries']),'candidates':sum(e['state']!='note' for e in payload['entries']),'initial_review':sum(bool(e.get('reason')) and e['state']!='note' for e in payload['entries']),'birthdays':len(payload['birthdays'])}))
