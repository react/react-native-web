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
  type Ref,
  Children,
  cloneElement,
  memo,
  useMemo
} from 'react';
import type * as RN from 'react-native';

import * as forwardedProps from '../../modules/forwardedProps';
import pick from '../../modules/pick';
import useMergeRefs from '../../modules/useMergeRefs';
import type { PlatformMethods } from '../../types';
import usePressability, { type EventHandlers } from '../usePressability';
import type { ViewProps } from '../View';
import type { AccessibilityProps } from '../View/types';

export type Props = Readonly<
  AccessibilityProps & {
    children?: ReactNode;
    delayLongPress?: number;
    delayPressIn?: number;
    delayPressOut?: number;
    disabled?: boolean;
    focusable?: boolean;
    // Extra distance outside the element where the press can be released.
    hitSlop?: RN.TouchableWithoutFeedbackProps['hitSlop'];
    id?: ViewProps['id'];
    nativeID?: ViewProps['nativeID'];
    onBlur?: RN.TouchableWithoutFeedbackProps['onBlur'];
    onFocus?: RN.TouchableWithoutFeedbackProps['onFocus'];
    onLayout?: ViewProps['onLayout'];
    onLongPress?: RN.TouchableWithoutFeedbackProps['onLongPress'];
    onPress?: RN.TouchableWithoutFeedbackProps['onPress'];
    onPressIn?: RN.TouchableWithoutFeedbackProps['onPressIn'];
    onPressOut?: RN.TouchableWithoutFeedbackProps['onPressOut'];
    // Extra distance outside the hit slop where the press stays active.
    pressRetentionOffset?: RN.TouchableWithoutFeedbackProps['pressRetentionOffset'];
    ref?: Ref<HTMLElement & PlatformMethods>;
    rejectResponderTermination?: boolean;
    testID?: ViewProps['testID'];
    title?: ViewProps['title'];
    type?: ViewProps['unstable_type'];
  }
>;

const forwardPropsList = new Set([
  ...forwardedProps.accessibilityProps,
  'children',
  'disabled',
  'focusable',
  'id',
  'nativeID',
  'onLayout',
  'testID',
  'title'
]);

function TouchableWithoutFeedback(props: Props): ReactNode {
  const {
    delayPressIn,
    delayPressOut,
    delayLongPress,
    disabled,
    hitSlop,
    onBlur,
    onFocus,
    onLongPress,
    onPress,
    onPressIn,
    onPressOut,
    pressRetentionOffset,
    ref,
    rejectResponderTermination,
    type
  } = props;

  const config = useMemo(
    () => ({
      cancelable: !rejectResponderTermination,
      disabled,
      delayLongPress,
      delayPressIn,
      delayPressOut,
      hitSlop,
      minPressDuration: 0,
      onBlur,
      onFocus,
      onLongPress,
      onPress,
      onPressIn,
      onPressOut,
      pressRectOffset: pressRetentionOffset
    }),
    [
      hitSlop,
      pressRetentionOffset,
      disabled,
      onBlur,
      onFocus,
      delayPressIn,
      delayPressOut,
      delayLongPress,
      onLongPress,
      onPress,
      onPressIn,
      onPressOut,
      rejectResponderTermination
    ]
  );

  const eventHandlers = usePressability(config) as EventHandlers;

  const element = Children.only(props.children) as ReactElement<{
    'aria-disabled'?: AccessibilityProps['aria-disabled'];
    children?: ReactNode;
    ref?: Props['ref'];
    [key: string]: unknown;
  }>;

  const children = [element.props.children];
  const supportedProps = pick(props, forwardPropsList);

  supportedProps['aria-disabled'] =
    disabled ??
    props['aria-disabled'] ??
    props.accessibilityState?.disabled ??
    element.props['aria-disabled'];

  if (type != null) {
    supportedProps[
      typeof element.type === 'string' ? 'type' : 'unstable_type'
    ] = type;
  }

  supportedProps.focusable = isFocusable(props);
  supportedProps.ref = useMergeRefs(ref, element.props.ref);

  return cloneElement(
    element,
    { ...supportedProps, ...eventHandlers },
    ...children
  );
}

// As in React Native, a touchable with no `onPress` is not focusable
export function isFocusable({ disabled, focusable, onPress }: Props): boolean {
  return focusable !== false && onPress !== undefined && !disabled;
}

const MemoedTouchableWithoutFeedback: FunctionComponent<Props> = memo(
  TouchableWithoutFeedback
);
MemoedTouchableWithoutFeedback.displayName = 'TouchableWithoutFeedback';

export default MemoedTouchableWithoutFeedback;
