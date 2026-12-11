# pudlo3d

Parametryczny generator pudełek, pojemników i organizerów do druku 3D (FDM), działający w 100% po stronie przeglądarki — bez backendu. Cała geometria CSG powstaje lokalnie w Web Workerze przy użyciu silnika **Manifold** (`manifold-3d`), dzięki czemu generowane bryły są szczelne (manifold) i gotowe do bezpośredniego cięcia w slicerze.

Interfejs aplikacji jest w języku polskim, a wszystkie wymiary podawane są w milimetrach (`mm`).

---

## Zakres funkcjonalności

### 1. Kształt, wymiary i stół drukarki
- **Dwa kształty bazowe**: pudełko **prostokątne** lub **okrągłe**.
- **Tryb wymiarowania**: wymiar **zewnętrzny** lub **wewnętrzny** (automatyczne przeliczanie grubości ścianek i dna).
- **Pełna parametryzacja bryły**: szerokość (`X`), głębokość (`Y`), wysokość (`Z`), grubość ścianek, grubość dna oraz promień zaokrąglenia narożników.
- **Wycięcie uchwytowe (styl koszykowy)** na przednich/bocznych ściankach oraz opcjonalna **wzmocniona górna krawędź**.
- **Rozdzielenie na 5 płaskich części (`split5Parts`)**: podział pudełka na dno i 4 ścianki łączone na **złącze w kształcie litery T (`tslot`)** lub **jaskółczy ogon (`dovetail`)** z regulowanym luzem — pozwala drukować na płasko nawet bardzo ażurowe ścianki bez podpór.
- **Kontrola stołu roboczego**: wybór rozmiaru stołu drukarki (domyślnie `256 × 256 mm` dla Elegoo Centauri Carbon 2, dostępne też `180`, `220` lub brak limitu) z walidacją przekroczenia pola roboczego.

### 2. Pokrywki i uchwyty
- **7 wariantów pokrywek**:
  - `Brak` (otwarty pojemnik),
  - `Na rancie` (wewnętrzny próg automatycznie dopasowany do grubości pokrywki),
  - `Nakładana` (z regulowanym kołnierzem zachodzącym na ścianki),
  - `Wsuwana` oraz `Jaskółczy ogon` (prowadnice wsuwane z opcją zatrzasku/zapadki zabezpieczającej przed samoczynnym wysunięciem),
  - `Gwintowana` (dla pojemników okrągłych),
  - `Na zawiasie (bez śrubek)` — zatrzaskowy zawias drukowany bez dodatkowego osprzętu.
- **Regulowane pasowanie**: grubość pokrywki, luz pasowania (domyślnie `0,2 mm`), wysokość kołnierza i szerokość progu.
- **Kreator uchwytów do pokrywki**: **10 kształtów** (`bar`, `arch`, `knob`, `hex_knob`, `tab`, `ring`, `recess`, `t_handle`, `cone`, `chamfer_bar`), regulacja wymiarów (szerokość, głębokość, wysokość) oraz przesuwanie pozycji uchwytu bezpośrednio na pokrywce w widoku 3D (z przyciąganiem do środka).

### 3. Organizer z przegrodami
- Definiowanie liczby **kolumn** i **rzędów** przegród oraz ich grubości.
- **Interaktywny edytor 2D** (`DividerEditor2D`) umożliwiający ręczne przesuwanie poszczególnych przegród, aby uzyskać komory o różnych rozmiarach.

### 4. Wzory na ściankach i pokrywce
- **16 rodzajów wzorów**: brak, plaster miodu, kwadraty, romby, koła, drobne oczka (`dots`), pionowe szczeliny, paski, trójkąty, gwiazdki, jodełka (`chevron`), krzyżyki (`plus`), ośmiokąty, serca, moletowanie (`knurl`) oraz drobna siatka koszykowa (`basket_mesh`).
- **3 tryby reliefu + opcja wkładki kolorystycznej**:
  - `Na wylot` (otwory wentylacyjne/ażurowe),
  - `Wypukły`,
  - `Wklęsły` (wygrawerowany wzór w ściance),
  - opcjonalny **inlay wielokolorowy** do osobnego koloru wzoru w 3MF.
- **Dwa tryby rozmieszczenia**: automatyczne wypełnienie o stałym rozmiarze oczka lub ręczna liczba powtórzeń z możliwością przesuwania (`offsetX`, `offsetY`).
- Niezależny wybór ścianek (`Przód`, `Tył`, `Lewa`, `Prawa`, `Dno`, `Pokrywka`), regulacja rozmiaru oczka, grubości żeberek, kąta obrotu, głębokości reliefu oraz marginesów (ze spinaniem par `Lewo/Prawo` i `Góra/Dół`).
- Wzory zachowują pełną ramkę i nie naruszają rantu, przegród ani zaczepów.

### 5. Grawerowanie napisów i ikon
- Dodawanie własnych napisów oraz szybkich **symboli i emoji** na wybranej ściance lub pokrywce.
- **10 stylów czcionek** wektoryzowanych lokalnie na geometrii 3D (`textVectorize.ts`).
- Wybór trybu (`Wklęsły`, `Wypukły`, `Na wylot`), rozmiaru, głębokości, marginesu, wyrównania w poziomie/pionie oraz ręcznego przesunięcia.

### 6. Zaczepy IKEA Skadis
- **Dwa tryby montażu**:
  - `Zsuwane (bez podpór)` — haczyki drukują się osobno na płasko i wsuwają w prowadnicę na tylnej ściance,
  - `Zintegrowane` — haczyki połączone bezpośrednio z tylną ścianką.
