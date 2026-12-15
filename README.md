# PrintLab Pro · Estudi 3D v3.1

PWA independent en aquest repositori, amb eines locals independents i un enllaç provisional a l'estudi original. La migració completa encara no està feta. Crea blocs, cilindres i anelles, exporta STL binari, inspecciona STL i G-code PLA i estima costos. Totes les eines locals funcionen al navegador. No incorpora laminació nativa, IA generativa ni control de la impressora; utilitza Creality Print amb el perfil oficial K2 SE per laminar i torna a importar el G-code per revisar-lo. La revisió no certifica la seguretat del fitxer.

Build: instal·la requirements.txt i executa build_icons.py. Render publica public/. Proves: node tests/gcode-check.cjs i node tests/model-builder.cjs. Els serveis antics no s'han modificat.

## Migració pendent

El desplegament original utilitza la branca `estudi-3d-neo` d'un altre repositori. No tenim accés de lectura al codi. Cal obtenir una còpia dels components de l'estudi, la IA i el laminador, amb les dependències i llicències, sense secrets. Cal revisar els perfils K2 SE, les macros i les temperatures, executar proves de regressió i verificar les funcions originals abans de substituir els serveis. No reutilitzar el G-code que va provocar l'error tèrmic.
