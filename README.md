# PrintLab Pro · Estudi 3D v3.0

PWA independent en aquest repositori, sense dependències dels serveis de la Pobla. Crea blocs, cilindres i anelles, exporta STL binari, inspecciona STL i G-code PLA i estima costos. Totes les eines locals funcionen al navegador. No incorpora laminació nativa, IA generativa ni control de la impressora; utilitza Creality Print amb el perfil oficial K2 SE per laminar i torna a importar el G-code per revisar-lo. La revisió no certifica la seguretat del fitxer.

Build: instal·la requirements.txt i executa build_icons.py. Render publica public/. Proves: node tests/gcode-check.cjs i node tests/model-builder.cjs. Els serveis antics no s'han modificat.
