/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import EventEmitter from '../../modules/EventEmitter';

const prefersDarkQuery: MediaQueryList | null =
  canUseDOM && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

let colorSchemeOverride: RN.ColorSchemeName | null = null;
const emitter = new EventEmitter<{ change: [] }>();

function getColorScheme(): RN.ColorSchemeName {
  return colorSchemeOverride ?? (prefersDarkQuery?.matches ? 'dark' : 'light');
}

// Notify listeners when the system theme changes, unless an override is set
prefersDarkQuery?.addEventListener('change', () => {
  if (colorSchemeOverride == null) {
    emitter.emit('change');
  }
});

const Appearance = {
  getColorScheme,

  setColorScheme(colorScheme) {
    if (canUseDOM) {
      const prevColorScheme = getColorScheme();

      colorSchemeOverride =
        colorScheme === 'light' || colorScheme === 'dark' ? colorScheme : null;

      // Make form controls, scrollbars and light-dark() follow the override
      if (document.documentElement != null) {
        document.documentElement.style.colorScheme = colorSchemeOverride ?? '';
      }

      if (getColorScheme() !== prevColorScheme) {
        emitter.emit('change');
      }
    }
  },

  addChangeListener(listener) {
    const { remove } = emitter.addListener(
      'change',
      () => listener({ colorScheme: getColorScheme() }),
      null
    );

    return { remove };
  }
} satisfies typeof RN.Appearance;

export default Appearance;
