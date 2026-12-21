/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The web adapter of React Native's responder system (ReactNativeResponder).
 *
 * It turns Pointer Events into React Native touch events: one touch per
 * active pointer, and the target of a touch is where it started. Scroll and
 * selection events are passed on too.
 *
 * On the web only, the responder is also terminated when the window or one
 * of its ancestors blurs, when one of its ancestors scrolls, when a context
 * menu opens, or when text is selected. A drag or a window blur cancels the
 * active pointers.
 */

import type { Nullable } from '../../types';
import canUseDOM from '../canUseDom';
import {
  type ResponderEvent,
  type TouchPoint,
  createNativeEvent,
  getTouchPoint
} from './createResponderEvent';
import * as ReactNativeResponder from './ReactNativeResponder';
import type { TopLevelType } from './ResponderTouchHistoryStore';
import {
  type ResponderNode,
  getSelectionPath,
  hasValidSelection,
  responderConfigs
} from './utils';

export type ResponderConfig = {
  // Dispatched to the responder only
  onResponderEnd?: Nullable<(e: ResponderEvent) => void>;
  onResponderGrant?: Nullable<(e: ResponderEvent) => void>;
  onResponderMove?: Nullable<(e: ResponderEvent) => void>;
  onResponderRelease?: Nullable<(e: ResponderEvent) => void>;
  onResponderReject?: Nullable<(e: ResponderEvent) => void>;
  onResponderStart?: Nullable<(e: ResponderEvent) => void>;
  onResponderTerminate?: Nullable<(e: ResponderEvent) => void>;
  onResponderTerminationRequest?: Nullable<(e: ResponderEvent) => boolean>;
  // On pointer down, should this element become the responder?
  onStartShouldSetResponder?: Nullable<(e: ResponderEvent) => boolean>;
  onStartShouldSetResponderCapture?: Nullable<(e: ResponderEvent) => boolean>;
  // On pointer move, should this element become the responder?
  onMoveShouldSetResponder?: Nullable<(e: ResponderEvent) => boolean>;
  onMoveShouldSetResponderCapture?: Nullable<(e: ResponderEvent) => boolean>;
  // On scroll, should this element become the responder? Does not bubble.
  onScrollShouldSetResponder?: Nullable<(e: ResponderEvent) => boolean>;
  onScrollShouldSetResponderCapture?: Nullable<(e: ResponderEvent) => boolean>;
  // On text selection change, should this element become the responder?
  onSelectionChangeShouldSetResponder?: Nullable<
    (e: ResponderEvent) => boolean
  >;
  onSelectionChangeShouldSetResponderCapture?: Nullable<
    (e: ResponderEvent) => boolean
  >;
};

declare global {
  interface Window {
    __reactResponderSystemActive?: boolean;
  }
}

type Pointer = TouchPoint & {
  // The event path of the pointer down. As in React Native, the target of a
  // touch is where it started.
  path: Array<EventTarget>;
};

// Active pointers, by pointerId
const pointers = new Map<number, Pointer>();

function process(
  topLevelType: TopLevelType,
  domEvent: Event,
  point: TouchPoint,
  path: Array<EventTarget>
): boolean {
  return ReactNativeResponder.processResponderEvent(
    topLevelType,
    path,
    createNativeEvent(domEvent, point, pointers.values())
  );
}

// For the events that do not change a pointer
function terminate(domEvent: Event, isRequest: boolean) {
  const point = getTouchPoint(domEvent, 0);
  ReactNativeResponder.terminateResponder(
    point.target,
    createNativeEvent(domEvent, point, pointers.values()),
    isRequest
  );
}

function guard<E extends Event>(listener: (domEvent: E) => void) {
  return (domEvent: E) => {
    try {
      listener(domEvent);
    } finally {
      ReactNativeResponder.rethrowCaughtError();
    }
  };
}

/* ------------ DOM EVENTS ------------ */

function onPointerDown(domEvent: PointerEvent) {
  const { altKey, button, ctrlKey, pointerId, pointerType } = domEvent;

  // Only the primary button starts a touch. With a mouse, alt and ctrl open
  // a menu or a download on some platforms.
  if (button !== 0 || (pointerType === 'mouse' && (altKey || ctrlKey))) {
    return;
  }

  // The up of this pointer was missed: end its first press
  endPointer(domEvent, pointerId, true);

  // Identifiers index the touch history: use the smallest free one
  const identifiers = new Set(
    Array.from(pointers.values(), (pointer) => pointer.identifier)
  );
  let identifier = 0;
  while (identifiers.has(identifier)) {
    identifier++;
  }

  // Inside a shadow root, the target of a document listener is the host
  const path = domEvent.composedPath();
  const [target = domEvent.target] = path;
  const pointer = { ...getTouchPoint(domEvent, identifier), path, target };
  pointers.set(pointerId, pointer);
  process('topTouchStart', domEvent, pointer, path);
}

