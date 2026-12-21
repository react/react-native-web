/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type SyntheticEvent,
  useInsertionEffect,
  useRef
} from 'react';
import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import createResponderEvent from '../../modules/useResponderEvents/createResponderEvent';
import type { Nullable } from '../../types';

type PressEvent = RN.GestureResponderEvent;

export type EventHandlers = RN.PressabilityEventHandlers &
  Readonly<{
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    onKeyUp: (event: ReactKeyboardEvent<HTMLElement>) => void;
  }>;

const DEFAULT_LONG_PRESS_DELAY = 500;
const DEFAULT_MIN_PRESS_DURATION = 130;
const HOVER_TOUCH_DELAY = 1000;
const DEFAULT_PRESS_RECT_OFFSET = { bottom: 30, left: 20, right: 20, top: 20 };
const LONG_PRESS_MAX_DISTANCE = 10;
const MIN_LONG_PRESS_DELAY = 10;

// Roles that the Space key activates, as it does a <button>
const SPACE_ROLES = ['button', 'checkbox', 'radio', 'switch', 'tab'];

// Keyboard presses and clicks pass responder events, as pointer presses do
function toPressEvent(
  event:
    | RN.BlurEvent
    | RN.GestureResponderEvent
    | ReactKeyboardEvent<HTMLElement>
): PressEvent {
  const { currentTarget, nativeEvent, type } =
    event as unknown as SyntheticEvent<HTMLElement>;
  const pressEvent = createResponderEvent(nativeEvent);
  pressEvent.currentTarget = currentTarget;
  // Only the keydown starts a press: other events have no active touch
  if (type !== 'keydown') {
    pressEvent.nativeEvent.touches = [];
  }
  return pressEvent as unknown as PressEvent;
}

// Browsers emulate mouse events after a touch. As in React Native, hover is on
// after a mouse move that comes more than 1s after the last touch.
let isHoverEnabled = false;
let lastTouchTime = 0;

if (canUseDOM) {
  const disableHover = () => {
    lastTouchTime = Date.now();
    isHoverEnabled = false;
  };
  document.addEventListener('touchstart', disableHover, true);
  document.addEventListener('touchmove', disableHover, true);
  document.addEventListener(
    'mousemove',
    () => {
      if (Date.now() - lastTouchTime >= HOVER_TOUCH_DELAY) {
        isHoverEnabled = true;
      }
    },
    true
  );
}

type Side = keyof typeof DEFAULT_PRESS_RECT_OFFSET;

function getSide(
  rectOrSize: RN.PressabilityConfig['hitSlop'],
  side: Side
): number | undefined {
  return typeof rectOrSize === 'number' ? rectOrSize : rectOrSize?.[side];
}

// How far the press rect extends past the element box
function getOutset(config: RN.PressabilityConfig, side: Side): number {
  return (
    (getSide(config.hitSlop, side) ?? 0) +
    (getSide(config.pressRectOffset, side) ?? DEFAULT_PRESS_RECT_OFFSET[side])
  );
}

type Box = Readonly<{
  bottom: number;
  left: number;
  right: number;
  top: number;
}>;

// The element box in page coordinates. A hidden or removed element measures
// all zero: React Native ignores such a measure, so this returns null.
function measureBox(node: HTMLElement): Box | null {
  const { bottom, height, left, right, top, width } =
    node.getBoundingClientRect();
  if (!left && !top && !width && !height) {
    return null;
  }
  const { scrollX, scrollY } = window;

  return {
    bottom: bottom + scrollY,
    left: left + scrollX,
    right: right + scrollX,
    top: top + scrollY
  };
}

function schedule(callback: () => void, delay: number): number | undefined {
  if (delay > 0) {
    return setTimeout(callback, delay);
  }
  callback();
  return undefined;
}

