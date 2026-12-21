/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  type DispatchConfig,
  type NativeTouchEvent,
  ResponderEvent
} from './createResponderEvent';
import ResponderTouchHistoryStore, {
  type TopLevelType
} from './ResponderTouchHistoryStore';
import { type ResponderNode, getResponderConfig } from './utils';

/**
 * This module is a re-implementation of the responder system from the
 * React Native renderer in React:
 * https://github.com/facebook/react/blob/00f063c31d60308f8e4e0fd349b89ed043b9ea54/packages/react-native-renderer/src/legacy-events/ResponderEventPlugin.js
 */

/**
 * Extract a responder event handler from the registered config by name.
 */
function getHandler(
  node: ResponderNode,
  propName: string
): ((event: ResponderEvent) => unknown) | undefined {
  const config: Record<string, unknown> = getResponderConfig(node) ?? {};
  const handler = config[propName];
  if (typeof handler === 'function') {
    const typedHandler = handler as (event: ResponderEvent) => unknown;
    return typedHandler;
  }
  return undefined;
}

// The currently active responder
let responderNode: ResponderNode | null = null;

/**
 * Count of current touches. A textInput should become responder iff the
 * selection changes while there is a touch on the screen.
 */
let trackedTouchCount = 0;

function isStartish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchStart';
}

function isMoveish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchMove';
}

function isEndish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchEnd' || topLevelType === 'topTouchCancel';
}

// On the web, the walk goes from a shadow root to its host
function getResponderParentElement(node: ResponderNode): ResponderNode | null {
  const { parentElement, parentNode } = node;
  return (
    parentElement ??
    (parentNode instanceof ShadowRoot
      ? (parentNode.host as ResponderNode)
      : null)
  );
}

/**
 * Return the lowest common ancestor of A and B, or null if they are in
 * different trees.
 */
function getLowestCommonAncestor(
  instA: ResponderNode,
  instB: ResponderNode
): ResponderNode | null {
  // Fast paths using contains (backed by native compareDocumentPosition)
  if (instA.contains(instB)) {
    return instA;
  }
  if (instB.contains(instA)) {
    return instB;
  }

  // Walk up from A until we find an ancestor that contains B
  let current = getResponderParentElement(instA);
  while (current != null) {
    if (current.contains(instB)) {
      return current;
    }
    current = getResponderParentElement(current);
  }

  return null;
}

function changeResponder(nextNode: ResponderNode | null): void {
  responderNode = nextNode;
}

type ShouldSetEventName =
  | 'startShouldSetResponder'
  | 'moveShouldSetResponder'
  | 'selectionChangeShouldSetResponder'
  | 'scrollShouldSetResponder';

type DirectEventName =
  | 'responderStart'
  | 'responderMove'
  | 'responderEnd'
  | 'responderRelease'
  | 'responderTerminationRequest'
  | 'responderGrant'
  | 'responderReject'
  | 'responderTerminate';

/**
 * Determine the negotiation event name for a given topLevelType.
 */
function getShouldSetEventName(topLevelType: TopLevelType): ShouldSetEventName {
  if (isStartish(topLevelType)) {
    return 'startShouldSetResponder';
  } else if (isMoveish(topLevelType)) {
    return 'moveShouldSetResponder';
  } else if (topLevelType === 'topSelectionChange') {
    return 'selectionChangeShouldSetResponder';
  } else {
    return 'scrollShouldSetResponder';
  }
}

const responderEventTypes: Record<
  ShouldSetEventName | DirectEventName,
  DispatchConfig
