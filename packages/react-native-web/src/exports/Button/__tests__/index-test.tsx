import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import Button from '../';
import type { HostNode } from '../../../types';

describe('components/Button', () => {
  test('press calls onPress', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(<Button onPress={onPress} ref={ref} title="Save" />);
    act(() => {
      domEvent.pointerdown(ref.current);
      domEvent.pointerup(ref.current);
    });
    expect(onPress).toHaveBeenCalledOnce();
  });

  test('prop "disabled" disables press', () => {
    const onPress = vi.fn();
    const ref = createRef<HostNode>();
    render(<Button disabled={true} onPress={onPress} ref={ref} title="Save" />);
    act(() => {
      domEvent.pointerdown(ref.current);
      domEvent.pointerup(ref.current);
    });
    expect(onPress).not.toHaveBeenCalled();
  });
});