function onPointerMove(domEvent: PointerEvent) {
  const { pointerId } = domEvent;
  const previous = pointers.get(pointerId);

  // Ignore the moves of a mouse with no button pressed
  if (previous == null) {
    return;
  }

  const { identifier, path, target } = previous;
  const pointer = { ...getTouchPoint(domEvent, identifier), path, target };
  pointers.set(pointerId, pointer);
  process('topTouchMove', domEvent, pointer, path);
}

function endPointer(domEvent: Event, pointerId: number, isCancel: boolean) {
  const pointer = pointers.get(pointerId);
  if (pointer == null) {
    return;
  }

  pointers.delete(pointerId);

  // A cancelled pointer keeps its last position
  const { identifier, path, target } = pointer;
  const point = isCancel
    ? { ...pointer, timestamp: domEvent.timeStamp }
    : { ...getTouchPoint(domEvent, identifier), target };
  process(isCancel ? 'topTouchCancel' : 'topTouchEnd', domEvent, point, path);
}

function cancelPointers(domEvent: Event) {
  for (const pointerId of pointers.keys()) {
    endPointer(domEvent, pointerId, true);
  }
}

function onPointerUp(domEvent: PointerEvent) {
  endPointer(domEvent, domEvent.pointerId, false);
}

function onPointerCancel(domEvent: PointerEvent) {
  endPointer(domEvent, domEvent.pointerId, true);
}

function onContextMenu(domEvent: MouseEvent) {
  terminate(domEvent, true);
}

function onBlur(domEvent: FocusEvent) {
  const { relatedTarget, target } = domEvent;
  const responderNode = ReactNativeResponder.getResponderNode();

  // A pointer can be released outside the window
  if (target === window) {
    cancelPointers(domEvent);
    terminate(domEvent, false);
  } else if (
    responderNode != null &&
    (target as Node).contains(responderNode) &&
    relatedTarget !== responderNode
  ) {
    terminate(domEvent, false);
  }
}

function onScroll(domEvent: Event) {
  const path = domEvent.composedPath();
  const [target = domEvent.target] = path;
  const isNegotiated = process(
    'topScroll',
    domEvent,
    { ...getTouchPoint(domEvent, 0), target },
    path
  );
  const responderNode = ReactNativeResponder.getResponderNode();

  if (
    responderNode != null &&
    !isNegotiated &&
    // A scroll with no pointer, or of an ancestor
    (pointers.size === 0 ||
      (target !== responderNode && (target as Node).contains(responderNode)))
  ) {
    terminate(domEvent, true);
  }
}

function onSelect(domEvent: Event) {
  if (ReactNativeResponder.getResponderNode() == null && pointers.size === 0) {
    return;
  }

  const isSelectionChange = domEvent.type === 'selectionchange';
  const path = isSelectionChange ? getSelectionPath() : domEvent.composedPath();
  const [target = null] = path;
  const isNegotiated = process(
    'topSelectionChange',
    domEvent,
    { ...getTouchPoint(domEvent, 0), target },
    path
  );

  if (
    ReactNativeResponder.getResponderNode() != null &&
    !isNegotiated &&
    hasValidSelection(domEvent)
  ) {
    terminate(domEvent, isSelectionChange);
  }
}

/* ------------ PUBLIC API ------------ */

export function attachListeners() {
  if (canUseDOM && window.__reactResponderSystemActive == null) {
    window.__reactResponderSystemActive = true;
    window.addEventListener('blur', guard(onBlur));
    document.addEventListener('pointerdown', guard(onPointerDown));
    document.addEventListener('pointermove', guard(onPointerMove));
    document.addEventListener('pointerup', guard(onPointerUp));
    document.addEventListener('pointercancel', guard(onPointerCancel));
    document.addEventListener('dragstart', guard(cancelPointers));
    document.addEventListener('contextmenu', guard(onContextMenu));
    document.addEventListener('select', guard(onSelect));
    document.addEventListener('selectionchange', guard(onSelect));
    // These events do not bubble
    document.addEventListener('blur', guard(onBlur), true);
    document.addEventListener('scroll', guard(onScroll), true);
  }
}

export function addNode(
  id: number,
  node: Nullable<ResponderNode>,
  config: ResponderConfig
) {
  if (node != null) {
    node.__reactResponderId = id;
  }
  responderConfigs.set(id, config);
}

export function removeNode(id: number) {
  if (ReactNativeResponder.getResponderNode()?.__reactResponderId === id) {
    terminate(new Event('terminate'), false);
  }
  responderConfigs.delete(id);
  ReactNativeResponder.rethrowCaughtError();
}

/**
 * Terminates the responder and forgets the active pointers
 */
export function terminateResponder() {
  const domEvent = new Event('terminate');
  terminate(domEvent, false);
  cancelPointers(domEvent);
  ReactNativeResponder.rethrowCaughtError();
}

export const getResponderNode = ReactNativeResponder.getResponderNode;
