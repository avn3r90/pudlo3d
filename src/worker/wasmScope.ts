export interface WasmDisposable {
  delete(): void;
}

/**
 * Zarządza cyklem życia tymczasowych obiektów WASM (Manifold / CrossSection),
 * gwarantując ich zwolnienie w bloku `finally` nawet w przypadku wyjątku.
 */
export class WasmScope {
  private readonly tracked = new Set<WasmDisposable>();

  /** Rejestruje obiekt do automatycznego usunięcia przy zamknięciu zakresu. */
  track<T extends WasmDisposable>(obj: T): T {
    this.tracked.add(obj);
    return obj;
  }

  /** Rejestruje tablicę obiektów do automatycznego usunięcia. */
  trackAll<T extends WasmDisposable>(objs: T[]): T[] {
    for (const obj of objs) {
      this.tracked.add(obj);
    }
    return objs;
  }

  /** Wyłącza obiekt z automatycznego usunięcia (np. gdy jest zwracany z funkcji). */
  keep<T extends WasmDisposable | null | undefined>(obj: T): T {
    if (obj) {
      this.tracked.delete(obj);
    }
    return obj;
  }

  /** Zwalnia wszystkie zarejestrowane obiekty, które nie zostały zachowane przez `keep`. */
  dispose(): void {
    for (const obj of this.tracked) {
      try {
        obj.delete();
      } catch {
        // Ignoruj obiekty już wcześniej zwolnione
      }
    }
    this.tracked.clear();
  }
}

/**
 * Wykonuje `fn` w izolowanym zakresie WASM, automatycznie zwalniając
 * wszystkie pośrednie obiekty po zakończeniu lub przy błędzie.
 */
export function withWasmScope<T>(fn: (scope: WasmScope) => T): T {
  const scope = new WasmScope();
  try {
    return fn(scope);
  } finally {
    scope.dispose();
  }
}