function createPressability(initialConfig: RN.PressabilityConfig) {
  let config = initialConfig;

  let hovered = false;
  let hoverInTimeout: number | undefined;
  let hoverOutTimeout: number | undefined;

  let pressEvent: PressEvent | null = null;
  // Measured when the press starts and when it activates, and kept between
  // presses, as React Native does
  let pressBox: Box | null = null;
  // Whether `delayPressIn` has passed
  let activated = false;
  let inPressRect = true;
  let pressedAt = 0;
  let longPressed = false;
  let pressInTimeout: number | undefined;
  let pressOutTimeout: number | undefined;
  let longPressTimeout: number | undefined;

  let pressKey: string | null = null;

  const pressIn = (event: PressEvent) => {
    pressedAt = Date.now();
    config.onPressIn?.(event);
  };

  const pressOut = (event: PressEvent, minDuration: number) => {
    const remaining = minDuration - (Date.now() - pressedAt);
    pressedAt = 0;
    pressOutTimeout = schedule(
      () => config.onPressOut?.(event),
      Math.max(remaining, config.delayPressOut ?? 0)
    );
  };

  const start = (event: PressEvent) => {
    clearTimeout(pressOutTimeout);
    pressEvent = event;
    inPressRect = true;
    longPressed = false;
  };

  const end = (event: PressEvent, isRelease: boolean, minDuration: number) => {
    pressEvent = null;
    activated = false;
    clearTimeout(pressInTimeout);
    clearTimeout(longPressTimeout);

    // Released in the press rect before `delayPressIn`
    if (isRelease && inPressRect && pressedAt === 0) {
      pressIn(event);
    }
    if (pressedAt !== 0) {
      pressOut(event, minDuration);
    }
  };

  // Presses out when the pointer leaves the press rect, and in when it returns
  const updatePressRect = (event: PressEvent) => {
    if (pressBox == null) {
      return;
    }
    const { pageX, pageY } = event.nativeEvent;
    const isIn =
      pageX > pressBox.left - getOutset(config, 'left') &&
      pageX < pressBox.right + getOutset(config, 'right') &&
      pageY > pressBox.top - getOutset(config, 'top') &&
      pageY < pressBox.bottom + getOutset(config, 'bottom');
    if (isIn === inPressRect) {
      return;
    }
    inPressRect = isIn;
    if (!isIn) {
      clearTimeout(longPressTimeout);
    }
    if (activated) {
      if (isIn) {
        pressIn(event);
      } else {
        pressOut(event, config.minPressDuration ?? DEFAULT_MIN_PRESS_DURATION);
      }
    }
  };

  const handlers: EventHandlers = {
    onBlur(event) {
      // The key is released on another element: end the press with no click
      if (pressKey != null) {
        pressKey = null;
        end(toPressEvent(event), false, 0);
      }
      if (event.target === event.currentTarget) {
        config.onBlur?.(event);
      }
    },

    onClick(event) {
      // Pointer presses call `onPress` on release. A click with no pointer
      // (keyboard, assistive technology) has detail 0.
      if ((event as unknown as ReactMouseEvent).detail !== 0) {
        return;
      }
      // Only the click target responds, and no pressable around it
      if (event.target !== event.currentTarget) {
        event.stopPropagation();
        return;
      }
      if (!config.disabled) {
        config.onPress?.(toPressEvent(event));
      }
    },

    // A long touch opens the context menu, which would end the long press
    onContextMenu(event) {
      if (pressEvent != null && config.onLongPress != null) {
        event.preventDefault();
      }
    },

    onFocus(event) {
      if (event.target === event.currentTarget) {
        config.onFocus?.(event);
      }
    },

    onKeyDown(event) {
      const { currentTarget, key } = event;
      const isEnter = key === 'Enter';
      const isButton = currentTarget.tagName === 'BUTTON';

      if (
        config.disabled ||
        pressEvent != null ||
        event.target !== currentTarget ||
        !(
          isEnter ||
          (key === ' ' &&
            (isButton ||
              SPACE_ROLES.includes(currentTarget.getAttribute('role') ?? '')))
        )
      ) {
        return;
      }

      const startEvent = toPressEvent(event);
      start(startEvent);
      pressIn(startEvent);
      pressKey = key;

      // Native elements dispatch the click themselves: <button> on Enter and
      // Space, <a> on Enter. Other elements get the same behavior here.
      if (isButton || (isEnter && currentTarget.tagName === 'A')) {
        return;
      }
      if (isEnter) {
        currentTarget.click();
      } else {
        // Prevent the page from scrolling
        event.preventDefault();
      }
    },

    onKeyUp(event) {
      const { currentTarget, key } = event;
      if (key !== pressKey) {
        return;
      }
      pressKey = null;
      end(toPressEvent(event), true, 0);
      // Space clicks on release, as it does on a <button>
      if (key === ' ' && currentTarget.tagName !== 'BUTTON') {
        currentTarget.click();
      }
    },

    onMouseEnter(event) {
      if (!isHoverEnabled) {
        return;
      }
      hovered = true;
      clearTimeout(hoverOutTimeout);
      hoverInTimeout = schedule(
        () => config.onHoverIn?.(event),
        config.delayHoverIn ?? 0
      );
    },

    onMouseLeave(event) {
      if (!hovered) {
        return;
      }
      hovered = false;
      clearTimeout(hoverInTimeout);
      hoverOutTimeout = schedule(
        () => config.onHoverOut?.(event),
        config.delayHoverOut ?? 0
      );
    },

    onResponderGrant(event) {
      start(event);
      // The event has no current target after this callback
      const node = event.currentTarget as unknown as HTMLElement;
      pressBox = measureBox(node) ?? pressBox;

      const { delayLongPress, delayPressIn } = config;
      const pressInDelay = Math.max(0, delayPressIn ?? 0);
      pressInTimeout = schedule(() => {
        activated = true;
        // With no delay, the box was just measured
        if (pressInDelay > 0) {
          pressBox = measureBox(node) ?? pressBox;
        }
        if (inPressRect) {
          pressIn(event);
        }
      }, pressInDelay);
      longPressTimeout = setTimeout(
        () => {
          const { onLongPress } = config;
          if (onLongPress != null) {
            longPressed = true;
            onLongPress(event);
          }
        },
        Math.max(
          MIN_LONG_PRESS_DELAY,
          delayLongPress ?? DEFAULT_LONG_PRESS_DELAY - pressInDelay
        ) + pressInDelay
      );

      return config.blockNativeResponder === true;
    },

    onResponderMove(event) {
      config.onPressMove?.(event);
      updatePressRect(event);
      if (pressEvent == null) {
        return;
      }
      const { pageX, pageY } = event.nativeEvent;
      const start = pressEvent.nativeEvent;
      if (
        Math.hypot(pageX - start.pageX, pageY - start.pageY) >
        LONG_PRESS_MAX_DISTANCE
      ) {
        clearTimeout(longPressTimeout);
      }
    },

    onResponderRelease(event) {
      updatePressRect(event);
      const isPress = inPressRect && !longPressed;
      end(event, true, config.minPressDuration ?? DEFAULT_MIN_PRESS_DURATION);
      if (isPress) {
        config.onPress?.(event);
      }
    },

    onResponderTerminate(event) {
      end(event, false, config.minPressDuration ?? DEFAULT_MIN_PRESS_DURATION);
    },

    // The context menu that `onContextMenu` prevents does not end the press
    onResponderTerminationRequest(event?: PressEvent) {
      const nativeEvent = event?.nativeEvent;
      const isLongPressMenu =
        nativeEvent != null &&
        'type' in nativeEvent &&
        nativeEvent.type === 'contextmenu' &&
        config.onLongPress != null;
      return !isLongPressMenu && config.cancelable !== false;
    },

    onStartShouldSetResponder() {
      return config.disabled !== true;
    }
  };

  return {
    handlers,
    configure(nextConfig: RN.PressabilityConfig) {
      config = nextConfig;
    },
    reset() {
      clearTimeout(hoverInTimeout);
      clearTimeout(hoverOutTimeout);
      clearTimeout(longPressTimeout);
      clearTimeout(pressInTimeout);
      clearTimeout(pressOutTimeout);
      // Callbacks after unmount, like the responder termination, do nothing
      config = {};
    }
  };
}

/**
 * Returns the event handlers of a press gesture, to spread on a View. The
 * handlers keep the same identity for the life of the component.
 * A `null` config returns `null` until a config is given.
 */
function usePressability(
  config: Nullable<RN.PressabilityConfig>
): EventHandlers | null {
  const pressabilityRef = useRef<ReturnType<typeof createPressability>>(null);
  if (config != null) {
    pressabilityRef.current ??= createPressability(config);
  }
  const pressability = pressabilityRef.current;

  useInsertionEffect(() => {
    if (config != null) {
      pressability?.configure(config);
    }
  }, [config, pressability]);

  // A separate effect, so a new config does not reset a press in progress
  useInsertionEffect(() => {
    return () => pressability?.reset();
  }, [pressability]);

  return pressability?.handlers ?? null;
}

export default usePressability satisfies typeof RN.usePressability;
