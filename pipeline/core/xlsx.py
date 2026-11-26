"""A tiny xlsx reader (stdlib only) for the INDEC workbooks."""

from __future__ import annotations

import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def _strings(z: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    out = []
    for si in root.findall("m:si", NS):
        out.append("".join(t.text or "" for t in si.iter(MAIN + "t")))
    return out


def _cell(c, strings: list[str]) -> str:
    kind = c.attrib.get("t")
    v = c.find("m:v", NS)
    if v is not None and v.text is not None:
        return strings[int(v.text)] if kind == "s" else v.text
    inline = c.find("m:is", NS)
    if inline is not None:
        return "".join(t.text or "" for t in inline.iter(MAIN + "t"))
    return ""


def sheet_rows(path: Path, sheet_index: int = 0) -> list[list[str]]:
    """Every row of one worksheet, as a list of cell strings in file order (not by column letter)."""
    with zipfile.ZipFile(path) as z:
        strings = _strings(z)
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        sheets = wb.findall("m:sheets/m:sheet", NS)
        rid = sheets[sheet_index].attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = next(rel.attrib["Target"] for rel in rels if rel.attrib["Id"] == rid)
        if not target.startswith("xl/"):
            target = "xl/" + target.lstrip("/")
        root = ET.fromstring(z.read(target))
        rows = []
        for row in root.findall("m:sheetData/m:row", NS):
            rows.append([_cell(c, strings) for c in row.findall("m:c", NS)])
        return rows


def _col_index(ref: str) -> int:
    """'C12' → 2 (0-based column)."""
    n = 0
    for ch in ref:
        if ch.isalpha():
            n = n * 26 + (ord(ch.upper()) - 64)
        else:
            break
    return n - 1


def sheet_names(path: Path) -> list[str]:
    with zipfile.ZipFile(path) as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        return [s.attrib["name"] for s in wb.findall("m:sheets/m:sheet", NS)]


def sheet_grid(path: Path, name: str) -> list[list[str | None]]:
    """Rows of the worksheet called `name`, each padded so that cell k is column k (None where empty).

    Unlike sheet_rows, empty cells keep their place, which wide time-series sheets need.
    """
    with zipfile.ZipFile(path) as z:
        strings = _strings(z)
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        sheet = next(s for s in wb.findall("m:sheets/m:sheet", NS) if s.attrib["name"] == name)
        rid = sheet.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = next(rel.attrib["Target"] for rel in rels if rel.attrib["Id"] == rid)
        target = target.lstrip("/")
        if not target.startswith("xl/"):
            target = "xl/" + target
        out = []
        for _ev, el in ET.iterparse(z.open(target)):
            if el.tag != MAIN + "row":
                continue
            row: list[str | None] = []
            for c in el.findall("m:c", NS):
                k = _col_index(c.attrib.get("r", "")) if c.attrib.get("r") else len(row)
                while len(row) < k:
                    row.append(None)
                v = _cell(c, strings)
                row.append(v if v != "" else None)
            out.append(row)
            el.clear()
        return out


def serial_date(v) -> str | None:
    """Excel serial day number → 'YYYY-MM' (None if not a number)."""
    import datetime as _dt

    try:
        d = _dt.date(1899, 12, 30) + _dt.timedelta(days=int(float(v)))
    except (TypeError, ValueError):
        return None
    return f"{d.year:04d}-{d.month:02d}"
