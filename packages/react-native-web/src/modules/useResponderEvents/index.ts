/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Hook for integrating the Responder System into React
 *
 *   function SomeComponent({ onStartShouldSetResponder }) {
 *     const ref = useRef(null);
 *     useResponderEvents(ref, { onStartShouldSetResponder });
 *     return <div ref={ref} />
 *   }
 */

import { useDebugValue, useEffect, useRef } from 'react';

import type { Nullable } from '../../types';
import type { ResponderConfig } from './ResponderSystem';
import * as ResponderSystem from './ResponderSystem';
import type { ResponderNode } from './utils';

const emptyObject: ResponderConfig = {};
let idCounter = 0;

function useStable<T>(getInitialValue: () => T): T {
  const ref = useRef<T>(null);
  ref.current ??= getInitialValue();
  return ref.current;
}

export function requiresResponderSystem(config: ResponderConfig): boolean {
  return (
    config.onMoveShouldSetResponder != null ||
    config.onMoveShouldSetResponderCapture != null ||
    config.onScrollShouldSetResponder != null ||
    config.onScrollShouldSetResponderCapture != null ||
    config.onSelectionChangeShouldSetResponder != null ||
    config.onSelectionChangeShouldSetResponderCapture != null ||
    config.onStartShouldSetResponder != null ||
    config.onStartShouldSetResponderCapture != null
  );
}

export default function useResponderEvents(
  hostRef: { readonly current: Nullable<ResponderNode> },
  config: ResponderConfig = emptyObject
) {
  const id = useStable(() => idCounter++);
  const isAttachedRef = useRef(false);

  // This is a separate effects so it doesn't run when the config changes.
  // On initial mount, attach global listeners if needed.
  // On unmount, remove node potentially attached to the Responder System.
  useEffect(() => {
    ResponderSystem.attachListeners();
    return () => {
      ResponderSystem.removeNode(id);
    };
  }, [id]);

  const responderConfig = requiresResponderSystem(config) ? config : null;

  // Register and unregister with the Responder System as necessary
  useEffect(() => {
    const node = hostRef.current;

    if (responderConfig != null) {
      ResponderSystem.addNode(id, node, responderConfig);
      isAttachedRef.current = true;
    } else if (isAttachedRef.current) {
      ResponderSystem.removeNode(id);
      isAttachedRef.current = false;
    }
  }, [responderConfig, hostRef, id]);

  useDebugValue({
    isResponder: hostRef.current === ResponderSystem.getResponderNode()
  });
  useDebugValue(config);
}

/**
 * View, Text and TextInput render this after their host element, only when
 * they have responder props.
 */
export function ResponderEvents(props: {
  config: ResponderConfig;
  hostRef: { readonly current: Nullable<ResponderNode> };
}): null {
  useResponderEvents(props.hostRef, props.config);
  return null;
}