> = {
  /**
   * On a `touchStart`/`mouseDown`, is it desired that this element become the
   * responder?
   */
  startShouldSetResponder: {
    phasedRegistrationNames: {
      bubbled: 'onStartShouldSetResponder',
      captured: 'onStartShouldSetResponderCapture'
    }
  },

  /**
   * On a `scroll`, is it desired that this element become the responder? This
   * is usually not needed, but should be used to retroactively infer that a
   * `touchStart` had occurred during momentum scroll. During a momentum scroll,
   * a touch start will be immediately followed by a scroll event if the view is
   * currently scrolling.
   */
  scrollShouldSetResponder: {
    phasedRegistrationNames: {
      bubbled: 'onScrollShouldSetResponder',
      captured: 'onScrollShouldSetResponderCapture'
    }
  },

  /**
   * On text selection change, should this element become the responder? This
   * is needed for text inputs or other views with native selection, so the
   * JS view can claim the responder.
   */
  selectionChangeShouldSetResponder: {
    phasedRegistrationNames: {
      bubbled: 'onSelectionChangeShouldSetResponder',
      captured: 'onSelectionChangeShouldSetResponderCapture'
    }
  },

  /**
   * On a `touchMove`/`mouseMove`, is it desired that this element become the
   * responder?
   */
  moveShouldSetResponder: {
    phasedRegistrationNames: {
      bubbled: 'onMoveShouldSetResponder',
      captured: 'onMoveShouldSetResponderCapture'
    }
  },

  /**
   * Direct responder events dispatched directly to responder. Do not bubble.
   */
  responderStart: { registrationName: 'onResponderStart' },
  responderMove: { registrationName: 'onResponderMove' },
  responderEnd: { registrationName: 'onResponderEnd' },
  responderRelease: { registrationName: 'onResponderRelease' },
  responderTerminationRequest: {
    registrationName: 'onResponderTerminationRequest'
  },
  responderGrant: { registrationName: 'onResponderGrant' },
  responderReject: { registrationName: 'onResponderReject' },
  responderTerminate: { registrationName: 'onResponderTerminate' }
};

/**
 * Run negotiation by walking the element tree. Performs capture phase
 * (root→target) then bubble phase (target→root), calling handlers from
 * the registered configs. The first handler that returns `true` wins.
 */
function negotiateResponder(
  target: ResponderNode,
  topLevelType: TopLevelType,
  nativeEvent: NativeTouchEvent
): ResponderNode | null {
  const shouldSetEventName = getShouldSetEventName(topLevelType);

  // Determine the negotiation dispatch target
  let negotiationNode: ResponderNode | null;
  let skipSelf = false;
  if (responderNode == null) {
    negotiationNode = target;
  } else {
    negotiationNode = getLowestCommonAncestor(responderNode, target);
    if (negotiationNode == null) {
      return null;
    }
    if (negotiationNode === responderNode) {
      skipSelf = true;
    }
  }

  const dispatchNode = skipSelf
    ? getResponderParentElement(negotiationNode)
    : negotiationNode;
  if (dispatchNode == null) {
    return null;
  }

  // Build ancestor path (root to dispatch node)
  const path: Array<ResponderNode> = [];
  let node: ResponderNode | null = dispatchNode;
  while (node != null) {
    path.unshift(node);
    node = getResponderParentElement(node);
  }

  const dispatchConfig = responderEventTypes[shouldSetEventName];
  const event = new ResponderEvent(
    shouldSetEventName,
    { bubbles: true, cancelable: true },
    nativeEvent,
    dispatchConfig,
    ResponderTouchHistoryStore.touchHistory
  );
  event.target = target;

  // Use prop names from the dispatch config
  const { phasedRegistrationNames } = dispatchConfig;
  if (phasedRegistrationNames == null) {
    return null;
  }
  const bubblePropName = phasedRegistrationNames.bubbled;
  const capturePropName = phasedRegistrationNames.captured;

  // Capture phase: root → target
  for (const currentNode of path) {
    const handler = getHandler(currentNode, capturePropName);
    if (handler != null) {
      event.currentTarget = currentNode;
      if (handler(event) === true) {
        event.currentTarget = null;
        return currentNode;
      }
    }
  }

  // Bubble phase: target → root
  for (const currentNode of [...path].reverse()) {
    const handler = getHandler(currentNode, bubblePropName);
    if (handler != null) {
      event.currentTarget = currentNode;
      if (handler(event) === true) {
        event.currentTarget = null;
        return currentNode;
      }
    }
  }

  event.currentTarget = null;
  return null;
}

