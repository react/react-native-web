/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { act, fireEvent, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { type ComponentProps, createRef } from 'react';
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  type MockInstance,
  test,
  vi
} from 'vitest';

import TextInput from '..';
import View from '../../View';
import type { TextInputNode } from '../types';

function findInput(container: HTMLElement) {
  return container.querySelector('input') as HTMLInputElement;
}

function findTextArea(container: HTMLElement) {
  return container.querySelector('textarea') as HTMLTextAreaElement;
}

function keydown({
  preventDefault,
  ...init
}: KeyboardEventInit & { preventDefault?: () => void }) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init
  });
  if (preventDefault != null) {
    event.preventDefault = preventDefault;
  }
  return event;
}

describe('components/TextInput', () => {
  describe('prop "autoComplete"', () => {
    test('default value', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input.hasAttribute('autoComplete')).toBe(false);
    });

    test('React Native value is mapped to HTML value', () => {
      const { container } = render(<TextInput autoComplete="birthdate-day" />);
      const input = findInput(container);
      expect(input.getAttribute('autoComplete')).toEqual('bday-day');
    });
  });

  describe('prop "autoFocus"', () => {
    test('value "false"', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(document.activeElement).not.toBe(input);
    });

    test('value "true"', () => {
      const { container } = render(<TextInput autoFocus />);
      const input = findInput(container);
      expect(document.activeElement).toBe(input);
    });

    test('multiline puts the caret at the end', () => {
      const { container } = render(
        <TextInput autoFocus defaultValue="hello" multiline />
      );
      const textarea = findTextArea(container);
      expect(document.activeElement).toBe(textarea);
      expect(textarea.selectionStart).toBe(5);
      expect(textarea.selectionEnd).toBe(5);
    });

    test('multiline keeps the "selection" prop', () => {
      const { container } = render(
        <TextInput
          autoFocus
          defaultValue="hello"
          multiline
          selection={{ start: 1, end: 2 }}
        />
      );
      const textarea = findTextArea(container);
      expect(textarea.selectionStart).toBe(1);
      expect(textarea.selectionEnd).toBe(2);
    });
  });

  describe('prop "caretHidden"', () => {
    test('value "true"', () => {
      const { container } = render(<TextInput caretHidden />);
      const style = window.getComputedStyle(
        container.firstChild as HTMLElement
      );
      expect(style.caretColor).toEqual('rgba(0, 0, 0, 0)');
    });
  });

  describe('prop "clearTextOnFocus"', () => {
    const defaultValue = 'defaultValue';

    test('value "false"', () => {
      const { container } = render(<TextInput defaultValue={defaultValue} />);
      const input = findInput(container);
      input.focus();
      expect(input.value).toEqual(defaultValue);
    });

    test('value "true"', () => {
      const { container } = render(
        <TextInput clearTextOnFocus defaultValue={defaultValue} />
      );
      const input = findInput(container);
      input.focus();
      expect(input.value).toEqual('');
    });
  });

  test('prop "defaultValue"', () => {
    const defaultValue = 'defaultValue';
    const { container } = render(<TextInput defaultValue={defaultValue} />);
    const input = findInput(container);
    expect(input.value).toEqual(defaultValue);
  });

  describe('prop "disabled"', () => {
    test('value "false"', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input.disabled).toBe(false);
    });

    test('value "true"', () => {
      const { container } = render(<TextInput disabled={true} />);
      const input = findInput(container);
      expect(input.disabled).toBe(true);
    });
  });

  describe('prop "editable"', () => {
    test('value "true"', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input.readOnly).toBe(false);
    });

    test('value "false"', () => {
      const { container } = render(<TextInput editable={false} />);
      const input = findInput(container);
      expect(input.readOnly).toBe(true);
    });
  });

  describe('prop "inputMode"', () => {
    test.for(['email', 'search', 'tel', 'url'] as const)(
      'value "%s"',
      (inputMode) => {
        const { container } = render(<TextInput inputMode={inputMode} />);
        const input = findInput(container);
        expect(input.inputMode).toBe(inputMode);
        expect(input.type).toBe(inputMode);
      }
    );

    test.for(['decimal', 'none', 'numeric', 'text'] as const)(
      'value "%s"',
      (inputMode) => {
        const { container } = render(<TextInput inputMode={inputMode} />);
        const input = findInput(container);
        expect(input.inputMode).toBe(inputMode);
        expect(input.type).toBe('text');
      }
    );
  });

  describe('prop "keyboardType"', () => {
    test.for([
      ['default', 'text'],
      ['email-address', 'email'],
      ['phone-pad', 'tel'],
      ['url', 'url']
    ] as const)('value "%s"', ([keyboardType, type]) => {
      const { container } = render(<TextInput keyboardType={keyboardType} />);
      expect(findInput(container).type).toBe(type);
    });

    test.for([
      ['decimal-pad', 'decimal'],
      ['number-pad', 'numeric'],
      ['numeric', 'numeric']
    ] as const)('value "%s"', ([keyboardType, inputMode]) => {
      const { container } = render(<TextInput keyboardType={keyboardType} />);
      expect(findInput(container).inputMode).toBe(inputMode);
    });
  });

  test('prop "maxLength"', () => {
    let { container } = render(<TextInput />);
    let input = findInput(container);
    expect(input.getAttribute('maxLength')).toBeNull();

    ({ container } = render(<TextInput maxLength={10} />));
    input = findInput(container);
    expect(input.getAttribute('maxLength')).toEqual('10');
  });

  describe('prop "multiline"', () => {
    test('value "false"', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input).not.toBeNull();
    });

    test('value "true"', () => {
      const { container } = render(<TextInput multiline />);
      const textarea = findTextArea(container);
      expect(textarea).not.toBeNull();
    });
  });

  describe('prop "numberOfLines"', () => {
    test('without "multiline"', () => {
      const { container } = render(<TextInput numberOfLines={2} />);
      const input = findInput(container);
      const textarea = findTextArea(container);
      expect(input).not.toBeNull();
      expect(textarea).toBeNull();
    });

    test('with "multiline"', () => {
      const { container } = render(<TextInput multiline numberOfLines={3} />);
      const textarea = findTextArea(container);
      expect(textarea.getAttribute('rows')).toEqual('3');
    });

    test('with "multiline" defaults to 1 row', () => {
      const { container } = render(<TextInput multiline />);
      const textarea = findTextArea(container);
      expect(textarea.getAttribute('rows')).toEqual('1');
    });
  });

  test('prop "onBlur"', () => {
    const onBlur = vi.fn();
    const ref = createRef<TextInputNode>();
    render(<TextInput onBlur={onBlur} ref={ref} />);
    domEvent.focus(ref.current);
    domEvent.focus(document.body, { relatedTarget: ref.current });
    expect(onBlur).toHaveBeenCalledOnce();
    expect(TextInput.State.currentlyFocusedField()).toBeNull();
  });

  test('prop "onChange"', () => {
    const onChange = vi.fn();
    const { container } = render(<TextInput onChange={onChange} />);
    const input = findInput(container);
    fireEvent.change(input, { target: { value: 'a' } });
    expect(onChange).toHaveBeenCalledOnce();
  });

  describe('prop "onContentSizeChange"', () => {
    // jsdom has no layout, so report a height that only depends on the
    // content (like a zero-height textarea would) and no width.
    let scrollHeight: MockInstance<() => number>;
    beforeEach(() => {
      scrollHeight = vi
        .spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get')
        .mockImplementation(function (this: HTMLTextAreaElement) {
          return this.style.height === '0px'
            ? this.value.split('\n').length * 10
            : 0;
        });
    });
    afterEach(() => {
      scrollHeight.mockRestore();
    });

    test('is called when the content shrinks', () => {
      const onContentSizeChange = vi.fn();
      const { container } = render(
        <TextInput
          multiline
          onContentSizeChange={onContentSizeChange}
          style={{ height: 100 }}
        />
      );
      const textarea = findTextArea(container);
      expect(onContentSizeChange).toHaveBeenCalledOnce();
      expect(onContentSizeChange).toHaveBeenLastCalledWith({
        nativeEvent: { contentSize: { height: 10, width: 0 } }
      });
      fireEvent.change(textarea, { target: { value: 'a\nb\nc' } });
      expect(onContentSizeChange).toHaveBeenCalledTimes(2);
      expect(onContentSizeChange).toHaveBeenLastCalledWith({
        nativeEvent: { contentSize: { height: 30, width: 0 } }
      });
      fireEvent.change(textarea, { target: { value: 'a' } });
      expect(onContentSizeChange).toHaveBeenCalledTimes(3);
      expect(onContentSizeChange).toHaveBeenLastCalledWith({
        nativeEvent: { contentSize: { height: 10, width: 0 } }
      });
      // the textarea itself is left untouched
      expect(textarea.style.height).toBe('100px');
      expect(container.querySelectorAll('textarea')).toHaveLength(1);
    });
  });

  test('prop "onChangeText"', () => {
    const onChangeText = vi.fn();
    const { container } = render(<TextInput onChangeText={onChangeText} />);
    const input = findInput(container);
    fireEvent.change(input, { target: { value: 'a' } });
    expect(onChangeText).toHaveBeenCalledExactlyOnceWith('a');
  });

  test('prop "onFocus"', () => {
    const onFocus = vi.fn();
    const ref = createRef<TextInputNode>();
    render(<TextInput onFocus={onFocus} ref={ref} />);
    domEvent.focus(ref.current);
    expect(onFocus).toHaveBeenCalledOnce();
    ref.current?.focus();
    expect(TextInput.State.currentlyFocusedField()).toBe(ref.current);
  });

  test('keydown events bubble to ancestors', () => {
    const onKeyDown = vi.fn();
    const { container } = render(
      <View onKeyDown={onKeyDown}>
        <TextInput />
      </View>
    );
    const input = findInput(container);
    input.dispatchEvent(keydown({ key: 'Escape' }));
    input.dispatchEvent(keydown({ key: ' ' }));
    expect(onKeyDown).toHaveBeenCalledTimes(2);
  });

  describe('prop "onKeyPress"', () => {
    test.for(['ArrowLeft', 'Backspace', 'Enter', 'Escape', ' ', 'Tab', 'a'])(
      'key "%s"',
      (key) => {
        const onKeyPress = vi.fn((e) => e.persist());
        const { container } = render(<TextInput onKeyPress={onKeyPress} />);

        const input = findInput(container);
        input.dispatchEvent(keydown({ key }));

        expect(onKeyPress).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            nativeEvent: expect.objectContaining({
              altKey: false,
              ctrlKey: false,
              key,
              metaKey: false,
              shiftKey: false,
              target: input
            })
          })
        );
      }
    );

    test('modifier keys are included', () => {
      const onKeyPress = vi.fn((e) => {
        e.persist();
      });
      const { container } = render(<TextInput onKeyPress={onKeyPress} />);
      const input = findInput(container);
      input.dispatchEvent(
        keydown({
          altKey: true,
          ctrlKey: true,
          metaKey: true,
          shiftKey: true,
          key: ' '
        })
      );
      expect(onKeyPress).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          nativeEvent: expect.objectContaining({
            altKey: true,
            ctrlKey: true,
            key: ' ',
            metaKey: true,
            shiftKey: true,
            target: expect.anything()
          })
        })
      );
    });

    test('meta key + Enter calls "onKeyPress"', () => {
      const onKeyPress = vi.fn((e) => {
        e.persist();
      });
      const { container } = render(<TextInput onKeyPress={onKeyPress} />);
      const input = findInput(container);
      input.dispatchEvent(
        keydown({
          metaKey: true,
          key: 'Enter'
        })
      );
      expect(onKeyPress).toHaveBeenCalledOnce();
    });
  });

  describe('prop "onSelectionChange"', () => {
    test('is called on select', () => {
      const onSelectionChange = vi.fn();
      const { container } = render(
        <TextInput defaultValue="12345" onSelectionChange={onSelectionChange} />
      );
      const input = findInput(container);
      input.focus();
      input.setSelectionRange(0, 3);
      domEvent.selectionchange();
      expect(onSelectionChange).toHaveBeenCalledOnce();
      const e = onSelectionChange.mock.calls[0]?.[0];
      assert(e != null);
      expect(e.nativeEvent.selection).toEqual({ start: 0, end: 3 });
    });

    test('is called on change', () => {
      const onSelectionChange = vi.fn();
      const { container } = render(
        <TextInput onSelectionChange={onSelectionChange} />
      );
      const input = findInput(container);
      input.focus();
      fireEvent.change(input, { target: { value: 'a' } });
      domEvent.selectionchange();
      expect(onSelectionChange).toHaveBeenCalledOnce();
      const e = onSelectionChange.mock.calls[0]?.[0];
      assert(e != null);
      expect(e.nativeEvent.selection).toEqual({ start: 1, end: 1 });
    });
  });

  describe('prop "onSubmitEditing"', () => {
    test('single-line input', () => {
      const onSubmitEditing = vi.fn();
      const { container } = render(
        <TextInput defaultValue="12345" onSubmitEditing={onSubmitEditing} />
      );
      const input = findInput(container);
      input.dispatchEvent(keydown({ key: 'Enter' }));
      expect(onSubmitEditing).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          nativeEvent: expect.objectContaining({ target: input, text: '12345' })
        })
      );
    });

    test('is not called when "onKeyPress" prevents the default action', () => {
      const onSubmitEditing = vi.fn();
      const { container } = render(
        <TextInput
          onKeyPress={(e) => e.preventDefault()}
          onSubmitEditing={onSubmitEditing}
        />
      );
      findInput(container).dispatchEvent(keydown({ key: 'Enter' }));
      expect(onSubmitEditing).not.toHaveBeenCalled();
    });

    test('single-line input while composing', () => {
      const onSubmitEditing = vi.fn();
      const { container } = render(
        <TextInput defaultValue="12345" onSubmitEditing={onSubmitEditing} />
      );
      const input = findInput(container);
      input.dispatchEvent(
        keydown({ key: 'Enter', isComposing: true, keyCode: 13 })
      );
      input.dispatchEvent(
        keydown({ key: 'Enter', isComposing: false, keyCode: 229 })
      );
      expect(onSubmitEditing).not.toHaveBeenCalled();
    });

    test('multi-line input', () => {
      const onSubmitEditing = vi.fn();
      const preventDefault = vi.fn();
      const { container } = render(
        <TextInput
          defaultValue="12345"
          multiline
          onSubmitEditing={onSubmitEditing}
        />
      );
      const textarea = findTextArea(container);
      const blur = vi.spyOn(textarea, 'blur');
      textarea.dispatchEvent(keydown({ key: 'Enter', preventDefault }));
      act(() => {
        vi.runAllTimers();
      });
      expect(onSubmitEditing).not.toHaveBeenCalled();
      expect(preventDefault).not.toHaveBeenCalled();
      expect(blur).not.toHaveBeenCalled();
    });

    test('multi-line input with "submitBehavior" triggers "onSubmitEditing"', () => {
      const onSubmitEditing = vi.fn();
      const preventDefault = vi.fn();

      const { container } = render(
        <TextInput
          defaultValue="12345"
          multiline
          onSubmitEditing={onSubmitEditing}
          submitBehavior="blurAndSubmit"
        />
      );
      const textarea = findTextArea(container);
      textarea.dispatchEvent(keydown({ key: 'Enter', preventDefault }));
      expect(onSubmitEditing).toHaveBeenCalledOnce();
      expect(preventDefault).toHaveBeenCalledOnce();

      // shift+enter also submits, as in React Native
      textarea.dispatchEvent(
        keydown({ key: 'Enter', preventDefault, shiftKey: true })
      );
      expect(onSubmitEditing).toHaveBeenCalledTimes(2);
      expect(preventDefault).toHaveBeenCalledTimes(2);
    });
  });

  describe('prop "submitBehavior"', () => {
    function renderAndSubmit(props: ComponentProps<typeof TextInput>) {
      const onSubmitEditing = vi.fn();
      const preventDefault = vi.fn();

      const { container } = render(
        <TextInput onSubmitEditing={onSubmitEditing} {...props} />
      );

      const node = props.multiline
        ? findTextArea(container)
        : findInput(container);

      const blur = vi.spyOn(node, 'blur');
      node.dispatchEvent(keydown({ key: 'Enter', preventDefault }));

      act(() => {
        vi.runAllTimers();
      });

      return { blur, onSubmitEditing, preventDefault };
    }

    test.for([false, true])('value "submit", multiline: %s', (multiline) => {
      const { blur, onSubmitEditing, preventDefault } = renderAndSubmit({
        multiline,
        submitBehavior: 'submit'
      });
      expect(onSubmitEditing).toHaveBeenCalledOnce();
      expect(preventDefault).toHaveBeenCalledOnce();
      expect(blur).not.toHaveBeenCalled();
    });

    test.for([false, true])(
      'value "blurAndSubmit", multiline: %s',
      (multiline) => {
        const { blur, onSubmitEditing, preventDefault } = renderAndSubmit({
          multiline,
          submitBehavior: 'blurAndSubmit'
        });
        expect(onSubmitEditing).toHaveBeenCalledOnce();
        expect(preventDefault).toHaveBeenCalledOnce();
        expect(blur).toHaveBeenCalledOnce();
      }
    );

    test('value "newline" on single-line input is "blurAndSubmit"', () => {
      const { blur, onSubmitEditing, preventDefault } = renderAndSubmit({
        submitBehavior: 'newline'
      });
      expect(onSubmitEditing).toHaveBeenCalledOnce();
      expect(preventDefault).toHaveBeenCalledOnce();
      expect(blur).toHaveBeenCalledOnce();
    });

    test('multi-line without "onSubmitEditing" does not insert a newline', () => {
      const { blur, preventDefault } = renderAndSubmit({
        multiline: true,
        onSubmitEditing: undefined,
        submitBehavior: 'blurAndSubmit'
      });
      expect(preventDefault).toHaveBeenCalledOnce();
      expect(blur).toHaveBeenCalledOnce();
    });

    test('single-line without "onSubmitEditing" does not prevent form submit', () => {
      const { preventDefault } = renderAndSubmit({
        onSubmitEditing: undefined,
        submitBehavior: 'submit'
      });
      expect(preventDefault).not.toHaveBeenCalled();
    });
  });

  test('prop "returnKeyType"', () => {
    const returnKeyType = 'previous';
    const { container } = render(<TextInput returnKeyType={returnKeyType} />);
    const input = findInput(container);
    expect(input.getAttribute('enterkeyhint')).toEqual(returnKeyType);
  });

  test('prop "secureTextEntry"', () => {
    let { container } = render(<TextInput secureTextEntry />);
    const input = findInput(container);
    expect(input.getAttribute('type')).toEqual('password');
    // ignored for multiline
    ({ container } = render(<TextInput multiline secureTextEntry />));
    const textarea = findTextArea(container);
    expect(textarea.getAttribute('type')).toBeNull();
  });

  describe('prop "selectTextOnFocus"', () => {
    test('value "false"', () => {
      const { container } = render(<TextInput defaultValue="text" />);
      const input = findInput(container);
      input.focus();
      expect(input.selectionEnd).toEqual(4);
      expect(input.selectionStart).toEqual(4);
    });
  });

  describe('prop "selection"', () => {
    test('set cursor location', () => {
      const cursorLocation = { start: 3, end: 3 };
      const { container: defaultContainer } = render(
        <TextInput defaultValue="12345" />
      );
      const inputDefaultSelection = findInput(defaultContainer);
      // default selection is at the end
      expect(inputDefaultSelection.selectionStart).toEqual(5);
      expect(inputDefaultSelection.selectionEnd).toEqual(5);

      const { container: customContainer } = render(
        <TextInput defaultValue="12345" selection={cursorLocation} />
      );
      const inputCustomSelection = findInput(customContainer);
      // custom selection sets cursor at custom position
      expect(inputCustomSelection.selectionStart).toEqual(cursorLocation.start);
      expect(inputCustomSelection.selectionEnd).toEqual(cursorLocation.end);
    });
  });

  describe('prop "spellCheck"', () => {
    test('default value', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input.getAttribute('spellCheck')).toEqual('true');
    });

    test('inherit from "autoCorrect"', () => {
      const { container } = render(<TextInput autoCorrect={false} />);
      const input = findInput(container);
      expect(input.getAttribute('spellCheck')).toEqual('false');
    });

    test('value "false"', () => {
      const { container } = render(<TextInput spellCheck={false} />);
      const input = findInput(container);
      expect(input.getAttribute('spellCheck')).toEqual('false');
    });
  });

  test('prop "value"', () => {
    const value = 'value';
    const { container } = render(<TextInput value={value} />);
    const input = findInput(container);
    expect(input.value).toEqual(value);
  });

  describe('prop "showSoftInputOnFocus"', () => {
    test('default value', () => {
      const { container } = render(<TextInput />);
      const input = findInput(container);
      expect(input.getAttribute('virtualkeyboardpolicy')).toEqual('auto');
    });

    test('true value', () => {
      const { container } = render(<TextInput showSoftInputOnFocus={true} />);
      const input = findInput(container);
      expect(input.getAttribute('virtualkeyboardpolicy')).toEqual('auto');
    });

    test('false value', () => {
      const { container } = render(<TextInput showSoftInputOnFocus={false} />);
      const input = findInput(container);
      expect(input.getAttribute('virtualkeyboardpolicy')).toEqual('manual');
    });
  });

  describe('prop "textAlign"', () => {
    test('value "center"', () => {
      const { container } = render(<TextInput textAlign="center" />);
      const style = window.getComputedStyle(
        container.firstChild as HTMLElement
      );
      expect(style.textAlign).toEqual('center');
    });

    test('style takes precedence', () => {
      const { container } = render(
        <TextInput style={{ textAlign: 'right' }} textAlign="center" />
      );
      const style = window.getComputedStyle(
        container.firstChild as HTMLElement
      );
      expect(style.textAlign).toEqual('right');
    });
  });

  describe('prop "title"', () => {
    test('value is set', () => {
      const { container } = render(<TextInput title="Hello" />);
      const input = findInput(container);
      expect(input.getAttribute('title')).toBe('Hello');
    });
  });

  describe('imperative methods', () => {
    test('node.clear()', () => {
      const ref = createRef<TextInputNode>();
      render(<TextInput defaultValue="12345" ref={ref} />);
      ref.current?.clear?.();
      expect(ref.current?.value).toBe('');
    });

    test('node.isFocused()', () => {
      const ref = createRef<TextInputNode>();
      render(<TextInput ref={ref} />);
      expect(ref.current?.isFocused?.()).toBe(false);
      ref.current?.focus();
      expect(ref.current?.isFocused?.()).toBe(true);
      ref.current?.blur();
      expect(ref.current?.isFocused?.()).toBe(false);
    });
  });
});
