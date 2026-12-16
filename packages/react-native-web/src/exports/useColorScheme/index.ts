/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import { useSyncExternalStore } from 'react';
import type * as RN from 'react-native';

import Appearance from '../Appearance';

function subscribe(callback: () => void): () => void {
  return Appearance.addChangeListener(callback).remove;
}

function getServerSnapshot(): RN.ColorSchemeName {
  return 'light';
}

function useColorScheme(): RN.ColorSchemeName {
  return useSyncExternalStore(
    subscribe,
    Appearance.getColorScheme,
    getServerSnapshot
  );
}

export default useColorScheme satisfies typeof RN.useColorScheme;