/**
 * Tracks the first error thrown by a lifecycle handler during dispatch.
 * Matches the old system's catch-and-rethrow pattern: all handlers run to
 * completion even if one throws, then the first error is rethrown.
 */
let _caughtError: unknown = null;
let _hasError: boolean = false;

export function rethrowCaughtError(): void {
  if (_hasError) {
    const error = _caughtError;
    _hasError = false;
    _caughtError = null;
    throw error;
  }
}

/**
 * Dispatch a lifecycle responder event by calling the handler directly from
 * the config. Sets `currentTarget` before calling the handler. Returns the
 * handler's return value so callers can inspect it. Errors are caught
 * per-handler so remaining dispatches continue.
 */
function dispatchResponderEvent(
  node: ResponderNode,
  eventName: DirectEventName,
  nativeEvent: NativeTouchEvent,
  eventTarget: EventTarget | null
): unknown {
  const dispatchConfig = responderEventTypes[eventName];
  const { registrationName } = dispatchConfig;
  if (registrationName == null) {
    return undefined;
  }
  const handler = getHandler(node, registrationName);
  if (handler == null) {
    return undefined;
  }

  const event = new ResponderEvent(
    eventName,
    { bubbles: false, cancelable: true },
    nativeEvent,
    dispatchConfig,
    ResponderTouchHistoryStore.touchHistory
  );

  event.target = eventTarget;
  event.currentTarget = node;
  let result: unknown;
  try {
    result = handler(event);
  } catch (error) {
    if (!_hasError) {
      _hasError = true;
      _caughtError = error;
    }
  }
  event.currentTarget = null;

  return result;
}

/**
 * A transfer is a negotiation between a currently set responder and the next
 * element to claim responder status.
 */
function canTriggerTransfer(
  topLevelType: TopLevelType,
  target: ResponderNode | null
): boolean {
  return (
    target != null &&
    (topLevelType === 'topScroll' ||
      (trackedTouchCount > 0 && topLevelType === 'topSelectionChange') ||
      isStartish(topLevelType) ||
      isMoveish(topLevelType))
  );
}

/**
 * Returns whether or not this touch end event makes it such that there are no
 * longer any touches that started inside of descendants of the current
 * responder.
 */
function noResponderTouches(nativeEvent: NativeTouchEvent): boolean {
  return nativeEvent.touches.length === 0;
}

/**
 *
 * Responder System:
 * ----------------
 *
 * - A global, solitary "interaction lock" on a view.
 * - If a node becomes the responder, it should convey visual feedback
 *   immediately to indicate so, either by highlighting or moving accordingly.
 * - To be the responder means, that touches are exclusively important to that
 *   responder view, and no other view.
 * - While touches are still occurring, the responder lock can be transferred to
 *   a new view, but only to increasingly "higher" views (meaning ancestors of
 *   the current responder).
 *
 * Responder being granted:
 * ------------------------
 *
 * - Touch starts, moves, and scrolls can cause an ID to become the responder.
 * - We capture/bubble `startShouldSetResponder`/`moveShouldSetResponder` to
 *   the "appropriate place".
 * - If nothing is currently the responder, the "appropriate place" is the
 *   initiating event's `targetID`.
 * - If something *is* already the responder, the "appropriate place" is the
 *   first common ancestor of the event target and the current `responderInst`.
 * - Some negotiation happens: See the timing diagram below.
 * - Scrolled views automatically become responder. The reasoning is that a
 *   platform scroll view that isn't built on top of the responder system has
 *   began scrolling, and the active responder must now be notified that the
 *   interaction is no longer locked to it - the system has taken over.
 *
 * - Responder being released:
 *   As soon as no more touches that *started* inside of descendants of the
 *   *current* responderInst, an `onResponderRelease` event is dispatched to the
 *   current responder, and the responder lock is released.
 *
 * TODO:
 * - on "end", a callback hook for `onResponderEndShouldRemainResponder` that
 *   determines if the responder lock should remain.
 * - If a view shouldn't "remain" the responder, any active touches should by
 *   default be considered "dead" and do not influence future negotiations or
 *   bubble paths. It should be as if those touches do not exist.
 * -- For multitouch: Usually a translate-z will choose to "remain" responder
 *  after one out of many touches ended. For translate-y, usually the view
 *  doesn't wish to "remain" responder after one of many touches end.
 * - Consider building this on top of a `stopPropagation` model similar to
 *   `W3C` events.
 * - Ensure that `onResponderTerminate` is called on touch cancels, whether or
 *   not `onResponderTerminationRequest` returns `true` or `false`.
 *
 */