- **Interaktywny edytor 2D (`SkadisEditor2D`)**: automatycznie wylicza układ zaczepów na podstawie szerokości i wysokości pudełka oraz pozwala kliknięciem wyłączać pojedyncze haczyki (np. montaż asymetryczny).
- Pełna regulacja geometrii tablicy w trybie zaawansowanym: liczba rzędów, wymiary otworów (domyślnie `5 × 15 mm`), grubość płyty (`5 mm`), raster poziomy/pionowy (`40 mm`) i luz zaczepu.

### 7. Kolory, wielomateriałowość i eksport (STL / 3MF)
- Niezależne kolory dla: **korpusu**, **dna**, **przegród**, **pokrywki** oraz **wzoru / uchwytu**.
- **Pasek dekoracyjny** na wybranej wysokości `Z` o regulowanej grubości.
- **Dwukolorowe wnętrze (wkładka)**: osobna wewnętrzna skorupa z regulowanym luzem pasowania i opcją osobnego druku osłonki.
- **Eksport plików**:
  - **STL** — pojedynczy złączony plik gotowy do druku.
  - **STL ZIP** — paczka osobnych plików STL rozbitych po kolorach we wspólnym układzie współrzędnych.
  - **3MF** — wieloczęściowy plik 3MF z przypisanymi kolorami/filamentami dla **OrcaSlicer** i **ElegooSlicer** (`export3mf.ts`).

### 8. Podgląd 3D i obsługa aplikacji
- **3 tryby widoku**: `Złożone`, `Rozłożone` (kliknięcie pokrywki w widoku 3D również ją odsuwa) oraz `Do druku` (części rozłożone płasko na stole).
- **Interakcje na scenie 3D**: obrót, zoom, ręczne przesuwanie elementów na stole, tryb inspekcji wybranej części oraz opcjonalne linie wymiarowe na modelu.
- **Wyszukiwarka funkcji** u góry panelu bocznego — szybkie wyszukiwanie opcji po nazwie i bezpośrednie przejście do sekcji.
- **Tryb `Prosty | Zaawansowany`**, jasny i ciemny motyw, gotowe presety + własne presety zapisywane w `localStorage` oraz zapis/wczytanie projektu do pliku **JSON**.
- **Walidacja parametrów** na żywo z czytelnymi ostrzeżeniami i błędami oraz automatyczną blokadą eksportu przy niepoprawnej geometrii.

---

## Stos technologiczny

- **UI**: React 18, TypeScript 5, Vite 5, `lucide-react`, `@fontsource/ibm-plex-sans`
- **Podgląd 3D**: Three.js (`three`)
- **Silnik CAD / CSG**: `manifold-3d` (WASM) uruchamiany w dedykowanym Web Workerze (`src/worker/cad.worker.ts`)
- **Eksport**: własne generatory binarnego STL/ZIP (`jszip`) oraz wielokolorowego 3MF

---

## Uruchomienie lokalne

Wymagany Node.js 18+ (lub 20+):

```bash
npm install
npm run dev
```

Budowanie wersji produkcyjnej (weryfikacja TypeScript + paczka Vite):

```bash
npm run build
```

---

## Uruchomienie w Dockerze

Repozytorium zawiera gotowy `Dockerfile` (wieloetapowy build Node 20 -> Nginx 1.27 Alpine) oraz `docker-compose.yml`. Domyślny port aplikacji to **`55334`**:

```bash
docker compose up -d --build
```

Po uruchomieniu aplikacja jest dostępna pod adresem `http://localhost:55334`.

---

## Struktura katalogów

```text
src/
├── App.tsx                       # Główny stan aplikacji, integracja z workerem i widokiem 3D
├── index.css                     # Tokeny kolorów (jasny/ciemny) i style interfejsu
├── types/
│   └── cad.ts                    # Typy parametrów pudełka, wymiarów i walidacji
├── components/
│   ├── Sidebar.tsx               # Szyna sekcji, walidacja, eksport
│   ├── Viewport3D.tsx            # Scena Three.js, stół drukarki, wymiary, przesuwanie części
│   ├── NumberSlider.tsx          # Kontrolka parametru z suwakiem i polem liczbowym
│   ├── ToggleSwitch.tsx          # Przełącznik włącz/wyłącz
│   ├── DividerEditor2D.tsx       # Interaktywny edytor przegród 2D
│   ├── SkadisEditor2D.tsx        # Interaktywny edytor zaczepów IKEA Skadis 2D
│   └── sections/                 # Podzielone sekcje konfiguratora i wyszukiwarka funkcji
├── utils/
│   ├── validation.ts             # Domyślne parametry, przeliczanie wymiarów i walidacja
│   ├── presets.ts                # Wbudowane presety projektów
│   ├── exportStl.ts              # Eksport STL oraz STL ZIP
│   ├── export3mf.ts              # Eksport wielokolorowego 3MF
│   ├── skadisLayout.ts           # Wyliczanie siatki zaczepów Skadis
│   └── textVectorize.ts          # Rasteryzacja i wektoryzacja czcionek/emoji
└── worker/
    ├── cad.worker.ts             # Główny Web Worker budujący geometrię Manifold
    ├── patternBuilder.ts         # Generator 16 wzorów 2D/3D
    ├── lid/handle/hinge/screw*   # Moduły pokrywek, uchwytów, zawiasu i gwintu
    ├── skadisBuilder.ts          # Geometria zaczepów i prowadnic Skadis
    └── splitBoxBuilder.ts        # Podział na 5 części ze złączami T-slot / jaskółczy ogon
```
