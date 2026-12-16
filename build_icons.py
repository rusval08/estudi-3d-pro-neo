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

# Generate the shared local tools page inside the launcher scope, so an installed
# iPhone web app can navigate to it without leaving its own origin or scope.
root=Path('public')
html=(root/'index.html').read_text(encoding='utf-8')
assert '<html lang="ca"><head>' in html and '<body><main>' in html
html=html.replace('<html lang="ca"><head>','<html lang="ca"><head><base href="../">',1)
html=html.replace('<body><main>','<body data-offline-local="true"><main>',1)
html=html.replace('<title>PrintLab Pro · Estudi 3D</title>','<title>PrintLab Pro · Mode local</title>',1)
html=html.replace('El teu taller d\'impressió 3D','Mode local · funciona sense Internet',1)
html=html.replace('<button id="install" class="install">Instal·lar</button>','<button id="install" class="install" hidden>Instal·lar</button>',1)
html=html.replace('<div class="status">','<p class="muted">Eines locals independents. Importa la còpia de totes les peces originals a la biblioteca local. La IA, el laminador remot i l’enviament a la impressora necessiten connexió.</p><div class="status">',1)
(root/'obrir'/'local.html').write_text(html,encoding='utf-8')
