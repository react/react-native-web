/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect, useRef } from 'react';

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

function unobserveNode(
  observer: Nullable<ResizeObserver>,
  node: LayoutHandlerNode
) {
  observer?.unobserve(node);
  node[DOM_LAYOUT_HANDLER_NAME] = undefined;
}

export default function useElementLayout(
  ref: { readonly current: Nullable<LayoutHandlerNode> },
  onLayout: ((e: LayoutEvent) => void) | undefined
) {
  const observer = getResizeObserver();
  const observedNodeRef = useRef<Nullable<LayoutHandlerNode>>(null);

  // Runs after each commit, since a new host node does not change any
  // dependency (for example when 'role' changes the tag name)
  useLayoutEffect(() => {
    const node = onLayout != null ? ref.current : null;
    const observedNode = observedNodeRef.current;

    if (node !== observedNode) {
      if (observedNode != null) {
        unobserveNode(observer, observedNode);
      }
      if (node != null) {
        observer?.observe(node);
      }
      observedNodeRef.current = node;
    }

    if (node != null) {
      node[DOM_LAYOUT_HANDLER_NAME] = onLayout;
    }
  });

  useLayoutEffect(() => {
    return () => {
      const observedNode = observedNodeRef.current;

      if (observedNode != null) {
        unobserveNode(observer, observedNode);
        observedNodeRef.current = null;
      }
    };
  }, [observer]);
}

/**
 * View, Text and TextInput render this after their host element, only when
 * `onLayout` is set, so the ref is attached when the layout effects run.
 */
export function ElementLayout(props: {
  hostRef: { readonly current: Nullable<LayoutHandlerNode> };
  onLayout: (e: LayoutEvent) => void;
}): null {
  useElementLayout(props.hostRef, props.onLayout);
  return null;
}
