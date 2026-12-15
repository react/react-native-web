/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import UIManager from '../../exports/UIManager';
import type { Nullable, PlatformMethods } from '../../types';
import * as ResponderSystem from '../useResponderEvents/ResponderSystem';

/**
 * Ref callback for host elements. Adds non-standard methods until React Native
 * has an API like `ReactNative.measure(hostRef, callback)`.
 *
 * Also attaches the Responder System's global listeners, since View, Text and
 * TextInput only render `ResponderEvents` when they have responder props.
 */
export default function setupHostNode(
  hostNode: Nullable<HTMLElement & PlatformMethods>
) {
  if (hostNode != null) {
    hostNode.measure = (callback) => UIManager.measure(hostNode, callback);
    hostNode.measureLayout = (relativeToNode, success, failure) =>
      UIManager.measureLayout(hostNode, relativeToNode, failure, success);
    hostNode.measureInWindow = (callback) =>
      UIManager.measureInWindow(hostNode, callback);
    // Not supported on web. Kept so code shared with native doesn't crash.
    hostNode.setNativeProps = () => {};
    ResponderSystem.attachListeners();
  }
}
