# pudlo3d

**pudlo3d** to parametryczny generator pudełek, pojemników i organizerów do druku 3D (FDM), działający w 100% po stronie przeglądarki — bez backendu i bez przesyłania projektów na serwer. Cała geometria CSG powstaje lokalnie na maszynie użytkownika, dzięki czemu eksportowane bryły są szczelne (*manifold*) i gotowe do bezpośredniego cięcia w slicerze (np. OrcaSlicer, ElegooSlicer, PrusaSlicer, Bambu Studio).

Interfejs aplikacji jest w języku polskim, a wszystkie wymiary podawane są w milimetrach (`mm`).

Repozytorium projektu: **https://github.com/avn3r90/pudlo3d**

---

## Podgląd aplikacji

### Organizer z przegrodami i pokrywką (tryb rozłożony, motyw ciemny)
![Organizer z przegrodami i pokrywką w widoku rozłożonym](docs/screenshots/organizer-exploded.png)

### Wzory parametryczne na ścianach (próbki SVG + podgląd 3D)
![Wzór plaster miodu na ścianach pudełka](docs/screenshots/honeycomb-pattern.png)

### Układ „Do druku” i motyw jasny
![Układ elementów do druku w motywie jasnym](docs/screenshots/light-print-layout.png)

---

## Jak to działa

1. **Interfejs (React + TypeScript)** zbiera parametry pudełka (wymiary, pokrywkę, przegrody, wzory, zaczepy, dodatki, kolory) i waliduje je w czasie rzeczywistym.
2. **Web Worker (`cad.worker.ts`)** przejmuje ciężkie obliczenia poza głównym wątkiem UI, aby interfejs pozostał płynny.
3. **Silnik CSG (`manifold-3d` WASM)** buduje precyzyjne, szczelne bryły 3D (operacje boolowskie, wycięcia, gwinty, złącza, grawerunki).
4. **Podgląd 3D (Three.js)** wyświetla model na wirtualnym stole drukarki z siatką co `10 mm` (linie główne co `50 mm`), możliwością obracania, przesuwania części, mierzenia, izolowania pojedynczych obiektów oraz analizy nawisów i cienkich ścianek.
5. **Eksport lokalny** generuje gotowe pliki **`STL`**, **`STL ZIP`** (osobne pliki na kolor/część) oraz wielokolorowy **`3MF`** (z zachowaniem oddzielnych obiektów dla pudełka, pokrywki, łączników i szufladek).

---

## Możliwości aplikacji

- **Kształty i ergonomia druku**: pudełka prostokątne i okrągłe, wymiar zewnętrzny/wewnętrzny, wycięcie uchwytowe, wzmocniona górna krawędź, fazka 45° eliminująca „stopę słonia”, piętrowanie, stopki **Gridfinity (42 × 42 mm)**, rozdzielenie na **5 płaskich części** (złącza T / jaskółczy ogon), generowanie **regału na szufladki**.
- **Pokrywki i uchwyty**: 7 typów pokrywek (`Brak`, `Na rancie`, `Nakładana`, `Wsuwana`, `Jaskółczy ogon`, `Gwintowana`, `Na zawiasie bez śrubek`), zatrzask `snap-fit`, wypukły **kod QR**, **test luzu (STL)** oraz osobna sekcja **Uchwyty (11 kształtów)** z przeciąganiem uchwytu bezpośrednio w 3D.
- **Przegrody organizera**: kolumny i rzędy, regulowana wysokość przegródek (`10–100%`), interaktywny edytor 2D przesuwania przegród oraz rampa ułatwiająca wyjmowanie drobiazgów.
- **22 wzory na ścianach i grawerowanie**: plaster miodu, warkocz (plecionka), fale, lamelki, cegiełki, radełkowanie, serca i inne (tryby na wylot / wypukły / wyżłobiony / wkładka 3MF) oraz grawerowanie napisów i ikon (10 stylów czcionek).
- **IKEA Skadis, Dodatki i Łączniki**: zaczepy Skadis z siatką 2D, kieszonki na magnesy neodymowe i tag NFC, a także nakładane od góry **łączniki** dla 4 rogów (`2×2`) i 2 ścianek (`1×2`).
- **Wygoda**: wyszukiwarka funkcji (skrót `/`), tryb `Prosty | Zaawansowany`, motyw ciemny/jasny, presety (`localStorage`), zapis/wczytanie `JSON` oraz układ mobilny.

