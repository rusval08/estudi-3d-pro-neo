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

## Panell de simulació de la K2 SE (v3.4)

L'accés instal·lat obre el mateix panell local tant amb xarxa com sense, i manté l'enllaç separat a l'estudi original. El simulador carrega G-code de text (fins a 30 MB i 600.000 segments), interpreta G0/G1, arcs XY G2/G3, G90/G91, M82/M83, G92, G4, canvis de consigna i ventilador. Dibuixa la deposició amb una projecció 3D del volum d'impressió 220 × 215 × 245 mm i el broquet virtual. Permet iniciar, pausar, avançar, reiniciar, ajustar la velocitat de reproducció i ampliar la peça. El càlcul es fa en un Web Worker, sense pujar fitxers. El mateix fitxer es passa al control previ de G-code existent. La demostració integrada és només una trajectòria virtual i no s'exporta.

El temps total usa la durada del comentari del laminador si existeix i és vàlida; si no, usa longitud/velocitat nominal i pauses G4. La distribució del temps, la posició del capçal, les capes i el consum de filament són orientatius. No modela el firmware, l'acceleració, les esperes tèrmiques, les macros, la cinemàtica exacta, ni la fusió del filament; enumera les ordres no interpretades. Les temperatures són consignes del fitxer, no sensors. No connecta amb la impressora física ni envia G-code. No serveix per certificar la seguretat d'una impressió. No modifica la biblioteca de peces. Proves: `node tests/gcode-sim.cjs` i `node tests/offline-cache.cjs`.

## Taller de peces unificat (v3.5)

El nou taller local permet carregar una imatge, detectar una silueta clara/fosca o omplir contorns tancats d'un plànol, conservar les obertures, dibuixar un polígon manual i introduir amplada, fondària i gruix reals. Permet afegir forats circulars, ranures passants, buits rectangulars i text en relleu, gravat o només com a anotació. Inclou cotes en mil·límetres, vista 3D orientativa, exportació PNG de plànol amb detalls i STL binari, còpia editable i desament automàtic a la mateixa biblioteca IndexedDB amb les peces anteriors. El motor local detecta per contrast i no pot deduir dimensions o geometria tridimensional oculta a partir d'una fotografia. La malla 2.5D és una aproximació en quadrícula adaptativa (màxim 100.000 cel·les i 590.000 triangles), corregeix contactes diagonals per tancar la malla, i requereix comprovar toleràncies i possibles cossos separats. La detecció i la malla es calculen en un Web Worker sense xarxa. L'estudi original i els seus projectes encara es conserven via l'accés explícit; no s'han migrat les seves eines CAD avançades, IA ni laminador. Prova: `node tests/cad-core.cjs`.

## Paleta de 50 eines de creació i treball (v3.6)

El taller conté 50 eines identificables, cercables i agrupades en 10 formes, 15 detalls, 10 transformacions/edició, 8 patrons i 7 mesures/exportacions. Les formes inclouen polígons, estrella, creu, L, rectangle arrodonit i anella. Els detalls inclouen obertures circulars, oblongues, el·líptiques, triangulars, hexagonals i de clau, rebaixos no passants, relleus i text. Cada detall no textual es pot convertir de tall passant a rebaix o relleu; es conserva el camp opcional `op` i la simetria local en la còpia editable. Les còpies lineals, quadrícules, patrons circulars i miralls creen detalls independents; es rebutgen centres fora del plànol i més de 80 detalls. La calibració de dos punts modifica les cotes i detalls XY però no Z. L'historial local de fins a 30 canvis permet desfer/refer mentre l'editor està obert. Les peces i còpies anteriors continuen compatibles. Totes les eines noves es precachegen i no necessiten xarxa. Es mantenen les limitacions del motor 2.5D i la generació STL sobre quadrícula, sense laminador propi ni modelat 3D volumètric arbitrari. Prova: `node tests/cad-tools.cjs`.

## Accés directe i barra lateral de disseny (v3.7)

