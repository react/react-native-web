/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import getBoundingClientRect from '../../modules/getBoundingClientRect';
import type { Nullable } from '../../types';
import type { ResponderNode } from './utils';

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

export type TouchRecord = {
  currentPageX: number;
  currentPageY: number;
  currentTimeStamp: number;
  previousPageX: number;
  previousPageY: number;
  previousTimeStamp: number;
  startPageX: number;
  startPageY: number;
  startTimeStamp: number;
  touchActive: boolean;
};

export type TouchHistory = Readonly<{
  indexOfSingleActiveTouch: number;
  mostRecentTimeStamp: number;
  numberActiveTouches: number;
  // Indexed by touch identifier
  touchBank: Array<TouchRecord>;
}>;

type DispatchConfig = {
  registrationName?: string;
  phasedRegistrationNames?: {
    bubbled: string;
    captured: string;
  };
};

/**
 * As in React Native, a responder event is a DOM event that is never
 * dispatched: its type is the callback name (e.g. 'responderGrant'), and its
 * phase, time stamp and default state are its own.
 */
export class ResponderEvent extends Event {
  declare currentTarget: ResponderNode | null;
  readonly dispatchConfig: DispatchConfig;
  readonly nativeEvent: NativeTouchEvent;
  readonly touchHistory: TouchHistory;
  private readonly domEvent: Event;

  constructor(
    domEvent: Event,
    nativeEvent: NativeTouchEvent,
    touchHistory: TouchHistory,
    currentTarget: Nullable<ResponderNode>,
    dispatchConfig: DispatchConfig
  ) {
    const name =
      dispatchConfig.registrationName ??
      dispatchConfig.phasedRegistrationNames?.bubbled;

    // Callbacks are called directly on the responder: they do not bubble
    super(
      name != null
        ? name.charAt(2).toLowerCase() + name.slice(3)
        : domEvent.type,
      { bubbles: dispatchConfig.registrationName == null, cancelable: true }
    );

    // The DOM defines these as read-only: set them on the event itself
    Object.defineProperties(this, {
      currentTarget: { value: currentTarget ?? null, writable: true },
      target: { value: domEvent.target }
    });

    this.dispatchConfig = dispatchConfig;
    this.domEvent = domEvent;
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
    if (typeof this.domEvent.preventDefault === 'function') {
      this.domEvent.preventDefault();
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
 * Returns a function that creates a ResponderEvent for each callback. The
 * events of one DOM event share their native event. As in React Native, `locationX` and `locationY` are relative to the target
 * of the touch.
 */
export function createResponderEventFactory(
  domEvent: Event,
  changed: TouchPoint,
  active: Iterable<TouchPoint>,
  touchHistory: TouchHistory
): (
  currentTarget: Nullable<ResponderNode>,
  dispatchConfig: DispatchConfig
) => ResponderEvent {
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

  return (currentTarget, dispatchConfig) =>
    new ResponderEvent(
      domEvent,
      nativeEvent,
      touchHistory,
      currentTarget,
      dispatchConfig
    );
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
  return createResponderEventFactory(
    domEvent,
    point,
    [point],
    touchHistory
  )(null, {});
}
