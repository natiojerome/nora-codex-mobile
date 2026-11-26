"""Package storyboard PNGs unchanged in a PDF and a ZIP, using the stdlib only.

PNG IDAT bytes are embedded directly. No raster image is edited or recompressed.
"""

from pathlib import Path
import hashlib
import json
import re
import stat
import struct
import zipfile
import zlib

ROOT = Path(__file__).resolve().parent
boards = json.loads((ROOT / "inventaire.json").read_text())
assert len(boards) == 18
assert sum(len(board["screens"]) for board in boards) == 102


def png_stream(path):
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    pos, compressed = 8, []
    width = height = None
    while pos < len(data):
        size = struct.unpack(">I", data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        payload = data[pos + 8:pos + 8 + size]
        crc = struct.unpack(">I", data[pos + 8 + size:pos + 12 + size])[0]
        assert zlib.crc32(kind + payload) & 0xffffffff == crc
        if kind == b"IHDR":
            width, height, depth, color, compression, filtering, interlace = struct.unpack(">IIBBBBB", payload)
            assert (depth, color, compression, filtering, interlace) == (8, 2, 0, 0, 0)
        elif kind == b"IDAT":
            compressed.append(payload)
        elif kind == b"IEND":
            break
        pos += size + 12
    stream = b"".join(compressed)
    assert len(zlib.decompress(stream)) == height * (width * 3 + 1)
    return width, height, stream


objects = [None]


def reserve():
    objects.append(None)
    return len(objects) - 1


def add(data):
    index = reserve()
    objects[index] = data.encode("ascii") if isinstance(data, str) else data
    return index


def stream_object(header, content):
    return add((f"<< {header} /Length {len(content)} >>\nstream\n").encode("ascii") + content + b"\nendstream")


def pdf_text(text):
    return text.encode("cp1252", errors="replace").replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)")


def text_command(x, y, size, text):
    return f"BT /F1 {size} Tf {x} {y} Td (".encode() + pdf_text(text) + b") Tj ET\n"


catalog = reserve()
pages_root = reserve()
outline_root = reserve()
font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
cover = reserve()
page_ids = [reserve() for _ in boards]
outline_ids = [reserve() for _ in boards]
report = []

