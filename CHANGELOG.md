# Changelog

Wszystkie istotne zmiany w projekcie **pudlo3d** są dokumentowane w tym pliku.

## [0.1.0] - 2026-12-26
### Dodano
- **Testy automatyczne (`Vitest`)**: dodano zestaw 24 testów jednostkowych i dymnych CSG (`validation.test.ts`, `export.test.ts`, `geometry.test.ts`, `wasmScope.test.ts`) oraz skrypty `npm test` i `npm run test:watch`.
- **Zarządzanie pamięcią WASM (`WasmScope`)**: wprowadzono `WasmScope` / `withWasmScope` w `src/worker/wasmScope.ts` gwarantujące automatyczne zwalnianie tymczasowych obiektów `Manifold` i `CrossSection` w bloku `finally` (zastosowano w `gridfinityBuilder.ts` i `dividersBuilder.ts`).
- **Linter (`ESLint`) i CI**: dodano konfigurację `eslint.config.js` (TypeScript + React Hooks + React Refresh), skrypt `npm run lint` oraz workflow `.github/workflows/ci.yml` uruchamiający `lint`, `test` i `build`.

### Zmieniono
- **Modułowa refaktoryzacja workera CAD i widoku 3D**:
  - wydzielono z `cad.worker.ts` (`2174` → `1229` linii) moduły `cadHelpers.ts`, `dividersBuilder.ts`, `textQrBuilder.ts` i `lidBuilder.ts`,
  - wydzielono z `Viewport3D.tsx` (`1203` → `905` linii) moduły `components/viewport/sceneHelpers.ts` oraz `components/viewport/DrawingDock.tsx`.
- **Optymalizacja paczki produkcyjnej (`vite.config.ts`)**: skonfigurowano `manualChunks` (`three`, `jszip`, `react-vendor`, `icons`), zmniejszając główny chunk aplikacji z `895 kB` do `146 kB` i eliminując ostrzeżenie o rozmiarze paczki.

### Naprawiono
- **Próbnik luzu (`toleranceTestBuilder.ts`)**: odwrócono kolejność wierzchołków wielokątów wycinających dla `split5` (`tslot` / `dovetail`) i `sliding_dovetail` na CCW wymaganą przez `CrossSection.ofPolygons`, naprawiając pustą geometrię próbki.
- **Czystość kodu (`skadisTowerBuilder.ts`)**: zamieniono niemodyfikowane zmienne `let` na `const` zgodnie z regułą `prefer-const`.

## [0.0.99] - 2026-12-25
### Dodano
- Dodano wybór **strony wsuwania / zatrzasku pokrywki (`lidSide`: Przód / Tył / Lewo / Prawo)** dla pokrywek **Wsuwana**, **Jaskółczy ogon** oraz **Zawias (bez śrubek)** (`LidSection.tsx`, `cad.worker.ts`, `hingeBuilder.ts`, `types/cad.ts`). Automatycznie obraca prowadnice, zapadkę zatrzaskową (`lidDetent`), zawias oraz kierunek otwierania w trybie *Rozłożone*.

## [0.0.98] - 2026-12-25
### Dodano
- Dodano **otwory wentylacyjne w pokrywkach** (`lidVentilationBuilder.ts`, `LidSection.tsx`):
  - wybór kształtu: **Paski (szczeliny)** od `0,5 mm` szerokości lub **Drobne dziurki** (okrągłe od `0,5 mm`),
  - kierunek pasków: **Poziomo (X)**, **Pionowo (Y)**, **Skos 45°**,
  - rozmieszczenie: **Cała pokrywka**, **Centrum**, **Po bokach** z regulacją ilości w rzędzie (`1–20`), liczby rzędów (`1–20`), długości paska (`0 = auto`), odstępu i marginesu od krawędzi,
  - **automatyczne omijanie strefy uchwytu pokrywki** (`+4 mm` zapasu) oraz kodu QR, aby otwory nigdy nie kolidowały z uchwytem.

## [0.0.97] - 2026-12-20
### Dodano
- Dodano automatyczne sprawdzanie dostępności nowszej wersji aplikacji w repozytorium GitHub (`https://github.com/avn3r90/pudlo3d`, `versionCheck.ts`). Gdy na GitHubie pojawi się nowsza wersja niż aktualnie uruchomiona, w prawym górnym pasku narzędzi pojawia się mrugająca ikonka aktualizacji z odnośnikiem do wydania, a przy pierwszym wykryciu nowej wersji wyświetla się jednorazowy popup informacyjny (`Viewport3D.tsx`, `index.css`).

## [0.0.96] - 2026-12-20
### Dodano
- Dodano **pionowe przegrody wewnętrzne (podział na `1–6` mniejszych komór obok siebie + wysokość `40–100%`)** we wszystkich gotowych modelach **SKÅDIS**: Szufladce uchylnej, Szufladce wysuwanej, Pojemniku modułowym, Pojemniku kompaktowym, Mini-szufladce `40 mm` oraz Wieży obrotowej (`SkadisPresetsSection.tsx`, `skadisReadyModelsBuilder.ts`, `skadisTowerBuilder.ts`).

## [0.0.95] - 2026-12-19
### Zmieniono
- Obniżono minimalną grubość ścianek dla wszystkich gotowych modeli **SKÅDIS** (szufladka uchylna, szufladka wysuwana, pojemnik modułowy, pojemnik kompaktowy i wieża obrotowa) z `1,4–1,6 mm` do **`1,0 mm`** zarówno w suwakach (`SkadisPresetsSection.tsx`), jak i w generatorach (`skadisReadyModelsBuilder.ts`, `skadisTowerBuilder.ts`).

## [0.0.94] - 2026-12-19
### Naprawiono
- **Szufladka uchylna (`tilt_drawer`):** pogłębiono górną zapadkę blokującą z `1,6 mm` do `4,0 mm` (`liftZ = 4.0`), wydłużono dolną fasolkę osi obrotu do `4,6 mm` oraz dopasowano wysokość szufladki i luz bocznych skrzydełek, aby zapadka pewnie trzymała po wydruku (`skadisReadyModelsBuilder.ts`).
- **Wsporniki skośne SKÅDIS:** obniżono ich pozycję o `4 mm` (z `top.z - 20` na `top.z - 24 mm`) w `skadisBuilder.ts`, `skadisReadyModelsBuilder.ts` oraz w podglądzie `SkadisEditor2D.tsx`, dzięki czemu podczas wpinania górnego haka w tablicę wsporniki mają ~`1,45 mm` luzu i wchodzą w otwory bez kolizji.

## [0.0.93] - 2026-12-19
### Naprawiono
- Usunięto wewnętrzny skos 45° w `buildSingleHookLShape` (`skadisBuilder.ts`), który blokował osadzenie haka na płycie SKÅDIS o grubości `5 mm` (pozostawiając wcześniej tylko `0,66 mm` prostego kanału). Kanał pod szyjką ma teraz pełną szerokość `boardThickness` pod kątem `90°`, a delikatne ścięcie `1,2 mm` przeniesiono na zewnętrzny dolny narożnik końcówki haka.

## [0.0.92] - 2026-12-18
### Naprawiono
- Włączono **wspornik skośny SKÅDIS (`-20 mm` w dół, `±20 mm` w bok)** również w **Szufladce uchylnej (`tilt_drawer`)** (`skadisReadyModelsBuilder.ts`) wraz z dodatkową listewką mocującą z tyłu obudowy.
- Rozszerzono limit szerokości w `buildStaggeredSupportPegs` (`skadisBuilder.ts`) do `width / 2 - 2.4`, dzięki czemu pudełka o szerokości od `50 mm` (np. `50,6 mm`) poprawnie otrzymują obydwa wsporniki ze skosa.
- Dodano podgląd wsporników ze skosa w edytorze 2D (`SkadisEditor2D.tsx`) jako zielone punkty w niższym rzędzie z informacją w nagłówku.

