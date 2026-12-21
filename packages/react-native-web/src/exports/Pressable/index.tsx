/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import {
  type ComponentRef,
  type FunctionComponent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  memo,
  useCallback,
  useMemo,
  useState
} from 'react';
import type * as RN from 'react-native';

import StyleSheet from '../StyleSheet';
import usePressability, { type EventHandlers } from '../usePressability';
import View, { type ViewProps } from '../View';

export type StateCallbackType = RN.PressableStateCallbackType &
  Readonly<{
    focused: boolean;
    hovered: boolean;
  }>;

type ViewStyleProp = ViewProps['style'];

type Props = Omit<
  ViewProps,
  'children' | 'onBlur' | 'onFocus' | 'style' | 'unstable_type'
> & {
  // Whether a scroll or another responder can cancel the press.
  cancelable?: RN.PressableProps['cancelable'];
  children?: ReactNode | ((state: StateCallbackType) => ReactNode);
  // Duration (in milliseconds) from hover start before `onHoverIn` is called.
  delayHoverIn?: RN.PressableProps['delayHoverIn'];
  // Duration (in milliseconds) from hover end before `onHoverOut` is called.
  delayHoverOut?: RN.PressableProps['delayHoverOut'];
  // Duration (in milliseconds) from `onPressIn` before `onLongPress` is called.
  delayLongPress?: number;
  // Duration (in milliseconds) from pointerdown before `onPressIn` is called.
  delayPressIn?: number;
  // Duration (in milliseconds) from pointerup before `onPressOut` is called.
  delayPressOut?: number;
  // Whether the press behavior is disabled.
  disabled?: boolean;
  // Extra distance outside the element where a press can start.
  hitSlop?: RN.PressableProps['hitSlop'];
  // Called when the view loses focus
  onBlur?: RN.PressableProps['onBlur'];
  // Called when the view receives focus
  onFocus?: RN.PressableProps['onFocus'];
  // Called when the view is hovered
  onHoverIn?: RN.PressableProps['onHoverIn'];
  // Called when the view is no longer hovered
  onHoverOut?: RN.PressableProps['onHoverOut'];
  // Called when this view's layout changes
  onLayout?: ViewProps['onLayout'];
  // Called when a long-tap gesture is detected.
  onLongPress?: RN.PressableProps['onLongPress'];
  // Called when a single tap gesture is detected.
  onPress?: RN.PressableProps['onPress'];
  // Called when a touch is engaged, before `onPress`.
  onPressIn?: RN.PressableProps['onPressIn'];
  // Called when a touch is moving, after `onPressIn`.
  onPressMove?: RN.PressableProps['onPressMove'];
  // Called when a touch is released, before `onPress`.
  onPressOut?: RN.PressableProps['onPressOut'];
  // Extra distance outside the hit slop where the press stays active.
  pressRetentionOffset?: RN.PressableProps['pressRetentionOffset'];
  // Ref to the underlying host view.
  ref?: Ref<ComponentRef<typeof View>>;
  // Style, or a function that receives the interaction state and returns a style.
  style?: ViewStyleProp | ((state: StateCallbackType) => ViewStyleProp);
  // The `type` attribute of the rendered element.
  type?: ViewProps['unstable_type'];
  /**
   * Used only for documentation or testing (e.g. snapshot testing).
   */
  testOnly_hovered?: boolean;
  testOnly_pressed?: boolean;
  // React Native name of `delayPressIn`.
  unstable_pressDelay?: RN.PressableProps['unstable_pressDelay'];
};

/**
 * Component used to build display components that should respond to whether the
 * component is currently pressed or not.
 */
