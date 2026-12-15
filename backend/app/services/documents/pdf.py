"""
Shared PDF layout for every exported document.

One A4 template (header, footer, headings, tables, notices) so that all
exports look alike. Text is shaped with HarfBuzz, which Hindi and Kannada
need to render correctly.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Sequence

from fontTools.ttLib import TTFont
from fpdf import FPDF
from fpdf.enums import TableCellFillMode, XPos, YPos
from fpdf.fonts import FontFace

FONT_DIR = Path(__file__).parent / "fonts"
BRAND_NAME = "CareBridge"

DEEP_TEAL = (6, 78, 79)
DARK_TEAL = (7, 95, 96)
TEAL = (8, 127, 131)
ACCENT = (32, 184, 174)
MINT = (221, 243, 239)
PALE_MINT = (239, 248, 246)
WHITE = (255, 255, 255)
TEXT = (21, 61, 59)
MUTED = (112, 133, 129)
BORDER = (226, 236, 233)

MARGIN = 16
_FAMILIES = {
    "noto": "NotoSans",
    "deva": "NotoSansDevanagari",
    "knda": "NotoSansKannada",
    "math": "NotoSansMath",  # comparison signs and arrows; regular weight only
}
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


@lru_cache
def _supported_codepoints() -> frozenset[int]:
    """Characters at least one bundled font can draw."""
    points: set[int] = {9, 10, 0x200C, 0x200D}
    for name in _FAMILIES.values():
        with TTFont(FONT_DIR / f"{name}-Regular.ttf") as font:
            points.update(font.getBestCmap())
    return frozenset(points)


def plain_markdown(text: str) -> list[tuple[str, str]]:
    """Split light Markdown into (kind, text) blocks: heading, bullet or text."""
    blocks: list[tuple[str, str]] = []
    paragraph: list[str] = []

    def flush() -> None:
        if paragraph:
            blocks.append(("text", " ".join(paragraph)))
            paragraph.clear()

    for raw in str(text or "").replace("\r\n", "\n").split("\n"):
        line = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: m[1] or m[2], raw).strip()
        line = line.replace("`", "")
        heading = re.match(r"^#{1,6}\s+(.*)", line)
        bullet = re.match(r"^(?:[-*•]|\d+[.)])\s+(.*)", line)
        if not line or re.fullmatch(r"[-*_]{3,}", line):
            flush()
        elif heading:
            flush()
            blocks.append(("heading", heading[1]))
        elif bullet:
            flush()
            # Keep the original numbering of ordered lists.
            number = re.match(r"^(\d+)[.)]", line)
            blocks.append(("bullet", f"{number[1]}. {bullet[1]}" if number else bullet[1]))
        else:
            paragraph.append(line)
    flush()
    return blocks


class MedicalPDF(FPDF):
    """A4 document with the shared brand header, footer and building blocks."""

    def __init__(
        self,
        *,
        title: str,
        category: str,
        reference: str,
        status: str | None = None,
        generated_at: datetime | None = None,
    ) -> None:
        super().__init__(format="A4", unit="mm")
        self.doc_title = title
        self.category = category
        self.reference = reference
        self.status = status
        self.generated_at = generated_at or datetime.now(timezone.utc)
        self.missing_characters = 0

        for family, name in _FAMILIES.items():
            self.add_font(family, "", FONT_DIR / f"{name}-Regular.ttf")
            bold = FONT_DIR / f"{name}-Bold.ttf"
            self.add_font(family, "B", bold if bold.exists() else FONT_DIR / f"{name}-Regular.ttf")
        # The main font is listed too: without it, Latin text that follows Hindi
        # or Kannada stays on that script's font and silently loses its letters.
        self.set_fallback_fonts(["noto", "deva", "knda", "math"], exact_match=False)
        self.set_text_shaping(True)

        self.set_title(f"{title} {reference}")
        self.set_author(BRAND_NAME)
        self.set_creator(BRAND_NAME)
        self.set_creation_date(self.generated_at)
        self.set_margins(MARGIN, MARGIN, MARGIN)
        self.set_auto_page_break(auto=True, margin=22)
        self.add_page()
        self._title_block()

    # ── Text safety ──────────────────────────────────────────────────
    def clean(self, value: Any) -> str:
        """Make a value drawable; count (and mark) characters no font has."""
        text = _CONTROL.sub("", str(value)).replace("\t", " ")
        supported = _supported_codepoints()
        unknown = [c for c in text if ord(c) not in supported]
        if unknown:
            self.missing_characters += len(unknown)
            text = "".join(c if ord(c) in supported else "[?]" for c in text)
        return text

    def _font(self, size: float, bold: bool = False, color: tuple = TEXT) -> None:
        self.set_font("noto", "B" if bold else "", size)
        self.set_text_color(*color)

    def _line(self, text: str, height: float, width: float = 0, align: str = "L") -> None:
        self.multi_cell(width, height, text, align=align, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    # ── Page furniture ───────────────────────────────────────────────
    def header(self) -> None:
        top = 10
        self.set_fill_color(*DEEP_TEAL)
        self.rect(MARGIN, top, 9, 9, style="F", round_corners=True, corner_radius=2.2)
        self.set_draw_color(*WHITE)
        self.set_line_width(0.55)
        x, y = MARGIN + 1.6, top + 4.5
        self.polyline(
            [(x, y), (x + 1.5, y), (x + 2.6, y - 2.6), (x + 3.9, y + 2.6), (x + 5, y), (x + 5.8, y)]
        )

        self._font(12.5, True, DEEP_TEAL)
        self.set_xy(MARGIN + 12, top + 0.4)
        self.cell(60, 4.6, BRAND_NAME)
        self._font(7.5, color=MUTED)
        self.set_xy(MARGIN + 12, top + 5)
        self.cell(60, 4, self.category)

        self.set_xy(self.w - MARGIN - 90, top + 0.4)
        self._font(8.5, True, DARK_TEAL)
        self.cell(90, 4.6, self.doc_title, align="R")
        self.set_xy(self.w - MARGIN - 90, top + 5)
        self._font(7.5, color=MUTED)
        self.cell(90, 4, f"Ref: {self.reference}", align="R")

        self.set_draw_color(*BORDER)
        self.set_line_width(0.3)
        self.line(MARGIN, 22.5, self.w - MARGIN, 22.5)
        self.set_draw_color(*ACCENT)
        self.set_line_width(0.9)
        self.line(MARGIN, 22.5, MARGIN + 22, 22.5)
        self.set_y(27)

        if self.status:
            self._font(8, True, DEEP_TEAL)
            self.set_fill_color(*MINT)
            self.set_x(MARGIN)
            self.cell(self.epw, 6, self.status, align="C", fill=True)
            self.set_y(36)

    def footer(self) -> None:
        self.set_y(-16)
        self.set_draw_color(*BORDER)
        self.set_line_width(0.3)
        self.line(MARGIN, self.get_y(), self.w - MARGIN, self.get_y())
        self._font(7, color=MUTED)
        self.set_y(-14)
        self.cell(self.epw / 2, 4, "Confidential medical information")
        self.cell(self.epw / 2, 4, f"Page {self.page_no()} of {{nb}}", align="R")
        self.set_y(-10)
        self.cell(
            self.epw, 4, f"Ref: {self.reference}  ·  Generated {self.generated_at:%d %b %Y, %H:%M} UTC"
        )

    def _title_block(self) -> None:
        self._font(19, True, DEEP_TEAL)
        self._line(self.clean(self.doc_title), 9)
        self.ln(2)

    # ── Building blocks ──────────────────────────────────────────────
    def section(self, heading: str) -> None:
        if self.will_page_break(24):  # never leave a heading stranded
            self.add_page()
        self.ln(3)
        self.set_fill_color(*ACCENT)
        self.rect(MARGIN, self.get_y() + 1.2, 1.4, 4.6, style="F")
        self._font(11.5, True, DARK_TEAL)
        self.set_x(MARGIN + 4)
        self.multi_cell(self.epw - 4, 7, self.clean(heading), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(1)

    def paragraph(self, text: Any, *, muted: bool = False, size: float = 9.8) -> None:
        self._font(size, color=MUTED if muted else TEXT)
        self._line(self.clean(text), size * 0.53)
        self.ln(1.2)

    def bullets(self, items: Sequence[Any]) -> None:
        for item in items:
            text = str(item)
            marker = "" if re.match(r"^\d+\.\s", text) else "•"
            self._font(9.8)
            if self.will_page_break(6):
                self.add_page()
            y = self.get_y()
            self.set_text_color(*TEAL)
            self.set_xy(MARGIN + 1, y)
            self.cell(4, 5.2, marker)
            self.set_text_color(*TEXT)
            self.set_xy(MARGIN + 5, y)
            self.multi_cell(
                self.epw - 5, 5.2, self.clean(text), align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT
            )
        self.ln(1.2)

    def markdown(self, text: str) -> None:
        pending: list[str] = []
        for kind, value in plain_markdown(text):
            if kind == "bullet":
                pending.append(value)
                continue
            if pending:
                self.bullets(pending)
                pending = []
            if kind == "heading":
                self._font(10, True, DEEP_TEAL)
                self._line(self.clean(value), 6)
            else:
                self.paragraph(value)
        if pending:
            self.bullets(pending)

    def data_table(
        self,
        headings: Sequence[str],
        rows: Sequence[Sequence[Any]],
        widths: Sequence[float] | None = None,
        size: float = 8.8,
    ) -> None:
        """Bordered table with a header that repeats on every page."""
        self._font(size)
        self.set_draw_color(*BORDER)
        self.set_line_width(0.3)
        self.set_fill_color(*WHITE)  # otherwise odd rows inherit the last fill
        with self.table(
            col_widths=tuple(widths) if widths else None,
            headings_style=FontFace(emphasis="BOLD", color=DEEP_TEAL, fill_color=MINT),
            cell_fill_color=PALE_MINT,
            cell_fill_mode=TableCellFillMode.EVEN_ROWS,
            line_height=size * 0.55,
            padding=1.8,
            text_align="LEFT",
        ) as table:
            head = table.row()
            for heading in headings:
                head.cell(heading)
            for row in rows:
                line = table.row()
                for value in row:
                    line.cell(self.clean(value))
        self.ln(3)

    def facts(self, pairs: Sequence[tuple[str, Any]]) -> None:
        """Label / value list. Long values wrap and may continue on a new page."""
        label_width = 42
        for label, value in pairs:
            if self.will_page_break(7):
                self.add_page()
            y = self.get_y()
            self._font(8.5, color=MUTED)
            self.set_xy(MARGIN, y)
            self.cell(label_width, 5.4, label)
            self._font(9.8)
            self.set_xy(MARGIN + label_width, y)
            self.multi_cell(
                self.epw - label_width,
                5.4,
                self.clean(value if value not in (None, "") else "Not recorded"),
                align="L",
                new_x=XPos.LMARGIN,
                new_y=YPos.NEXT,
            )
        self.ln(1)

    def notice(self, title: str, body: str) -> None:
        """Mint panel for disclaimers and verification status."""
        width = self.epw - 8
        self._font(8.6)
        lines = self.multi_cell(width, 4.6, self.clean(body), dry_run=True, output="LINES")
        height = 4.6 * len(lines) + 12
        if self.will_page_break(height):
            self.add_page()
        self.ln(3)
        y = self.get_y()
        self.set_fill_color(*PALE_MINT)
        self.rect(MARGIN, y, self.epw, height, style="F", round_corners=True, corner_radius=2.5)
        self.set_xy(MARGIN + 4, y + 2.5)
        self._font(8.8, True, DEEP_TEAL)
        self.cell(width, 5, self.clean(title))
        self.set_xy(MARGIN + 4, y + 8)
        self._font(8.6)
        self.multi_cell(width, 4.6, self.clean(body), align="L")
        self.set_y(y + height + 2)

    def render(self) -> bytes:
        if self.missing_characters:
            self.notice(
                "Some characters could not be displayed",
                f"{self.missing_characters} character(s) are outside the supported fonts and "
                "are shown as [?]. Check the original record before relying on this copy.",
            )
        return bytes(self.output())
