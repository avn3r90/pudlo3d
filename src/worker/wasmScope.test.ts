import { describe, expect, it, vi } from 'vitest';
import { withWasmScope } from './wasmScope';

describe('withWasmScope', () => {
  it('deletes all tracked disposables except kept ones', () => {
    const tmp1 = { delete: vi.fn() };
    const tmp2 = { delete: vi.fn() };
    const kept = { delete: vi.fn() };

    const result = withWasmScope((scope) => {
      scope.track(tmp1);
      scope.trackAll([tmp2, kept]);
      return scope.keep(kept);
    });

    expect(result).toBe(kept);
    expect(tmp1.delete).toHaveBeenCalledTimes(1);
    expect(tmp2.delete).toHaveBeenCalledTimes(1);
    expect(kept.delete).not.toHaveBeenCalled();
  });

  it('deletes tracked disposables even when an error is thrown', () => {
    const tmp = { delete: vi.fn() };

    expect(() =>
      withWasmScope((scope) => {
        scope.track(tmp);
        throw new Error('CSG failure');
      })
    ).toThrow('CSG failure');

    expect(tmp.delete).toHaveBeenCalledTimes(1);
  });
});
