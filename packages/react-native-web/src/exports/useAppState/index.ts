/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import { useSyncExternalStore } from 'react';
import type * as RN from 'react-native';

import AppState from '../AppState';

function subscribe(callback: () => void): () => void {
  const subscription = AppState.addEventListener('change', callback);
  return () => subscription.remove();
}

function getSnapshot(): RN.AppStateStatus {
  return AppState.currentState;
}

function getServerSnapshot(): RN.AppStateStatus {
  return 'active';
}

function useAppState(): RN.AppStateStatus {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export default useAppState satisfies typeof RN.useAppState;