El botó «Dissenyar i crear peça» a l'inici obre el mateix projecte actiu al taller i selecciona «Totes (50)». Les eines es presenten en una barra vertical a l'esquerra amb categories, cerca i historial; el plànol i el model queden a la dreta. «Amagar eines» amplia la zona de treball, també a l'iPhone. No es modifica el motor CAD, la biblioteca ni el simulador. La barra i el botó es precachegen amb la resta de l'app.

## Preparació de laminació per peça i ampliació (v3.8)

El botó «Preparar laminació de la peça», el model simple, els STL i la biblioteca local alimenten el panell de laminació geomètrica. El Web Worker llegeix l'STL complet (binari o ASCII, fins a 30 MB/600.000 triangles), determina dimensions, contacte amb la base, possibles cares en voladís i talls geomètrics en Z, i exporta una còpia del mateix STL. El tall usa la mitjana d'alçada de cada capa i una regla de creuament semioberta. La recomanació conservadora d'alçada de capa, perímetres i farciment es basa en el broquet confirmat per l'usuari, l'ús, el gruix i els detalls coneguts del CAD; no és un perfil oficial importable ni una predicció de resistència. Els STL assumeixen mil·límetres; revisa escala, orientació, malla i compatibilitat de broquet/material. Les superfícies en voladís són només un senyal geomètric, no una anàlisi de ponts o de suports calculats. Els límits K2 SE són 220 × 215 × 245 mm ([fitxa oficial](https://www.creality.com/support/k2-se)). El test de cabuda és només sobre la caixa envolupant i no reserva automàticament espai per a faldó o suports. Una geometria canviada invalida la previsualització anterior.

La secció de capes no és una laminació FDM de producció: no genera trajectòries, acceleració, temperatures, cabal ni G-code. Exporta l'STL i les recomanacions de text; genera i inspecciona el G-code amb el perfil oficial Creality Print, l'única via de laminació definitiva aquí. El simulador existent pot carregar el resultat. No controla la impressora ni certifica una impressió segura.

«Ampliar app» elimina el límit d'amplada i redueix els marges; «Pantalla gran» mostra només el taller i conserva la barra esquerra. El zoom 50–300% afecta la vista (no les mides del model), amb desplaçament independent i mode Moure vista que no edita la peça. El nou motor i les eines es precachegen. Les peces i l'estudi original no es modifiquen. Proves: `node tests/slice-core.cjs` i `node tests/offline-cache.cjs`.

## Estudi visual 4.0

L'app es divideix en cinc pantalles (Inici, Disseny, Peces, Imprimir i Més). Els enllaços entre mòduls i la biblioteca obren la pantalla corresponent sense perdre el projecte; la navegació es manté disponible a la part inferior de l'iPhone. La biblioteca local permet filtrar per tipus, ordenar per data o nom, cercar i obrir directament la vista 3D de CAD i models simples. Les tres peces locals més recents es mostren a Inici. No es canvien l'esquema IndexedDB, els fitxers ni les dades de l'estudi original.

El visor WebGL usa la malla STL completa real de la peça, profunditat per píxel, perspectiva, llums difuses i especulars, materials de visualització i una plataforma amb quadrícula. Es generen els vèrtexs i normals en un Web Worker, sense enviar la peça a cap servidor. El CAD conserva tots els forats, rebaixos i relleus de la malla exportable; encara és una geometria 2.5D aproximada sobre quadrícula. El visor no inventa detalls ocults ni simula físicament el material, la llum, les capes o el resultat de la impressió. L'acabat i les ratlles de capa són només il·lustratius. El visor també accepta STL de fins a 30 MB/600.000 triangles i models simples. Arrossega per orbitar, pessiga o fes servir el zoom, i selecciona vistes superior, frontal i lateral. Cal WebGL; en dispositius no compatibles hi ha una vista CAD/STL antiga simplificada de reserva. Els controls 2D i les 50 eines es conserven al lateral esquerre. Els recursos nous es precachegen. Proves: `node tests/mesh-view.cjs` i les proves anteriors.

