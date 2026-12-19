"""Copies the business documents of farmora_docs into the assistant's knowledge base.

    python ai/scripts/sync_farmora_docs.py [path/to/farmora_docs]

Reads farmora_docs/README.md (system overview) and farmora_docs/analysis/*.md (BRD B0 → B8) and writes
them to docs/policy/business/ in the format ai/app/ingest expects (see docs/policy/README.md):

- front matter (id, title, audience, lang, version, effective_date) built from each BRD's info table;
- one H1, H2 sections, H3 subsections: H4 and deeper become bold lines, so they stay inside their H3;
- dropped: table of contents, traceability matrix, reading guides, Mermaid diagrams, `---` rules,
  link targets (the link text is kept);
- tables longer than TABLE_WORDS are cut into several tables that repeat the header row, so the
  chunker can split a long section at blank lines and every piece still has its column names.

The output folder is rewritten on every run: edit farmora_docs, not the generated files.
"""
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = REPO.parent / "farmora_docs"
OUT_DIR = REPO / "docs" / "policy" / "business"

# BRDs are internal design documents (status "Draft – chờ review") and describe the target process,
# which differs in places from the published user policies; keep them to internal staff.
AUDIENCE = ["coordinator", "admin"]

# A table piece stays under the chunker's 400-word limit (ai/app/ingest/chunking.py MAX_WORDS).
TABLE_WORDS = 300

# H2 sections that only point to other places or list ids: noise for retrieval.
DROP_SECTIONS = re.compile(r"^(Mục lục|\d+\.\s*(Ma trận truy vết|Danh mục Chỉ dẫn|Lộ trình đọc))", re.I)

LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")


def doc_id(path: Path) -> str:
    if path.name == "README.md":
        return "farmora-overview"
    # "3.2. analysis_supplier_led_auction.md" → "brd-3-2-supplier-led-auction"
    match = re.match(r"([\d.]+?)\.?\s+analysis_(.+)\.md$", path.name)
    if not match:
        raise ValueError(f"{path.name}: unexpected file name")
    number, name = match.groups()
    return f"brd-{number.replace('.', '-')}-{name.replace('_', '-')}"


def info_table(lines: list[str]) -> dict[str, str]:
    """The | Thuộc tính | Giá trị | table under the H1."""
    info = {}
    for line in lines:
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) == 2 and not set(cells[1]) <= set("-: "):
            info[LINK.sub(r"\1", cells[0]).strip("* ")] = LINK.sub(r"\1", cells[1])
    return info


def iso_date(text: str) -> str | None:
    try:
        return datetime.strptime(text.strip(), "%d/%m/%Y").date().isoformat()
    except ValueError:
        return None


def is_table_row(line: str) -> bool:
    return line.lstrip().startswith("|")


def split_table(rows: list[str]) -> list[str]:
    """A table as one block, or several blocks repeating the header when it is too long."""
    if len(" ".join(rows).split()) <= TABLE_WORDS or len(rows) < 3:
        return ["\n".join(rows)]
    header, body = rows[:2], rows[2:]
    pieces, current = [], []
    for row in body:
        if current and len(" ".join(header + current + [row]).split()) > TABLE_WORDS:
            pieces.append("\n".join(header + current))
            current = []
        current.append(row)
    if current:
        pieces.append("\n".join(header + current))
    return pieces


def convert(path: Path) -> tuple[dict, str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    first_h2 = next(i for i, line in enumerate(lines) if line.startswith("## "))
    title = lines[0].removeprefix("# ").strip()
    title = re.sub(r"^BRD\s*[–-]\s*", "Quy trình ", title)
    info = info_table(lines[1:first_h2])

    out: list[str] = [f"# {title}", ""]
    table: list[str] = []
    dropping = False
    fence: str | None = None  # "keep" or "drop" while inside a ``` block

    def flush_table():
        if table:
            out.append("\n\n".join(split_table(table)))
            table.clear()

    for line in lines[first_h2:]:
        if fence:
            if line.startswith("```"):
                fence = None
            elif fence == "keep" and not dropping:
                out.append(line)
            continue
        if line.startswith("```"):
            flush_table()
            fence = "drop" if "mermaid" in line else "keep"
            if fence == "keep" and not dropping:
                out.append(line)
            continue

        if line.startswith("## "):
            flush_table()
            dropping = bool(DROP_SECTIONS.match(line[3:].strip()))
            if not dropping:
                out.extend(["", LINK.sub(r"\1", line), ""])
            continue
        if dropping:
            continue

        if is_table_row(line):
            table.append(LINK.sub(r"\1", line.strip()))
            continue
        flush_table()

        if line.strip() == "---":
            continue
        if match := re.match(r"^#{4,}\s+(.*)", line):
            out.extend(["", "**" + LINK.sub(r"\1", match.group(1).strip()) + "**", ""])
            continue
        if line.startswith("### "):
            out.extend(["", LINK.sub(r"\1", line), ""])
            continue
        line = re.sub(r"^>\s?", "", line)
        out.append(LINK.sub(r"\1", line))
    flush_table()

    body = re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip() + "\n"
    version = info.get("Phiên bản") or info.get("Phiên bản bộ tài liệu") or ""
    meta = {
        "id": doc_id(path),
        "title": title,
        "version": re.match(r"[\d.]+", version).group(0) if re.match(r"[\d.]+", version) else "",
        "effective_date": iso_date(info.get("Ngày cập nhật", "")),
        "status": info.get("Trạng thái", ""),
    }
    return meta, body


def front_matter(meta: dict, source: str) -> str:
    lines = [
        "---",
        f"# Generated from farmora_docs/{source} by ai/scripts/sync_farmora_docs.py. Do not edit here.",
        f"id: {meta['id']}",
        f'title: "{meta["title"]}"',
        f"audience: [{', '.join(AUDIENCE)}]",
        "lang: vi",
    ]
    if meta["version"]:
        lines.append(f'version: "{meta["version"]}"')
    if meta["effective_date"]:
        lines.append(f"effective_date: {meta['effective_date']}")
    if meta["status"]:
        lines.append(f'status: "{meta["status"]}"')
    lines.append("---")
    return "\n".join(lines) + "\n\n"


README = """# Business process documents (generated)

Generated by `ai/scripts/sync_farmora_docs.py` from the `farmora_docs` repository: the system overview
(`farmora-overview.md`) and the business requirement documents B0 → B8 (`brd-*.md`).

- **Do not edit these files.** Change `farmora_docs`, then run
  `python ai/scripts/sync_farmora_docs.py` and `POST /ingest` (or restart the ai service).
- **Audience:** coordinator and admin only. The BRDs describe the designed process and are still drafts;
  in places they differ from the user policies one level up, which stay the reference for users.
"""


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    files = [source / "README.md", *sorted((source / "analysis").glob("*.md"))]
    missing = [str(path) for path in files if not path.is_file()]
    if missing:
        sys.exit(f"Not found: {', '.join(missing)}")

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True)
    (OUT_DIR / "README.md").write_text(README, encoding="utf-8")

    for path in files:
        meta, body = convert(path)
        if "{{" in body:
            sys.exit(f"{path.name}: contains '{{{{', which the ingest pipeline reads as a rule placeholder")
        target = OUT_DIR / f"{meta['id']}.md"
        target.write_text(front_matter(meta, path.relative_to(source).as_posix()) + body, encoding="utf-8")
        print(f"{path.relative_to(source)} → {target.relative_to(REPO)}")


if __name__ == "__main__":
    main()
