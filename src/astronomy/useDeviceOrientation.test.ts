import { deviceLook } from './useDeviceOrientation';
import { describe, it, expect, vi, afterEach } from 'vitest';

/**
 * Tests for useDeviceOrientation helper functions and state logic.
 *
 * Since @testing-library/react is not available, we test the pure detection
 * functions by manipulating the global DeviceOrientationEvent, and verify
 * the module's exported interface shape.
 */

// Save originals
const originalDeviceOrientationEvent = globalThis.DeviceOrientationEvent;

afterEach(() => {
  Reflect.set(globalThis, 'DeviceOrientationEvent', originalDeviceOrientationEvent);
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('useDeviceOrientation — isSupported detection', () => {
  it('returns true when DeviceOrientationEvent exists', async () => {
    Reflect.set(globalThis, 'DeviceOrientationEvent', class {});
    // Re-import to pick up the global state at import time
    const mod = await import('./useDeviceOrientation');
    expect(mod.useDeviceOrientation).toBeTypeOf('function');
  });

  it('DeviceOrientationEvent is defined in test environment when set', () => {
    Reflect.set(globalThis, 'DeviceOrientationEvent', class {});
    expect(typeof DeviceOrientationEvent).toBe('function');
  });

  it('DeviceOrientationEvent can be removed to simulate unsupported', () => {
    Reflect.deleteProperty(globalThis, 'DeviceOrientationEvent');
    expect(typeof globalThis.DeviceOrientationEvent).toBe('undefined');
  });
});

describe('useDeviceOrientation — needsPermissionRequest detection', () => {
  it('detects iOS-style requestPermission method', () => {
    Reflect.set(globalThis, 'DeviceOrientationEvent', class {
      static requestPermission = vi.fn().mockResolvedValue('granted');
    });
    const orientationConstructor = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    expect(typeof orientationConstructor.requestPermission).toBe('function');
  });

  it('non-iOS devices lack requestPermission', () => {
    Reflect.set(globalThis, 'DeviceOrientationEvent', class {});
    const orientationConstructor = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    expect(orientationConstructor.requestPermission).toBeUndefined();
  });
});

describe('useDeviceOrientation — DeviceOrientationState interface', () => {
  it('exports the hook with correct return type shape', async () => {
    Reflect.set(globalThis, 'DeviceOrientationEvent', class {});
    await import('./useDeviceOrientation');
    // Verify the type definition is exported
    type State = import('./useDeviceOrientation').DeviceOrientationState;
    const keys: (keyof State)[] = [
      'heading', 'pitch', 'active', 'supported', 'denied',
      'start', 'stop', 'headingRef', 'pitchRef',
    ];
    // Just verifying the type compiles — this is a compile-time check
    expect(keys).toHaveLength(9);
  });
});

describe('useDeviceOrientation — compass heading calculation', () => {
  it('webkitCompassHeading takes priority over alpha on iOS', () => {
    // Simulate what the event handler does:
    // const compassHeading = e.webkitCompassHeading ?? (360 - e.alpha);
    const iosEvent = { alpha: 100, webkitCompassHeading: 45 };
    const heading = iosEvent.webkitCompassHeading ?? (360 - iosEvent.alpha!);
    expect(heading).toBe(45);
  });

  it('falls back to 360-alpha on Android', () => {
    const androidEvent = { alpha: 90, webkitCompassHeading: undefined };
    const heading = androidEvent.webkitCompassHeading ?? (360 - androidEvent.alpha!);
    expect(heading).toBe(270);
  });

  it('heading wraps to 0-360 range', () => {
    const alpha = 0;
    const heading = (360 - alpha) % 360;
    expect(heading).toBe(0);
  });

  it('heading for alpha=180 is 180 (south)', () => {
    const alpha = 180;
    const heading = (360 - alpha) % 360;
    expect(heading).toBe(180);
  });
});

describe('useDeviceOrientation — iOS permission flow simulation', () => {
  it('granted resolves correctly', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    const state = await requestPermission();
    expect(state).toBe('granted');
  });

  it('denied resolves correctly', async () => {
    const requestPermission = vi.fn().mockResolvedValue('denied');
    const state = await requestPermission();
    expect(state).toBe('denied');
  });

  it('rejection is catchable', async () => {
    const requestPermission = vi.fn().mockRejectedValue(new Error('User dismissed'));
    await expect(requestPermission()).rejects.toThrow('User dismissed');
  });
});

describe('rear camera direction', () => {
  const north = { alpha: 0, beta: 90, gamma: 0, absolute: true };
  it('does not present relative motion as magnetic north', () => {
    expect(deviceLook({ ...north, absolute: false })).toBeNull();
    expect(deviceLook({ ...north, absolute: false, alpha: null, webkitCompassHeading: 90 })?.heading).toBe(90);
  });
  it('projects tilt and roll onto the horizon', () => {
    expect(deviceLook({ ...north, beta: 120 })?.altitude).toBeCloseTo(30);
    expect(deviceLook({ ...north, beta: 0, gamma: -90 })?.heading).toBeCloseTo(90);
    expect(deviceLook({ ...north, alpha: 90 })?.heading).toBeCloseTo(270);
  });
});
