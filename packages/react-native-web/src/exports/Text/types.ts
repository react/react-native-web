/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { MouseEvent } from 'react';
import type * as RN from 'react-native';

import type { ColorValue, TextLayoutEvent } from '../../types';
import type { ViewProps, ViewStyle } from '../View/types';

type FontWeightValue =
  | 'normal'
  | 'bold'
  | '100'
  | '200'
  | '300'
  | '400'
  | '500'
  | '600'
  | '700'
  | '800'
  | '900';

export type TextStyle = ViewStyle & {
  color?: ColorValue;
  fontFamily?: string;
  fontFeatureSettings?: string;
  fontSize?: number | string;
  fontStyle?: RN.TextStyle['fontStyle'];
  fontWeight?: FontWeightValue;
  fontVariant?:
    | ReadonlyArray<
        | 'common-ligatures'
        | 'contextual'
        | 'discretionary-ligatures'
        | 'historical-ligatures'
        | 'lining-nums'
        | 'no-common-ligatures'
        | 'no-contextual'
        | 'no-discretionary-ligatures'
        | 'no-historical-ligatures'
        | 'oldstyle-nums'
        | 'proportional-nums'
        | 'small-caps'
        | 'stylistic-eight'
        | 'stylistic-eighteen'
        | 'stylistic-eleven'
        | 'stylistic-fifteen'
        | 'stylistic-five'
        | 'stylistic-four'
        | 'stylistic-fourteen'
        | 'stylistic-nine'
        | 'stylistic-nineteen'
        | 'stylistic-one'
        | 'stylistic-seven'
        | 'stylistic-seventeen'
        | 'stylistic-six'
        | 'stylistic-sixteen'
        | 'stylistic-ten'
        | 'stylistic-thirteen'
        | 'stylistic-three'
        | 'stylistic-twelve'
        | 'stylistic-twenty'
        | 'stylistic-two'
        | 'tabular-nums'
      >
    | string;
  hyphenateCharacter?: string;
  hyphens?: 'auto' | 'manual' | 'none';
  initialLetter?: number | string;
  letterSpacing?: number | string;
  lineClamp?: number;
  lineHeight?: number | string;
  rubyPosition?: 'alternate' | 'over' | 'under';
  textAlign?:
    | 'center'
    | 'end'
    | 'inherit'
    | 'justify'
    | 'justify-all'
    | 'left'
    | 'right'
    | 'start';
  textAlignVertical?: string;
  textDecorationColor?: ColorValue;
  textDecorationLine?: RN.TextStyle['textDecorationLine'];
  textDecorationStyle?: RN.TextStyle['textDecorationStyle'];
  textEmphasis?: string;
  textEmphasisColor?: ColorValue;
  textEmphasisPosition?: string;
  textEmphasisStyle?: string;
  textIndent?: number | string;
  textOverflow?: string;
  textRendering?:
    | 'auto'
    | 'geometricPrecision'
    | 'optimizeLegibility'
    | 'optimizeSpeed';
  textShadow?: string;
  textShadowColor?: ColorValue;
  textShadowOffset?: { width?: number; height?: number };
  textShadowRadius?: number;
  textSizeAdjust?: string;
  textTransform?: RN.TextStyle['textTransform'];
  unicodeBidi?:
    | 'normal'
    | 'bidi-override'
    | 'embed'
    | 'isolate'
    | 'isolate-override'
    | 'plaintext';
  userSelect?: 'none' | 'text';
  verticalAlign?: string;
  whiteSpace?: string;
  wordBreak?: 'normal' | 'break-all' | 'break-word' | 'keep-all';
  wordWrap?: string;
  writingDirection?: RN.TextStyle['writingDirection'];
  /* @platform web */
  MozOsxFontSmoothing?: string;
  WebkitFontSmoothing?: string;
};

export type TextProps = Omit<ViewProps, 'dir' | 'style'> & {
  accessibilityRole?:
    | 'button'
    | 'header'
    | 'heading'
    | 'label'
    | 'link'
    | 'listitem'
    | 'none'
    | 'text';
  dir?: 'auto' | 'ltr' | 'rtl';
  ellipsizeMode?: RN.TextProps['ellipsizeMode'];
  numberOfLines?: number;
  role?:
    | 'button'
    | 'header'
    | 'heading'
    | 'label'
    | 'link'
    | 'listitem'
    | 'none'
    | 'text';
  style?: RN.StyleProp<TextStyle>;
  testID?: string;
  onPress?: (e: MouseEvent<HTMLElement>) => void;
  onTextLayout?: (e: TextLayoutEvent) => void;
  selectable?: boolean;
};
