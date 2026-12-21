/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { createRef } from 'react';
import { describe, expect, test } from 'vitest';

import PanResponder from '..';
import type { HostNode } from '../../../types';
import View, { type ViewProps } from '../../View';

function renderPan() {
  const log: Array<[string, number, number]> = [];
  const panResponder = PanResponder.create({
    onPanResponderGrant: (_, { dx, dy }) => {
      log.push(['grant', dx, dy]);
    },
    onPanResponderMove: (_, { dx, dy }) => {
      log.push(['move', dx, dy]);
    },
    onPanResponderRelease: (_, { dx, dy }) => {
      log.push(['release', dx, dy]);
    },
    onStartShouldSetPanResponder: () => true
  });
  const ref = createRef<HostNode>();
  // RN types the handlers with React Native events, View with DOM events
  render(
    <View {...(panResponder.panHandlers as unknown as ViewProps)} ref={ref} />
  );
  return { log, panResponder, target: ref.current };
}

function pan(target: HostNode | null) {
  // The time stamps tell the moves apart
  const pointerType = 'touch';
  domEvent.pointerdown(target, { pointerType, timeStamp: 1, x: 10, y: 10 });
  domEvent.pointermove(target, { pointerType, timeStamp: 2, x: 30, y: 15 });
  domEvent.pointerup(target, { pointerType, timeStamp: 3, x: 30, y: 15 });
}

describe('apis/PanResponder', () => {
  test('a pan calls grant, move and release with the distance', () => {
    const { log, target } = renderPan();
    pan(target);
    expect(log).toEqual([
      ['grant', 0, 0],
      ['move', 20, 5],
      ['release', 20, 5]
    ]);
  });

  test('getInteractionHandle returns null, as in React Native', () => {
    const { panResponder } = renderPan();
    expect(panResponder.getInteractionHandle()).toBeNull();
  });
});