---

## Szybki start

### Wariant 1: Docker Compose (zalecany)
```bash
git clone https://github.com/avn3r90/pudlo3d.git
cd pudlo3d
docker compose up -d --build
```
Po uruchomieniu aplikacja jest dostępna pod adresem **`http://localhost:55334`**.

### Wariant 2: Lokalnie (Node.js 18+)
```bash
git clone https://github.com/avn3r90/pudlo3d.git
cd pudlo3d
npm install
npm run dev
```
Budowanie wersji produkcyjnej:
```bash
npm run build
```

---

## Ostatnie zmiany

Pełna historia zmian znajduje się w pliku [CHANGELOG.md](./CHANGELOG.md).

### `v0.1.0` (2026-12-26)
- Dodano testy automatyczne (`Vitest` — 24 testy walidacji, eksportu STL/3MF i geometrii `manifold-3d`), linter `ESLint` (`npm run lint`) oraz workflow CI (`.github/workflows/ci.yml`).
- Wydzielono moduły z `cad.worker.ts` i `Viewport3D.tsx`, wprowadzono bezpieczne zarządzanie pamięcią WASM (`WasmScope`), zoptymalizowano chunki produkcyjne Vite (`manualChunks`) oraz naprawiono kolejność wierzchołków CCW w próbniku luzu `split5` / `sliding_dovetail`.

### `v0.0.99` (2026-12-25)
- Dodano wybór **strony wsuwania / zatrzasku (`Przód / Tył / Lewo / Prawo`)** dla pokrywek wsuwanych (`Wsuwana`, `Jaskółczy ogon`) i z zawiasem (`Zawias`).

### `v0.0.98` (2026-12-25)
- Dodano **otwory wentylacyjne w pokrywkach** (paski od `0,5 mm` w kierunkach X / Y / 45° lub drobne dziurki, z wyborem rozmieszczenia i automatycznym omijaniem strefy uchwytu).

### `v0.0.97` (2026-12-20)
- Dodano sprawdzanie nowszej wersji na GitHubie (`avn3r90/pudlo3d`) z mrugającą ikonką aktualizacji w prawym górnym pasku narzędzi oraz jednorazowym popupem przy pierwszym wykryciu nowej wersji.

---

## Wykorzystywane technologie

| Technologia | Rola w projekcie | Odnośnik |
|---|---|---|
| **React** | Interfejs użytkownika i zarządzanie stanem | https://react.dev/ |
| **TypeScript** | Statyczne typowanie logiki CAD i UI | https://www.typescriptlang.org/ |
| **Vite** | Szybki serwer deweloperski i bundler | https://vite.dev/ |
| **Manifold (`manifold-3d`)** | Silnik CSG w WebAssembly zapewniający szczelne siatki | https://github.com/elalish/manifold |
| **Three.js** | Renderowanie 3D WebGL, kamera, siatka stołu i interakcje | https://threejs.org/ |
| **JSZip** | Pakowanie wieloplikowych paczek `STL ZIP` i archiwów `3MF` | https://stuk.github.io/jszip/ |
| **Lucide** | Zestaw ikon interfejsu (`lucide-react`) | https://lucide.dev/ |
| **IBM Plex Sans** | Lokalna typografia (`@fontsource/ibm-plex-sans`) | https://fontsource.org/fonts/ibm-plex-sans |
| **Docker & Nginx** | Konteneryzacja i serwowanie statycznych zasobów produkcyjnych | https://www.docker.com/ · https://nginx.org/ |

---

## Licencja

Projekt **pudlo3d** jest udostępniany na licencji **GNU General Public License v3.0 (GPL v3)**.

Możesz swobodnie używać, kopiować, modyfikować i rozpowszechniać ten kod pod warunkiem zachowania tej samej licencji GPL v3 dla prac pochodnych oraz udostępnienia kodu źródłowego. Pełna treść licencji znajduje się w pliku [LICENSE](./LICENSE) oraz na stronie [gnu.org/licenses/gpl-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
