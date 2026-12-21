import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import TouchableWithoutFeedback from '../';
import type { HostNode } from '../../../types';
import Text from '../../Text';
import TextInput from '../../TextInput';
import View from '../../View';

describe('components/TouchableWithoutFeedback', () => {
  test('forwards ref', () => {
    const ref = vi.fn();
    render(
      <TouchableWithoutFeedback ref={ref}>
        <View />
      </TouchableWithoutFeedback>
    );
    expect(ref).toHaveBeenCalled();
  });

  test('forwards ref of child', () => {
    const ref = vi.fn();
    render(
      <TouchableWithoutFeedback>
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );
    expect(ref).toHaveBeenCalled();
  });

  test('forwards type', () => {
    const { container } = render(
      <TouchableWithoutFeedback type="submit">
        <View />
      </TouchableWithoutFeedback>
    );
    const element = container.firstChild as HTMLElement;
    expect(element.getAttribute('type')).toBe('submit');
  });

  test('forwards type to a host child', () => {
    // React DOM warns about the responder props cloned onto <button>
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { container } = render(
      <TouchableWithoutFeedback type="submit">
        <button />
      </TouchableWithoutFeedback>
    );

    const element = container.firstChild as HTMLElement;
    expect(element.getAttribute('type')).toBe('submit');
    expect(element.hasAttribute('unstable_type')).toBe(false);
  });

  test('forwards title', () => {
    const { container } = render(
      <TouchableWithoutFeedback title="Hello">
        <View />
      </TouchableWithoutFeedback>
    );
    expect((container.firstChild as HTMLElement).getAttribute('title')).toBe(
      'Hello'
    );
  });

  test('prop "disabled" disables press', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();

    const { container } = render(
      <TouchableWithoutFeedback disabled={true} onPress={onPress}>
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );

    act(() => {
      domEvent.pointerdown(ref.current);
      vi.runAllTimers();
    });
    act(() => {
      domEvent.pointerup(ref.current);
      vi.runAllTimers();
    });

    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-disabled')
    ).toBe('true');
    expect(onPress).not.toHaveBeenCalled();
  });

  test('forwards ARIA props', () => {
    const { container } = render(
      <TouchableWithoutFeedback
        aria-label="Close"
        aria-live="polite"
        role="button"
      >
        <View />
      </TouchableWithoutFeedback>
    );

    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-label')
    ).toBe('Close');
    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-live')
    ).toBe('polite');
    expect((container.firstChild as HTMLElement).getAttribute('role')).toBe(
      'button'
    );
  });

  test('prop "accessibilityState.disabled" takes precedence over child "aria-disabled"', () => {
    const { container } = render(
      <TouchableWithoutFeedback accessibilityState={{ disabled: true }}>
        <View aria-disabled={false} />
      </TouchableWithoutFeedback>
    );
    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-disabled')
    ).toBe('true');
  });

  test('keeps child prop "aria-disabled"', () => {
    const { container } = render(
      <TouchableWithoutFeedback>
        <View aria-disabled={true} />
      </TouchableWithoutFeedback>
    );
    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-disabled')
    ).toBe('true');
  });

  test('keeps child prop "accessibilityState.disabled"', () => {
    const { container } = render(
      <TouchableWithoutFeedback>
        <View accessibilityState={{ disabled: true }} />
      </TouchableWithoutFeedback>
    );
    expect(
      (container.firstChild as HTMLElement).getAttribute('aria-disabled')
    ).toBe('true');
  });

  test('press calls onPressIn, onPressOut and onPress, in order', () => {
    const log: Array<string> = [];
    const ref = createRef<HostNode>();
    render(
      <TouchableWithoutFeedback
        onPress={() => log.push('press')}
        onPressIn={() => log.push('pressIn')}
        onPressOut={() => log.push('pressOut')}
      >
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );
    domEvent.pointerdown(ref.current);
    domEvent.pointerup(ref.current);
    // No minimum press duration, as in React Native
    expect(log).toEqual(['pressIn', 'pressOut', 'press']);
  });

  test('blur ends a keyboard press and calls onBlur', () => {
    const onBlur = vi.fn();
    const onPressOut = vi.fn();
    const ref = createRef<HostNode>();
    render(
      <TouchableWithoutFeedback
        accessibilityRole="checkbox"
        onBlur={onBlur}
        onPressOut={onPressOut}
      >
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );
    domEvent.keydown(ref.current, { key: ' ' });
    expect(onPressOut).not.toHaveBeenCalled();
    domEvent.focus(document.body, { relatedTarget: ref.current });
    expect(onPressOut).toHaveBeenCalledOnce();
    expect(onBlur).toHaveBeenCalledOnce();
  });

  test('calls onFocus', () => {
    const onFocus = vi.fn();
    const ref = createRef<HostNode>();
    render(
      <TouchableWithoutFeedback onFocus={onFocus}>
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );
    domEvent.focus(ref.current);
    expect(onFocus).toHaveBeenCalledOnce();
  });

  test('hitSlop and pressRetentionOffset extend the press rect', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(
      <TouchableWithoutFeedback
        hitSlop={{ left: 5 }}
        onPress={onPress}
        pressRetentionOffset={10}
      >
        <View ref={ref} />
      </TouchableWithoutFeedback>
    );
    const element = ref.current as unknown as HTMLElement;
    element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50);
    for (const [x, isPress] of [
      [-14, true],
      [-15, false]
    ] as const) {
      onPress.mockClear();
      act(() => {
        domEvent.pointerdown(element, { x: 50, y: 25 });
        domEvent.pointermove(element, { x, y: 25 });
        domEvent.pointerup(document.body, { x, y: 25 });
      });
      expect(onPress).toHaveBeenCalledTimes(isPress ? 1 : 0);
    }
  });

  test('forwards id', () => {
    const { container } = render(
      <TouchableWithoutFeedback id="save">
        <View />
      </TouchableWithoutFeedback>
    );
    expect((container.firstChild as HTMLElement).id).toBe('save');
  });

  test('is focusable only with onPress, as in React Native', () => {
    const { container, rerender } = render(
      <TouchableWithoutFeedback>
        <View />
      </TouchableWithoutFeedback>
    );
    const element = container.firstChild as HTMLElement;
    expect(element.getAttribute('tabindex')).toBe('-1');
    rerender(
      <TouchableWithoutFeedback onPress={() => {}}>
        <View />
      </TouchableWithoutFeedback>
    );
    expect(element.getAttribute('tabindex')).toBe('0');
  });

  test('ignores focus and blur of children', () => {
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    const inputRef = createRef<HostNode>();
    render(
      <TouchableWithoutFeedback onBlur={onBlur} onFocus={onFocus}>
        <View>
          <TextInput ref={inputRef} />
        </View>
      </TouchableWithoutFeedback>
    );
    domEvent.focus(inputRef.current);
    domEvent.focus(document.body, { relatedTarget: inputRef.current });
    expect(onFocus).not.toHaveBeenCalled();
    expect(onBlur).not.toHaveBeenCalled();
  });

  test('prop "disabled" disables a native button child', () => {
    const { container } = render(
      <TouchableWithoutFeedback disabled={true}>
        <Text accessibilityRole="button">Save</Text>
      </TouchableWithoutFeedback>
    );
    expect((container.firstChild as HTMLButtonElement).disabled).toBe(true);
  });
});
