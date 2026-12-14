import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { SectionId } from './types';

interface SearchEntry {
  id: string;
  label: string;
  keywords: string;
  section: SectionId;
  sectionLabel: string;
  requiresAdvanced?: boolean;
}

const SEARCH_ENTRIES: SearchEntry[] = [
  { id: 'shape', label: 'Kształt (prostokątne / okrągłe)', keywords: 'ksztalt prostokat okragle walec', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'dim-mode', label: 'Wymiar zewnętrzny / wewnętrzny', keywords: 'wymiar zewnetrzny wewnetrzny', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'size', label: 'Szerokość, głębokość, wysokość', keywords: 'szerokosc glebokosc wysokosc srednica', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'walls', label: 'Grubość ścianek, dna i zaokrąglenie', keywords: 'scianki dno zaokraglenie narozniki', section: 'dimensions', sectionLabel: 'Wymiary', requiresAdvanced: true },
  { id: 'scoop', label: 'Wycięcie uchwytowe (koszyk) i górna krawędź', keywords: 'wyciecie koszyk krawedz pogrubiona', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'split5', label: 'Rozdziel na 5 części (T-slot / jaskółczy ogon)', keywords: '5 czesci podziel plasko t-slot jaskolczy', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'bottom-chamfer', label: 'Gładki dół bez rozlania (fazka stołu)', keywords: 'gladki dol fazka stopa slonia', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'stacking-lip', label: 'Pudełko na pudełku (piętrowanie)', keywords: 'pietrowanie sztaplowanie jedno na drugim', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'finger-scoop', label: 'Łatwe wyjmowanie drobiazgów (rampa w dnie)', keywords: 'wyjmowanie rampa srubki przegródki dno', section: 'dividers', sectionLabel: 'Przegrody' },
  { id: 'lid-type', label: 'Typ pokrywki (rant, nakładana, wsuwana, gwint, zawias)', keywords: 'pokrywka rant nakladana wsuwana jaskolczy gwint zawias', section: 'lid', sectionLabel: 'Pokrywka' },
  { id: 'lid-clearance', label: 'Grubość pokrywki i luz pasowania', keywords: 'grubosc luz pasowanie prog kolnierz', section: 'lid', sectionLabel: 'Pokrywka', requiresAdvanced: true },
  { id: 'lid-detent', label: 'Zapadka zatrzaskowa / przedni zatrzask', keywords: 'zapadka zatrzask blokada', section: 'lid', sectionLabel: 'Pokrywka' },
  { id: 'magnets', label: 'Magnesy w narożnikach pokrywki', keywords: 'magnesy neodymowe gniazda narozniki dodatki', section: 'addons', sectionLabel: 'Dodatki' },
  { id: 'snap-fit', label: 'Zatrzask klikający (Snap-fit)', keywords: 'zatrzask klikajacy snap fit', section: 'lid', sectionLabel: 'Pokrywka' },
  { id: 'drawer-frame', label: 'Regał / obudowa na szufladki', keywords: 'regal obudowa szufladki szuflada polki', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'gridfinity', label: 'Stopka Gridfinity (siatka 42×42 mm)', keywords: 'gridfinity 42mm kratka stopka warsztat', section: 'dimensions', sectionLabel: 'Wymiary' },
  { id: 'nfc-pocket', label: 'Kieszonka na tag NFC pod dnem', keywords: 'nfc tag naklejka kieszonka dno dodatki', section: 'addons', sectionLabel: 'Dodatki' },
  { id: 'corner-clips', label: 'Łączniki pudełek (4 rogi 2×2 / 2 ścianki 1×2)', keywords: 'lacznik laczniki spinka nakladka 4 rogi 2 scianki szuflada', section: 'clips', sectionLabel: 'Łączniki' },
  { id: 'qr-code', label: 'Kod QR na pokrywce (3MF)', keywords: 'qr kod etykieta link pokrywka', section: 'lid', sectionLabel: 'Pokrywka' },
  { id: 'lid-handle', label: 'Kreator uchwytu na pokrywce (11 kształtów)', keywords: 'uchwyt uchwyty walec galka palak luk stozek wglebienie', section: 'handles', sectionLabel: 'Uchwyty' },
  { id: 'dividers', label: 'Organizer z przegrodami (kolumny, rzędy, wysokość, edytor 2D)', keywords: 'przegrody organizer kolumny rzedy komory wysokosc przegrod', section: 'dividers', sectionLabel: 'Przegrody' },
  { id: 'pattern-type', label: 'Wzory na ścianach (plaster miodu, warkocz, fale, lamelki...)', keywords: 'wzory plaster miodu plecionka warkocz fale lamelki cegielki babelki gradient serca gwiazdki trojkaty paski radelkowanie', section: 'patterns', sectionLabel: 'Wzory' },
  { id: 'pattern-zone', label: 'Strefa wzoru, zaokrąglenie oczek i pozytyw/negatyw', keywords: 'strefa gora dol zaokraglij odwroc pozytyw negatyw', section: 'patterns', sectionLabel: 'Wzory' },
  { id: 'pattern-mode', label: 'Tryb wzoru (na wylot, wypukły, wyżłobiony, wkładka 3MF)', keywords: 'wylot wypukly wyzlobiony wkladka grawer', section: 'patterns', sectionLabel: 'Wzory' },
  { id: 'pattern-count', label: 'Ręczna ilość elementów wzoru i przesuwanie', keywords: 'ilosc reczna przesun wyśrodkuj', section: 'patterns', sectionLabel: 'Wzory' },
  { id: 'pattern-margins', label: 'Marginesy wzoru (lewy/prawy, góra/dół)', keywords: 'margines marginesy polacz obrotu zeberka', section: 'patterns', sectionLabel: 'Wzory', requiresAdvanced: true },
  { id: 'text-engrave', label: 'Grawerowanie napisów, 10 czcionek i ikony/emoji', keywords: 'napis napisy tekst czcionka emoji ikony grawer', section: 'text', sectionLabel: 'Napisy' },
  { id: 'text-align', label: 'Wyrównanie napisu (lewo/prawo/góra/dół/środek)', keywords: 'wyrownanie napisu przesuniecie', section: 'text', sectionLabel: 'Napisy' },
  { id: 'skadis-tilt', label: 'Skadis gotowce (szufladka uchylna, wysuwana, wieża obrotowa, pojemniki)', keywords: 'skadis ikea tilt drawer wieza obrotowa pivot szufladka uchylna wysuwana modulowy kompaktowy mini gotowiec', section: 'skadis_presets', sectionLabel: 'Skadis' },
  { id: 'skadis', label: 'Haczyki IKEA Skadis (wsuwane / zintegrowane)', keywords: 'skadis ikea zaczepy haczyki tablica raster', section: 'skadis', sectionLabel: 'Haczyki Skadis' },
  { id: 'colors', label: 'Kolory części (korpus, dno, pokrywka, przegrody, wzór)', keywords: 'kolor kolory 3mf filament', section: 'colors', sectionLabel: 'Kolory' },
  { id: 'dual-shell', label: 'Inny kolor wewnątrz (dwukolorowa wkładka)', keywords: 'wewnatrz wkladka dwukolorowa oslonka', section: 'colors', sectionLabel: 'Kolory' },
  { id: 'stripe', label: 'Pasek koloru na wysokości Z', keywords: 'pasek wysokosc z', section: 'colors', sectionLabel: 'Kolory', requiresAdvanced: true },
];