/*                                             Negotiation Performed
                                             +-----------------------+
                                            /                         \
Process low level events to    +     Current Responder      +   wantsResponderID
determine who to perform negot-|   (if any exists at all)   |
iation/transition              | Otherwise just pass through|
-------------------------------+----------------------------+------------------+
Bubble to find first ID        |                            |
to return true:wantsResponderID|                            |
                               |                            |
     +-------------+           |                            |
     | onTouchStart|           |                            |
     +------+------+     none  |                            |
            |            return|                            |
+-----------v-------------+true| +------------------------+ |
|onStartShouldSetResponder|----->|onResponderStart (cur)  |<-----------+
+-----------+-------------+    | +------------------------+ |          |
            |                  |                            | +--------+-------+
            | returned true for|       false:REJECT +-------->|onResponderReject
            | wantsResponderID |                    |       | +----------------+
            | (now attempt     | +------------------+-----+ |
            |  handoff)        | |   onResponder          | |
            +------------------->|      TerminationRequest| |
                               | +------------------+-----+ |
                               |                    |       | +----------------+
                               |         true:GRANT +-------->|onResponderGrant|
                               |                            | +--------+-------+
                               | +------------------------+ |          |
                               | |   onResponderTerminate |<-----------+
                               | +------------------+-----+ |
                               |                    |       | +----------------+
                               |                    +-------->|onResponderStart|
                               |                            | +----------------+
Bubble to find first ID        |                            |
to return true:wantsResponderID|                            |
                               |                            |
     +-------------+           |                            |
     | onTouchMove |           |                            |
     +------+------+     none  |                            |
            |            return|                            |
+-----------v-------------+true| +------------------------+ |
|onMoveShouldSetResponder |----->|onResponderMove (cur)   |<-----------+
+-----------+-------------+    | +------------------------+ |          |
            |                  |                            | +--------+-------+
            | returned true for|       false:REJECT +-------->|onResponderRejec|
            | wantsResponderID |                    |       | +----------------+
            | (now attempt     | +------------------+-----+ |
            |  handoff)        | |   onResponder          | |
            +------------------->|      TerminationRequest| |
                               | +------------------+-----+ |
                               |                    |       | +----------------+
                               |         true:GRANT +-------->|onResponderGrant|
                               |                            | +--------+-------+
                               | +------------------------+ |          |
                               | |   onResponderTerminate |<-----------+
                               | +------------------+-----+ |
                               |                    |       | +----------------+
                               |                    +-------->|onResponderMove |
                               |                            | +----------------+
                               |                            |
                               |                            |
      Some active touch started|                            |
      inside current responder | +------------------------+ |
      +------------------------->|      onResponderEnd    | |
      |                        | +------------------------+ |
  +---+---------+              |                            |
  | onTouchEnd  |              |                            |
  +---+---------+              |                            |
      |                        | +------------------------+ |
      +------------------------->|     onResponderEnd     | |
      No active touches started| +-----------+------------+ |
      inside current responder |             |              |
                               |             v              |
                               | +------------------------+ |
                               | |    onResponderRelease  | |
                               | +------------------------+ |
                               |                            |
                               +                            + */

/**
 * Process a native event through the responder system. On the web, returns
 * whether a view asked to become the responder.
 */
