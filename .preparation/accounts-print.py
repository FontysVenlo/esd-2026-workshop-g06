import csv
import shutil
import subprocess
from pathlib import Path
from fpdf import FPDF

CSV_FILE = "credentials.csv"
OUTPUT_PDF = "credentials_a4.pdf"
FONT_PATH = None

COLS = 3
ROWS = 5
MARGIN = 10  # mm (prevents printer edge clipping)
PAGE_W = 210
PAGE_H = 297

def find_jetbrains_mono() -> str:
    if FONT_PATH:
        return FONT_PATH

    # 1. Try fontconfig (Linux / macOS with Homebrew fontconfig)
    if shutil.which("fc-list"):
        out = subprocess.check_output(
            ["fc-list", ":family:file"], text=True, stderr=subprocess.DEVNULL
        )
        candidates = []
        for line in out.splitlines():
            if "jetbrains mono" in line.lower() and (".ttf" in line.lower() or ".otf" in line.lower()):
                path = line.split(":")[0].strip()
                if "italic" not in path.lower():
                    candidates.append(path)
        if candidates:
            candidates.sort(key=lambda p: ("regular" not in p.lower() and "wght" not in p.lower(), len(p)))
            return candidates[0]

    # 2. Fallback directory scan (handles Regular, NL, variable [wght], and .otf)
    search_dirs = [
        Path("/usr/share/fonts"),
        Path("/usr/local/share/fonts"),
        Path.home() / ".local/share/fonts",
        Path.home() / ".fonts",
        Path("/Library/Fonts"),
        Path("/System/Library/Fonts"),
        Path.home() / "Library/Fonts",
        Path("/opt/homebrew/share/fonts"),
        Path("C:/Windows/Fonts"),
        Path.home() / "AppData/Local/Microsoft/Windows/Fonts",
    ]
    candidates = []
    for directory in search_dirs:
        if directory.exists():
            for ext in ("*.ttf", "*.otf"):
                for p in directory.rglob(ext):
                    name = p.name.lower()
                    if "jetbrains" in name and "mono" in name and "italic" not in name:
                        candidates.append(str(p))

    if candidates:
        candidates.sort(key=lambda p: ("regular" not in p.lower() and "wght" not in p.lower(), len(p)))
        return candidates[0]

    raise FileNotFoundError(
        "JetBrains Mono font not found. Set FONT_PATH manually at the top of the script."
    )


def generate_pdf(csv_path: str, output_path: str) -> None:
    font_path = find_jetbrains_mono()

    with open(csv_path, mode="r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=False)
    pdf.add_font("JetBrainsMono", style="", fname=font_path)
    pdf.set_font("JetBrainsMono", size=10)

    cell_w = (PAGE_W - 2 * MARGIN) / COLS
    cell_h = (PAGE_H - 2 * MARGIN) / ROWS
    per_page = COLS * ROWS

    for idx, row in enumerate(rows):
        if idx % per_page == 0:
            pdf.add_page()
            pdf.set_draw_color(160, 160, 160)
            pdf.set_dash_pattern(dash=2, gap=2)

        slot = idx % per_page
        col = slot % COLS
        r = slot // COLS

        x = MARGIN + col * cell_w
        y = MARGIN + r * cell_h

        # Cut border
        pdf.rect(x, y, cell_w, cell_h)

        # Credential text centered vertically inside the cell
        pad_x = 5
        line_h = 6
        block_h = line_h * 3
        start_y = y + (cell_h - block_h) / 2

        pdf.set_xy(x + pad_x, start_y)
        pdf.cell(cell_w - 2 * pad_x, line_h, f"Username: {row['Username']}", ln=True)

        pdf.set_x(x + pad_x)
        pdf.cell(cell_w - 2 * pad_x, line_h, "", ln=True)

        pdf.set_x(x + pad_x)
        pdf.cell(cell_w - 2 * pad_x, line_h, f"Password: {row['Password']}", ln=True)

    pdf.output(output_path)


if __name__ == "__main__":
    generate_pdf(CSV_FILE, OUTPUT_PDF)