for i, board in enumerate(boards):
    path = ROOT / board["image"]
    assert path.is_file() and path.stat().st_size > 10000
    width, height, compressed = png_stream(path)
    image_obj = stream_object(
        f"/Type /XObject /Subtype /Image /Width {width} /Height {height} "
        f"/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode "
        f"/DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns {width} >>",
        compressed,
    )
    pw, ph = width / 2, height / 2 + 36
    content = f"q {pw} 0 0 {height / 2} 0 24 cm /Im1 Do Q\n".encode()
    content += text_command(12, 9, 9, f"{i + 1:02d} / {board['title']} | {len(board['screens'])} vues | Données fictives")
    content_id = stream_object("", content)
    objects[page_ids[i]] = (
        f"<< /Type /Page /Parent {pages_root} 0 R /MediaBox [0 0 {pw} {ph}] "
        f"/Resources << /XObject << /Im1 {image_obj} 0 R >> /Font << /F1 {font} 0 R >> >> "
        f"/Contents {content_id} 0 R >>"
    ).encode()
    title = ("\ufeff" + board["title"]).encode("utf-16be").hex()
    siblings = (f"/Prev {outline_ids[i - 1]} 0 R " if i else "")
    siblings += (f"/Next {outline_ids[i + 1]} 0 R " if i + 1 < len(boards) else "")
    objects[outline_ids[i]] = (
        f"<< /Title <{title}> /Parent {outline_root} 0 R {siblings} /Dest [{page_ids[i]} 0 R /Fit] >>"
    ).encode()
    report.append({"board": board["id"], "image": board["image"], "screens": len(board["screens"]),
                   "dimensions": [width, height], "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})

cover_content = b"0.03 0.19 0.21 rg\n"
cover_content += text_command(36, 551, 27, "nora / le QG studio")
cover_content += text_command(36, 522, 14, "Storyboard complet : 18 planches, 102 vues")
cover_content += text_command(36, 500, 11, "96 vues mobiles + 6 adaptations tablette et ordinateur. Direction retenue : QG studio.")
cover_content += text_command(36, 482, 10, "Images conceptuelles, données fictives, fonctions à intégrer. Cliquez sur une rubrique.")
annotations = []
for i, board in enumerate(boards):
    y = 450 - i * 21
    cover_content += text_command(44, y, 12, f"{i + 1:02d}   {board['title']}")
    cover_content += text_command(690, y, 10, f"{len(board['screens'])} vues")
    annotations.append(add(f"<< /Type /Annot /Subtype /Link /Rect [36 {y - 4} 790 {y + 14}] "
                           f"/Border [0 0 0] /Dest [{page_ids[i]} 0 R /Fit] >>"))
cover_content += text_command(36, 44, 10, "La couverture correspond au cadrage actuel ; elle ne certifie pas la parité technique avec Codex.")
cover_stream = stream_object("", cover_content)
objects[cover] = (f"<< /Type /Page /Parent {pages_root} 0 R /MediaBox [0 0 842 595] "
                  f"/Resources << /Font << /F1 {font} 0 R >> >> /Contents {cover_stream} 0 R "
                  f"/Annots [{' '.join(f'{i} 0 R' for i in annotations)}] >>").encode()
objects[pages_root] = (f"<< /Type /Pages /Count {len(boards) + 1} "
                       f"/Kids [{' '.join(f'{i} 0 R' for i in [cover] + page_ids)}] >>").encode()
objects[outline_root] = (f"<< /Type /Outlines /First {outline_ids[0]} 0 R "
                         f"/Last {outline_ids[-1]} 0 R /Count {len(boards)} >>").encode()
objects[catalog] = (f"<< /Type /Catalog /Pages {pages_root} 0 R /Outlines {outline_root} 0 R "
                    f"/PageMode /UseOutlines /OpenAction [{cover} 0 R /Fit] >>").encode()
assert all(obj is not None for obj in objects[1:])
out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
offsets = [0]
for i, obj in enumerate(objects[1:], 1):
    offsets.append(len(out))
    out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
xref = len(out)
out += f"xref\n0 {len(objects)}\n0000000000 65535 f \n".encode()
for offset in offsets[1:]:
    out += f"{offset:010d} 00000 n \n".encode()
out += f"trailer\n<< /Size {len(objects)} /Root {catalog} 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
pdf_path = ROOT / "Nora-QG-storyboard.pdf"
pdf_path.write_bytes(out)
assert out[xref:xref + 4] == b"xref"
assert len(re.findall(rb"/Type /Page\b", out)) == 19

with zipfile.ZipFile(ROOT / "Nora-QG-planches.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for board in boards:
        archive.write(ROOT / board["image"], board["image"])
    for filename in ("inventaire.json", "README.md", "PROMPTS.md", "assembler.py", "Nora-QG-storyboard.pdf"):
        archive.write(ROOT / filename, filename)
with zipfile.ZipFile(ROOT / "Nora-QG-planches.zip") as archive:
    assert archive.testzip() is None
    assert len([name for name in archive.namelist() if name.endswith(".png")]) == 18

for path in ROOT.rglob("*"):
    if path.is_file():
        assert path.stat().st_mode & stat.S_IRUSR
        assert path.stat().st_mode & stat.S_IROTH, f"Not readable by expected workspace users: {path}"

summary = {"boards": len(boards), "views": 102, "pdf_pages": 19, "images_unchanged": True,
           "zip_verified": True, "pdf_size": pdf_path.stat().st_size, "images": report}
(ROOT / "verification.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
print(json.dumps({key: value for key, value in summary.items() if key != "images"}, ensure_ascii=False))
