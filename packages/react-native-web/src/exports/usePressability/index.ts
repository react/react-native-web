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
  useInsertionEffect,
  useRef
} from 'react';
import type * as RN from 'react-native';

import type { Nullable } from '../../types';
import Pressability, {
  type PressabilityConfig,
  normalizeDelay,
  toPressEvent
} from './Pressability';

type PressEvent = RN.GestureResponderEvent;

export type EventHandlers = RN.PressabilityEventHandlers &
  Readonly<{
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    onKeyUp: (event: ReactKeyboardEvent<HTMLElement>) => void;
  }>;

// Roles that the Space key activates, as it does a <button>
const SPACE_ROLES = ['button', 'checkbox', 'radio', 'switch', 'tab'];

/**
 * React Native's Pressability, with the web-only interactions: keyboard
 * presses, and a long touch press that the context menu does not end.
 */
class WebPressability extends Pressability {
  _pressKey: string | null = null;

  _isPressed(): boolean {
    return this._pressKey != null || this._touchState !== 'NOT_RESPONDER';
  }

  // A key press has no minimum duration
  _keyPressOut(event: PressEvent): void {
    this._pressKey = null;
    const { onPressOut } = this._config;
    if (onPressOut != null) {
      const delayPressOut = normalizeDelay(this._config.delayPressOut);
      if (delayPressOut > 0) {
        this._pressOutDelayTimeout = setTimeout(() => {
          onPressOut(event);
        }, delayPressOut);
      } else {
        onPressOut(event);
      }
    }
  }

  _createEventHandlers(): EventHandlers {
    const handlers = super._createEventHandlers();

    return {
      ...handlers,

      onBlur: (event) => {
        // The key is released on another element: end the press with no click
        if (this._pressKey != null) {
          this._keyPressOut(toPressEvent(event));
        }
        handlers.onBlur(event);
      },

      // A long touch opens the context menu, which would end the long press
      onContextMenu: (event) => {
        if (this._touchState !== 'NOT_RESPONDER' && this._config.onLongPress) {
          event.preventDefault();
        }
      },

      onKeyDown: (event) => {
        const { currentTarget, key } = event;
        const isEnter = key === 'Enter';
        const isButton = currentTarget.tagName === 'BUTTON';

        if (
          this._config.disabled === true ||
          this._isPressed() ||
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

        this._cancelPressOutDelayTimeout();
        this._pressKey = key;
        this._config.onPressIn?.(toPressEvent(event));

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

      onKeyUp: (event) => {
        const { currentTarget, key } = event;
        if (key !== this._pressKey) {
          return;
        }
        this._keyPressOut(toPressEvent(event));
        // Space clicks on release, as it does on a <button>
        if (key === ' ' && currentTarget.tagName !== 'BUTTON') {
          currentTarget.click();
        }
      },

      // The context menu that `onContextMenu` prevents does not end the press
      onResponderTerminationRequest: (event?: PressEvent) => {
        const nativeEvent = event?.nativeEvent;
        const isLongPressMenu =
          nativeEvent != null &&
          'type' in nativeEvent &&
          nativeEvent.type === 'contextmenu' &&
          this._config.onLongPress != null;
        return !isLongPressMenu && handlers.onResponderTerminationRequest();
      }
    };
  }

  getEventHandlers(): EventHandlers {
    return super.getEventHandlers() as EventHandlers;
  }
}

/**
 * Creates a persistent instance of `Pressability` that automatically configures
 * itself and resets. Accepts null `config` to support lazy initialization. Once
 * initialized, will not un-initialize until the component has been unmounted.
 *
 * In order to use `usePressability`, do the following:
 *
 *   const config = useMemo(...);
 *   const eventHandlers = usePressability(config);
 *   const pressableView = <View {...eventHandlers} />;
 *
 */
function usePressability(
  config: Nullable<PressabilityConfig>
): EventHandlers | null {
  const pressabilityRef = useRef<WebPressability | null>(null);
  if (config != null && pressabilityRef.current == null) {
    pressabilityRef.current = new WebPressability(config);
  }
  const pressability = pressabilityRef.current;

  // On the initial mount, this is a no-op. On updates, `pressability` will be
  // re-configured to use the new configuration.
  useInsertionEffect(() => {
    if (config != null && pressability != null) {
      pressability.configure(config);
    }
  }, [config, pressability]);

  // On unmount, reset pending state and timers inside `pressability`. This is
  // a separate effect because we do not want to reset when `config` changes.
  useInsertionEffect(() => {
    if (pressability != null) {
      return () => {
        pressability.reset();
      };
    }
  }, [pressability]);

  return pressability == null ? null : pressability.getEventHandlers();
}

export default usePressability satisfies typeof RN.usePressability;
