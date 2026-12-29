/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import View from '../';
import type { HostNode } from '../../../types';

// useElementLayout creates its observer once, the first time a View with
// "onLayout" renders, so the stub must be set before any test renders one
const resizeObserver = vi.hoisted(() => {
  const observe = vi.fn<(node: Element) => void>();
  const unobserve = vi.fn<(node: Element) => void>();
  const callbacks: Array<ResizeObserverCallback> = [];

  window.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) {
      callbacks.push(callback);
    }
    observe = observe;
    unobserve = unobserve;
    disconnect() {}
  };

  const notify = (target: Element) => {
    callbacks.forEach((callback) => {
      callback([{ target } as ResizeObserverEntry], {} as ResizeObserver);
    });
  };

  return { notify, observe, unobserve };
});

describe('components/View', () => {
  test('default', () => {
    const { container } = render(<View />);
    expect(container.firstChild).toMatchSnapshot();
  });

  test('non-text is rendered', () => {
    const children = <View testID="1" />;
    const { container } = render(<View>{children}</View>);
    expect(container.firstChild).toMatchSnapshot();
  });

  describe('raw text nodes as children', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    test('error logged (single)', () => {
      render(<View>hello</View>);
      expect(console.error).toHaveBeenCalled();
    });

    test('error logged (array)', () => {
      render(
        <View>
          <View />
          hello
          <View />
        </View>
      );
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('prop "aria-label"', () => {
    test('value is set', () => {
      const { container } = render(<View aria-label="accessibility label" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "aria-labelledby"', () => {
    test('value is set', () => {
      const { container } = render(<View aria-labelledby="123" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "aria-live"', () => {
    test('value is set', () => {
      const { container } = render(<View aria-live="polite" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "role"', () => {
    test('value is set', () => {
      const { container } = render(<View role="none" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('value is "button"', () => {
      const { container } = render(<View role="button" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('value alters HTML element', () => {
      const { container } = render(<View role="article" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "dir"', () => {
    test('value is "ltr"', () => {
      const { container } = render(<View dir="ltr" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('value is "rtl"', () => {
      const { container } = render(<View dir="rtl" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "href"', () => {
    test('value is set', () => {
      const { container } = render(<View href="https://example.com" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('href with role', () => {
      const { container } = render(
        <View href="https://example.com" role="none" />
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "hrefAttrs"', () => {
    test('requires "href"', () => {
      const { container } = render(
        <View hrefAttrs={{ download: 'filename.jpg' }} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });

    test('value is set', () => {
      const hrefAttrs = {
        download: 'filename.jpg',
        rel: 'nofollow',
        target: '_blank'
      };
      const { container } = render(
        <View href="https://example.com" hrefAttrs={hrefAttrs} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });

    test('target variant is set', () => {
      const hrefAttrs = {
        target: 'blank'
      };
      const { container } = render(
        <View href="https://example.com" hrefAttrs={hrefAttrs} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });

    test('null values are excluded', () => {
      const hrefAttrs = {
        download: null,
        rel: null,
        target: null
      };
      const { container } = render(
        // @ts-expect-error: null values are not valid
        <View href="https://example.com" hrefAttrs={hrefAttrs} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "lang"', () => {
    test('undefined', () => {
      const { container } = render(<View />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('fr', () => {
      const { container } = render(<View lang="fr" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('ar', () => {
      const { container } = render(<View lang="ar" />);
      expect(container.firstChild).toMatchSnapshot();
    });

    test('with dir', () => {
      const { container } = render(<View dir="ltr" lang="ar" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "nativeID"', () => {
    test('value is set', () => {
      const { container } = render(<View nativeID="nativeID" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "onBlur"', () => {
    test('is called', () => {
      const onBlur = vi.fn();
      const ref = createRef<HostNode>();
      render(<View onBlur={onBlur} ref={ref} />);
      domEvent.focus(ref.current);
      domEvent.focus(document.body, { relatedTarget: ref.current });
      expect(onBlur).toHaveBeenCalled();
    });
  });

  describe('prop "onClick"', () => {
    test('is called', () => {
      const onClick = vi.fn();
      const ref = createRef<HostNode>();
      render(<View onClick={onClick} ref={ref} />);
      domEvent.click(ref.current);
      expect(onClick).toHaveBeenCalled();
    });
  });

  describe('prop "onFocus"', () => {
    test('is called', () => {
      const onFocus = vi.fn();
      const ref = createRef<HostNode>();
      render(<View onFocus={onFocus} ref={ref} />);
      domEvent.focus(ref.current);
      domEvent.blur(ref.current);
      expect(onFocus).toHaveBeenCalled();
    });
  });

  describe('prop "onPointerDown"', () => {
    test('is called', () => {
      const onPointerDown = vi.fn();
      const ref = createRef<HostNode>();
      render(<View onPointerDown={onPointerDown} ref={ref} />);
      domEvent.pointerdown(ref.current, { pointerType: 'touch' });
      expect(onPointerDown).toHaveBeenCalled();
    });
  });

  describe('prop "ref"', () => {
    test('value is set', () => {
      const ref = vi.fn();
      render(<View ref={ref} />);
      expect(ref).toHaveBeenCalled();
    });

    test('is not called for prop changes', () => {
      const ref = vi.fn();
      const { rerender } = render(
        <View nativeID="123" ref={ref} style={{ borderWidth: 5 }} />
      );
      expect(ref).toHaveBeenCalledOnce();
      rerender(<View nativeID="1234" ref={ref} style={{ borderWidth: 6 }} />);
      expect(ref).toHaveBeenCalledOnce();
    });

    test('node has imperative methods', () => {
      const ref = createRef<HostNode>();
      render(<View ref={ref} />);
      const node = ref.current;
      expect(node?.measure).toBeTypeOf('function');
      expect(node?.measureLayout).toBeTypeOf('function');
      expect(node?.measureInWindow).toBeTypeOf('function');
      expect(node?.setNativeProps).toBeTypeOf('function');
    });
  });

  describe('prop "onLayout"', () => {
    beforeEach(() => {
      resizeObserver.observe.mockClear();
      resizeObserver.unobserve.mockClear();
    });

    test('observes the new node when the host element is replaced', () => {
      const ref = createRef<HostNode & { __reactLayoutHandler?: unknown }>();
      const onLayout = vi.fn();
      const { rerender } = render(<View onLayout={onLayout} ref={ref} />);
      const node = ref.current;

      rerender(<View onLayout={onLayout} ref={ref} role="button" />);
      const newNode = ref.current;
      expect(newNode).not.toBe(node);
      expect(node?.__reactLayoutHandler).toBeUndefined();
      expect(newNode?.__reactLayoutHandler).toBe(onLayout);
      expect(resizeObserver.unobserve).toHaveBeenCalledWith(node);
      expect(resizeObserver.observe).toHaveBeenCalledWith(newNode);
    });

    test('is called with the layout relative to the parent', () => {
      const onLayout = vi.fn();
      const { container } = render(
        <View>
          <View onLayout={onLayout} />
        </View>
      );
      const parent = container.firstChild as HTMLElement;
      const node = parent.firstChild as HTMLElement;
      const getGrandparent = vi.fn(() => container);

      Object.defineProperties(parent, {
        clientLeft: { value: 1 },
        clientTop: { value: 2 },
        offsetParent: { get: getGrandparent }
      });
      Object.defineProperties(node, {
        offsetHeight: { value: 40 },
        offsetLeft: { value: 3 },
        offsetParent: { value: parent },
        offsetTop: { value: 4 },
        offsetWidth: { value: 50 }
      });

      resizeObserver.notify(node);
      vi.runAllTimers();

      expect(onLayout).toHaveBeenCalledOnce();
      expect(onLayout.mock.calls[0]?.[0].nativeEvent.layout).toEqual({
        x: 4,
        y: 6,
        width: 50,
        height: 40
      });
      expect(getGrandparent).not.toHaveBeenCalled();
    });

    test('stops observing when removed or unmounted', () => {
      const { container, rerender, unmount } = render(<View />);
      const node = container.firstChild;

      expect(resizeObserver.observe).not.toHaveBeenCalled();

      rerender(<View onLayout={() => {}} />);
      rerender(<View onLayout={() => {}} />);
      expect(resizeObserver.observe).toHaveBeenCalledExactlyOnceWith(node);
      expect(resizeObserver.unobserve).not.toHaveBeenCalled();

      rerender(<View />);
      expect(resizeObserver.unobserve).toHaveBeenCalledExactlyOnceWith(node);

      rerender(<View onLayout={() => {}} />);
      unmount();
      expect(resizeObserver.observe).toHaveBeenCalledTimes(2);
      expect(resizeObserver.unobserve).toHaveBeenCalledTimes(2);
    });
  });

  test('prop "pointerEvents"', () => {
    const { container } = render(<View pointerEvents="box-only" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  describe('prop "style"', () => {
    test('value is set', () => {
      const { container } = render(<View style={{ borderWidth: 5 }} />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "testID"', () => {
    test('value is set', () => {
      const { container } = render(<View testID="123" />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "title"', () => {
    test('value is set', () => {
      const { container } = render(<View title="Hello" />);
      expect((container.firstChild as HTMLElement).getAttribute('title')).toBe(
        'Hello'
      );
    });
  });

  describe('prop "type"', () => {
    test('default is "button" when role is "button"', () => {
      const { container } = render(<View role="button" />);
      expect((container.firstChild as HTMLElement).getAttribute('type')).toBe(
        'button'
      );
    });
  });

  describe('prop "unstable_type"', () => {
    test('value is set', () => {
      const { container } = render(<View unstable_type="submit" />);
      const element = container.firstChild as HTMLElement;
      expect(element.getAttribute('type')).toBe('submit');
    });

    test('invalid value is ignored', () => {
      // @ts-expect-error: "text" is not a valid value
      const { container } = render(<View unstable_type="text" />);
      const element = container.firstChild as HTMLElement;
      expect(element.getAttribute('type')).toBeNull();
    });
  });
});
