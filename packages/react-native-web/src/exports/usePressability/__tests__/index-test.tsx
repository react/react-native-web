/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { type ReactNode, type Ref, createRef } from 'react';
import type { GestureResponderEvent, PressabilityConfig } from 'react-native';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import usePressability from '..';
import type { HostNode } from '../../../types';
import View, { type ViewProps } from '../../View';

type Props = {
  children?: ReactNode;
  config: PressabilityConfig | null;
  role?: string;
  ref?: Ref<HostNode>;
};

function Target({ children, config, ref, role }: Props) {
  // RN types the handlers with React Native events, View with DOM events
  const handlers = usePressability(config) as ViewProps | null;
  return (
    <View {...handlers} ref={ref} role={role} tabIndex={0}>
      {children}
    </View>
  );
}

function createLog() {
  const log: string[] = [];
  const config: PressabilityConfig = {
    onLongPress: () => log.push('longPress'),
    onPress: () => log.push('press'),
    onPressIn: () => log.push('pressIn'),
    onPressOut: () => log.push('pressOut')
  };
  return { config, log };
}

function renderTarget(config: PressabilityConfig | null, role?: string) {
  const ref = createRef<HostNode>();
  const result = render(<Target config={config} ref={ref} role={role} />);
  return { ...result, target: ref.current };
}

