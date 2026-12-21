/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import getBoundingClientRect from '../../modules/getBoundingClientRect';
import type { Nullable } from '../../types';
import type { TouchHistory } from './ResponderTouchHistoryStore';
import type { ResponderNode } from './utils';

export type { TouchHistory } from './ResponderTouchHistoryStore';

export type Touch = {
  force: number;
  identifier: number;
  locationX: number | undefined;
  locationY: number | undefined;
  pageX: number;
  pageY: number;
  target: EventTarget | null;
  timestamp: number;
};

export type NativeTouchEvent = {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  changedTouches: Array<Touch>;
  force: number;
  identifier: number;
  locationX: number | undefined;
  locationY: number | undefined;
  pageX: number;
  pageY: number;
  target: EventTarget | null;
  timestamp: number;
  touches: Array<Touch>;
  type?: string;
};

export type DispatchConfig = {
  registrationName?: string;
  phasedRegistrationNames?: {
    bubbled: string;
    captured: string;
  };
};

// The DOM event of each native event, for `preventDefault()`
const domEvents = new WeakMap<NativeTouchEvent, Event>();

/**
 * As in React Native, a responder event is a DOM event that is never
 * dispatched: its type is the callback name (e.g. 'responderGrant'), and its
 * phase, time stamp and default state are its own.
 */
export class ResponderEvent extends Event {
  declare currentTarget: ResponderNode | null;
  declare target: EventTarget | null;
  readonly dispatchConfig: DispatchConfig;
  readonly nativeEvent: NativeTouchEvent;
  readonly touchHistory: TouchHistory;

  constructor(
    type: string,
    options: EventInit,
    nativeEvent: NativeTouchEvent,
    dispatchConfig: DispatchConfig,
    touchHistory: TouchHistory
  ) {
    super(type, options);

    // The DOM defines these as read-only: set them on the event itself
    Object.defineProperties(this, {
      currentTarget: { value: null, writable: true },
      target: { value: null, writable: true }
    });

    this.dispatchConfig = dispatchConfig;
    this.nativeEvent = nativeEvent;
    this.touchHistory = touchHistory;
  }

  isDefaultPrevented(): boolean {
    return this.defaultPrevented;
  }

  isPropagationStopped(): boolean {
    return this.cancelBubble;
  }

  persist(): void {}

  preventDefault(): void {
    super.preventDefault();
    // On the web, only the DOM event can prevent a browser default
    const domEvent = domEvents.get(this.nativeEvent);
    if (typeof domEvent?.preventDefault === 'function') {
      domEvent.preventDefault();
    }
  }
}

// The state of a pointer, read from its last event
export type TouchPoint = {
  clientX: number;
  clientY: number;
  force: number;
  identifier: number;
  pageX: number;
  pageY: number;
  target: EventTarget | null;
  timestamp: number;
};

const emptyTouchHistory: TouchHistory = {
  indexOfSingleActiveTouch: -1,
  mostRecentTimeStamp: 0,
  numberActiveTouches: 0,
  touchBank: []
};

/**
 * The client rect includes CSS transforms (e.g. scale) but the offset size
 * does not. The offset size is rounded, so ignore differences below 1px.
 */
const getScale = (rectSize: number, offsetSize: number = 0): number =>
  offsetSize > 0 && Math.abs(rectSize - offsetSize) >= 1
    ? rectSize / offsetSize
    : 1;

export function getTouchPoint(domEvent: Event, identifier: number): TouchPoint {
  const {
    clientX = 0,
    clientY = 0,
    pageX = 0,
    pageY = 0,
    pressure = 0
  } = domEvent as Partial<PointerEvent>;

  return {
    clientX,
    clientY,
    force: pressure,
    identifier,
    pageX,
    pageY,
    target: domEvent.target,
    timestamp: domEvent.timeStamp
  };
}

/**
 * Returns the native event of a DOM event, shared by the events of each
 * callback. As in React Native, `locationX` and `locationY` are relative to
 * the target of the touch.
 */
export function createNativeEvent(
  domEvent: Event,
  changed: TouchPoint,
  active: Iterable<TouchPoint>
): NativeTouchEvent {
  // Measuring causes a layout, so it is done on demand, once per target
  const rects = new Map<
    EventTarget,
    ReturnType<typeof getBoundingClientRect>
  >();

  function getLocation(
    target: EventTarget | null,
    clientX: number,
    clientY: number,
    isY: boolean
  ): number | undefined {
    const node = target as Nullable<HTMLElement>;
    if (node == null) {
      return;
    }
    if (!rects.has(node)) {
      rects.set(node, getBoundingClientRect(node));
    }
    const rect = rects.get(node);
    if (rect != null) {
      return isY
        ? (clientY - rect.top) / getScale(rect.height, node.offsetHeight)
        : (clientX - rect.left) / getScale(rect.width, node.offsetWidth);
    }
  }

  function toTouch(point: TouchPoint): Touch {
    // A pointer changes with its next event: keep the values of this one
    const { clientX, clientY, target } = point;
    return {
      force: point.force,
      identifier: point.identifier,
      get locationX() {
        return getLocation(target, clientX, clientY, false);
      },
      get locationY() {
        return getLocation(target, clientX, clientY, true);
      },
      pageX: point.pageX,
      pageY: point.pageY,
      target,
      timestamp: point.timestamp
    };
  }

  const changedTouch = toTouch(changed);
  const { altKey, ctrlKey, metaKey, shiftKey } =
    domEvent as Partial<MouseEvent>;

  const nativeEvent: NativeTouchEvent = {
    altKey: altKey === true,
    ctrlKey: ctrlKey === true,
    metaKey: metaKey === true,
    shiftKey: shiftKey === true,
    changedTouches: [changedTouch],
    force: changedTouch.force,
    identifier: changedTouch.identifier,
    get locationX() {
      return changedTouch.locationX;
    },
    get locationY() {
      return changedTouch.locationY;
    },
    pageX: changedTouch.pageX,
    pageY: changedTouch.pageY,
    target: changedTouch.target,
    timestamp: changedTouch.timestamp,
    touches: Array.from(active, toTouch),
    type: domEvent.type
  };

  domEvents.set(nativeEvent, domEvent);
  return nativeEvent;
}

/**
 * Converts a DOM event that is not tracked by the responder system (e.g. a
 * key press) to a ResponderEvent with one touch.
 */
export default function createResponderEvent(
  domEvent: Event,
  touchHistory: TouchHistory = emptyTouchHistory
): ResponderEvent {
  const point = getTouchPoint(domEvent, 0);
  const event = new ResponderEvent(
    domEvent.type,
    { bubbles: true, cancelable: true },
    createNativeEvent(domEvent, point, [point]),
    {},
    touchHistory
  );
  event.target = domEvent.target;
  return event;
}
