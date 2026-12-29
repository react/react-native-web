/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as RN from 'react-native';

import getBoundingClientRect from '../../modules/getBoundingClientRect';
import setValueForStyles from '../../modules/setValueForStyles';
import type { Nullable } from '../../types';

type Rect = {
  width: number;
  height: number;
  top: number;
  left: number;
  offsetTop: number;
  offsetLeft: number;
};

const hasOwnProperty: {
  call(obj: Readonly<Record<string, unknown>>, key: string): boolean;
} = Object.prototype.hasOwnProperty;

const getRect = (node: HTMLElement): Rect => {
  const height = node.offsetHeight;
  const width = node.offsetWidth;
  let offsetLeft = node.offsetLeft;
  let offsetTop = node.offsetTop;
  let scrollLeft = window.scrollX;
  let scrollTop = window.scrollY;
  let parent = node.offsetParent as HTMLElement | null;

  while (parent?.nodeType === 1 /* Node.ELEMENT_NODE */) {
    offsetLeft += parent.offsetLeft + parent.clientLeft;
    offsetTop += parent.offsetTop + parent.clientTop;
    scrollLeft += parent.scrollLeft;
    scrollTop += parent.scrollTop;
    parent = parent.offsetParent as HTMLElement | null;
  }

  const top = offsetTop - scrollTop;
  const left = offsetLeft - scrollLeft;

  return { width, height, top, left, offsetTop, offsetLeft };
};

const whenConnected = (
  node: HTMLElement,
  relativeToNativeNode: Nullable<HTMLElement>,
  callback: (relativeNode: HTMLElement) => void
): void => {
  const relativeNode: Nullable<HTMLElement> =
    relativeToNativeNode ||
    node?.parentElement ||
    // A node at the root of a shadow tree is measured relative to its host
    (node as { getRootNode(): { host?: HTMLElement } })?.getRootNode().host;

  if (node != null && relativeNode) {
    setTimeout(() => {
      if (node.isConnected && relativeNode.isConnected) {
        callback(relativeNode);
      }
    }, 0);
  }
};

const elementsToIgnore = new Set(['A', 'BODY', 'INPUT', 'SELECT', 'TEXTAREA']);

const UIManager = {
  blur(node: HTMLElement): void {
    try {
      node.blur();
    } catch {}
  },

  focus(node: HTMLElement): void {
    try {
      const name = node.nodeName;
      // A tabIndex of -1 allows element to be programmatically focused but
      // prevents keyboard focus. We don't want to set the tabindex value on
      // elements that should not prevent keyboard focus.
      if (
        node.getAttribute('tabIndex') == null &&
        node.isContentEditable !== true &&
        !elementsToIgnore.has(name)
      ) {
        node.setAttribute('tabIndex', '-1');
      }
      node.focus();
    } catch {}
  },

  measure(node: HTMLElement, callback: RN.MeasureOnSuccessCallback): void {
    whenConnected(node, null, (relativeNode) => {
      const rect = getRect(node);
      const relativeRect = getRect(relativeNode);

      // Like React Native, ignore scroll offsets: a node in a ScrollView is
      // measured relative to the scroll content
      const x = rect.offsetLeft - relativeRect.offsetLeft;
      const y = rect.offsetTop - relativeRect.offsetTop;

      callback(x, y, rect.width, rect.height, rect.left, rect.top);
    });
  },

  measureInWindow(
    node: HTMLElement,
    callback: RN.MeasureInWindowOnSuccessCallback
  ): void {
    if (node != null) {
      setTimeout(() => {
        const rect = getBoundingClientRect(node);

        if (rect != null) {
          callback(rect.left, rect.top, rect.width, rect.height);
        } else {
          console.warn('measureInWindow cannot measure node', node);
          // @ts-expect-error
          callback();
        }
      }, 0);
    }
  },

  measureLayout(
    node: HTMLElement,
    relativeToNativeNode: Nullable<HTMLElement>,
    onFail: (error: unknown) => void,
    onSuccess: RN.MeasureLayoutOnSuccessCallback
  ): void {
    whenConnected(node, relativeToNativeNode, (relativeNode) => {
      // The offsets are already relative to the offsetParent, so the ancestors
      // of both nodes only need to be read for another relative node
      if (node.offsetParent === relativeNode) {
        onSuccess(
          node.offsetLeft + relativeNode.clientLeft,
          node.offsetTop + relativeNode.clientTop,
          node.offsetWidth,
          node.offsetHeight
        );
        return;
      }

      const rect = getRect(node);
      const relativeRect = getRect(relativeNode);

      onSuccess(
        rect.offsetLeft - relativeRect.offsetLeft,
        rect.offsetTop - relativeRect.offsetTop,
        rect.width,
        rect.height
      );
    });
  },

  updateView(
    node: HTMLElement,
    props: Readonly<Record<string, unknown>>
  ): void {
    for (const prop in props) {
      if (!hasOwnProperty.call(props, prop)) {
        continue;
      }

      const value = props[prop];
      switch (prop) {
        case 'style': {
          setValueForStyles(
            node,
            value as Parameters<typeof setValueForStyles>[1]
          );
          break;
        }
        case 'class':
        case 'className': {
          node.setAttribute('class', value as string);
          break;
        }
        case 'text':
        case 'value':
          // native platforms use `text` prop to replace text input value
          (node as HTMLElement & { value: unknown }).value = value;
          break;
        default:
          node.setAttribute(prop, value as string);
      }
    }
  },

  configureNextLayoutAnimation(
    config: unknown,
    onAnimationDidEnd: () => void,
    onError: (error: unknown) => void
  ): void {
    onAnimationDidEnd();
  },

  // mocks
  setLayoutAnimationEnabledExperimental(enabled: boolean): void {}
};

export default UIManager;
