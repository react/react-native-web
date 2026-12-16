/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { KeyboardEvent, UIEvent } from 'react';
import type * as RN from 'react-native';

import type { ColorValue } from '../../types';
import type { TextStyle } from '../Text/types';
import type { ViewProps } from '../View/types';

export type TextInputStyle = TextStyle & {
  caretColor?: ColorValue;
  resize?: 'none' | 'vertical' | 'horizontal' | 'both';
};

type TextInputEvent = { nativeEvent: { text: string } };

export type TextInputProps = Omit<
  ViewProps,
  'dir' | 'onBlur' | 'onFocus' | 'style'
> & {
  autoCapitalize?: RN.AutoCapitalize;
  autoComplete?: RN.TextInputProps['autoComplete'];
  autoCorrect?: boolean;
  autoFocus?: boolean;
  caretHidden?: boolean;
  clearTextOnFocus?: boolean;
  defaultValue?: string;
  dir?: 'auto' | 'ltr' | 'rtl';
  disabled?: boolean;
  enterKeyHint?: RN.EnterKeyHintTypeOptions;
  inputAccessoryViewID?: string;
  inputMode?: RN.InputModeOptions;
  maxLength?: number;
  multiline?: boolean;
  onBlur?: (e: TextInputEvent) => void;
  onChange?: (e: TextInputEvent) => void;
  onChangeText?: (e: string) => void;
  onContentSizeChange?: (e: {
    nativeEvent: { contentSize: { height: number; width: number } };
  }) => void;
  onEndEditing?: (e: TextInputEvent) => void;
  onFocus?: (e: TextInputEvent) => void;
  onKeyPress?: (e: KeyboardEvent<HTMLElement>) => void;
  onSelectionChange?: (e: {
    nativeEvent: {
      selection: { start: number | null; end: number | null };
      text: string;
    };
  }) => void;
  onScroll?: (e: UIEvent<HTMLElement>) => void;
  onSubmitEditing?: (e: TextInputEvent) => void;
  placeholder?: string;
  placeholderTextColor?: ColorValue;
  readOnly?: boolean;
  rows?: number;
  secureTextEntry?: boolean;
  selectTextOnFocus?: boolean;
  selection?: {
    start: number;
    end?: number;
  };
  selectionColor?: ColorValue;
  showSoftInputOnFocus?: boolean;
  spellCheck?: boolean;
  style?: RN.StyleProp<TextInputStyle>;
  submitBehavior?: RN.SubmitBehavior;
  textAlign?: RN.TextInputProps['textAlign'];
  value?: string;
  editable?: boolean;
  keyboardType?:
    | 'default'
    | 'decimal-pad'
    | 'email-address'
    | 'number-pad'
    | 'numbers-and-punctuation'
    | 'numeric'
    | 'phone-pad'
    | 'search'
    | 'url'
    | 'web-search';
  numberOfLines?: number;
  returnKeyType?:
    | 'enter'
    | 'done'
    | 'go'
    | 'next'
    | 'previous'
    | 'search'
    | 'send';
};
