/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import {
  type FunctionComponent,
  type ReactNode,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type * as RN from 'react-native';

import type { Nullable } from '../../types';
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
    style?: ViewStyle;
  }
>;

/**
 * A wrapper for making views respond properly to touches.
 * On press down, the opacity of the wrapped view is decreased, dimming it.
 */
function TouchableOpacity(props: Props): ReactNode {
  const {
    activeOpacity,
    delayPressIn,
    delayPressOut,
    delayLongPress,
    disabled,
    focusable,
    hitSlop,
    onBlur,
    onFocus,
    onLongPress,
    onPress,
    onPressIn,
    onPressOut,
    pressRetentionOffset,
    rejectResponderTermination,
    style,
    type,
    ...rest
  } = props;

  const [duration, setDuration] = useState('0s');
  const [opacityOverride, setOpacityOverride] =
    useState<Nullable<number>>(null);

  const setOpacityTo = useCallback(
    (value: Nullable<number>, duration: number) => {
      setOpacityOverride(value);
      setDuration(duration ? `${duration / 1000}s` : '0s');
    },
    [setOpacityOverride, setDuration]
  );

  const setOpacityActive = useCallback(
    (duration: number) => {
      setOpacityTo(activeOpacity ?? 0.2, duration);
    },
    [activeOpacity, setOpacityTo]
  );

  const setOpacityInactive = useCallback(
    (duration: number) => {
      setOpacityTo(null, duration);
    },
    [setOpacityTo]
  );

  const isDisabled =
    disabled ?? rest['aria-disabled'] ?? rest.accessibilityState?.disabled;

  // As in React Native, the opacity resets when `disabled` or the style
  // opacity changes
  const styleOpacity = StyleSheet.flatten(style)?.opacity;
  const resetKeyRef = useRef({ disabled, styleOpacity });
  useEffect(() => {
    const resetKey = resetKeyRef.current;
    if (
      resetKey.disabled !== disabled ||
      resetKey.styleOpacity !== styleOpacity
    ) {
      resetKeyRef.current = { disabled, styleOpacity };
      setOpacityInactive(250);
    }
  }, [disabled, setOpacityInactive, styleOpacity]);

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
      onPress,
      onPressIn(event: RN.GestureResponderEvent) {
        setOpacityActive(
          event.dispatchConfig.registrationName === 'onResponderGrant' ? 0 : 150
        );
        onPressIn?.(event);
      },
      onPressOut(event: RN.GestureResponderEvent) {
        setOpacityInactive(250);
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
      setOpacityActive,
      setOpacityInactive
    ]
  );

  const eventHandlers = usePressability(config) as EventHandlers;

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
        !isDisabled && styles.actionable,
        style,
        opacityOverride != null && { opacity: opacityOverride },
        { transitionDuration: duration }
      ]}
      unstable_type={type}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    transitionProperty: 'opacity',
    transitionDuration: '0.15s',
    // Easing.inOut(Easing.quad), as in React Native
    transitionTimingFunction: 'cubic-bezier(0.455, 0.03, 0.515, 0.955)',
    userSelect: 'none'
  },
  actionable: {
    cursor: 'pointer',
    touchAction: 'manipulation'
  }
});

const MemoedTouchableOpacity: FunctionComponent<Props> = memo(TouchableOpacity);
MemoedTouchableOpacity.displayName = 'TouchableOpacity';

export default MemoedTouchableOpacity;
