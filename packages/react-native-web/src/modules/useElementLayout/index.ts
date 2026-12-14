/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect } from 'react';

import UIManager from '../../exports/UIManager';
import type { LayoutEvent, Nullable } from '../../types';
import canUseDOM from '../canUseDom';

const DOM_LAYOUT_HANDLER_NAME = '__reactLayoutHandler';

type LayoutHandlerNode = HTMLElement & {
  __reactLayoutHandler?: Nullable<(e: LayoutEvent) => void>;
};

let resizeObserver: Nullable<ResizeObserver> = null;

function getResizeObserver(): Nullable<ResizeObserver> {
  if (canUseDOM && typeof window.ResizeObserver !== 'undefined') {
    if (resizeObserver == null) {
      resizeObserver = new window.ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const node = entry.target as LayoutHandlerNode;
          const onLayout = node[DOM_LAYOUT_HANDLER_NAME];

          if (typeof onLayout === 'function') {
            // We still need to measure the view because browsers don't yet provide
            // border-box dimensions in the entry
            UIManager.measure(node, (x, y, width, height) => {
              const event: LayoutEvent = {
                nativeEvent: { layout: { x, y, width, height } },
                timeStamp: Date.now()
              };
              Object.defineProperty(event.nativeEvent, 'target', {
                enumerable: true,
                get: () => entry.target
              });
              onLayout(event);
            });
          }
        });
      });
    }
  }

  return resizeObserver;
}

export default function useElementLayout(
  ref: { readonly current: Nullable<LayoutHandlerNode> },
  elementType: string,
  onLayout: ((e: LayoutEvent) => void) | undefined
) {
  const observer = getResizeObserver();
  const hasOnLayout = onLayout != null;

  useLayoutEffect(() => {
    const node = ref.current;

    if (
      node != null &&
      (onLayout != null || node[DOM_LAYOUT_HANDLER_NAME] != null)
    ) {
      node[DOM_LAYOUT_HANDLER_NAME] = onLayout;
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, elementType, onLayout]);

  // Observing is done in a separate effect, so that it runs again when
  // 'onLayout' is added or removed, but not each time the function changes.
  useLayoutEffect(() => {
    const node = ref.current;

    if (
      node != null &&
      observer != null &&
      typeof node[DOM_LAYOUT_HANDLER_NAME] === 'function'
    ) {
      observer.observe(node);

      return () => {
        observer.unobserve(node);
        node[DOM_LAYOUT_HANDLER_NAME] = undefined;
      };
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, elementType, hasOnLayout, observer]);
}

/**
 * View, Text and TextInput render this after their host element, only when
 * `onLayout` is set, so the ref is attached when the layout effects run.
 */
export function ElementLayout(props: {
  elementType: string;
  hostRef: { readonly current: Nullable<LayoutHandlerNode> };
  onLayout: (e: LayoutEvent) => void;
}): null {
  useElementLayout(props.hostRef, props.elementType, props.onLayout);
  return null;
}
