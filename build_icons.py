from pathlib import Path
from PIL import Image

folder = Path("public/icons")
with Image.open(folder / "source.webp") as source:
    for size in (180, 192, 512):
        source.convert("RGB").resize((size, size), Image.Resampling.LANCZOS).save(folder / f"icon-{size}.png", optimize=True)
