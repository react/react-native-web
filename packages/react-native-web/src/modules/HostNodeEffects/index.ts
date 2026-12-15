/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { LayoutEvent, Nullable, TextLayoutEvent } from '../../types';
import useElementLayout from '../useElementLayout';
import useResponderEvents from '../useResponderEvents';
import type { ResponderConfig } from '../useResponderEvents/ResponderSystem';
import useTextLayout from '../useTextLayout';

export default function HostNodeEffects(props: {
  hostRef: { readonly current: Nullable<HTMLElement> };
  numberOfLines?: number | undefined;
  onLayout?: ((e: LayoutEvent) => void) | undefined;
  onTextLayout?: ((e: TextLayoutEvent) => void) | undefined;
  responderConfig: ResponderConfig;
}): null {
  useResponderEvents(props.hostRef, props.responderConfig);
  useElementLayout(props.hostRef, props.onLayout);
  useTextLayout(props.hostRef, props.onTextLayout, props.numberOfLines);
  return null;
}
