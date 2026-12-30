/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as RN from 'react-native';

import type { StyleValue } from '../exports/StyleSheet/compiler/normalizeValue';
import type { ColorValue } from './index';

/**
 * Animations and transitions
 */

type AnimationDirection =
  | 'alternate'
  | 'alternate-reverse'
  | 'normal'
  | 'reverse';
type AnimationFillMode = 'none' | 'forwards' | 'backwards' | 'both';
type AnimationIterationCount = number | 'infinite';
type AnimationKeyframes =
  | string
  | Readonly<Record<string, Readonly<Record<string, StyleValue>>>>;
type AnimationPlayState = 'paused' | 'running';

export type AnimationStyles = {
  animationDelay?: string | Array<string>;
  animationDirection?: AnimationDirection | Array<AnimationDirection>;
  animationDuration?: string | Array<string>;
  animationFillMode?: AnimationFillMode | Array<AnimationFillMode>;
  animationIterationCount?:
    | AnimationIterationCount
    | Array<AnimationIterationCount>;
  animationKeyframes?: AnimationKeyframes | ReadonlyArray<AnimationKeyframes>;
  animationPlayState?: AnimationPlayState | Array<AnimationPlayState>;
  animationTimingFunction?: string | Array<string>;
  transitionDelay?: string | Array<string>;
  transitionDuration?: string | Array<string>;
  transitionProperty?: string | Array<string>;
  transitionTimingFunction?: string | Array<string>;
};

/**
 * Border
 */

type BorderRadiusValue = number | string;
type BorderStyleValue = NonNullable<RN.ViewStyle['borderStyle']>;

export type BorderStyles = {
  // color
  borderColor?: ColorValue;
  borderBlockColor?: ColorValue;
  borderBlockEndColor?: ColorValue;
  borderBlockStartColor?: ColorValue;
  borderBottomColor?: ColorValue;
  borderEndColor?: ColorValue;
  borderInlineColor?: ColorValue;
  borderInlineEndColor?: ColorValue;
  borderInlineStartColor?: ColorValue;
  borderLeftColor?: ColorValue;
  borderRightColor?: ColorValue;
  borderStartColor?: ColorValue;
  borderTopColor?: ColorValue;
  // radius
  borderRadius?: BorderRadiusValue;
  borderBottomEndRadius?: BorderRadiusValue;
  borderBottomLeftRadius?: BorderRadiusValue;
  borderBottomRightRadius?: BorderRadiusValue;
  borderBottomStartRadius?: BorderRadiusValue;
  borderEndEndRadius?: BorderRadiusValue;
  borderEndStartRadius?: BorderRadiusValue;
  borderStartEndRadius?: BorderRadiusValue;
  borderStartStartRadius?: BorderRadiusValue;
  borderTopEndRadius?: BorderRadiusValue;
  borderTopLeftRadius?: BorderRadiusValue;
  borderTopRightRadius?: BorderRadiusValue;
  borderTopStartRadius?: BorderRadiusValue;
  // style
  borderStyle?: BorderStyleValue;
  borderBlockStyle?: BorderStyleValue;
  borderBlockEndStyle?: BorderStyleValue;
  borderBlockStartStyle?: BorderStyleValue;
  borderBottomStyle?: BorderStyleValue;
  borderInlineStyle?: BorderStyleValue;
  borderInlineEndStyle?: BorderStyleValue;
  borderInlineStartStyle?: BorderStyleValue;
  borderLeftStyle?: BorderStyleValue;
  borderRightStyle?: BorderStyleValue;
  borderTopStyle?: BorderStyleValue;
};

/**
 * Interactions
 */

type CursorValue =
  | 'alias'
  | 'all-scroll'
  | 'auto'
  | 'cell'
  | 'context-menu'
  | 'copy'
  | 'crosshair'
  | 'default'
  | 'grab'
  | 'grabbing'
  | 'help'
  | 'pointer'
  | 'progress'
  | 'wait'
  | 'text'
  | 'vertical-text'
  | 'move'
  | 'none'
  | 'no-drop'
  | 'not-allowed'
  | 'zoom-in'
  | 'zoom-out'
  // resize
  | 'col-resize'
  | 'e-resize'
  | 'ew-resize'
  | 'n-resize'
  | 'ne-resize'
  | 'ns-resize'
  | 'nw-resize'
  | 'row-resize'
  | 's-resize'
  | 'se-resize'
  | 'sw-resize'
  | 'w-resize'
  | 'nesw-resize'
  | 'nwse-resize';

type TouchActionValue =
  | 'auto'
  | 'inherit'
  | 'manipulation'
  | 'none'
  | 'pan-down'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'pan-x'
  | 'pan-y'
  | 'pinch-zoom';

type UserSelect = 'all' | 'auto' | 'contain' | 'none' | 'text';

export type InteractionStyles = {
  // https://developer.mozilla.org/en-US/docs/Web/CSS/cursor#Formal_syntax
  cursor?: CursorValue;
  // https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action#Formal_syntax
  touchAction?: TouchActionValue;
  // https://developer.mozilla.org/en-US/docs/Web/CSS/user-select#Formal_syntax_2
  userSelect?: UserSelect;
  willChange?: string;
};

/**
 * Layout
 */

type OverflowValue = 'auto' | 'hidden' | 'scroll' | 'visible';
type VisiblilityValue = 'hidden' | 'visible';

