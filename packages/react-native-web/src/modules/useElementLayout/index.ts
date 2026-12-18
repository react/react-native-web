/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect, useRef } from 'react';

import UIManager from '../../exports/UIManager';
import type { LayoutEvent, Nullable } from '../../types';

const DOM_LAYOUT_HANDLER_NAME = '__reactLayoutHandler';

type LayoutHandlerNode = HTMLElement & {
  __reactLayoutHandler?: Nullable<(e: LayoutEvent) => void>;
};

let resizeObserver: Nullable<ResizeObserver> = null;

function resizeObserverCallback(entries: Array<ResizeObserverEntry>) {
  for (const entry of entries) {
    const node = entry.target as LayoutHandlerNode;
    const onLayout = node[DOM_LAYOUT_HANDLER_NAME];

    if (typeof onLayout !== 'function') {
      continue;
    }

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
}

function unobserveNode(node: LayoutHandlerNode) {
  resizeObserver?.unobserve(node);
  node[DOM_LAYOUT_HANDLER_NAME] = undefined;
}

export default function useElementLayout(
  ref: { readonly current: Nullable<LayoutHandlerNode> },
  onLayout: ((e: LayoutEvent) => void) | undefined
) {
  const observedNodeRef = useRef<Nullable<LayoutHandlerNode>>(null);

  // Runs after each commit, since a new host node does not change any
  // dependency (for example when 'role' changes the tag name)
  useLayoutEffect(() => {
    const node = onLayout != null ? ref.current : null;
    const observedNode = observedNodeRef.current;

    if (node != null) {
      node[DOM_LAYOUT_HANDLER_NAME] = onLayout;
    }

    if (node !== observedNode) {
      if (observedNode != null) {
        unobserveNode(observedNode);
      }
      if (node != null && typeof window.ResizeObserver !== 'undefined') {
        resizeObserver ??= new window.ResizeObserver(resizeObserverCallback);
        resizeObserver.observe(node);
      }
      observedNodeRef.current = node;
    }
  });

  useLayoutEffect(() => {
    return () => {
      const observedNode = observedNodeRef.current;

      if (observedNode != null) {
        unobserveNode(observedNode);
        observedNodeRef.current = null;
      }
    };
  }, []);
}