### 4.0.1 · Motor gràfic universal

Si WebGL no està disponible, el nou motor de reserva rasteritza tots els triangles amb un búfer de profunditat per píxel, la mateixa càmera i materials. No es redueix la geometria a una graella de blocs visibles ni a una mostra STL; en arrossegar redueix només la resolució de pantalla per fluïdesa. La limitació física de la malla CAD exportada continua sent la mateixa. La prova comprova que l'orifici d'una anella conserva els píxels buits al centre i que un bloc conserva la superfície sòlida.

## 4.1 · Precisió geomètrica i biblioteca

Els contorns manuals simples, bases geomètriques, forats i detalls interiors independents s'extrudeixen ara vectorialment, amb triangulació Earcut i verificació de vores orientades i volum positiu. Les corbes es representen amb segments (objectiu de desviació geomètrica 0,012 mm, subjecte a límits de segmentació); no és una tolerància garantida d'impressió. El mateix motor produeix la malla del visor, STL i laminació geomètrica. Una forma amb imatges, text físic, interseccions, detalls superposats o contorns no verificables continua amb el motor de quadrícula, indicant el motiu. Es mantenen totes les eines, la compatibilitat de projectes i el treball local.

Biblioteca: cerca, tipus, ordenació, filtre d'actives/preferides/arxivades/totes, canvi de nom, duplicació de CAD/model simple/STL i arxiu reversible. Les preferències es guarden amb les peces i a la còpia completa. No s'elimina cap peça. Proves: `node tests/cad-precision.cjs` i proves anteriors.

## 4.2 · Impressora virtual interactiva

El panell inicial té el botó «Connectar G-code i simular»: en llegir un fitxer vàlid, el simulador arrenca localment de forma automàtica. La demostració usa trajectòries sintètiques i mai es pot descarregar com a fitxer d'impressió. Amb «Veure peça acabada» s'avança fins al final i s'aïlla el material dipositat. Arrossega per orbitar 360°, pessiga per ampliar, desplaça, centra i tria les vistes frontal, posterior, lateral, superior o inferior. En ampliar el visor, ocupa l'amplada disponible. Es pot triar el color virtual del material.

El model tridimensional propi representa el bastidor obert i el moviment CoreXY de la K2 SE: capçal XY a l'alçada de treball i plataforma Z que baixa amb la impressió. No és una rèplica CAD oficial ni vídeo de la màquina; les proporcions i detalls exteriors són aproximats. El perfil d'impressió continua a 220 × 215 × 245 mm. El renderitzador usa geometria tridimensional, llum i búfer de profunditat per ocultar correctament els elements, i un Web Worker per renderitzar sense bloquejar els controls. La deposició només es mostra segons els moviments d'extrusió interpretats; l'amplada visual s'estima amb filament d'1,75 mm i l'espaiat entre capes, no simula la física del plàstic. El temps és declarat pel laminador o estimat per moviments. Tots els recursos nous es precachegen.

El botó «Desar G-code original» conserva el fitxer que ha carregat l'usuari, sense alterar-lo, per transferir-lo amb el procediment oficial. No s'envien ordres ni s'inicia cap impressió física. La connexió LAN amb la impressora es fa amb Creality Print segons el manual del fabricant; la màquina física i els errors tèrmics necessiten comprovació independent.

Proves: `node tests/sim-studio.cjs`, `node tests/gcode-sim.cjs`, `node tests/offline-cache.cjs`.

## 4.2.2 · Importació de fitxers a l'iPhone