export type LayoutStyles = {
  alignContent?: RN.ViewStyle['alignContent'];
  alignItems?: RN.ViewStyle['alignItems'];
  alignSelf?: RN.ViewStyle['alignSelf'];
  aspectRatio?: number | string;
  backfaceVisibility?: RN.ViewStyle['backfaceVisibility'];
  borderWidth?: RN.DimensionValue;
  borderBlockWidth?: RN.DimensionValue;
  borderBlockEndWidth?: RN.DimensionValue;
  borderBlockStartWidth?: RN.DimensionValue;
  borderBottomWidth?: RN.DimensionValue;
  borderInlineWidth?: RN.DimensionValue;
  borderInlineEndWidth?: RN.DimensionValue;
  borderInlineStartWidth?: RN.DimensionValue;
  borderLeftWidth?: RN.DimensionValue;
  borderRightWidth?: RN.DimensionValue;
  borderTopWidth?: RN.DimensionValue;
  bottom?: RN.DimensionValue;
  boxSizing?: 'border-box' | 'content-box' | 'padding-box';
  columnGap?: RN.DimensionValue;
  direction?: RN.ViewStyle['direction'];
  display?: string;
  flex?: number;
  flexBasis?: RN.DimensionValue;
  flexDirection?: RN.ViewStyle['flexDirection'];
  flexGrow?: number;
  flexShrink?: number;
  flexWrap?: RN.ViewStyle['flexWrap'];
  gap?: RN.DimensionValue;
  height?: RN.DimensionValue;
  inset?: RN.DimensionValue;
  insetBlock?: RN.DimensionValue;
  insetBlockEnd?: RN.DimensionValue;
  insetBlockStart?: RN.DimensionValue;
  insetInline?: RN.DimensionValue;
  insetInlineEnd?: RN.DimensionValue;
  insetInlineStart?: RN.DimensionValue;
  justifyContent?: RN.ViewStyle['justifyContent'];
  left?: RN.DimensionValue;
  margin?: RN.DimensionValue;
  marginBlock?: RN.DimensionValue;
  marginBlockEnd?: RN.DimensionValue;
  marginBlockStart?: RN.DimensionValue;
  marginBottom?: RN.DimensionValue;
  marginInline?: RN.DimensionValue;
  marginInlineEnd?: RN.DimensionValue;
  marginInlineStart?: RN.DimensionValue;
  marginLeft?: RN.DimensionValue;
  marginRight?: RN.DimensionValue;
  marginTop?: RN.DimensionValue;
  maxHeight?: RN.DimensionValue;
  maxWidth?: RN.DimensionValue;
  minHeight?: RN.DimensionValue;
  minWidth?: RN.DimensionValue;
  order?: number;
  overflow?: OverflowValue;
  overflowX?: OverflowValue;
  overflowY?: OverflowValue;
  padding?: RN.DimensionValue;
  paddingBlock?: RN.DimensionValue;
  paddingBlockEnd?: RN.DimensionValue;
  paddingBlockStart?: RN.DimensionValue;
  paddingBottom?: RN.DimensionValue;
  paddingInline?: RN.DimensionValue;
  paddingInlineEnd?: RN.DimensionValue;
  paddingInlineStart?: RN.DimensionValue;
  paddingLeft?: RN.DimensionValue;
  paddingRight?: RN.DimensionValue;
  paddingTop?: RN.DimensionValue;
  position?: 'absolute' | 'fixed' | 'relative' | 'static' | 'sticky';
  right?: RN.DimensionValue;
  rowGap?: RN.DimensionValue;
  top?: RN.DimensionValue;
  visibility?: VisiblilityValue;
  width?: RN.DimensionValue;
  zIndex?: number;
  /**
   * @platform web
   */
  gridAutoColumns?: string;
  gridAutoFlow?: string;
  gridAutoRows?: string;
  gridColumnEnd?: string;
  gridColumnGap?: string;
  gridColumnStart?: string;
  gridRowEnd?: string;
  gridRowGap?: string;
  gridRowStart?: string;
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  gridTemplateAreas?: string;
  borderEndWidth?: RN.DimensionValue;
  borderStartWidth?: RN.DimensionValue;
  end?: RN.DimensionValue;
  marginHorizontal?: RN.DimensionValue;
  marginEnd?: RN.DimensionValue;
  marginStart?: RN.DimensionValue;
  marginVertical?: RN.DimensionValue;
  paddingHorizontal?: RN.DimensionValue;
  paddingStart?: RN.DimensionValue;
  paddingEnd?: RN.DimensionValue;
  paddingVertical?: RN.DimensionValue;
  start?: RN.DimensionValue;
};

/**
 * Shadows
 */

export type ShadowStyles = {
  shadowColor?: ColorValue;
  shadowOffset?: {
    width?: RN.DimensionValue;
    height?: RN.DimensionValue;
  };
  shadowOpacity?: number;
  shadowRadius?: RN.DimensionValue;
};

/**
 * Transforms
 */

export type TransformStyles = {
  perspective?: number | string;
  perspectiveOrigin?: string;
  transform?:
    | string
    | Array<
        | { readonly matrix: ReadonlyArray<number> }
        | { readonly perspective: number | string }
        | { readonly rotate: string }
        | { readonly rotateX: string }
        | { readonly rotateY: string }
        | { readonly rotateZ: string }
        | { readonly scale: number }
        | { readonly scaleX: number }
        | { readonly scaleY: number }
        | { readonly scaleZ: number }
        | { readonly scale3d: string }
        | { readonly skewX: string }
        | { readonly skewY: string }
        | {
            readonly translate:
              | readonly [number | string, number | string]
              | readonly [number | string, number | string, number | string];
          }
        | { readonly translateX: number | string }
        | { readonly translateY: number | string }
        | { readonly translateZ: number | string }
        | { readonly translate3d: string }
      >;
  transformOrigin?: string | Array<number | string>;
  transformStyle?: 'flat' | 'preserve-3d';
};
