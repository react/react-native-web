/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The React Native responder system, on top of Pointer Events.
 *
 * One view at most is the responder: it gets the events of every active
 * pointer. A pointer down, a pointer move, a scroll, or a selection change
 * during a gesture asks the registered views of the event path if they want
 * to become the responder: capture callbacks from the root, then bubble
 * callbacks from the target. When there is a responder, only the views above
 * it and the target are asked, from their lowest common ancestor.
 *
 * The responder is released when no pointer is active. It is terminated when
 * a pointer is cancelled. On the web only, it is also terminated when the
 * window or one of its ancestors blurs, when one of its ancestors scrolls,
 * when a context menu opens, or when text is selected.
 *
 * As in React Native, an error in a responder callback does not stop the
 * dispatch: the first one is thrown after it.
 */

import type { Nullable } from '../../types';
import canUseDOM from '../canUseDom';
import {
  type ResponderEvent,
  type TouchHistory,
  type TouchPoint,
  createResponderEventFactory,
  getTouchPoint
} from './createResponderEvent';
import {
  type ResponderNode,
  getResponderPath,
  getSelectionPath,
  hasValidSelection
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

type ShouldSetName =
  | 'onStartShouldSetResponderCapture'
  | 'onStartShouldSetResponder'
  | 'onMoveShouldSetResponderCapture'
  | 'onMoveShouldSetResponder'
  | 'onScrollShouldSetResponderCapture'
  | 'onScrollShouldSetResponder'
  | 'onSelectionChangeShouldSetResponderCapture'
  | 'onSelectionChangeShouldSetResponder';

type ResponderName =
  | 'onResponderEnd'
  | 'onResponderGrant'
  | 'onResponderMove'
  | 'onResponderRelease'
  | 'onResponderReject'
  | 'onResponderStart'
  | 'onResponderTerminate'
  | 'onResponderTerminationRequest';

type Negotiation = readonly [captured: ShouldSetName, bubbled: ShouldSetName];

type CreateEvent = ReturnType<typeof createResponderEventFactory>;

type Responder = {
  node: ResponderNode;
  // The node and its registered ancestors
  path: Array<ResponderNode>;
};

type Pointer = TouchPoint & {
  // The event path of the pointer down. As in React Native, the target of a
  // touch is where it started.
  path: Array<EventTarget>;
};

declare global {
  interface Window {
    __reactResponderSystemActive?: boolean;
  }
}

const startNegotiation: Negotiation = [
  'onStartShouldSetResponderCapture',
  'onStartShouldSetResponder'
];
const moveNegotiation: Negotiation = [
  'onMoveShouldSetResponderCapture',
  'onMoveShouldSetResponder'
];
const scrollNegotiation: Negotiation = [
  'onScrollShouldSetResponderCapture',
  'onScrollShouldSetResponder'
];
const selectionNegotiation: Negotiation = [
  'onSelectionChangeShouldSetResponderCapture',
  'onSelectionChangeShouldSetResponder'
];

const configs = new Map<number, ResponderConfig>();
// Active pointers, by pointerId
const pointers = new Map<number, Pointer>();
const touchHistory: { -readonly [K in keyof TouchHistory]: TouchHistory[K] } = {
  indexOfSingleActiveTouch: -1,
  mostRecentTimeStamp: 0,
  numberActiveTouches: 0,
  touchBank: []
};

let responder: Responder | null = null;
let caughtError: { error: unknown } | null = null;

function getConfig(node: ResponderNode): ResponderConfig | undefined {
  const id = node.__reactResponderId;
  return id != null ? configs.get(id) : undefined;
}

function createEventFactory(domEvent: Event, changed: TouchPoint) {
  return createResponderEventFactory(
    domEvent,
    changed,
    pointers.values(),
    touchHistory
  );
}

// For the events that do not change a pointer
function createEventFromDom(domEvent: Event) {
  return createEventFactory(domEvent, getTouchPoint(domEvent, 0));
}

function dispatch(
  target: Responder,
  name: ResponderName,
  createEvent: CreateEvent
): unknown {
  const callback = getConfig(target.node)?.[name];
  if (callback == null) {
    return;
  }
  const event = createEvent(target.node, { registrationName: name });
  try {
    return callback(event);
  } catch (error) {
    caughtError ??= { error };
  } finally {
    event.currentTarget = null;
  }
}

function rethrowCaughtError() {
  if (caughtError != null) {
    const { error } = caughtError;
    caughtError = null;
    throw error;
  }
}

function guard<E extends Event>(listener: (domEvent: E) => void) {
  return (domEvent: E) => {
    try {
      listener(domEvent);
    } catch (error) {
      caughtError ??= { error };
    }
    rethrowCaughtError();
  };
}

// Must be called after the pointers are updated
function recordTouch(point: TouchPoint, phase: 'start' | 'move' | 'end') {
  const { identifier, pageX, pageY, timestamp } = point;
  const touchActive = phase !== 'end';
  const record = touchHistory.touchBank[identifier];

  if (phase === 'start' || record == null) {
    touchHistory.touchBank[identifier] = {
      currentPageX: pageX,
      currentPageY: pageY,
      currentTimeStamp: timestamp,
      previousPageX: pageX,
      previousPageY: pageY,
      previousTimeStamp: timestamp,
      startPageX: pageX,
      startPageY: pageY,
      startTimeStamp: timestamp,
      touchActive
    };
  } else {
    record.previousPageX = record.currentPageX;
    record.previousPageY = record.currentPageY;
    record.previousTimeStamp = record.currentTimeStamp;
    record.currentPageX = pageX;
    record.currentPageY = pageY;
    record.currentTimeStamp = timestamp;
    record.touchActive = touchActive;
  }

  const [first] = pointers.values();
  touchHistory.mostRecentTimeStamp = timestamp;
  touchHistory.numberActiveTouches = pointers.size;
  touchHistory.indexOfSingleActiveTouch =
    pointers.size === 1 && first != null ? first.identifier : -1;
}

function clearPointers() {
  const points = [...pointers.values()];
  pointers.clear();
  points.forEach((point) => recordTouch(point, 'end'));
}

/**
 * Asks the views of the event path if they want to become the responder, and
 * transfers the responder to the first that does. Returns true if one did.
 */
function negotiate(
  [captured, bubbled]: Negotiation,
  eventPath: ReadonlyArray<EventTarget>,
  createEvent: CreateEvent
): boolean {
  let path = getResponderPath(eventPath);

  if (responder != null) {
    const { node, path: responderPath } = responder;
    const index = path.findIndex((ancestor) =>
      responderPath.includes(ancestor)
    );
    // A view with no common ancestor cannot take the responder
    if (index === -1) {
      return false;
    }
    // The responder is not asked if it wants to become the responder
    path = path.slice(path[index] === node ? index + 1 : index);
  }

  // As in React Native, `stopPropagation()` does not stop the negotiation
  const wants = (node: ResponderNode, name: ShouldSetName) => {
    const callback = getConfig(node)?.[name];
    if (callback == null) {
      return false;
    }
    const event = createEvent(node, {
      phasedRegistrationNames: { bubbled, captured }
    });
    const result = callback(event) === true;
    event.currentTarget = null;
    return result;
  };

  const next =
    [...path].reverse().find((node) => wants(node, captured)) ??
    path.find((node) => wants(node, bubbled));

  if (next == null) {
    return false;
  }

  const nextResponder = { node: next, path: path.slice(path.indexOf(next)) };

  // As in React Native, the view is granted before the responder is asked to
  // terminate, and is rejected after if it refuses
  dispatch(nextResponder, 'onResponderGrant', createEvent);

  if (responder != null) {
    if (
      dispatch(responder, 'onResponderTerminationRequest', createEvent) ===
      false
    ) {
      dispatch(nextResponder, 'onResponderReject', createEvent);
      return true;
    }
    dispatch(responder, 'onResponderTerminate', createEvent);
  }

  responder = nextResponder;
  return true;
}

function terminate(createEvent: CreateEvent, isRequest: boolean) {
  if (
    responder != null &&
    (!isRequest ||
      dispatch(responder, 'onResponderTerminationRequest', createEvent) !==
        false)
  ) {
    dispatch(responder, 'onResponderTerminate', createEvent);
    responder = null;
  }
}

/* ------------ DOM EVENTS ------------ */

function onPointerDown(domEvent: PointerEvent) {
  const { altKey, button, ctrlKey, pointerId, pointerType } = domEvent;

  // Only the primary button starts a touch. With a mouse, alt and ctrl open
  // a menu or a download on some platforms.
  if (button !== 0 || (pointerType === 'mouse' && (altKey || ctrlKey))) {
    return;
  }

  pointers.delete(pointerId);

  // Identifiers index the touch history: use the smallest free one
  const identifiers = new Set(
    Array.from(pointers.values(), (pointer) => pointer.identifier)
  );
  let identifier = 0;
  while (identifiers.has(identifier)) {
    identifier++;
  }

  const pointer = {
    ...getTouchPoint(domEvent, identifier),
    path: domEvent.composedPath()
  };
  pointers.set(pointerId, pointer);
  recordTouch(pointer, 'start');

  const createEvent = createEventFactory(domEvent, pointer);
  negotiate(startNegotiation, pointer.path, createEvent);

  if (responder != null) {
    dispatch(responder, 'onResponderStart', createEvent);
  }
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
  recordTouch(pointer, 'move');

  const createEvent = createEventFactory(domEvent, pointer);
  negotiate(moveNegotiation, path, createEvent);

  if (responder != null) {
    dispatch(responder, 'onResponderMove', createEvent);
  }
}

function endPointer(domEvent: Event, pointerId: number, isCancel: boolean) {
  const pointer = pointers.get(pointerId);
  if (pointer == null) {
    return;
  }

  pointers.delete(pointerId);

  // A cancelled pointer keeps its last position
  const { identifier, target } = pointer;
  const point = isCancel
    ? { ...pointer, timestamp: domEvent.timeStamp }
    : { ...getTouchPoint(domEvent, identifier), target };
  recordTouch(point, 'end');

  if (responder == null) {
    return;
  }

  const createEvent = createEventFactory(domEvent, point);
  dispatch(responder, 'onResponderEnd', createEvent);

  if (isCancel) {
    terminate(createEvent, false);
  } else if (pointers.size === 0) {
    dispatch(responder, 'onResponderRelease', createEvent);
    responder = null;
  }
}

function onPointerUp(domEvent: PointerEvent) {
  endPointer(domEvent, domEvent.pointerId, false);
}

function onPointerCancel(domEvent: PointerEvent) {
  endPointer(domEvent, domEvent.pointerId, true);
}

function onDragStart(domEvent: DragEvent) {
  for (const pointerId of pointers.keys()) {
    endPointer(domEvent, pointerId, true);
  }
}

function onContextMenu(domEvent: MouseEvent) {
  if (responder != null) {
    terminate(createEventFromDom(domEvent), true);
  }
}

function onBlur(domEvent: FocusEvent) {
  const { relatedTarget, target } = domEvent;
  const isWindow = target === window;

  // A pointer can be released outside the window
  if (isWindow) {
    clearPointers();
  }

  if (
    responder != null &&
    (isWindow ||
      ((target as Node).contains(responder.node) &&
        relatedTarget !== responder.node))
  ) {
    terminate(createEventFromDom(domEvent), false);
  }
}

function onScroll(domEvent: Event) {
  const createEvent = createEventFromDom(domEvent);
  const isNegotiated = negotiate(
    scrollNegotiation,
    domEvent.composedPath(),
    createEvent
  );
  const target = domEvent.target as Node;

  if (
    responder != null &&
    !isNegotiated &&
    // A scroll with no pointer, or of an ancestor
    (pointers.size === 0 ||
      (target !== responder.node && target.contains(responder.node)))
  ) {
    terminate(createEvent, true);
  }
}

function onSelect(domEvent: Event) {
  if (responder == null && pointers.size === 0) {
    return;
  }

  const createEvent = createEventFromDom(domEvent);
  const isSelectionChange = domEvent.type === 'selectionchange';
  // As in React Native, a selection change negotiates during a touch only
  const isNegotiated =
    pointers.size > 0 &&
    negotiate(
      selectionNegotiation,
      isSelectionChange ? getSelectionPath() : domEvent.composedPath(),
      createEvent
    );

  if (responder != null && !isNegotiated && hasValidSelection(domEvent)) {
    terminate(createEvent, isSelectionChange);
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
    document.addEventListener('dragstart', guard(onDragStart));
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
  configs.set(id, config);
}

export function removeNode(id: number) {
  if (responder?.node.__reactResponderId === id) {
    terminate(createEventFromDom({} as Event), false);
  }
  configs.delete(id);
  rethrowCaughtError();
}

/**
 * Terminates the responder and forgets the active pointers
 */
export function terminateResponder() {
  terminate(createEventFromDom({} as Event), false);
  clearPointers();
  rethrowCaughtError();
}

export function getResponderNode(): ResponderNode | null {
  return responder?.node ?? null;
}