S'han tret els filtres `accept` dels selectors G-code, STL i còpies de projectes: iOS pot no reconèixer les extensions específiques d'impressió 3D i mostrar-los desactivats. Es permet triar el fitxer i es valida localment amb el parser corresponent. A Inici, «Obrir G-code o STL» identifica el tipus pel nom o una capçalera curta; G-code obre el simulador, STL es desa i obre la laminació geomètrica, una còpia de projectes obre la biblioteca. Els ZIP i 3MF no s'executen ni s'importen automàticament; cal extreure el G-code/STL des de Fitxers. La lectura usa Blob o FileReader, i el worker rep text G-code ja llegit. Proves: `node tests/file-import.cjs` i proves anteriors. No s'ha canviat la biblioteca IndexedDB.

## 4.3.0 · Taller ampliat, ZIP i historial

141 eines cercables en sis grups (23 formes, 33 detalls, 29 operacions d’edició, 23 patrons, 8 eines de treball i 25 plantilles editables). Les plantilles són punts de partida, no peces verificades mecànicament. Es desen com a projectes nous, mantenint la biblioteca anterior. El visor i el laminador utilitzen la mateixa malla.

Els fitxers ZIP compatibles (STL, G-code i còpies PrintLab JSON) s’obren localment, amb selecció de fitxer, límits de mida i CRC. No es converteix la geometria 3MF nativa. El G-code llegit correctament es conserva a IndexedDB amb el fitxer original, cerca, arxiu i descàrrega (40 fitxers o 80 MB, sense eliminació automàtica). Reobrir només inicia el simulador virtual. Les dades locals necessiten còpia externa per protegir-se de la pèrdua o neteja del navegador.

## 4.3.2 · Pantalla completa de la impressora virtual

El botó «Pantalla completa · màquina 3D» obre el mateix simulador en una finestra modal que ocupa tota l’àrea visible de l’app. El llenç s’adapta a la relació d’aspecte real, en vertical i horitzontal, amb un límit de memòria de renderització. Controls de reproducció, avanç, estimació de temps i capes sincronitzats amb la pantalla normal, i paleta de càmera plegable. La simulació, la peça i la càmera es conserven quan es torna a l’inici. És una vista virtual, no una connexió amb la màquina física.

## v4.4.0 · Màquina realista a pantalla completa

Reconstrucció 3D local de la K2 SE a partir de les proporcions de referència oficials (https://wiki.creality.com/en/k2-se): estructura metàl·lica amb cantells bisellats, guies, cargols, ventiladors, pantalla il·lustrativa, plataforma i capçal mòbils. No és un CAD de fàbrica, una càmera en directe ni una connexió amb la màquina física. Quan s'obre la vista immersiva, el mode net ajusta automàticament la màquina al màxim espai disponible; «Mostrar controls» recupera la reproducció, càmera i telemetria del G-code. El dibuix es calcula localment amb més resolució en pausa i un pressupost de píxels menor durant la reproducció. No es canvien fitxers, biblioteca o G-code.

## v4.5.0 · Maqueta fotorealista

La maqueta visual aprovada per l'usuari es mostra per defecte al tauler i a pantalla completa. El WebP està inclòs a la memòria offline; és una imatge generada (no és una fotografia de la unitat de l'usuari), amb una peça d'exemple. «Girar en 3D» activa el model interactiu i els moviments del G-code. Carregar G-code, reproduir, navegar per capes o veure la peça acabada activa automàticament el simulador geomètric. Tornar a «Vista realista» pausa el treball virtual però conserva el G-code i les dades, i no representa l'estat de la màquina física. En cas d'error de càrrega de la imatge es manté disponible el visor 3D. En mòbil, la vista de la màquina va a amplada completa.

## v4.6.0 · Estudi 3D de materials realistes

El model interactiu torna a ser la vista principal. WebGL 2 local amb geometria bisellada/arrodonida, materials diferenciats (metall, acer, vidre, plàstic i textura de plataforma), llums d'estudi, ombres de profunditat i rètols de textura. Els grups de la plataforma, eix Y, capçal i tub flexible es mouen independentment a partir del G-code. El dibuix del filament és instanciat i manté el moviment parcial més recent; amb molts segments canvia a línies per limitar recursos. Si WebGL 2 no està disponible es manté el motor local per software i la maqueta de referència. No és un CAD oficial ni una reconstrucció fotogramètrica de la unitat física.

