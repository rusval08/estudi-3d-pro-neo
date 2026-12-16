# PrintLab Pro · Estudi 3D v3.1

PWA independent en aquest repositori, amb eines locals independents i un enllaç provisional a l'estudi original. La migració completa encara no està feta. Crea blocs, cilindres i anelles, exporta STL binari, inspecciona STL i G-code PLA i estima costos. Totes les eines locals funcionen al navegador. No incorpora laminació nativa, IA generativa ni control de la impressora; utilitza Creality Print amb el perfil oficial K2 SE per laminar i torna a importar el G-code per revisar-lo. La revisió no certifica la seguretat del fitxer.

Build: instal·la requirements.txt i executa build_icons.py. Render publica public/. Proves: node tests/gcode-check.cjs i node tests/model-builder.cjs. Els serveis antics no s'han modificat.

## Migració pendent

El desplegament original utilitza la branca `estudi-3d-neo` d'un altre repositori. No tenim accés de lectura al codi. Cal obtenir una còpia dels components de l'estudi, la IA i el laminador, amb les dependències i llicències, sense secrets. Cal revisar els perfils K2 SE, les macros i les temperatures, executar proves de regressió i verificar les funcions originals abans de substituir els serveis. No reutilitzar el G-code que va provocar l'error tèrmic.

## Accés híbrid i mode sense connexió (v3.2)

L'accés instal·lable és `/obrir/`, amb el logotip seleccionat. Cal obrir-lo almenys una vegada amb Internet fins que indiqui que el mode offline està preparat; a iOS, repetir-ho des de la icona instal·lada. El service worker desa només l'aplicació local i les seves dependències. En obrir l'accés instal·lat, una comprovació de xarxa no emmagatzemada escull l'estudi original si hi ha Internet o les eines locals (`/obrir/local.html`) si no n'hi ha. El fitxer `local.html` es genera a `build_icons.py` a partir de l'HTML principal.

El mode local permet crear blocs, cilindres i anelles, exportar i inspeccionar STL, desar i reobrir paràmetres de peces en el dispositiu, revisar G-code i calcular costos. No recupera els projectes guardats en l'altre origen, no incorpora els mòduls d'IA, el laminador original ni el control de la impressora. La revisió de G-code no és una garantia de seguretat. Conserva còpies dels STL exportats: el navegador pot eliminar l'emmagatzematge local. Les dades de l'estudi original no es modifiquen.

Proves: `python build_icons.py`, `node tests/offline-cache.cjs`, `node tests/model-builder.cjs`, `node tests/gcode-check.cjs`. `tests/offline-launch.cjs` és una prova d'integració opcional que necessita Chromium i Playwright executables. Incrementa el nom de memòria a `public/sw.js` i la versió esperada de `public/obrir/launcher.js` quan canviïn els recursos precachejats.

## Biblioteca local de peces (v3.3)

Les peces paramètriques vàlides es desen automàticament a IndexedDB quan es modifiquen, es desen explícitament o s'exporten. «Nova peça» conserva l'anterior. Les peces STL importades es conserven com a fitxers i es poden reobrir al visor. Les peces de la versió 3.2 es migren sense esborrar la còpia de localStorage. La biblioteca permet cercar, reobrir, descarregar i exportar una còpia conjunta de peces locals.

Per importar originals: obre l'estudi original → Les meves peces → Gestionar / importar projectes → Còpia de totes les peces. Importa el `.printlab.json` a la biblioteca local. La còpia conserva els projectes editables i pot mostrar les dimensions, les imatges i el contorn disponible. No conté una malla STL: per al model 3D local, exporta també l'STL a l'estudi original i importa'l. Per editar el projecte CAD original, descarrega'n la còpia i importa-la a l'estudi original. No es copia ni reutilitza G-code. No es pot llegir automàticament l'emmagatzematge d'un domini diferent.

Prova de format de còpia: `node tests/piece-library.cjs`.
