# PrintLab Pro · Estudi 3D v2

PWA independent amb accés als tres serveis originals, inspector STL local (binari i ASCII, fins a 30 MB), estimador de cost i suport offline de les eines locals. Els serveis remots no es modifiquen.

Render publica `public/`; el build genera icones amb `python3 build_icons.py` després d'instal·lar Pillow. Prova local: `python3 -m http.server 8080 --directory public` després del build. El visor assumeix unitats STL sense convertir-les a mm; no és un reparador de malles ni un slicer.
