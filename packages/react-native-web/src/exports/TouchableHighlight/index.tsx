/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import {
  type FunctionComponent,
  type ReactElement,
  type ReactNode,
  Children,
  cloneElement,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type * as RN from 'react-native';

import type { ColorValue, Nullable } from '../../types';
import StyleSheet from '../StyleSheet';
import {
  type Props as TouchableWithoutFeedbackProps,
  isFocusable
} from '../TouchableWithoutFeedback';
import usePressability, { type EventHandlers } from '../usePressability';
import View, { type ViewProps } from '../View';

type ViewStyle = ViewProps['style'];

type Props = Readonly<
  TouchableWithoutFeedbackProps & {
    activeOpacity?: number;
    onHideUnderlay?: () => void;
    onShowUnderlay?: () => void;
    style?: ViewStyle;
    testOnly_pressed?: boolean;
    underlayColor?: ColorValue;
  }
>;

type ExtraStyles = Readonly<{
  child: ViewStyle;
  underlay: ViewStyle;
}>;

function createExtraStyles(
  activeOpacity: Nullable<number>,
  underlayColor: Nullable<ColorValue>
): ExtraStyles {
  return {
    child: { opacity: activeOpacity ?? 0.85 },
    underlay: {
      backgroundColor: underlayColor === undefined ? 'black' : underlayColor
    }
  };
}

function hasPressHandler(props: Props): boolean {
  return (
    props.onPress != null ||
    props.onPressIn != null ||
    props.onPressOut != null ||
    props.onLongPress != null
  );
}

/**
 * A wrapper for making views respond properly to touches.
 * On press down, the opacity of the wrapped view is decreased, which allows
 * the underlay color to show through, darkening or tinting the view.
 *
 * The underlay comes from wrapping the child in a new View, which can affect
 * layout, and sometimes cause unwanted visual artifacts if not used correctly,
 * for example if the backgroundColor of the wrapped view isn't explicitly set
 * to an opaque color.
 *
 * TouchableHighlight must have one child (not zero or more than one).
 * If you wish to have several child components, wrap them in a View.
 */
function TouchableHighlight(props: Props): ReactNode {
  const {
    activeOpacity,
    children,
    delayPressIn,
    delayPressOut,
    delayLongPress,
    disabled,
    focusable,
    hitSlop,
    onBlur,
    onFocus,
    onHideUnderlay,
    onLongPress,
    onPress,
    onPressIn,
    onPressOut,
    onShowUnderlay,
    pressRetentionOffset,
    rejectResponderTermination,
    style,
    testOnly_pressed,
    type,
    underlayColor,
    ...rest
  } = props;

  const [extraStyles, setExtraStyles] = useState(
    testOnly_pressed === true
      ? createExtraStyles(activeOpacity, underlayColor)
      : null
  );

  const showUnderlay = useCallback(() => {
    if (!hasPressHandler(props)) {
      return;
    }
    setExtraStyles(createExtraStyles(activeOpacity, underlayColor));
    if (onShowUnderlay != null) {
      onShowUnderlay();
    }
  }, [activeOpacity, onShowUnderlay, props, underlayColor]);

  const hideUnderlay = useCallback(() => {
    if (testOnly_pressed === true) {
      return;
    }
    if (hasPressHandler(props)) {
      setExtraStyles(null);
      if (onHideUnderlay != null) {
        onHideUnderlay();
      }
    }
  }, [onHideUnderlay, props, testOnly_pressed]);

  // As in React Native, a press shows the underlay until `delayPressOut` ends,
  // even if it was released before `onPressIn`
  const hideTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current != null) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, []);

  const isDisabled = disabled ?? rest.accessibilityState?.disabled;

  const config = useMemo(
    () => ({
      cancelable: !rejectResponderTermination,
      disabled: isDisabled,
      delayLongPress,
      delayPressIn,
      delayPressOut,
      hitSlop,
      minPressDuration: 0,
      onBlur,
      onFocus,
      onLongPress,
      onPress(event: RN.GestureResponderEvent) {
        if (hideTimeoutRef.current != null) {
          clearTimeout(hideTimeoutRef.current);
        }
        showUnderlay();
        hideTimeoutRef.current = setTimeout(hideUnderlay, delayPressOut ?? 0);
        onPress?.(event);
      },
      onPressIn(event: RN.GestureResponderEvent) {
        if (hideTimeoutRef.current != null) {
          clearTimeout(hideTimeoutRef.current);
          hideTimeoutRef.current = null;
        }
        showUnderlay();
        onPressIn?.(event);
      },
      onPressOut(event: RN.GestureResponderEvent) {
        if (hideTimeoutRef.current == null) {
          hideUnderlay();
        }
        onPressOut?.(event);
      },
      pressRectOffset: pressRetentionOffset
    }),
    [
      delayLongPress,
      delayPressIn,
      delayPressOut,
      hitSlop,
      isDisabled,
      onBlur,
      onFocus,
      onLongPress,
      onPress,
      onPressIn,
      onPressOut,
      pressRetentionOffset,
      rejectResponderTermination,
      showUnderlay,
      hideUnderlay
    ]
  );

  const eventHandlers = usePressability(config) as EventHandlers;

  const child = Children.only(children) as ReactElement<{
    style?: ViewStyle;
  }>;

  return (
    <View
      {...rest}
      {...(eventHandlers as unknown as ViewProps)}
      aria-disabled={disabled ?? rest['aria-disabled']}
      disabled={disabled}
      focusable={isFocusable({ disabled, focusable, onPress })}
      pointerEvents={isDisabled ? 'box-none' : undefined}
      style={[
        styles.root,
        style,
        !isDisabled && styles.actionable,
        extraStyles?.underlay
      ]}
      unstable_type={type}
    >
      {cloneElement(child, {
        style: [child.props.style, extraStyles?.child]
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    userSelect: 'none'
  },
  actionable: {
    cursor: 'pointer',
    touchAction: 'manipulation'
  }
});

const MemoedTouchableHighlight: FunctionComponent<Props> =
  memo(TouchableHighlight);
MemoedTouchableHighlight.displayName = 'TouchableHighlight';

export default MemoedTouchableHighlight;