export function processResponderEvent(
  topLevelType: TopLevelType,
  eventTarget: EventTarget | null,
  nativeEvent: NativeTouchEvent
): boolean {
  // Track touch count
  if (isStartish(topLevelType)) {
    trackedTouchCount += 1;
  } else if (isEndish(topLevelType)) {
    if (trackedTouchCount >= 0) {
      trackedTouchCount -= 1;
    } else {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          'Ended a touch event which was not counted in `trackedTouchCount`.'
        );
      }
      return false;
    }
  }

  if (
    isStartish(topLevelType) ||
    isMoveish(topLevelType) ||
    isEndish(topLevelType)
  ) {
    ResponderTouchHistoryStore.recordTouchTrack(topLevelType, nativeEvent);
  }

  const target =
    eventTarget instanceof Element ? (eventTarget as ResponderNode) : null;

  // Negotiation: determine if a new responder should be set
  let wantsResponderNode: ResponderNode | null = null;
  if (canTriggerTransfer(topLevelType, target) && target != null) {
    wantsResponderNode = negotiateResponder(target, topLevelType, nativeEvent);

    if (wantsResponderNode != null && wantsResponderNode !== responderNode) {
      // A new view wants to become responder.
      dispatchResponderEvent(
        wantsResponderNode,
        'responderGrant',
        nativeEvent,
        target
      );

      if (responderNode != null) {
        const currentResponder = responderNode;
        // Ask current responder if it will terminate.
        // onResponderTerminationRequest returning false means refuse.
        const terminationResult = dispatchResponderEvent(
          currentResponder,
          'responderTerminationRequest',
          nativeEvent,
          target
        );
        const shouldSwitch = terminationResult !== false;

        if (shouldSwitch) {
          dispatchResponderEvent(
            currentResponder,
            'responderTerminate',
            nativeEvent,
            target
          );
          changeResponder(wantsResponderNode);
        } else {
          dispatchResponderEvent(
            wantsResponderNode,
            'responderReject',
            nativeEvent,
            target
          );
        }
      } else {
        changeResponder(wantsResponderNode);
      }
    }
  }

  // Dispatch lifecycle events to the active responder
  if (responderNode != null) {
    const activeResponder = responderNode;
    if (isStartish(topLevelType)) {
      dispatchResponderEvent(
        activeResponder,
        'responderStart',
        nativeEvent,
        target
      );
    } else if (isMoveish(topLevelType)) {
      dispatchResponderEvent(
        activeResponder,
        'responderMove',
        nativeEvent,
        target
      );
    } else if (isEndish(topLevelType)) {
      dispatchResponderEvent(
        activeResponder,
        'responderEnd',
        nativeEvent,
        target
      );

      if (topLevelType === 'topTouchCancel') {
        dispatchResponderEvent(
          activeResponder,
          'responderTerminate',
          nativeEvent,
          target
        );
        changeResponder(null);
      } else if (noResponderTouches(nativeEvent)) {
        dispatchResponderEvent(
          activeResponder,
          'responderRelease',
          nativeEvent,
          target
        );
        changeResponder(null);
      }
    }
  }

  return wantsResponderNode != null;
}

/**
 * On the web, the responder also ends for events that React Native does not
 * have (e.g. a context menu, a blur). With `isRequest`, it can refuse.
 */
export function terminateResponder(
  eventTarget: EventTarget | null,
  nativeEvent: NativeTouchEvent,
  isRequest: boolean
): void {
  if (responderNode == null) {
    return;
  }
  const currentResponder = responderNode;
  if (
    isRequest &&
    dispatchResponderEvent(
      currentResponder,
      'responderTerminationRequest',
      nativeEvent,
      eventTarget
    ) === false
  ) {
    return;
  }
  dispatchResponderEvent(
    currentResponder,
    'responderTerminate',
    nativeEvent,
    eventTarget
  );
  changeResponder(null);
}

export function getResponderNode(): ResponderNode | null {
  return responderNode;
}