// JSDOM has no layout: give the element a box at (left, 0)
function setBox(
  element: HTMLElement | null,
  width: number,
  height: number,
  left = 0
) {
  if (element == null) {
    throw new Error('setBox: no element');
  }
  Object.defineProperties(element, {
    offsetHeight: { configurable: true, value: height },
    offsetWidth: { configurable: true, value: width }
  });
  element.getBoundingClientRect = () => new DOMRect(left, 0, width, height);
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('usePressability', () => {
  test('returns null for a null config, then stable handlers', () => {
    let handlers: ReturnType<typeof usePressability> = null;
    function Test({ config }: { config: PressabilityConfig | null }) {
      handlers = usePressability(config);
      return null;
    }
    const { rerender } = render(<Test config={null} />);
    expect(handlers).toBe(null);
    rerender(<Test config={{}} />);
    const first = handlers;
    expect(first).not.toBe(null);
    rerender(<Test config={{}} />);
    expect(handlers).toBe(first);
  });

  describe('pointer', () => {
    test('short press: pressIn, press, then pressOut after minPressDuration', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.pointerdown(target);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'press']);
      advance(129);
      expect(log).toEqual(['pressIn', 'press']);
      advance(1);
      expect(log).toEqual(['pressIn', 'press', 'pressOut']);
    });

    test('press longer than minPressDuration: pressIn, pressOut, press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, onLongPress: undefined });
      domEvent.pointerdown(target);
      advance(200);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
    });

    test('delayPressIn and delayPressOut', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({
        ...config,
        delayPressIn: 100,
        delayPressOut: 300,
        minPressDuration: 0
      });
      domEvent.pointerdown(target);
      advance(99);
      expect(log).toEqual([]);
      advance(1);
      expect(log).toEqual(['pressIn']);
      domEvent.pointerup(target);
      advance(299);
      expect(log).toEqual(['pressIn', 'press']);
      advance(1);
      expect(log).toEqual(['pressIn', 'press', 'pressOut']);
    });

    test('release before delayPressIn still calls pressIn', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({
        ...config,
        delayPressIn: 100,
        minPressDuration: 0
      });
      domEvent.pointerdown(target);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
      advance(100);
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
    });

    test('long press replaces press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.pointerdown(target);
      advance(499);
      expect(log).toEqual(['pressIn']);
      advance(1);
      expect(log).toEqual(['pressIn', 'longPress']);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'longPress', 'pressOut']);
    });

    test('long press with delayLongPress', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, delayLongPress: 1000 });
      domEvent.pointerdown(target);
      advance(999);
      expect(log).toEqual(['pressIn']);
      advance(1);
      expect(log).toEqual(['pressIn', 'longPress']);
    });

    test('press without onLongPress is not replaced', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, onLongPress: undefined });
      domEvent.pointerdown(target);
      advance(1000);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
    });

    test('moving more than 10px cancels the long press', () => {
      const onPressMove = vi.fn();
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, onPressMove });
      setBox(target, 100, 100);
      domEvent.pointerdown(target, { x: 0, y: 0 });
      domEvent.pointermove(target, { x: 6, y: 8 });
      advance(500);
      expect(log).toEqual(['pressIn', 'longPress']);

      domEvent.pointerup(target);
      log.length = 0;
      domEvent.pointerdown(target, { x: 0, y: 0 });
      domEvent.pointermove(target, { x: 6, y: 9 });
      advance(500);
      domEvent.pointerup(target);
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
      expect(onPressMove).toHaveBeenCalledTimes(2);
    });

    test('pointercancel calls pressOut and not press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.pointerdown(target, { pointerType: 'touch' });
      domEvent.pointercancel(target, { pointerType: 'touch' });
      advance(130);
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('pointercancel before delayPressIn calls nothing', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, delayPressIn: 100 });
      domEvent.pointerdown(target, { pointerType: 'touch' });
      domEvent.pointercancel(target, { pointerType: 'touch' });
      advance(1000);
      expect(log).toEqual([]);
    });

    test('release outside the element calls pressOut and not press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      setBox(target, 10, 10);
      domEvent.pointerdown(target);
      domEvent.pointermove(target, { x: 100, y: 100 });
      domEvent.pointerup(document.body, { x: 100, y: 100 });
      advance(130);
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('release in the default press rect calls press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      setBox(target, 100, 50);
      // 20px on the left, top and right, 30px at the bottom
      for (const [x, y, isPress] of [
        [-19, 25, true],
        [-20, 25, false],
        [119, 25, true],
        [120, 25, false],
        [50, -19, true],
        [50, -20, false],
        [50, 79, true],
        [50, 80, false]
      ] as const) {
        log.length = 0;
        domEvent.pointerdown(target, { x: 50, y: 25 });
        domEvent.pointermove(target, { x, y });
        domEvent.pointerup(document.body, { x, y });
        expect(log.includes('press')).toBe(isPress);
      }
    });

    test('hitSlop and pressRectOffset extend the press rect', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({
        ...config,
        hitSlop: { left: 5 },
        pressRectOffset: 10
      });
      setBox(target, 100, 50);
      for (const [x, y, isPress] of [
        [-14, 25, true],
        [-15, 25, false],
        [109, 25, true],
        [110, 25, false],
        [50, 59, true],
        [50, 60, false]
      ] as const) {
        log.length = 0;
        domEvent.pointerdown(target, { x: 50, y: 25 });
        domEvent.pointermove(target, { x, y });
        domEvent.pointerup(document.body, { x, y });
        expect(log.includes('press')).toBe(isPress);
      }
    });

    describe('press rect', () => {
      function renderBox(config: PressabilityConfig) {
        const { target } = renderTarget(config);
        setBox(target, 100, 50);
        domEvent.pointerdown(target, { x: 50, y: 25 });
        return target;
      }

      test('leaving presses out and returning presses in', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        advance(200);
        domEvent.pointermove(target, { x: 200, y: 25 });
        expect(log).toEqual(['pressIn', 'pressOut']);
        domEvent.pointermove(target, { x: 50, y: 25 });
        expect(log).toEqual(['pressIn', 'pressOut', 'pressIn']);
        advance(200);
        domEvent.pointerup(target, { x: 50, y: 25 });
        expect(log).toEqual([
          'pressIn',
          'pressOut',
          'pressIn',
          'pressOut',
          'press'
        ]);
      });

      test('the move out waits for minPressDuration', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        domEvent.pointermove(target, { x: 200, y: 25 });
        expect(log).toEqual(['pressIn']);
        advance(130);
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('a release after leaving calls nothing more', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        advance(200);
        domEvent.pointermove(target, { x: 200, y: 25 });
        domEvent.pointerup(document.body, { x: 200, y: 25 });
        advance(1000);
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('leaving cancels the long press, and returning does not restart it', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        advance(200);
        domEvent.pointermove(target, { x: 50, y: -21 });
        domEvent.pointermove(target, { x: 50, y: 25 });
        advance(1000);
        expect(log).toEqual(['pressIn', 'pressOut', 'pressIn']);
      });

      test('returning before minPressDuration does not cancel the pressOut', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        domEvent.pointermove(target, { x: 200, y: 25 });
        domEvent.pointermove(target, { x: 50, y: 25 });
        expect(log).toEqual(['pressIn', 'pressIn']);
        advance(130);
        expect(log).toEqual(['pressIn', 'pressIn', 'pressOut']);
        domEvent.pointerup(target, { x: 50, y: 25 });
        expect(log).toEqual([
          'pressIn',
          'pressIn',
          'pressOut',
          'pressOut',
          'press'
        ]);
      });

      test('leaving before delayPressIn ends: no pressIn until the release', () => {
        const { config, log } = createLog();
        const target = renderBox({ ...config, delayPressIn: 100 });
        domEvent.pointermove(target, { x: 200, y: 25 });
        advance(100);
        expect(log).toEqual([]);
        domEvent.pointermove(target, { x: 50, y: 25 });
        advance(200);
        expect(log).toEqual([]);
        domEvent.pointerup(target, { x: 50, y: 25 });
        expect(log).toEqual(['pressIn', 'press']);
        advance(130);
        expect(log).toEqual(['pressIn', 'press', 'pressOut']);
      });

      test('a release outside before delayPressIn calls nothing', () => {
        const { config, log } = createLog();
        const target = renderBox({ ...config, delayPressIn: 100 });
        domEvent.pointermove(target, { x: 200, y: 25 });
        domEvent.pointerup(document.body, { x: 200, y: 25 });
        advance(1000);
        expect(log).toEqual([]);
      });

      test('the box is measured again when delayPressIn ends', () => {
        const { config, log } = createLog();
        const target = renderBox({ ...config, delayPressIn: 100 });
        setBox(target, 100, 50, 500);
        advance(100);
        expect(log).toEqual(['pressIn']);
        // In the new box, out of the box measured at press start
        domEvent.pointermove(target, { x: 550, y: 25 });
        advance(200);
        expect(log).toEqual(['pressIn']);
        domEvent.pointermove(target, { x: 50, y: 25 });
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('reads hitSlop and pressRectOffset on each move', () => {
        const { config, log } = createLog();
        const ref = createRef<HostNode>();
        const { rerender } = render(
          <Target config={{ ...config, pressRectOffset: 0 }} ref={ref} />
        );
        setBox(ref.current, 100, 50);
        domEvent.pointerdown(ref.current, { x: 50, y: 25 });
        rerender(
          <Target config={{ ...config, pressRectOffset: 100 }} ref={ref} />
        );
        domEvent.pointermove(ref.current, { x: 150, y: 25 });
        advance(200);
        expect(log).toEqual(['pressIn']);
        domEvent.pointermove(ref.current, { x: 250, y: 25 });
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('a hidden element at press start: moves are ignored', () => {
        const { config, log } = createLog();
        const { target } = renderTarget(config);
        domEvent.pointerdown(target, { x: 50, y: 25 });
        domEvent.pointermove(target, { x: 500, y: 500 });
        domEvent.pointerup(document.body, { x: 500, y: 500 });
        expect(log).toEqual(['pressIn', 'press']);
      });

      test('a hidden element in a scrolled page: moves are ignored', () => {
        const { config, log } = createLog();
        const { target } = renderTarget(config);
        vi.stubGlobal('scrollY', 1000);
        domEvent.pointerdown(target, { x: 50, y: 25 });
        domEvent.pointermove(target, { x: 500, y: 500 });
        domEvent.pointerup(document.body, { x: 500, y: 500 });
        expect(log).toEqual(['pressIn', 'press']);
      });

      test('a hidden element keeps the last box', () => {
        const { config, log } = createLog();
        const target = renderBox({ ...config, delayPressIn: 100 });
        setBox(target, 0, 0);
        advance(100);
        domEvent.pointermove(target, { x: 200, y: 25 });
        advance(200);
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('the box is kept between presses', () => {
        const { config, log } = createLog();
        const target = renderBox(config);
        domEvent.pointerup(target, { x: 50, y: 25 });
        advance(200);
        setBox(target, 0, 0);
        log.length = 0;
        domEvent.pointerdown(target, { x: 50, y: 25 });
        domEvent.pointermove(target, { x: 200, y: 25 });
        domEvent.pointerup(document.body, { x: 200, y: 25 });
        advance(130);
        expect(log).toEqual(['pressIn', 'pressOut']);
      });

      test('the press rect is in page coordinates', () => {
        const { config, log } = createLog();
        const { target } = renderTarget(config);
        setBox(target, 100, 50);
        vi.stubGlobal('scrollX', 500);
        vi.stubGlobal('scrollY', 1000);
        domEvent.pointerdown(target, { pageX: 550, pageY: 1025, x: 50, y: 25 });
        advance(200);
        domEvent.pointermove(target, { pageX: 550, pageY: 1025, x: 50, y: 25 });
        expect(log).toEqual(['pressIn']);
        domEvent.pointermove(target, { pageX: 50, pageY: 25, x: 50, y: 25 });
        expect(log).toEqual(['pressIn', 'pressOut']);
      });
    });

    test('a new press before minPressDuration drops the pending pressOut', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.press(target);
      domEvent.press(target);
      advance(130);
      expect(log).toEqual(['pressIn', 'press', 'pressIn', 'press', 'pressOut']);
    });

    test('a pointer click with no press does not call press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.click(target);
      expect(log).toEqual([]);
    });

    test('ignores other mouse buttons', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.pointerdown(target, { button: 2, buttons: 2 });
      domEvent.pointerup(target, { button: 2 });
      advance(1000);
      expect(log).toEqual([]);
    });

    test('disabled', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, disabled: true });
      domEvent.pointerdown(target);
      domEvent.pointerup(target);
      domEvent.keydown(target, { key: 'Enter' });
      advance(1000);
      expect(log).toEqual([]);
    });

    test('a touch long press prevents the context menu and continues', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      const preventDefault = vi.fn();
      domEvent.contextmenu(target, { pointerType: 'touch', preventDefault });
      expect(preventDefault).toHaveBeenCalled();
      advance(500);
      expect(log).toEqual(['pressIn', 'longPress']);
    });

    test('the context menu ends a press without onLongPress', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, onLongPress: undefined });
      const preventDefault = vi.fn();
      domEvent.contextmenu(target, { pointerType: 'touch', preventDefault });
      expect(preventDefault).not.toHaveBeenCalled();
      advance(130);
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('a scroll of an ancestor ends the press', () => {
      const { config, log } = createLog();
      const ref = createRef<HostNode>();
      const { container } = render(<Target config={config} ref={ref} />);
      domEvent.pointerdown(ref.current, { pointerType: 'touch' });
      domEvent.pointermove(ref.current, { pointerType: 'touch', y: 20 });
      domEvent.scroll(container);
      advance(130);
      expect(log).toEqual(['pressIn', 'pressOut']);
      domEvent.pointerup(ref.current, { pointerType: 'touch', y: 20 });
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('cancelable: false keeps the press on scroll', () => {
      const { config, log } = createLog();
      const ref = createRef<HostNode>();
      const { container } = render(
        <Target config={{ ...config, cancelable: false }} ref={ref} />
      );
      domEvent.pointerdown(ref.current, { pointerType: 'touch' });
      domEvent.pointermove(ref.current, { pointerType: 'touch', y: 20 });
      domEvent.scroll(container);
      advance(130);
      expect(log).toEqual(['pressIn']);
      domEvent.pointerup(ref.current, { pointerType: 'touch', y: 20 });
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
    });

    test('uses the latest config', () => {
      const first = vi.fn();
      const second = vi.fn();
      const ref = createRef<HostNode>();
      const { rerender } = render(
        <Target config={{ onPress: first }} ref={ref} />
      );
      rerender(<Target config={{ onPress: second }} ref={ref} />);
      domEvent.press(ref.current);
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledTimes(1);
    });

    test('unmount cancels the pending pressOut', () => {
      const { config, log } = createLog();
      const { target, unmount } = renderTarget(config);
      domEvent.press(target);
      unmount();
      advance(1000);
      expect(log).toEqual(['pressIn', 'press']);
    });
  });

  describe('nested', () => {
    function renderNested(
      outerConfig: PressabilityConfig,
      innerConfig: PressabilityConfig
    ) {
      const outerRef = createRef<HostNode>();
      const innerRef = createRef<HostNode>();
      render(
        <Target config={outerConfig} ref={outerRef}>
          <Target config={innerConfig} ref={innerRef} />
        </Target>
      );
      return { inner: innerRef.current, outer: outerRef.current };
    }

    test('only the inner element is pressed', () => {
      const outer = createLog();
      const inner = createLog();
      const targets = renderNested(outer.config, inner.config);
      domEvent.press(targets.inner);
      advance(130);
      expect(inner.log).toEqual(['pressIn', 'press', 'pressOut']);
      expect(outer.log).toEqual([]);
    });

    test('the outer element is pressed when the inner one is disabled', () => {
      const outer = createLog();
      const inner = createLog();
      const targets = renderNested(outer.config, {
        ...inner.config,
        disabled: true
      });
      domEvent.press(targets.inner);
      advance(130);
      expect(inner.log).toEqual([]);
      expect(outer.log).toEqual(['pressIn', 'press', 'pressOut']);
    });

    test('a click from the inner press does not press the outer element', () => {
      const outer = createLog();
      const inner = createLog();
      const targets = renderNested(outer.config, inner.config);
      setBox(targets.inner, 10, 10);
      domEvent.pointerdown(targets.inner);
      domEvent.pointermove(targets.inner, { x: 100 });
      // The click target is the common ancestor of the down and up targets
      domEvent.pointerup(targets.outer, { x: 100 });
      advance(130);
      expect(inner.log).toEqual(['pressIn', 'pressOut']);
      expect(outer.log).toEqual([]);
    });

    test('a click with no pointer presses the inner element only', () => {
      const outer = createLog();
      const inner = createLog();
      const targets = renderNested(outer.config, inner.config);
      domEvent.click(targets.inner, { detail: 0 });
      expect(inner.log).toEqual(['press']);
      expect(outer.log).toEqual([]);
    });

    test('a click with no pointer on a disabled inner element presses none', () => {
      const outer = createLog();
      const inner = createLog();
      const targets = renderNested(outer.config, {
        ...inner.config,
        disabled: true
      });
      domEvent.click(targets.inner, { detail: 0 });
      expect(inner.log).toEqual([]);
      expect(outer.log).toEqual([]);
    });

    test('a click with no pointer on a child presses nothing and stops', () => {
      const { config, log } = createLog();
      const onParentClick = vi.fn();
      const childRef = createRef<HostNode>();
      render(
        <div onClick={onParentClick}>
          <Target config={config}>
            <View ref={childRef} />
          </Target>
        </div>
      );
      domEvent.click(childRef.current, { detail: 0 });
      expect(log).toEqual([]);
      expect(onParentClick).not.toHaveBeenCalled();
    });

    test('a pointer click is not stopped', () => {
      const { config } = createLog();
      const onParentClick = vi.fn();
      const childRef = createRef<HostNode>();
      render(
        <div onClick={onParentClick}>
          <Target config={config}>
            <View ref={childRef} />
          </Target>
        </div>
      );
      domEvent.click(childRef.current);
      expect(onParentClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('keyboard', () => {
    test('Enter: pressIn, press, then pressOut on keyup', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.keydown(target, { key: 'Enter' });
      expect(log).toEqual(['pressIn', 'press']);
      domEvent.keydown(target, { key: 'Enter' });
      advance(1000);
      expect(log).toEqual(['pressIn', 'press']);
      domEvent.keyup(target, { key: 'Enter' });
      expect(log).toEqual(['pressIn', 'press', 'pressOut']);
    });

    test('Space on a button role: pressIn, then pressOut and press on keyup', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config, 'checkbox');
      const preventDefault = vi.fn();
      domEvent.keydown(target, { key: ' ', preventDefault });
      expect(preventDefault).toHaveBeenCalled();
      expect(log).toEqual(['pressIn']);
      domEvent.keyup(target, { key: ' ' });
      expect(log).toEqual(['pressIn', 'pressOut', 'press']);
    });

    test('Space with no button role does nothing', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.keydown(target, { key: ' ' });
      domEvent.keyup(target, { key: ' ' });
      expect(log).toEqual([]);
    });

    test('a <button> dispatches its own click', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config, 'button');
      expect(target?.tagName).toBe('BUTTON');
      domEvent.keydown(target, { key: 'Enter' });
      domEvent.keyup(target, { key: 'Enter' });
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('keyup of another key does not end the press', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config);
      domEvent.keydown(target, { key: 'Enter' });
      domEvent.keyup(target, { key: 'Escape' });
      expect(log).toEqual(['pressIn', 'press']);
      domEvent.keyup(target, { key: 'Enter' });
      expect(log).toEqual(['pressIn', 'press', 'pressOut']);
    });

    test('delayPressOut delays the pressOut, and a new press cancels it', () => {
      const { config, log } = createLog();
      const { target } = renderTarget({ ...config, delayPressOut: 100 });
      domEvent.keydown(target, { key: 'Enter' });
      domEvent.keyup(target, { key: 'Enter' });
      advance(99);
      expect(log).toEqual(['pressIn', 'press']);
      advance(1);
      expect(log).toEqual(['pressIn', 'press', 'pressOut']);
      log.length = 0;
      domEvent.keydown(target, { key: 'Enter' });
      domEvent.keyup(target, { key: 'Enter' });
      domEvent.keydown(target, { key: 'Enter' });
      advance(1000);
      expect(log).toEqual(['pressIn', 'press', 'pressIn', 'press']);
    });

    test('blur ends the press with no click', () => {
      const { config, log } = createLog();
      const { target } = renderTarget(config, 'checkbox');
      domEvent.keydown(target, { key: ' ' });
      domEvent.blur(target);
      expect(log).toEqual(['pressIn', 'pressOut']);
      domEvent.keyup(document.body, { key: ' ' });
      expect(log).toEqual(['pressIn', 'pressOut']);
    });

    test('press callbacks get responder events', () => {
      const types: Array<string> = [];
      const push = (event: GestureResponderEvent) => {
        const { nativeEvent } = event;
        expect(event.touchHistory).toBeDefined();
        expect(event.currentTarget).toBe(target);
        expect(nativeEvent.changedTouches).toHaveLength(1);
        const type = 'type' in nativeEvent ? String(nativeEvent.type) : '';
        types.push(`${type}:${nativeEvent.touches.length}`);
      };
      const { target } = renderTarget(
        {
          minPressDuration: 0,
          onPress: push,
          onPressIn: push,
          onPressMove: push,
          onPressOut: push
        },
        'checkbox'
      );
      domEvent.keydown(target, { key: ' ' });
      domEvent.keyup(target, { key: ' ' });
      expect(types).toEqual(['keydown:1', 'keyup:0', 'click:0']);

      types.length = 0;
      domEvent.keydown(target, { key: ' ' });
      domEvent.blur(target);
      expect(types).toEqual(['keydown:1', 'focusout:0']);

      types.length = 0;
      domEvent.pointerdown(target);
      domEvent.pointermove(target, { x: 5 });
      domEvent.pointerup(target, { x: 5 });
      expect(types).toEqual([
        'pointerdown:1',
        'pointermove:1',
        'pointerup:0',
        'pointerup:0'
      ]);
    });

    test('keys from a descendant are ignored', () => {
      const { config, log } = createLog();
      const ref = createRef<HostNode>();
      render(
        <Target config={config}>
          <View ref={ref} tabIndex={0} />
        </Target>
      );
      domEvent.keydown(ref.current, { key: 'Enter' });
      domEvent.keyup(ref.current, { key: 'Enter' });
      expect(log).toEqual([]);
    });
  });

  describe('hover', () => {
    // Touches of earlier tests would keep hover off for 1s
    beforeEach(() => {
      vi.setSystemTime(Date.now() + 60_000);
    });

    test('mouse enter and leave', () => {
      const onHoverIn = vi.fn();
      const onHoverOut = vi.fn();
      const { target } = renderTarget({ onHoverIn, onHoverOut });
      domEvent.pointerover(target);
      expect(onHoverIn).toHaveBeenCalledTimes(1);
      domEvent.pointerout(target);
      expect(onHoverOut).toHaveBeenCalledTimes(1);
    });

    test('delayHoverIn and delayHoverOut', () => {
      const onHoverIn = vi.fn();
      const onHoverOut = vi.fn();
      const { target } = renderTarget({
        delayHoverIn: 100,
        delayHoverOut: 100,
        onHoverIn,
        onHoverOut
      });
      domEvent.pointerover(target);
      advance(99);
      expect(onHoverIn).not.toHaveBeenCalled();
      advance(1);
      expect(onHoverIn).toHaveBeenCalledTimes(1);
      domEvent.pointerout(target);
      expect(onHoverOut).not.toHaveBeenCalled();
      advance(100);
      expect(onHoverOut).toHaveBeenCalledTimes(1);
    });

    test('a leave before delayHoverIn cancels onHoverIn', () => {
      const onHoverIn = vi.fn();
      const onHoverOut = vi.fn();
      const { target } = renderTarget({
        delayHoverIn: 100,
        onHoverIn,
        onHoverOut
      });
      domEvent.pointerover(target);
      domEvent.pointerout(target);
      advance(100);
      expect(onHoverIn).not.toHaveBeenCalled();
      expect(onHoverOut).toHaveBeenCalledTimes(1);
    });

    test('hovers when disabled', () => {
      const onHoverIn = vi.fn();
      const onHoverOut = vi.fn();
      const { target } = renderTarget({
        disabled: true,
        onHoverIn,
        onHoverOut
      });
      domEvent.pointerover(target);
      domEvent.pointerout(target);
      expect(onHoverIn).toHaveBeenCalledTimes(1);
      expect(onHoverOut).toHaveBeenCalledTimes(1);
    });

    test('ignores mouse events emulated after a touch', () => {
      const onHoverIn = vi.fn();
      const { target } = renderTarget({ onHoverIn });
      // The tap is followed by emulated mouseover and mousemove events
      domEvent.pointerdown(target, { pointerType: 'touch' });
      domEvent.pointerup(target, { pointerType: 'touch' });
      domEvent.pointerover(target);
      expect(onHoverIn).not.toHaveBeenCalled();
      advance(1000);
      domEvent.pointerover(target);
      expect(onHoverIn).toHaveBeenCalledTimes(1);
    });

    test('a mouse move before the first pressability turns hover on', async () => {
      vi.resetModules();
      const { default: freshUsePressability } = await import('..');
      act(() => {
        document.dispatchEvent(new MouseEvent('mousemove'));
      });

      const onHoverIn = vi.fn();
      const ref = createRef<HostNode>();
      function Fresh() {
        const handlers = freshUsePressability({
          onHoverIn
        }) as ViewProps | null;
        return <View {...handlers} ref={ref} />;
      }
      render(<Fresh />);
      // A mouseover with no mouse move after the pressability is created
      act(() => {
        ref.current?.dispatchEvent(
          new MouseEvent('mouseover', { bubbles: true })
        );
      });
      expect(onHoverIn).toHaveBeenCalledTimes(1);
    });

    test('the outer element stays hovered while a child is hovered', () => {
      const onHoverIn = vi.fn();
      const onHoverOut = vi.fn();
      const outerRef = createRef<HostNode>();
      const innerRef = createRef<HostNode>();
      render(
        <Target config={{ onHoverIn, onHoverOut }} ref={outerRef}>
          <Target config={{}} ref={innerRef} />
        </Target>
      );
      domEvent.pointerover(outerRef.current);
      domEvent.pointerout(outerRef.current, {
        relatedTarget: innerRef.current
      });
      domEvent.pointerover(innerRef.current, {
        relatedTarget: outerRef.current
      });
      expect(onHoverIn).toHaveBeenCalledTimes(1);
      expect(onHoverOut).not.toHaveBeenCalled();
    });
  });

  describe('focus', () => {
    test('calls onFocus and onBlur for the element only', () => {
      const onBlur = vi.fn();
      const onFocus = vi.fn();
      const childRef = createRef<HostNode>();
      const ref = createRef<HostNode>();
      render(
        <Target config={{ onBlur, onFocus }} ref={ref}>
          <View ref={childRef} tabIndex={0} />
        </Target>
      );
      domEvent.focus(childRef.current);
      domEvent.blur(childRef.current);
      expect(onFocus).not.toHaveBeenCalled();
      expect(onBlur).not.toHaveBeenCalled();
      domEvent.focus(ref.current);
      domEvent.blur(ref.current);
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(onBlur).toHaveBeenCalledTimes(1);
    });
  });
});
