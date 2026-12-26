/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import invariant from 'invariant';
import type * as RN from 'react-native';

class Share {
  static share(
    content: RN.ShareContent,
    options: RN.ShareOptions = {}
  ): Promise<RN.ShareAction> {
    invariant(
      typeof content === 'object' && content != null,
      'Content to share must be a valid object'
    );
    invariant(
      typeof content.url === 'string' || typeof content.message === 'string',
      'At least one of URL and message is required'
    );
    invariant(
      typeof options === 'object' && options !== null,
      'Options must be a valid object'
    );
    invariant(
      !content.title || typeof content.title === 'string',
      'Invalid title: title should be a string.'
    );

    if (window.navigator.share !== undefined) {
      return window.navigator
        .share({
          title: content.title,
          text: content.message,
          url: content.url
        })
        .then(
          () => ({ action: Share.sharedAction }),
          (error) => {
            // The user closed the share dialog
            if (error?.name === 'AbortError') {
              return { action: Share.dismissedAction };
            }
            throw error;
          }
        );
    } else {
      return Promise.reject(
        new Error('Share is not supported in this browser')
      );
    }
  }

  /**
   * The content was successfully shared.
   */
  static get sharedAction(): 'sharedAction' {
    return 'sharedAction';
  }

  /**
   * The dialog has been dismissed.
   */
  static get dismissedAction(): 'dismissedAction' {
    return 'dismissedAction';
  }
}

export default Share;