## [0.0.91] - 2026-12-18
### Dodano
- Dodano automatyczny **wspornik skośny w niższym rzędzie SKÅDIS (`-20 mm` w dół, `±20 mm` w bok)** (`buildStaggeredSupportPegs` w `skadisBuilder.ts`, używany również w `skadisReadyModelsBuilder.ts`) dla wąskich pudełek z 1 hakiem u góry — stabilizuje pudełko przed kołysaniem na boki (z przełącznikiem w `SkadisSection.tsx`).

## [0.0.90] - 2026-12-18
### Zmieniono
- W zakładce **Wzory** (`PatternsSection.tsx`), po wybraniu trybu **Wypukły**, dodano czytelny przełącznik **„Osobny kolor wzoru (3MF)”** (domyślnie wyłączony — `patternEmbossSeparateColor: false`). Domyślnie wypukły wzór drukuje się w tym samym kolorze co korpus/pokrywka jako jedna bryła bez ostrzeżeń o zmianach filamentu; osobny kolor do druku wielokolorowego 3MF włącza się tym jednym przełącznikiem.

## [0.0.89] - 2026-12-16
### Poprawiono
- Poprawiono układ na **iPadzie / iPadOS Safari** (m.in. iPad 7. gen 10.2" w pionie i poziomie):
  - zastąpiono sztywne `100vh` dynamicznym `100dvh` w `index.css`, dzięki czemu dolne przyciski (`Podgląd 3D | Eksport` oraz `STL / STL ZIP / 3MF`) nie uciekają pod pasek Safari,
  - dodano `viewport-fit=cover` w `index.html` oraz dolne marginesy `env(safe-area-inset-bottom)`,
  - dla ekranów `≤ 1180 px` w orientacji poziomej zawężono lewy panel do `360 px` i ograniczono wysokość tabelki rysunkowej, aby cały widok 3D i eksport mieściły się na ekranie.

## [0.0.88] - 2026-12-14
### Dodano
- W **Wieży obrotowej SKÅDIS** (`skadisTowerBuilder.ts`, `SkadisPresetsSection.tsx`) dodano opcjonalny przełącznik **Dolny zatrzask anty-uniesieniowy (anti-lift)** (Wariant A, domyślnie wyłączony), który po włączeniu dodaje kołki z ząbkiem oporowym `0,55 mm` poniżej górnych haczyków.

## [0.0.87] - 2026-12-14
### Poprawiono
- Przebudowano **Wieżę obrotową SKÅDIS** (`skadisTowerBuilder.ts`) dokładnie według zdjęcia oryginału:
  - szersza strona (`92 mm`) przylega do tablicy SKÅDIS, głębokość `58 mm`,
  - pionowa oś obrotu `Pivot` z pokrętłem na górze przeniesiona do **przedniego narożnika** (szufladki odchylają się do przodu i w bok w lewo/prawo),
  - dodano zaokrąglony przedni narożnik (`R = 12 mm`), usunięto zbędne półki między piętrami (szufladki piętrowane między podstawą a daszkiem, do `6` poziomów).

## [0.0.86] - 2026-12-14
### Dodano
- Dodano nowy parametryczny gotowiec w zakładce **Skadis**: **Wieża obrotowa (Storage Tower)** (`skadisTowerBuilder.ts`, na podstawie `Skadis_Modular_Storage_Organizer___Storage_Box.zip`):
  - wybór strony otwierania (**Lewo / Prawo**), liczby pięter (`1–4`), wymiarów, luzu na osi obrotu (`Pivot`), przegródki wewnętrznej oraz plakietki na froncie,
  - wachlarzowe rozkładanie pojemników wokół pionowej osi `Pivot` w widoku `Rozłożone` (oraz po kliknięciu na szufladkę), rozkład części na płasko w `Do druku` i dynamiczna siatka haczyków SKÅDIS.

## [0.0.85] - 2026-12-13
### Naprawiono
- Naprawiono kolejność wierzchołków (CCW) w `buildSkadisAntiLiftPin` (`skadisBuilder.ts`), przez którą `Manifold.union` w `buildTiltDrawer` zwracało pustą obudowę po włączeniu blokady przed uniesieniem.

## [0.0.84] - 2026-12-13
### Dodano
- Dodano dolne kołki zatrzaskowe **anti-lift** (`buildSkadisAntiLiftPin` w `skadisBuilder.ts`) 40 mm poniżej górnych haczyków w **Szufladce uchylnej SKÅDIS**, wyposażone w mały ząbek oporowy utrudniający przypadkowe uniesienie i wypięcie obudowy z tablicy (z przełącznikiem w `SkadisPresetsSection.tsx`).

## [0.0.83] - 2026-12-13
### Poprawiono
- Zlikwidowano górną przerwę w **Szufladce uchylnej SKÅDIS** (`skadisReadyModelsBuilder.ts`): przednia ścianka szufladki podchodzi teraz przed daszkiem aż pod samą górę (`H - luz`), a daszek cofa się za przednią ściankę, zachowując pełny zapas na uniesienie z zapadki (`liftZ = 1,6 mm`).

## [0.0.82] - 2026-12-13
### Poprawiono
- Dopasowano wymiary szufladki do zewnętrznej obudowy po dodaniu zapadek (`skadisReadyModelsBuilder.ts`): uwzględniono skok podnoszenia `liftZ = 2,4 mm` w wysokości szufladki (żeby przy wychodzeniu z zapadki nie uderzała w daszek) oraz zlicowano front szufladki z przednią krawędzią daszka.

## [0.0.81] - 2026-12-13
### Dodano
- Dodano mechanizm zapadki blokującej (*lift-and-tilt*) w **Szufladce uchylnej SKÅDIS** (`skadisReadyModelsBuilder.ts`):
  - pionowo wydłużony otwór osi obrotu (fasolka `+3 mm`),
  - zagłębienie blokujące na tylnym końcu łukowej prowadnicy, dzięki czemu szufladka po zamknięciu opada w zapadkę i nie otwiera się samoczynnie (do otwarcia wymaga lekkiego uniesienia).

## [0.0.80] - 2026-12-13
### Naprawiono
- Usunięto nakładanie się przednich skrzydełek **Szufladki uchylnej SKÅDIS** na boczne ścianki obudowy (`skadisReadyModelsBuilder.ts`): skrzydełka są teraz docięte z luzem dokładnie wzdłuż skośnej krawędzi ścianek obudowy (zero kolizji).

## [0.0.79] - 2026-12-13
### Poprawiono
- Zacieśniono górne spasowanie **Szufladki uchylnej SKÅDIS** (`skadisReadyModelsBuilder.ts`): zmniejszono luz pod daszkiem z `4 mm + luz` do `0,5 mm + luz`, zachowując pełny prześwit przy uchylaniu do przodu.

## [0.0.78] - 2026-12-13
### Naprawiono
- Naprawiono kolejność wierzchołków (CCW) w `buildSideWall` dla **Szufladki uchylnej SKÅDIS** (`skadisReadyModelsBuilder.ts`), dzięki czemu obie boczne ścianki obudowy z otworem osi obrotu i łukową prowadnicą generują się prawidłowo obok szufladki.

## [0.0.77] - 2026-12-13
### Dodano
- Przywrócono **Szufladkę uchylną SKÅDIS** (`buildTiltDrawer` w `skadisReadyModelsBuilder.ts`) dokładnie według analizy filmu `skadis.mp4`:
  - w pozycji roboczej (`Złożone` / `Rozłożone`) **górny daszek** jest na górze, boki zwężają się ku dołowi, a szufladka uchyla się do przodu wokół dolnego tylnego zawiasu i prowadzi w łukowej szczelinie bez żadnej kolizji,
  - w pozycji **`Do druku`** obudowa jest odwrócona o `180°` (płaskim daszkiem na stole), a szufladka stoi obok dnem na stole — obie części drukują się bez podpór.

## [0.0.76] - 2026-12-13
### Usunięto
- Usunięto **Szufladkę uchylną** z zakładki **Skadis — gotowce**, pozostawiając 4 sprawdzone modele: **Szufladka wysuwana**, **Pojemnik modułowy**, **Pojemnik kompaktowy** oraz **Mini-szufladka 40 mm**.

## [0.0.75] - 2026-12-13
### Poprawiono
- Wyrównano przednią ściankę do pozostałych ścianek w **Pojemniku modułowym** (usunięto obniżenie frontu) oraz ustawiono równą przednią ściankę jako domyślną w **Pojemniku kompaktowym** (`frontScoop: false`).

## [0.0.74] - 2026-12-13
### Dodano
- Dodano nową, wierną konstrukcję **Szufladki uchylnej SKÅDIS** (`buildTiltDrawer` w `skadisReadyModelsBuilder.ts`, na podstawie `宜家Skadis倾斜抽屉`): otwarta obudowa z płaskim dnem i dwiema skośnymi ściankami bocznymi (bez górnego daszka), dolnym otworem osi obrotu i łukową prowadnicą na górny bolec szufladki, skosem 45° u dołu-tyłu szufladki, przednim kołnierzem oraz dynamiczną siatką haczyków SKÅDIS.

## [0.0.73] - 2026-12-13
### Usunięto
- Usunięto z zakładki **Skadis — gotowce** pozycje **Szufladka uchylna**, **Pudełko z klapką** oraz **Składane na płasko** (oraz nieużywany plik `skadisTiltDrawerBuilder.ts`), pozostawiając: **Szufladkę wysuwaną**, **Pojemnik modułowy**, **Pojemnik kompaktowy** oraz **Mini-szufladkę 40 mm**.

## [0.0.72] - 2026-12-13
### Dodano
- W **Szufladce uchylnej SKÅDIS** (`skadisTiltDrawerBuilder.ts`) dodano po obu bokach obudowy **łukowe wycięcie-prowadnicę**, a na bokach szufladki dopasowane **wypustki prowadzące** oraz przednią listewkę uchwytową — dokładnie jak w oryginalnym projekcie *Tilt Drawer* (prowadzenie i ogranicznik wychyłu w jednym).

## [0.0.71] - 2026-12-13
### Naprawiono
- Szeroko otwarto górę **Szufladki uchylnej SKÅDIS** (`skadisTiltDrawerBuilder.ts`): łuk tylny kończy się teraz na `+45°`, dzięki czemu cała góra szufladki jest w pełni otwarta po wychyleniu (zamiast wąskiej szczeliny).
- Usunięto pomarańczowy element blokujący zza modelu SKÅDIS.

## [0.0.70] - 2026-12-13
### Naprawiono
- Przebudowano profil szufladki w **Szufladce uchylnej SKÅDIS** (`skadisTiltDrawerBuilder.ts`) na łuk kołowy wyśrodkowany dokładnie w osi zawiasu (promień `min(R_back, R_top) - 0,5 mm`) i usunięto zwisający próg z przedniej krawędzi daszka, dzięki czemu przy uchylaniu szufladka **nie zahacza u góry** i **nie przebija przez plecy obudowy**.

## [0.0.69] - 2026-12-13
### Dodano
- Dynamiczna siatka haczyków SKÅDIS (`computeSkadisBackGrid`) dla wszystkich gotowców w zakładce **Skadis**: wraz ze wzrostem szerokości i wysokości modelu automatycznie przybywa haczyków w poziomie oraz kolejnych rzędów haczyków w pionie.
- W panelu **Skadis — gotowce** (`SkadisPresetsSection.tsx`) dodano interaktywny podgląd 2D tylnej ścianki (`SkadisEditor2D`), na którym widać wszystkie wyliczone haczyki i można kliknięciem usunąć lub przywrócić dowolny z nich.

## [0.0.68] - 2026-12-13
### Naprawiono
- Odwrócono znak obrotu w **Szufladce uchylnej SKÅDIS** (`skadisTiltDrawerBuilder.ts`), dzięki czemu w widoku `Rozłożone` (oraz po kliknięciu na szufladkę) uchyla się prawidłowo **do przodu (`-Y`)**, a nie do tyłu.
- Poprawiono geometrię **Pudełka z klapką (`Singlebox V2`)** (`skadisReadyModelsBuilder.ts`): pokrywka nachodzi teraz czysto na zewnątrz korpusu z luzem `clearance` i ma górny uchwyt `45 mm`, bez nachodzenia ścianek.

### Usunięto
- Usunięto zbędny gotowiec **Uchwyt na telefon** z zakładki **Skadis**.

## [0.0.67] - 2026-12-13
### Poprawiono
- Odtworzono wierną geometrię **Szufladki uchylnej SKÅDIS (`Tilt Drawer V2`)** w `skadisTiltDrawerBuilder.ts`: otwarta rama z górnym daszkiem i bocznymi gniazdami obrotowymi, szufladka ze ściętym tyłem (nic nie przebija przez plecy obudowy) oraz szeroka listwa blokująca z dwoma kołkami (`V2 fixing part`).
- Dodano otwieranie/uchylanie szufladki SKÅDIS po kliknięciu bezpośrednio na szufladkę w podglądzie 3D (`Viewport3D.tsx`), analogicznie do kliknięcia na pokrywkę.

## [0.0.66] - 2026-12-13
### Naprawiono
- Po wybraniu dowolnego gotowego modelu z zakładki **Skadis** (`cad.worker.ts`) domyślna bryła pudełka znika ze stołu roboczego, a wybrany model SKÅDIS (razem z obudową, szufladką i klinem blokującym) jest wyśrodkowany na środku stołu.

## [0.0.65] - 2026-12-13
### Dodano
- Uzupełniono zakładkę **Skadis** (`SkadisPresetsSection.tsx`, `skadisReadyModelsBuilder.ts`) o ostatnie 4 parametryczne gotowce:
  - **Pudełko z klapką (Singlebox V2)** (`119,5 × 40 × 96 mm`, dwuczęściowe z nakładaną klapką),
  - **Mini-szufladka 40 mm** (`39 × 60 × 39 mm`, 1-kolumnowa na siatkę SKÅDIS),
  - **Składane na płasko (Flat-pack)** (ścianki rozkładane na płasko w trybie `Do druku`),
  - **Uchwyt / kieszeń na telefon** (z opcjonalnym wycięciem na kabel ładowania u dołu).

## [0.0.64] - 2026-12-13
### Dodano
- Rozbudowano nową zakładkę **Skadis** (`SkadisPresetsSection.tsx`, `skadisReadyModelsBuilder.ts`) o kolejne 3 parametryczne gotowce odtworzone na podstawie załączonych projektów STL:
  - **Szufladka wysuwana** (`IK3.0`, domyślnie `85 × 58 × 60 mm`) z obudową, wysuwaną szufladką i klinem blokującym,
  - **Pojemnik modułowy** (`S 40 / 60 / 80`, wielokrotność `20 mm`) z obniżonym frontem i bocznymi zamkami jaskółczy ogon,
  - **Pojemnik kompaktowy** (`75 × 77 × 50 mm`) z zaokrąglonymi narożnikami i wycięciem frontowym.

## [0.0.63] - 2026-12-13
### Dodano
- Przemianowano dotychczasową zakładkę **Skadis** na **Haczyki Skadis** (`SkadisSection.tsx`), a pod nową zakładką **Skadis** (`SkadisPresetsSection.tsx`) dodano dział gotowych modeli pod system IKEA SKÅDIS.
- Pierwszy gotowiec w menu **Skadis**: parametryczna **Szufladka uchylna (Tilt Drawer)** (`skadisTiltDrawerBuilder.ts`) z obudową, zawiasem obrotowym bez podpór, ogranicznikiem wychyłu, klinem blokującym oraz podglądem uchylenia w trybie `Rozłożone`.

### Zmieniono
- Skalibrowano wymiary haczyków SKÅDIS w `skadisBuilder.ts` na podstawie referencyjnych plików STL z projektu `Skadis Tilt Drawer V2` (szerokość `4,60 mm`, szyjka `5,00 mm`, tylne ramię `4,80 mm`, wysokość szyjki `6,30 mm`, klin blokujący `buildSkadisLockPin`).

## [0.0.62] - 2026-12-13
### Zmieniono
- W sekcji **Łączniki** (`ClipsSection.tsx`) usunięto kafelki wyboru trybu dopasowania („Z pudełka” / „Własna grubość i róg”) i ustawiono ręczne suwaki **Grubość ścianki pudełek** oraz **Zaokrąglenie narożników pudełek** jako domyślnie widoczne (`useBoxDims: false` w `DEFAULT_BOX_PARAMS`).

## [0.0.61] - 2026-12-13
### Poprawiono
- W sekcji **Łączniki** (`ClipsSection.tsx`) zastąpiono nieoczywisty przełącznik czytelnym wyborem **„Dopasowanie do pudełek: Z pudełka (grubość / róg) | Własna grubość i róg”**, który od razu pokazuje używane wartości i kopiuje je przy przełączeniu na tryb własny.

## [0.0.60] - 2026-12-13
### Zmieniono
- Ustawiono domyślnie brak pokrywki (`lidType: 'none'`) oraz nową domyślną kolorystykę w `DEFAULT_BOX_PARAMS`: pudełko **niebieskie** (`#2563EB`), dno **zielone** (`#16A34A`), pokrywka **fioletowa** (`#7C3AED`).
- Płyta stołu w `Viewport3D.tsx` używa teraz `THREE.FrontSide`, dzięki czemu przy obróceniu kamery pod spód staje się przezroczysta i nie zasłania dna modelu.

## [0.0.59] - 2026-12-13
### Naprawiono
- Naprawiono krytyczny błąd znikania całego modelu po włączeniu **magnesów w narożnikach** lub **zatrzasku snap-fit** (`cad.worker.ts`): operacje boolowskie modyfikowały usuniętą referencję `boxManifold` zamiast aktywnej bryły `bodyManifold`. Skorygowano też odsunięcie słupków narożnych od krawędzi pokrywki o `lidClearance`.

## [0.0.58] - 2026-12-13
### Dodano
- Nowa osobna sekcja **Łączniki** (`ClipsSection.tsx`, `clipsBuilder.ts`):
  - **Łącznik 4 rogów (`2×2`)** nakładany od góry na styk 4 narożników pudełek,
  - **Łącznik 2 ścianek (`1×2`)** nakładany od góry na środek sąsiednich ścianek,
  - Opcja wyboru `4 rogi`, `2 ścianki` lub `Oba naraz`, niezależna regulacja grubości ścianki i promienia zaokrąglenia (lub automatyczne pobranie z pudełka), wysokości zahaczenia, długości ramienia, grubości łącznika i luzu pasowania (druk na płasko bez podpór).

## [0.0.57] - 2026-12-12
### Poprawiono
- Karta **Test luzu pasowania** (`ToleranceTesterCard.tsx`) wskazuje teraz wprost nazwę pola (**„Luz pasowania”** w sekcji *Pokrywka* oraz **„Luz złączy”** w trybie 5 części), a w `LidSection.tsx` została przeniesiona bezpośrednio pod suwak „Luz pasowania”.

## [0.0.56] - 2026-12-12
### Poprawiono
- W trybie **Obejrzyj obiekt** (`Viewport3D.tsx`) po wybraniu części wszystkie pozostałe obiekty, stół roboczy oraz ramka gabarytów znikają na czas oglądania, dzięki czemu nic nie zasłania oglądanego elementu z żadnej strony.

## [0.0.55] - 2026-12-12
### Zmieniono
- Przełącznik **Rozdziel na 5 części (druk na płasko)** w `DimensionsSection.tsx` zamieniono na kartę `VisualToggleCard` z ilustracją SVG (dno + 4 płaskie ścianki ze złączami) i krótkim opisem.

## [0.0.54] - 2026-12-12
### Poprawiono
- Naprawiono wzór **Fale (`waves`)** w `patternBuilder.ts`: poprawiono kierunek wierzchołków wielokąta na przeciwny do wskazówek zegara (CCW) wymagany przez `Manifold.CrossSection` oraz odstęp pionowy `dy` między falami.

## [0.0.53] - 2026-12-12
### Zmieniono
- Wyłączono i ukryto zakładkę **Wkładka** z szyny sekcji oraz wyszukiwarki funkcji (zachowano pełną kompatybilność wsteczną parametrów JSON).

## [0.0.52] - 2026-12-12
### Dodano
- Dodano 11. kształt uchwytu pokrywki: **Walec pionowy** (`cylinder`) w `handleBuilder.ts` wraz z miniaturą SVG i wpisem w wyszukiwarce.

## [0.0.51] - 2026-12-12
### Dodano
- **Regulacja wysokości przegródek** (`dividerHeightPercent`, `10–100%`, domyślnie `100%`) w sekcji **Przegrody**, pozwalająca zrobić niższe przegródki (z podglądem przybliżonej wysokości w `mm`).

## [0.0.50] - 2026-12-12
### Dodano (Runda 2 — Punkt 7: Detale)
- **Nazwa projektu w tabelce wymiarowej** (`App.tsx`, `Viewport3D.tsx`): edytowalny górny wiersz z domyślnym `pudlo3d_SxGxW`, używany automatycznie jako nazwa pobieranych plików (STL, STL ZIP, 3MF, JSON).
- **Cienki pasek postępu i przygaszenie modelu (60%)** podczas przeliczania geometrii w Web Workerze zamiast tekstu „Liczenie…”.
- **Podpowiedź w pustym stanie wyszukiwarki funkcji**: „Brak wyników. Spróbuj: gwint, magnes, napis”.

## [0.0.49] - 2026-12-12
### Poprawiono (Runda 2 — Punkt 6: Mobile 390 px)
- Automatyczne dopasowanie odległości kamery 3D (`Viewport3D.tsx`) na wąskim ekranie i przy zmianie rozmiaru tak, aby cały model mieścił się z marginesem `12%`.
- Skrócono nagłówek mobile do jednego wiersza (`pudlo3d` + `Prosty/Zaawansowany` + menu `⋯` z projektem i motywem).
- Dodano gradientową maskę przycięcia na prawej krawędzi paska zakładek i automatyczne przewijanie aktywnej zakładki do widoku.
- Zapewniono minimalny obszar trafienia `40 × 40 px` dla kontrolek dotykowych (`@media (pointer: coarse)`).

## [0.0.48] - 2026-12-12
### Zmieniono (Runda 2 — Punkt 5)
- Pogrupowano pasek narzędzi nad podglądem 3D (`Viewport3D.tsx`): po lewej tryb widoku i status, po prawej osobna grupa narzędzi pracy (`Przesuwaj`, `Obejrzyj obiekt`, `Sprawdź wydruk` z widoczną kropką i podkreśleniem aktywności) oraz kompaktowe ikony wyglądu (`Wymiary 3D`, `Prześwit`).
- Przeniesiono wybór stołu drukarki jako ostatni wiersz **„Stół”** do tabelki wymiarowej.

## [0.0.47] - 2026-12-12
### Zmieniono (Runda 2 — Punkt 4)
- Poprawiono gęstość panelu: odstęp `4 px` nad podziałką suwaka i `12 px` po podpowiedzi; dłuższe podpowiedzi schowane pod rozwijaną ikoną `?` przy etykiecie.
- Wyrównano wyszukiwarkę funkcji do siatki panelu i dodano skrót klawiaturowy `/` do szybkiego skupienia pola wyszukiwania.
- Zachowano tytuł sekcji `20 px` i usunięto poziomą linię pod nagłówkiem sekcji.

## [0.0.46] - 2026-12-12
### Zmieniono (Runda 2 — Punkt 3)
- Wyciszono aktywny stan przycisków segmentowych i zakładek trybu widoku: tło `--field`, tekst `--ink` i dolna kreska `2 px` w `--accent` (nieaktywne: sam tekst `--ink-soft`), z odstępem `8 px` między rzędami.
- Pełne wypełnienie `--accent` pozostało wyłącznie dla głównego działania (eksportu **3MF**).

## [0.0.45] - 2026-12-12
### Zmieniono (Runda 2 — Punkt 2)
- Zaktualizowano domyślne kolory filamentów PLA w `DEFAULT_BOX_PARAMS`: korpus i dno `#8F9794`, pokrywka `#D9DCD8`, wkładka `#6E7774`, przegrody `#B8693D` (presety bez zmian).
- Dodano szybki rząd próbek filamentów PLA (biały, czarny, szary, drewno, czerwony, żółty, zielony) w `ColorsSection.tsx`.

## [0.0.44] - 2026-12-12
### Poprawiono (Runda 2 — Punkt 1)
- Usunięto zdublowane tytuły w kartach przełączników `VisualToggleCard.tsx` (jeden tytuł razem z przełącznikiem `ToggleSwitch`, pod nim krótki opis i mała ilustracja SVG maks. `40 px` z boku).

## [0.0.43] - 2026-12-12
### Zmieniono
- Wydzielono osobne menu **Dodatki** (`AddonsSection.tsx`) w szynie bocznej i przeniesiono tam ustawienia **magnesów w narożnikach** (z *Pokrywki*) oraz **kieszonki na tag NFC** (z *Wymiarów*).

## [0.0.42] - 2026-12-12
### Poprawiono
- **Podziałka stołu co 1 cm (`Viewport3D.tsx`)**: zastąpiono słabo widoczny `GridHelper` dokładną siatką **co 10 mm (1 cm)** z wyraźniejszymi liniami głównymi **co 50 mm (5 cm)** oraz obramowaniem stołu, dobrze widoczną na szarej płycie w obu motywach.

## [0.0.41] - 2026-12-11
### Poprawiono
- **Eksport 3MF (`export3mf.ts`)**: elementy takie jak **Pudełko**, **Pokrywka**, **Wkładka**, **Obudowa szufladek**, **Zaczepy Skadis** oraz poszczególne ścianki (w trybie 5 części) są teraz eksportowane jako **osobne obiekty** w `<build>`, dzięki czemu w OrcaSlicer / ElegooSlicer od razu da się je niezależnie przesuwać i układać na stole bez ręcznego rozdzielania.
- Wielokolorowe detale należące do jednego obiektu (np. żółty uchwyt / kod QR na fioletowej pokrywce lub wzór na pudełku) pozostają zgrupowane jako pod-części swojego obiektu.

## [0.0.40] - 2026-12-11
### Zmieniono
- Domyślny kolor dna w `DEFAULT_BOX_PARAMS` ustawiono tak samo jak korpusu (`#2563EB`), dzięki czemu dno jest domyślnie zintegrowane w jednej bryle z pudełkiem (wkładka wewnętrzna pozostaje cyan `#06B6D4`, a pokrywka osobną częścią `#7C3AED`).

## [0.0.39] - 2026-12-11
### Dodano (Rozbudowa wzorów na ścianach)
- **6 nowych wzorów** z próbkami SVG (`VisualThumbnails.tsx`, `patternBuilder.ts`): **Warkocz (plecionka)** (`braid`), **Fale** (`waves`), **Lamelki** (`louvers`), **Cegiełki** (`bricks`), **Gradient kropek** (`gradient_dots`) oraz **Bąbelki** (`bubbles`).
- **Strefa wzoru (`patternZone`)**: wybór wypełnienia całej ścianki, tylko górnej części albo tylko dolnej części.
- **Zaokrąglanie oczek (`patternSoften`)**: miękkie narożniki dla płynniejszego i czystszego druku FDM.
- **Odwrócenie wzoru (`patternInvert`)**: szybkie przełączanie Pozytyw ↔ Negatyw.

## [0.0.38] - 2026-12-11
### Zmieniono
- Wydzielono menu **Wkładka** (`InsertSection.tsx`) jako osobną zakładkę w szynie bocznej zaraz po **Przegrodach**, a przed **Wzorami**, przenosząc tam obsługę wkładki wyciętej pod kształt przedmiotu (SVG / zdjęcie).

## [0.0.37] - 2026-12-11
### Zmieniono
- Wydzielono menu **Uchwyty** (`HandlesSection.tsx`) jako osobną sekcję w szynie bocznej dokładnie między **Pokrywką** a **Przegrodami**, przenosząc cały zestaw ustawień uchwytu (10 kształtów SVG, szerokość, głębokość, wysokość/głębokość wgłębienia oraz przesunięcia X/Y).

## [0.0.36] - 2026-12-11
### Zmieniono
- Zmieniono domyślny kolor stołu roboczego w widoku 3D na **szary** (`#525856` ciemny / `#9EA4A2` jasny).
- Ustawiono nowe domyślne kolory w `DEFAULT_BOX_PARAMS`: korpus **niebieski** (`#2563EB`), pokrywka **fioletowa** (`#7C3AED`), dno i wkładka **cyan** (`#06B6D4`), uchwyt/wzór **żółty** (`#EAB308`).
- Uchwyt pokrywki renderuje się i eksportuje (3MF/STL ZIP) w osobnym kolorze `colors.pattern`, gdy różni się od koloru pokrywki.

## [0.0.35] - 2026-12-11
### Dodano (Etap F — Wkładka z obrysu przedmiotu oraz kod QR / tag NFC)
- **Wkładka na kształt przedmiotu** ([contourVectorize.ts](src/utils/contourVectorize.ts), `insertCutout`): wektoryzacja wgranego pliku SVG lub zdjęcia na jasnym tle (plus 3 gotowe kształty przykładowe) i wycięcie dopasowanego gniazda z wycięciem pod palec.
- **Kod QR na pokrywce** ([qrGenerator.ts](src/utils/qrGenerator.ts), `qrCode`): lokalny generator matrycy QR tworzący wypukły relief gotowy do druku dwukolorowego w 3MF.
- **Kieszonka na tag NFC pod dnem** (`nfcPocketEnabled`): płytka wnęka od spodu pudełka na naklejkę NFC (`14–36 mm`).
- Wszystkie trzy funkcje opatrzone ilustracjami SVG w `VisualToggleCard.tsx` oraz wpisami w wyszukiwarce.

## [0.0.34] - 2026-12-11
### Dodano (Etap E — Standard Gridfinity 42×42 mm)
- **Stopka Gridfinity** ([gridfinityBuilder.ts](src/worker/gridfinityBuilder.ts), `gridfinityEnabled`): automatycznie dopasowuje szerokość i głębokość pudełka do wielokrotności siatki `42 × 42 mm` (`1–6` jednostek) i dokleja profilowane stopki ze skosami 45° bez podpór.
- Opcjonalne **otwory na magnesy `6 × 2 mm`** w narożnikach każdej stopki (`gridfinityMagnets`).
- Karta z ilustracją SVG w sekcji **Wymiary** oraz wpis w wyszukiwarce funkcji.

## [0.0.33] - 2026-12-11
### Dodano (Etap D — Magnesy, zatrzaski klikające i regał na szufladki)
- **Magnesy w narożnikach** (`magnetsEnabled`, średnica `3–12 mm`, grubość `1–5 mm`): gniazda na magnesy neodymowe w 4 narożnikach pudełka oraz pokrywki (`inset` / `overfit`).
- **Zatrzask klikający (`snapFitEnabled`)**: sprężyste wypusty po bokach pokrywki wchodzące w płytkie rowki w ściankach pudełka.
- **Regał na szufladki** (`drawerFrameBuilder.ts`, `drawerFrameEnabled`): obudowa z półkami pod `kolumny × piętra` takich samych pudełek z regulowanym luzem wsuwania.
- Wszystkie trzy opcje opatrzone czytelnymi ilustracjami SVG w `VisualToggleCard.tsx` i wpisami w wyszukiwarce funkcji.

## [0.0.32] - 2026-12-11
### Dodano (Etap C — „Sprawdź przed drukiem”)
- Przycisk **„Sprawdź wydruk”** na górnym pasku widoku 3D (`Viewport3D.tsx`): koloruje model bezpośrednio w podglądzie na **zielony** (drukuje się czysto) i **pomarańczowy** (nawis >45°, mogą być potrzebne podpory) z procentowym udziałem nawisów.
- Wybór średnicy dyszy (`0,2` / `0,4` / `0,6` / `0,8 mm`) i automatyczne ostrzeżenie o ściankach, przegrodach lub żeberkach wzoru cieńszych niż 2 obrysy dyszy.

## [0.0.31] - 2026-12-11
### Dodano (Etap B — Ergonomia druku i składania z przekrojami SVG)
- **Gładki dół bez rozlania** (`bottomChamferEnabled`): fazka 45° (`0,45 mm`) na dolnej krawędzi stykającej się ze stołem eliminująca „stopę słonia”.
- **Pudełko na pudełku** (`stackingLipEnabled`): profilowane dno ze skosem 45° bez podpór, pozwalające piętrować otwarte pudełka tego samego rozmiaru.
- **Łatwe wyjmowanie drobiazgów** (`dividerFingerScoop`): łagodna rampa z przodu na dnie każdej komory w organizerze z przegrodami.
- Karty wyjaśniające z rysunkami przekrojów SVG (`VisualToggleCard.tsx`) i wpisami w wyszukiwarce funkcji.

## [0.0.30] - 2026-12-11
### Dodano (Etap A — „Test luzu przed drukiem”)
- Generator **próbnika pasowania (STL)** w Web Workerze (`toleranceTestBuilder.ts`) dla wybranego typu pokrywki (`inset`, `overfit`, `sliding`, `sliding_dovetail`, `hinge`, `screw`) oraz złączy 5-częściowych (`tslot`, `dovetail`).
- Próbka zawiera listwę z 3 gniazdami (`-0,05 mm`, `obecnie`, `+0,05 mm`) oznaczonymi odpowiednio 1, 2 lub 3 nacięciami na brzegu oraz pasujący element testowy do szybkiego wydruku (~10 min).
- Karta **ToleranceTesterCard** z czytelnym schematem SVG i prostą instrukcją w sekcjach **Pokrywka** oraz **Wymiary** (przy trybie 5 części).

## [0.0.29] - 2026-12-11
### Zmieniono (Przeprojektowanie UI — Etap 5)
- **Mobile (`390 px`)**: zastąpiono podwójny dół jednym paskiem **„Podgląd 3D | Eksport”** z rozwijaną listą formatów (`STL`, `STL ZIP`, `3MF`).
- **Zachowanie aktywnej sekcji**: przełączenie do podglądu 3D na urządzeniach mobilnych i powrót do kreatora nie gubi wybranej sekcji (`activeSection` przeniesione do stanu aplikacji).
- **Dostępność z klawiatury i WCAG AA**: pełna obsługa zakładek sekcji strzałkami (`tablist` / `tab` / `tabpanel`) oraz wyraźne `:focus-visible` na wszystkich kontrolkach i kafelkach.

## [0.0.28] - 2026-12-11
### Zmieniono (Przeprojektowanie UI — Etap 4)
- **Widok 3D**: dodano matową złotą płytę PEI (`#9C8450`) pod delikatną siatką stołu, ujednolicono tło oraz odczyt kolorów linii wymiarowych, krawędzi i obrysu z tokenów CSS.
- **Domyślne kolory bryły** w `DEFAULT_BOX_PARAMS`: korpus i dno `#8F9794`, pokrywka `#D9DCD8`, przegrody `#6E7774` (presety bez zmian).
- **Tabelka wymiarowa i eksport**: przeniesiono wymiary, wnętrze, pokrywkę, objętość oraz masę PLA do technicznej tabelki rysunkowej w prawym dolnym rogu widoku 3D, a eksport (`STL`, `STL ZIP`, `3MF`) umieszczono bezpośrednio pod nią.
- **Pasek narzędzi**: ułożono górny pasek widoku 3D w dwóch niekolizyjnych grupach (lewa: tryb widoku, status, stół; prawa: narzędzia 3D), eliminując nakładanie się elementów przy 1280, 1440 i 1920 px.

## [0.0.27] - 2026-12-11
### Zmieniono (Przeprojektowanie UI — Etap 3)
- Zastąpiono listy przycisków w sekcjach **Pokrywka**, **Uchwyt** oraz **Wzory na ścianach** kafelkami z rysunkami SVG (`VisualThumbnails.tsx`, kreska `1.5 px`, `currentColor`, obrys aktywnego kafelka `2 px` w `--accent`).
- Dodano przekroje SVG dla 7 typów pokrywek, sylwetki z boku dla 10 kształtów uchwytów oraz próbki motywów dla wszystkich 16 wzorów.

## [0.0.26] - 2026-12-11
### Zmieniono (Przeprojektowanie UI — Etap 2)
- Podzielono `Sidebar.tsx` na modularne komponenty sekcji w `src/components/sections/` (`DimensionsSection`, `LidSection`, `DividersSection`, `PatternsSection`, `TextEngraveSection`, `SkadisSection`, `ColorsSection`).
- Zastąpiono długą listę zwijanych kart wąską **szyną sekcji** po lewej stronie (widoczna jedna sekcja naraz).
- Dodano **wyszukiwarkę funkcji** u samej góry panelu bocznego (`FeatureSearch.tsx`), która przenosi bezpośrednio do odpowiedniej sekcji (i włącza tryb Zaawansowany, jeśli funkcja tego wymaga).
- Przeniesiono presety, własne presety i zapis/wczytanie JSON do menu **Projekt** w nagłówku (`ProjectMenu.tsx`).
- Zastąpiono przycisk trybu dwupozycyjnym przełącznikiem segmentowym **Prosty | Zaawansowany**.
- Przypięto błędy i ostrzeżenia walidacji na stałe nad stopką (wraz z powodem zablokowania eksportu).

## [0.0.25] - 2026-12-11
### Zmieniono (Przeprojektowanie UI — Etap 1)
- Dodano lokalny font **IBM Plex Sans** (`@fontsource/ibm-plex-sans`, wagi 400 i 600, `tabular-nums`).
- Wprowadzono nową paletę warsztatową na tokenach CSS (`--panel`, `--field`, `--ink`, `--ink-soft`, `--line`, `--accent`, `--on-accent`), bez gradientów, rozmyć i cieni, z promieniem `2 px` dla kontrolek i `0 px` dla paneli.
- Usunięto klasy Tailwinda z `index.html`.
- Ostylowano suwaki jako podziałkę suwmiarki (`NumberSlider.tsx`) i dodano wspólny przełącznik `ToggleSwitch.tsx` z obsługą `:focus-visible`.

## [0.0.24] - 2026-12-11
### Dodano
- **Złącze w kształcie litery T (`T-slot`)** oraz **pogrubione wewnętrzne słupki narożne** w trybie *Rozdziel na 5 części*, dzięki którym zaczepy w narożnikach są większe, głębsze i znacznie bardziej wytrzymałe (do wyboru *Złącze T* lub *Jaskółczy ogon*).
### Poprawiono
- Wzmocniono łączenie z dnem w trybie 5 części: dodano wewnętrzne stopki u dołu ścianek i cofnięto gniazda w dnie o `2,4 mm` od krawędzi (zostaje pełny, mocny brzeg dna zamiast cienkiej ścianki).

## [0.0.23] - 2026-12-11
### Dodano
- **Tryb „Rozdziel na 5 części (druk na płasko)”** ([splitBoxBuilder.ts](src/worker/splitBoxBuilder.ts)): dzieli pudełko na dno oraz 4 symetryczne ścianki z wiatraczkowym układem złączy **jaskółczy ogon** (z jednej strony wypust, z drugiej gniazdo — każda ścianka zaczepia się o następną) oraz dolnymi wypustami spinającymi z dnem. W pozycji *Do druku* wszystkie 5 części leży płasko na stole (`0 podpór`).

## [0.0.22] - 2026-12-11
### Dodano
- **Przesuwanie pudełka i rozłożonych części po stole (`Przesuwaj` + `Resetuj układ`):** dowolny element można przesuwać w płaszczyźnie stołu (`X`, `Y`) zarówno w widoku *Złożone*, jak i w rozłożeniu *Do druku* — układ zachowuje się w eksporcie STL / STL ZIP / 3MF.
- **Tryb inspekcji obiektu (`Obejrzyj obiekt`):** kliknięcie wybranego elementu unosi go nad stół (`+55 mm`) i centruje kamerę, pozwalając obejrzeć go z każdej strony, w tym od spodu.
### Poprawiono
- W trybie wzoru **Ręczna ilość** wszystkie aktywne ścianki (dłuższe, krótsze, dno) zachowują teraz dokładnie ten sam rozmiar elementów wzoru (dopasowany do najwęższej wybranej ścianki).

## [0.0.21] - 2026-12-11
### Dodano
- **Grawerowanie napisów i ikon na dowolnej płaszczyźnie** ([textVectorize.ts](src/utils/textVectorize.ts), [cad.worker.ts](src/worker/cad.worker.ts)): 10 stylów czcionek, paleta 20 szybkich ikon/emoji (Nerd/Symbole), tryby *Wyżłobiony / Wypukły / Na wylot* oraz wyrównanie do dowolnego boku, środka lub ręczne przesunięcie `X`/`Y`.
- **Zwijane sekcje w panelu bocznym** ([CollapsibleCard.tsx](src/components/CollapsibleCard.tsx)) — ułatwiają nawigację przy dużej liczbie opcji, a checkboxy włączające sekcje (*Włącz przegrody organizera*, *Włącz grawerowanie napisów i ikon*, *Włącz zaczepy IKEA Skadis*) znajdują się wewnątrz sekcji.

## [0.0.20] - 2026-12-11
### Dodano
- **Jasny motyw (Light Mode):** przełącznik motywu *Jasny / Ciemny* w nagłówku aplikacji (zapisywany w `localStorage`), z dopasowaną paletą paneli, przycisków oraz jasnym tłem i siatką stołu w podglądzie 3D.

## [0.0.19] - 2026-12-11
### Dodano
- **Przeciąganie uchwytu bezpośrednio po pokrywce w 3D** ([Viewport3D.tsx](src/components/Viewport3D.tsx)): kliknięcie i przeciągnięcie uchwytu przesuwa go w dowolne miejsce na pokrywce, z automatycznym przyciąganiem (snapem ±4 mm) do osi środka `X = 0` i `Y = 0` oraz zielonymi liniami pomocniczymi.

## [0.0.18] - 2026-12-11
### Dodano
- **Pokrywka na zawiasie bez śrubek (`hinge`)** ([hingeBuilder.ts](src/worker/hingeBuilder.ts)): zatrzaskowe zawiasy stożkowe (gniazda ze skosem 45° na tylnej ściance + ramiona z czopami na pokrywce), opcjonalny przedni zatrzask, otwieranie o 105° w widoku *Rozłożone* (i po kliknięciu pokrywki!) oraz płaskie ułożenie deklem do stołu w pozycji *Do druku* (zero podpór).

## [0.0.17] - 2026-12-11
### Dodano
- **Zapadka zatrzaskowa** dla pokrywek wsuwanych (`Wsuwana` oraz `Jaskółczy ogon`): półkuliste wypustki na bokach pokrywki i dopasowane gniazda w prowadnicach pudełka, które blokują pokrywkę przed samoczynnym wysunięciem przy przechyleniu (druk bez podpór).

## [0.0.16] - 2026-12-11
### Dodano
- **Dwukolorowa ścianka (inny kolor wewnątrz i na zewnątrz):** pełna wkładka wewnętrzna w drugim kolorze prześwitująca przez otwory wzoru na zewnętrznej powłoce. Domyślnie ustawiony luz `0,2 mm` i osobne ułożenie na stole w pozycji **Do druku** / eksporcie (w widoku *Złożone* widać gotowy złożony efekt, a przegrody organizera przenoszą się razem z wkładką).

## [0.0.15] - 2026-12-11
### Dodano
- **Wycięcie uchwytowe w górnej krawędzi (styl koszykowy):** zaokrąglone obniżenie krawędzi na przedniej ścianie, przodzie i tyle lub na bokach, z automatycznym zachowaniem pełnej ramki wzoru wokół wycięcia.
- **Pogrubiona górna krawędź koszyka** (ze skosem 45° od spodu pod druk bez podpór).
- Nowy wzór **Drobna plecionka (`basket_mesh`)** oraz optymalizacja silnika wzorów (limit zwiększony do 2800 oczek) pozwalająca generować bardzo drobne siatki (`1,5–3 mm`) na całych dużych ściankach i pokrywkach.

## [0.0.14] - 2026-12-11
### Dodano
- **Zakręcana pokrywka z gwintem (`screw`)** dla pudełek okrągłych ([screwBuilder.ts](src/worker/screwBuilder.ts)): 4-zwojowy gładki gwint śrubowy z szybkim zamykaniem (~1/2 obrotu), regulowanym luzem, ryflowanym chwytem zakrętki oraz szyjką ze skosem 45° bez podpór, licującą na równo z korpusem.
- Nowy wzór **Radełkowanie (`knurl`)**: krzyżujące się diamentowe żłobienia ±45° na ściankach prostokątnych oraz ryflowanie chwytne na okrągłych pojemnikach.

## [0.0.13] - 2026-12-11
### Dodano
- Nowy typ pokrywki: **Jaskółczy ogon (`sliding_dovetail`)** — wsuwana pokrywka ze skośnymi krawędziami 45° licująca idealnie na równo z górą pudełka (drukuje się w 100% bez podpór).

## [0.0.12] - 2026-12-11
### Dodano
- Dwa tryby układu wzorów: **Wypełnij ściankę** (domyślny) oraz **Ręczna ilość** (wybór liczby elementów w poziomie i pionie z automatycznym wyśrodkowaniem i dopasowaniem do ścianki oraz suwakami przesuwania *lewo/prawo* i *góra/dół*).
### Poprawiono
- Doprecyzowano tryb **Wyżłobiony** (grawer w płaszczyźnie ścianek/dna/pokrywki) oraz dodano opcjonalny przełącznik **Wkładka 3MF** do wypełniania żłobień drugim kolorem.
- Naprawiono kolejność wierzchołków (CCW) w generatorze wzoru **Serca**, dzięki czemu serca generują się poprawnie na ściankach, dnie i pokrywce.
- Naprawiono kolejność wierzchołków (CCW) w profilu haczyków **IKEA Skadis** (`buildSingleHookLShape`), dzięki czemu same haki L generują się poprawnie zarówno w trybie wsuwanym, jak i zintegrowanym.
- Automatyczne dopasowanie głębokości przy wyborze uchwytu **Wgłębienie (płasko)** oraz zachowanie podglądu ostatniego poprawnego modelu przy błędach walidacji (bez znikania bryły).

## [0.0.11] - 2026-12-11
### Dodano
- **Kreator uchwytów do pokrywek** ([handleBuilder.ts](src/worker/handleBuilder.ts)): domyślnie mocowany centralnie na środku, z regulacją szerokości/średnicy, grubości, wysokości oraz przesunięcia `X`/`Y`.
- 10 popularnych kształtów uchwytów: *Łuk / Mostek*, *Pałąk prosty*, *Gałka okrągła*, *Gałka 6-kąt*, *Stożek (bez podpór)*, *Listwa 45°*, *Wypustka*, *Pierścień*, *Uchwyt T* oraz *Wgłębienie (płasko)*.
### Poprawiono
- Obniżono minimalny rozmiar oczka/szczeliny i żeberek wzorów do `0,4 mm` ze skokiem `0,05 mm` (umożliwia m.in. drobne paski i szczeliny `0,75 mm`).

## [0.0.10] - 2026-12-11
### Dodano
- Interaktywne klikanie pokrywki na podglądzie 3D (zdejmuje/zsuwa pokrywkę, aby zajrzeć do środka pudełka, i zakłada ją z powrotem).
- Tryb kreatora krok po kroku na telefonach (`<= 900 px`) ze stale widocznym przyciskiem **Podgląd 3D** oraz przyciskiem powrotu do kreatora.

## [0.0.9] - 2026-12-11
### Dodano
- Dodano 4 nowe popularne wzory w druku 3D: **Jodełka** (druk bez podpór pod kątem 45°), **Krzyżyki** (warsztatowy), **Ośmiokąty** (wentylacyjny) oraz **Serca**.

## [0.0.8] - 2026-12-11
### Dodano
- Utworzono plik `CHANGELOG.md` z historią zmian od początku projektu.
- Nowe wzory na ścianach, dnie i pokrywce: **Proste oczka**, **Paski** (z możliwością obrotu pod dowolnym kątem), **Trójkąty** oraz **Gwiazdki**.
- Opcja spinania marginesów wzoru w pary (**Połącz lewy/prawy** oraz **Połącz góra/dół**) z możliwością rozłączenia i niezależnej regulacji.
- Opcjonalne linie i etykiety wymiarów bezpośrednio na modelu 3D (przycisk **Wymiary 3D** w podglądzie).

## [0.0.7] - 2026-12-11
### Dodano
- Automatyczne wyliczanie centralnej siatki zaczepów IKEA Skadis (kolumny i rzędy dopasowane do szerokości i wysokości pudełka).
- Interaktywny rzut 2D tylnej ścianki na płasko ([SkadisEditor2D.tsx](src/components/SkadisEditor2D.tsx)) z możliwością klikalnego usuwania i przywracania pojedynczych haczyków (np. mocowanie „ze skosa”).

## [0.0.6] - 2026-12-11
### Dodano
- Własne presety użytkownika zapisywane trwale w `localStorage` przeglądarki (tworzenie z nazwą, wybór z listy *Twoje presety*, usuwanie).
- Limit wymiarów pudełka do wybranego rozmiaru stołu drukarki (suwaki i walidacja).
### Poprawiono
- Czytelność wnętrza bryły w podglądzie 3D: dodano krawędzie CAD (`EdgesGeometry`), wielopunktowe oświetlenie wnętrza (`HemisphereLight`) oraz przełącznik **Prześwit**.

## [0.0.5] - 2026-12-11
### Dodano
- Zaczepy IKEA Skadis (tryb wsuwany bez podpór z gniazdami jaskółczy ogon oraz tryb zintegrowany, raster 40 mm, automatyczne maskowanie wzorów na tylnej ściance).
- Gotowe presety startowe oraz zapis/odczyt konfiguracji w formacie JSON.
- Przełącznik **Tryb prosty / Zaawansowany** w panelu bocznym.

## [0.0.4] - 2026-12-11
### Dodano
- Osobne kolory dla korpusu, dna, pokrywki, przegród, wzoru wypukłego/wklęsłego oraz opcjonalnego paska koloru na wybranej wysokości Z.
- Rozcinanie brył bez nakładania się w `manifold-3d` (`intersect` / `subtract`).
- Pełny wielokolorowy eksport 3MF z metadanymi `Metadata/model_settings.config` i `Metadata/project_settings.config` dla OrcaSlicer i ElegooSlicer.
- Eksport paczki ZIP z osobnymi plikami STL dla każdego koloru we wspólnym układzie współrzędnych.

## [0.0.3] - 2026-12-11
### Dodano
- Generator wzorów 2D (`CrossSection` w `manifold-3d`): plaster miodu (wierzchołkiem do góry), kwadraty, romby, koła, pionowe szczeliny.
- Tryby wzorów: na wylot, wypukły, wklęsły; osobny wybór ścianek, dna i pokrywki; automatyczne strefy ochronne wokół rantu i przegród.

## [0.0.2] - 2026-12-11
### Dodano
- 3 typy pokrywek: na wewnętrznym rancie (ze skosem 45° bez podpór), nakładana i wsuwana.
- Tryby widoku: *Złożone / Rozłożone / Do druku* (eksport zawsze w pozycji gotowej do druku).
- Organizer z przegrodami oraz interaktywny edytor 2D przegród z góry.

## [0.0.1] - 2026-12-11
### Dodano
- Pierwsza wersja aplikacji **pudlo3d**: pudełka prostokątne i okrągłe, tryb wymiaru zewnętrzny/wewnętrzny, walidacja parametrów, Web Worker z `manifold-3d`, podgląd Three.js (domyślny stół 256×256 mm Elegoo Centauri Carbon 2), eksport STL i bazowy 3MF, `Dockerfile` i `docker-compose.yml` (port `55334`).
