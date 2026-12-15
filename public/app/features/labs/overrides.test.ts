import { FEATURE_TOGGLE_OVERRIDES_KEY, readOverrides, setOverride, writeOverrides } from './overrides';

describe('feature toggle overrides', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('reads the format used by @grafana/runtime', () => {
    window.localStorage.setItem(FEATURE_TOGGLE_OVERRIDES_KEY, 'panelEditor=1,newNav=true,oldThing=false');
    expect(readOverrides()).toEqual({ panelEditor: true, newNav: true, oldThing: false });
  });

  it('returns no overrides when nothing is stored', () => {
    expect(readOverrides()).toEqual({});
  });

  it('writes overrides and removes the key when empty', () => {
    writeOverrides({ a: true, b: false });
    expect(window.localStorage.getItem(FEATURE_TOGGLE_OVERRIDES_KEY)).toBe('a=true,b=false');

    writeOverrides({});
    expect(window.localStorage.getItem(FEATURE_TOGGLE_OVERRIDES_KEY)).toBeNull();
  });

  it('drops an override when it matches the server value', () => {
    expect(setOverride({}, 'a', true, false)).toEqual({ a: true });
    expect(setOverride({ a: true }, 'a', false, false)).toEqual({});
    expect(setOverride({ b: true }, 'a', false, true)).toEqual({ b: true, a: false });
  });
});