## v4.6.1 · Materials i ombres també sense GPU

El motor local per software dibuixa els bisells amb normals interpolades, reflexos per material, textura d'epoxi i un mapa d'ombres filtrat. Quan OffscreenCanvas està disponible dibuixa també les etiquetes tipogràfiques. S'han ajustat les proporcions del capçal i la separació de la plataforma, i es redueix la resolució durant la reproducció per limitar el cost al mòbil.

## v4.7.0 · Peça amb volum i suports transparents

El simulador reconeix les etiquetes de tipus del laminador (TYPE, FEATURE i LINE_TYPE) i representa els suports, interfícies, brim, faldilla, raft i purga en una capa auxiliar. Per defecte aquesta capa té una opacitat del 22%, sense acumular opacitat amb els segments superposats. El selector permet fer-la transparent, ocultar-la o mostrar-la sòlida. «Veure peça acabada» l'oculta i centra la vista en la peça. El filament conserva color, llum i ombra fins i tot en treballs grans, amb bandes GPU il·luminades i una alternativa local per software. Si el G-code no etiqueta les trajectòries, no s'intenta endevinar quines són suports. Aquests canvis són només visuals: no alteren ni eliminen cap ordre del G-code, ni comuniquen amb la impressora física.


## v4.8 · Laminació real integrada

Des d’Inici → Laminador 3D o Imprimir, el taller, models simples i STL alimenten la laminació real del servei K2 SE existent. Perfil del servidor: broquet 0,4 mm, capa estàndard de 0,20 mm, PLA/PETG i suports automàtics opcionals; les recomanacions geomètriques locals no modifiquen el perfil real. En generar (i només llavors), s’envia l’STL al servei Render existent. L’app comprova la disponibilitat del perfil, el volum de la peça, la seqüència de G-code i les trajectòries d’extrusió. Estima temps, capes i consum al simulador, permet descarregar els bytes originals i no connecta amb la impressora. La prova digital d’un cub de 10 mm ha passat a l’estudi original; la revisió no certifica la seguretat física ni resol errors tèrmics. Sense internet es conserva l’anàlisi geomètrica local; 3MF natiu i perfils personalitzats requereixen Creality Print.

## v4.8.1 · Connector exclusiu Creality Print

El motor de l'usuari s'identifica com Creality Print v7.3.0 / K2 SE 0.4 nozzle i publica els perfils PLA, PETG, PLA_SOLID i PETG_SOLID. El connector independent de PrintLab Pro (Render Free i branca printlab-creality-connector) ofereix les rutes de laminació amb origen de navegador limitat al domini de PrintLab Pro. No s'ha modificat el motor existent ni l'aplicació de la Pobla. El connector no desa l'STL; el transmet per HTTPS al motor de l'usuari. La generació requereix connexió i pot trigar si els serveis s'han posat en repòs. S'ofereix accés a l'estudi de laminació original si falla la connexió. L'anàlisi geomètrica al dispositiu continua sense xarxa.

## v4.8.2 · Motor oficial independent

El connector anterior ha estat suspès després d'un rebuig d'origen del motor antic; no s'han eludit les seves regles d'accés. El motor independent es desplega al servei PrintLab Pro Creality Engine de Render (pla Free), branca `printlab-creality-engine` del repositori PrintLab Pro. No es toca la Pobla. Distribució oficial Creality Print 7.3.0.6157, checksum fixat i perfils K2 SE del mateix tag. Font i llicència: https://github.com/CrealityOfficial/CrealityPrint/tree/v7.3.0. El servei comprova els quatre perfils amb un cub digital abans d'indicar disponibilitat i fa treballs asíncrons; no garanteix la seguretat física. El servidor té memòria i capacitat limitades (pla Free). Les peces STL han de ser vàlides i dins el volum de la màquina. La connexió requereix Internet.
