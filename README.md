# pudlo3d

Parametryczny generator pudełek, pojemników i organizerów do druku 3D (FDM), działający w 100% po stronie przeglądarki — bez backendu. Cała geometria CSG powstaje lokalnie w Web Workerze przy użyciu silnika **Manifold** (`manifold-3d`), dzięki czemu eksportowane bryły są szczelne (manifold) i gotowe do bezpośredniego cięcia w slicerze (OrcaSlicer / ElegooSlicer).

Interfejs aplikacji jest w języku polskim, a wszystkie wymiary podawane są w milimetrach (`mm`).

---

## Szybkie uruchomienie

### Wariant 1: Docker Compose (zalecany)
```bash
git clone http://git.ez/fi9o/pudlo3d.git
cd pudlo3d
docker compose up -d --build
```
Po uruchomieniu aplikacja jest dostępna pod adresem **`http://localhost:55334`**.

### Wariant 2: Lokalnie (Node.js 18+)
```bash
npm install
npm run dev
```
Budowanie wersji produkcyjnej:
```bash
npm run build
```

---

## Możliwości aplikacji

### 1. Wymiary, kształt i ergonomia druku
- **Kształty bazowe**: pudełko **prostokątne** lub **okrągłe**, tryb wymiaru **zewnętrznego** lub **wewnętrznego**.
- **Pełna parametryzacja**: szerokość (`X`), głębokość (`Y`), wysokość (`Z`), grubość ścianek, dna i promień zaokrąglenia narożników.
- **Wycięcie uchwytowe (styl koszykowy)** oraz opcjonalna **wzmocniona górna krawędź**.
- **Gładki dół bez rozlania**: automatyczna fazka 45° (`0,45 mm`) eliminująca „stopę słonia”.
- **Piętrowanie pudełek**: profilowane dno ze skosem 45° (bez podpór) do ustawiania otwartych pudełek jedno na drugim.
- **Standard Gridfinity (`42 × 42 mm`)**: dopasowanie do siatki warsztatowej `1–6` jednostek z profilowanymi stopkami bez podpór i opcjonalnymi otworami na magnesy `6 × 2 mm`.
- **Rozdzielenie na 5 płaskich części**: podział pudełka na dno i 4 ścianki łączone na **złącze T (`tslot`)** lub **jaskółczy ogon (`dovetail`)** z testem luzu — druk całkowicie na płasko bez podpór.
- **Regał na szufladki**: generowanie obok pudełka obudowy z półkami dla wybranej liczby kolumn i pięter.

### 2. Pokrywki i uchwyty
- **7 typów pokrywek**: `Brak` (domyślnie), `Na rancie`, `Nakładana`, `Wsuwana`, `Jaskółczy ogon`, `Gwintowana` (okrągłe) oraz `Na zawiasie (bez śrubek)` + opcjonalna zapadka blokująca i **zatrzask klikający (`snap-fit`)**.
- **Kod QR na pokrywce**: lokalny generator wypukłego kodu QR (w 3MF jako osobny kolor filamentu).
- **Test luzu przed drukiem**: jednym kliknięciem pobiera próbkę pasowania (STL) w 3 wariantach luzu (`-0,05 / obecnie / +0,05 mm`) dla wybranej pokrywki lub złączy 5 części.
- **Osobna sekcja Uchwyty (11 kształtów)**: łuk/mostek, pałąk prosty, gałka okrągła, **walec pionowy**, gałka 6-kąt, stożek, listwa 45°, wypustka, pierścień, uchwyt T oraz wgłębienie płasko — z możliwością przesuwania uchwytu bezpośrednio na pokrywce w widoku 3D.

### 3. Organizer z przegrodami
- Liczba **kolumn i rzędów**, grubość przegród oraz **regulacja wysokości przegródek (`10–100%`)**.
- **Interaktywny edytor 2D** do ręcznego przesuwania przegród (różne rozmiary komór).
- **Łatwe wyjmowanie drobiazgów**: łagodna rampa z przodu na dnie każdej komory.

### 4. Wzory na ścianach (22 wzory) i grawerowanie napisów
- **22 wzory z próbkami SVG**: plaster miodu, kwadraty, romby, koła, proste oczka, szczeliny, paski, trójkąty, gwiazdki, jodełka, krzyżyki, ośmiokąty, serca, radełkowanie, drobna plecionka, **warkocz (plecionka)**, **fale**, **lamelki**, **cegiełki**, **gradient kropek** oraz **bąbelki**.
- **Tryby**: `Na wylot`, `Wypukły`, `Wyżłobiony` + opcjonalna wkładka kolorystyczna 3MF.
- **Dodatkowe opcje**: wybór strefy (`Cała ściana | Górna część | Dolna część`), zaokrąglanie oczek, odwrócenie `Pozytyw ↔ Negatyw`, wypełnienie lub ręczna liczba elementów z przesuwaniem.
- **Grawerowanie napisów i ikon**: 10 stylów czcionek, szybkie symbole/emoji, wyrównanie i ręczne przesunięcie na dowolnej ściance lub pokrywce.

### 5. IKEA Skadis, Dodatki i Łączniki
- **Zaczepy IKEA Skadis**: montaż **zsuwany bez podpór** lub **zintegrowany**, interaktywna siatka 2D do klikalnego wyłączania wybranych zaczepów.
- **Dodatki**: kieszonki na **magnesy neodymowe** w 4 narożnikach pudełka/pokrywki oraz **kieszonka na tag NFC** pod dnem.
- **Łączniki do szuflad**: nakładki **4 rogów (`2×2`)** i **2 ścianek (`1×2`)** nakładane od góry (z niezależną regulacją grubości ścianek i zaokrąglenia narożników).

### 6. Kolory, podgląd 3D i eksport (STL / STL ZIP / 3MF)
- **Kolory**: korpus, dno, przegrody, pokrywka, wzór/uchwyt, pasek dekoracyjny na wysokości `Z`, dwukolorowa wkładka wewnętrzna oraz szybkie próbki filamentów PLA.
- **Widok 3D**: szary stół roboczy z siatką **co 1 cm (`10 mm`)** i liniami głównymi **co 5 cm (`50 mm`)**, płyta przezroczysta przy patrzeniu od spodu, tryby `Złożone / Rozłożone / Do druku`, przesuwanie elementów po stole, tryb `Obejrzyj obiekt` (izoluje wybraną część), wymiary 3D, prześwit oraz **„Sprawdź wydruk”** (analiza nawisów >45° i cienkich ścianek dla wybranej dyszy).
- **Eksport**: pojedynczy `STL`, `STL ZIP` (osobne pliki na kolor) oraz wielokolorowy `3MF`, w którym Pudełko, Pokrywka, Łączniki, Szufladki i ścianki są osobnymi obiektami w slicerze.
- **Wygoda**: wyszukiwarka funkcji (skrót `/`), tryb `Prosty | Zaawansowany`, motyw ciemny/jasny, presety wbudowane i własne (`localStorage`), zapis/wczytanie `JSON` oraz układ mobilny (`390 px`).
