import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import TouchableOpacity from '../';
import type { HostNode } from '../../../types';
import TextInput from '../../TextInput';

describe('components/TouchableOpacity', () => {
  test('press changes the opacity', () => {
    const ref = createRef<HostNode>();
    render(<TouchableOpacity activeOpacity={0.5} ref={ref} />);
    const element = ref.current as unknown as HTMLElement;
    act(() => {
      domEvent.pointerdown(element);
    });
    expect(element.style.opacity).toBe('0.5');
    expect(element.style.transitionDuration).toBe('0s');
    act(() => {
      domEvent.pointerup(element);
    });
    expect(element.style.opacity).toBe('');
    expect(element.style.transitionDuration).toBe('0.25s');
  });

  test('a delayed press in from the grant changes the opacity at once', () => {
    const ref = createRef<HostNode>();
    render(<TouchableOpacity delayPressIn={100} ref={ref} />);
    const element = ref.current as unknown as HTMLElement;
    act(() => {
      domEvent.pointerdown(element);
      domEvent.pointermove(element, { x: 1 });
      vi.advanceTimersByTime(100);
    });
    expect(element.style.opacity).toBe('0.2');
    expect(element.style.transitionDuration).toBe('0s');
  });

  test('press calls onPressIn, onPressOut and onPress, in order', () => {
    const log: Array<string> = [];
    const ref = createRef<HostNode>();
    render(
      <TouchableOpacity
        onPress={() => log.push('press')}
        onPressIn={() => log.push('pressIn')}
        onPressOut={() => log.push('pressOut')}
        ref={ref}
      />
    );
    act(() => {
      domEvent.pointerdown(ref.current);
      domEvent.pointerup(ref.current);
    });
    expect(log).toEqual(['pressIn', 'pressOut', 'press']);
  });

  test.each([
    ['aria-disabled', { 'aria-disabled': true }],
    ['accessibilityState.disabled', { accessibilityState: { disabled: true } }]
  ] as const)('prop "%s" disables press', (_, props) => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(<TouchableOpacity {...props} onPress={onPress} ref={ref} />);
    act(() => {
      domEvent.pointerdown(ref.current);
      domEvent.pointerup(ref.current);
    });
    expect(onPress).not.toHaveBeenCalled();
  });

  test('hitSlop and pressRetentionOffset extend the press rect', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(
      <TouchableOpacity
        hitSlop={{ left: 5 }}
        onPress={onPress}
        pressRetentionOffset={10}
        ref={ref}
      />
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

  test.each([
    ['disabled', { disabled: true }],
    ['style opacity', { style: { opacity: 0.5 } }]
  ] as const)('a change of %s resets the opacity', (_, props) => {
    const ref = createRef<HostNode>();
    const { rerender } = render(<TouchableOpacity ref={ref} />);
    const element = ref.current as unknown as HTMLElement;
    act(() => {
      domEvent.pointerdown(element);
    });
    expect(element.style.opacity).toBe('0.2');
    rerender(<TouchableOpacity {...props} ref={ref} />);
    expect(element.style.opacity).not.toBe('0.2');
    expect(element.style.transitionDuration).toBe('0.25s');
  });

  test('is focusable only with onPress, as in React Native', () => {
    const ref = createRef<HostNode>();
    const { rerender } = render(<TouchableOpacity ref={ref} />);
    const element = ref.current as unknown as HTMLElement;
    expect(element.getAttribute('tabindex')).toBe('-1');
    rerender(<TouchableOpacity onPress={() => {}} ref={ref} />);
    expect(element.getAttribute('tabindex')).toBe('0');
  });

  test('prop "aria-disabled" also disables the pointer styles', () => {
    const { container: disabled } = render(<TouchableOpacity disabled />);
    const { container: ariaDisabled } = render(
      <TouchableOpacity aria-disabled={true} />
    );
    expect((ariaDisabled.firstChild as HTMLElement).className).toBe(
      (disabled.firstChild as HTMLElement).className
    );
  });

  test('ignores focus and blur of children', () => {
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    const inputRef = createRef<HostNode>();
    render(
      <TouchableOpacity onBlur={onBlur} onFocus={onFocus}>
        <TextInput ref={inputRef} />
      </TouchableOpacity>
    );
    domEvent.focus(inputRef.current);
    domEvent.focus(document.body, { relatedTarget: inputRef.current });
    expect(onFocus).not.toHaveBeenCalled();
    expect(onBlur).not.toHaveBeenCalled();
  });

  test('calls onBlur and onFocus', () => {
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    const ref = createRef<HostNode>();
    render(<TouchableOpacity onBlur={onBlur} onFocus={onFocus} ref={ref} />);
    domEvent.focus(ref.current);
    expect(onFocus).toHaveBeenCalledOnce();
    domEvent.focus(document.body, { relatedTarget: ref.current });
    expect(onBlur).toHaveBeenCalledOnce();
  });
});
