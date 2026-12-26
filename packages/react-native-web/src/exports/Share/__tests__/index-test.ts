/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { afterEach, describe, expect, test, vi } from 'vitest';

import Share from '..';

function mockNavigatorShare(share: () => Promise<void>) {
  const mock = vi.fn(share);
  vi.stubGlobal('navigator', { share: mock });
  return mock;
}

describe('apis/Share', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('resolves with sharedAction when the content is shared', async () => {
    const share = mockNavigatorShare(() => Promise.resolve());
    const result = await Share.share({
      message: 'message',
      title: 'title',
      url: 'https://example.com'
    });

    expect(share).toHaveBeenCalledWith({
      text: 'message',
      title: 'title',
      url: 'https://example.com'
    });
    expect(result).toEqual({ action: Share.sharedAction });
  });

  test('resolves with dismissedAction when the dialog is dismissed', async () => {
    mockNavigatorShare(() =>
      Promise.reject(new DOMException('Share canceled', 'AbortError'))
    );
    const result = await Share.share({ message: 'message' });

    expect(result).toEqual({ action: Share.dismissedAction });
  });

  test('rejects when sharing fails', async () => {
    const error = new DOMException('Not allowed', 'NotAllowedError');
    mockNavigatorShare(() => Promise.reject(error));

    await expect(Share.share({ message: 'message' })).rejects.toBe(error);
  });

  test('rejects when the browser has no Web Share API', async () => {
    vi.stubGlobal('navigator', {});

    await expect(Share.share({ message: 'message' })).rejects.toThrow(
      'Share is not supported in this browser'
    );
  });
});
