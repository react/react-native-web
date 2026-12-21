import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import TouchableHighlight from '../';
import type { HostNode } from '../../../types';
import TextInput from '../../TextInput';
import View from '../../View';

function renderHighlight(props: Parameters<typeof TouchableHighlight>[0]) {
  const ref = createRef<HostNode>();
  render(
    <TouchableHighlight {...props} ref={ref} underlayColor="red">
      <View />
    </TouchableHighlight>
  );
  const element = ref.current as unknown as HTMLElement;
  return {
    child: element.firstChild as HTMLElement,
    element
  };
}

const RED = 'rgb(255, 0, 0)';

describe('components/TouchableHighlight', () => {
  test('press shows the underlay until delayPressOut ends', () => {
    const onHideUnderlay = vi.fn();
    const onShowUnderlay = vi.fn();
    const { child, element } = renderHighlight({
      delayPressOut: 100,
      onHideUnderlay,
      onPress: () => {},
      onShowUnderlay
    });
    act(() => {
      domEvent.pointerdown(element);
    });
    expect(element.style.backgroundColor).toBe(RED);
    expect(child.style.opacity).toBe('0.85');
    act(() => {
      domEvent.pointerup(element);
      vi.advanceTimersByTime(99);
    });
    expect(element.style.backgroundColor).toBe(RED);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(element.style.backgroundColor).toBe('');
    expect(child.style.opacity).toBe('');
    expect(onShowUnderlay).toHaveBeenCalled();
    expect(onHideUnderlay).toHaveBeenCalled();
  });

  test('a cancelled press hides the underlay', () => {
    const onPress = vi.fn();
    const { element } = renderHighlight({ onPress });
    act(() => {
      domEvent.pointerdown(element, { pointerType: 'touch' });
      domEvent.pointermove(element, { pointerType: 'touch', y: 20 });
    });
    expect(element.style.backgroundColor).toBe(RED);
    act(() => {
      domEvent.scroll(document.body);
    });
    expect(element.style.backgroundColor).toBe('');
    expect(onPress).not.toHaveBeenCalled();
  });

  test('press with no delayPressOut hides the underlay after onPress', () => {
    const { element } = renderHighlight({ onPress: () => {} });
    act(() => {
      domEvent.pointerdown(element);
      domEvent.pointerup(element);
    });
    expect(element.style.backgroundColor).toBe(RED);
    act(() => {
      vi.runAllTimers();
    });
    expect(element.style.backgroundColor).toBe('');
  });

  test('hitSlop and pressRetentionOffset extend the press rect', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(
      <TouchableHighlight
        hitSlop={{ left: 5 }}
        onPress={onPress}
        pressRetentionOffset={10}
        ref={ref}
      >
        <View />
      </TouchableHighlight>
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

  test('is focusable only with onPress, as in React Native', () => {
    expect(renderHighlight({}).element.getAttribute('tabindex')).toBe('-1');
    expect(
      renderHighlight({ onPress: () => {} }).element.getAttribute('tabindex')
    ).toBe('0');
  });

  test('prop "accessibilityState.disabled" also disables the pointer styles', () => {
    const { element: disabled } = renderHighlight({ disabled: true });
    const { element: stateDisabled } = renderHighlight({
      accessibilityState: { disabled: true }
    });
    expect(stateDisabled.className).toBe(disabled.className);
  });

  test('ignores focus and blur of children', () => {
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    const inputRef = createRef<HostNode>();
    render(
      <TouchableHighlight onBlur={onBlur} onFocus={onFocus}>
        <TextInput ref={inputRef} />
      </TouchableHighlight>
    );
    domEvent.focus(inputRef.current);
    domEvent.focus(document.body, { relatedTarget: inputRef.current });
    expect(onFocus).not.toHaveBeenCalled();
    expect(onBlur).not.toHaveBeenCalled();
  });

  test('calls onBlur', () => {
    const onBlur = vi.fn();
    const { element } = renderHighlight({ onBlur });
    domEvent.focus(element);
    domEvent.focus(document.body, { relatedTarget: element });
    expect(onBlur).toHaveBeenCalledOnce();
  });

  test('no underlay without a press handler', () => {
    const { element } = renderHighlight({});
    act(() => {
      domEvent.pointerdown(element);
    });
    expect(element.style.backgroundColor).toBe('');
  });

  test('prop "accessibilityState.disabled" disables press', () => {
    const onPress = vi.fn();
    const { element } = renderHighlight({
      accessibilityState: { disabled: true },
      onPress
    });
    act(() => {
      domEvent.pointerdown(element);
      domEvent.pointerup(element);
    });
    expect(onPress).not.toHaveBeenCalled();
  });
});
