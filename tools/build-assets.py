"""Genera la imagen OG y los favicons a partir de assets/source-dreamy.png.

Uso:  python tools/build-assets.py
Requiere Pillow y Microsoft Edge o Google Chrome (para renderizar tools/og.html).
"""
import os
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
SOURCE = ASSETS / "source-dreamy.png"

BROWSERS = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
]


def build_og():
    browser = next((b for b in BROWSERS if os.path.exists(b)), None)
    if not browser:
        raise SystemExit("No se encontró Edge ni Chrome.")
    with tempfile.TemporaryDirectory() as tmp:
        shot = Path(tmp) / "og.png"
        subprocess.run([
            browser, "--headless", "--disable-gpu", "--hide-scrollbars",
            "--force-device-scale-factor=1", "--window-size=1200,630",
            f"--screenshot={shot}", (ROOT / "tools" / "og.html").as_uri(),
        ], check=True, capture_output=True)
        img = Image.open(shot).convert("RGB").crop((0, 0, 1200, 630))
        img.save(ASSETS / "og-image.jpg", quality=88, optimize=True, progressive=True)


def build_icons():
    src = Image.open(SOURCE).convert("RGB")
    w, h = src.size
    side = min(w, h)
    # Recorte cuadrado de la zona central (rosa / amarillo / verde)
    left = int(w * 0.42) - side // 2
    left = max(0, min(w - side, left))
    square = src.crop((left, 0, left + side, side))

    def rounded(size, radius_ratio=0.24):
        img = square.resize((size, size), Image.LANCZOS)
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * radius_ratio), fill=255)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask.resize((size, size), Image.LANCZOS))
        return out

    rounded(32).save(ASSETS / "favicon-32.png")
    # Apple aplica su propia máscara: se entrega cuadrado y sin transparencia
    square.resize((180, 180), Image.LANCZOS).save(ASSETS / "apple-touch-icon.png")
    rounded(64).save(ASSETS / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


if __name__ == "__main__":
    build_og()
    build_icons()
    print("Listo:", ", ".join(sorted(p.name for p in ASSETS.iterdir())))