interface FeatureSearchProps {
  onSelectFeature: (section: SectionId, requiresAdvanced?: boolean) => void;
}

export const FeatureSearch: React.FC<FeatureSearchProps> = ({ onSelectFeature }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return SEARCH_ENTRIES.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        e.keywords.includes(q) ||
        e.sectionLabel.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [query]);

  return (
    <div className="feature-search-bar">
      <div className="feature-search-input-wrap">
        <Search size={13} className="feature-search-icon" />
        <input
          ref={inputRef}
          type="search"
          className="feature-search-input"
          placeholder="Szukaj funkcji… (skrót /)"
          aria-label="Szukaj funkcji"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setQuery('');
              inputRef.current?.blur();
            }
          }}
        />
        {!query ? (
          <kbd className="feature-search-kbd" aria-hidden="true">/</kbd>
        ) : (
          <button
            type="button"
            className="feature-search-clear"
            aria-label="Wyczyść wyszukiwanie"
            onClick={() => setQuery('')}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {query.trim().length > 0 && (
        <div className="feature-search-results" role="listbox" aria-label="Wyniki wyszukiwania">
          {results.length > 0 ? (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={false}
                className="feature-search-item"
                onClick={() => {
                  onSelectFeature(item.section, item.requiresAdvanced);
                  setQuery('');
                }}
              >
                <span className="feature-search-item-label">{item.label}</span>
                <span className="feature-search-item-meta">{item.sectionLabel}</span>
              </button>
            ))
          ) : (
            <div className="feature-search-empty">
              Brak wyników. Spróbuj: gwint, magnes, napis
            </div>
          )}
        </div>
      )}
    </div>
  );
};