function Pressable(props: Props): ReactNode {
  const {
    cancelable,
    children,
    delayHoverIn,
    delayHoverOut,
    delayLongPress,
    delayPressIn,
    delayPressOut,
    disabled,
    hitSlop,
    onBlur,
    onContextMenu,
    onFocus,
    onHoverIn,
    onHoverOut,
    onKeyDown,
    onKeyUp,
    onLongPress,
    onPress,
    onPressMove,
    onPressIn,
    onPressOut,
    pressRetentionOffset,
    ref,
    style,
    tabIndex,
    testOnly_hovered,
    testOnly_pressed,
    type,
    unstable_pressDelay,
    ...rest
  } = props;

  const [hovered, setHovered] = useForceableState(testOnly_hovered === true);
  const [focused, setFocused] = useForceableState(false);
  const [pressed, setPressed] = useForceableState(testOnly_pressed === true);

  const hasStateCallback =
    typeof children === 'function' || typeof style === 'function';

  const config = useMemo(
    () => ({
      cancelable,
      delayHoverIn,
      delayHoverOut,
      delayLongPress,
      delayPressIn: delayPressIn ?? unstable_pressDelay,
      delayPressOut,
      disabled,
      hitSlop,
      onBlur(event: RN.BlurEvent) {
        if (hasStateCallback) {
          setFocused(false);
        }
        onBlur?.(event);
      },
      onFocus(event: RN.FocusEvent) {
        if (hasStateCallback) {
          setFocused(true);
        }
        onFocus?.(event);
      },
      onHoverIn(event: RN.MouseEvent) {
        if (hasStateCallback) {
          setHovered(true);
        }
        onHoverIn?.(event);
      },
      onHoverOut(event: RN.MouseEvent) {
        if (hasStateCallback) {
          setHovered(false);
        }
        onHoverOut?.(event);
      },
      onLongPress,
      onPress,
      onPressIn(event: RN.GestureResponderEvent) {
        if (hasStateCallback) {
          setPressed(true);
        }
        onPressIn?.(event);
      },
      onPressMove,
      onPressOut(event: RN.GestureResponderEvent) {
        if (hasStateCallback) {
          setPressed(false);
        }
        onPressOut?.(event);
      },
      pressRectOffset: pressRetentionOffset
    }),
    [
      cancelable,
      delayHoverIn,
      delayHoverOut,
      delayLongPress,
      delayPressIn,
      delayPressOut,
      disabled,
      hasStateCallback,
      hitSlop,
      onBlur,
      onFocus,
      onHoverIn,
      onHoverOut,
      onLongPress,
      onPress,
      onPressIn,
      onPressMove,
      onPressOut,
      pressRetentionOffset,
      setFocused,
      setHovered,
      setPressed,
      unstable_pressDelay
    ]
  );

  const eventHandlers = usePressability(config) as EventHandlers;

  const {
    onContextMenu: onContextMenuPress,
    onKeyDown: onKeyDownPress,
    onKeyUp: onKeyUpPress
  } = eventHandlers;

  const interactionState = { hovered, focused, pressed };

  const contextMenuHandler = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      onContextMenuPress(e);
      onContextMenu?.(e);
    },
    [onContextMenu, onContextMenuPress]
  );

  const keyDownHandler = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      onKeyDownPress(e);
      onKeyDown?.(e);
    },
    [onKeyDown, onKeyDownPress]
  );

  const keyUpHandler = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      onKeyUpPress(e);
      onKeyUp?.(e);
    },
    [onKeyUp, onKeyUpPress]
  );

  let _tabIndex: ViewProps['tabIndex'];
  if (tabIndex !== undefined) {
    _tabIndex = tabIndex;
  } else {
    _tabIndex = disabled ? -1 : 0;
  }

  return (
    <View
      {...rest}
      {...(eventHandlers as unknown as ViewProps)}
      aria-disabled={disabled ?? rest['aria-disabled']}
      disabled={disabled}
      onContextMenu={contextMenuHandler}
      onKeyDown={keyDownHandler}
      onKeyUp={keyUpHandler}
      ref={ref}
      style={[
        disabled ? styles.disabled : styles.active,
        typeof style === 'function' ? style(interactionState) : style
      ]}
      tabIndex={_tabIndex}
      unstable_type={type}
    >
      {typeof children === 'function' ? children(interactionState) : children}
    </View>
  );
}

function useForceableState(
  forced: boolean
): [boolean, (value: boolean) => void] {
  const [bool, setBool] = useState(false);
  return [bool || forced, setBool];
}

const styles = StyleSheet.create({
  active: {
    cursor: 'pointer',
    touchAction: 'manipulation'
  },
  disabled: {
    pointerEvents: 'box-none'
  }
});

const MemoedPressable: FunctionComponent<Props> = memo(Pressable);
MemoedPressable.displayName = 'Pressable';

export default MemoedPressable;
