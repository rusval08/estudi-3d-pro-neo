from pathlib import Path
from PIL import Image
folder=Path("public/icons")
with Image.open(folder/"source.webp") as source:
    source=source.convert("RGB")
    for size in (180,192,512):
        source.resize((size,size),Image.Resampling.LANCZOS).save(folder/f"icon-{size}.png",optimize=True)
    mask=Image.new("RGB",(512,512),"#071421")
    mask.paste(source.resize((350,350),Image.Resampling.LANCZOS),(81,81))
    mask.save(folder/"icon-maskable.png",optimize=True)
