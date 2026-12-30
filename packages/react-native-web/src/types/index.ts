/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as RN from 'react-native';

// Wider than the `styleq` types, as these also accept styles which are localized
// before they are passed to `styleq`, e.g., `marginStart: ['left', 'right']`
export type CompiledStyle = {
  $$css: boolean | string;
  [key: string]: string | boolean;
};

type StylesArray<T> = T | ReadonlyArray<StylesArray<T>>;

export type Styles = StylesArray<
  CompiledStyle | Record<string, unknown> | false | '' | null | undefined
>;

export type NonEmptyReadonlyArray<T> = readonly [T, ...T[]];

export type Nullable<T> = T | null | undefined;

export type ColorValue = null | string;

export type LayoutEvent = {
  nativeEvent: {
    layout: RN.LayoutRectangle;
    target?: Element;
  };
  timeStamp: number;
};

export type TextLayoutLine = RN.TextLayoutEvent['nativeEvent']['lines'][number];

export type TextLayoutEvent = {
  nativeEvent: {
    lines: Array<TextLayoutLine>;
    target?: Element;
  };
  timeStamp: number;
};

// Mixin to HTMLElement that represents additions from `setPlatformMethods`
export interface PlatformMethods {
  blur: () => void;
  focus: () => void;
  measure: (callback: RN.MeasureOnSuccessCallback) => void;
  measureInWindow: (callback: RN.MeasureInWindowOnSuccessCallback) => void;
  measureLayout: (
    relativeToNativeNode: HTMLElement,
    onSuccess: RN.MeasureLayoutOnSuccessCallback,
    onFail: () => void
  ) => void;
  setNativeProps: (props: { [key: string]: unknown }) => void;
}

// Host element with the methods added by `setPlatformMethods`
export type HostNode = HTMLElement & PlatformMethods;
