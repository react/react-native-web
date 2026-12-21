/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import isSelectionValid from '../../modules/isSelectionValid';
import type { ResponderConfig } from './ResponderSystem';

export type ResponderNode = HTMLElement & { __reactResponderId?: number };

// The config of each registered node, by id
export const responderConfigs = new Map<number, ResponderConfig>();

export function getResponderConfig(
  node: ResponderNode
): ResponderConfig | undefined {
  const id = node.__reactResponderId;
  return id != null ? responderConfigs.get(id) : undefined;
}

/**
 * The 'selectionchange' event targets the document: start the path from the
 * element where the selection starts
 */
export function getSelectionPath(): Array<EventTarget> {
  const path: Array<EventTarget> = [];
  const anchor = window.getSelection()?.anchorNode ?? null;
  let node =
    anchor instanceof Element ? anchor : (anchor?.parentElement ?? null);
  while (node != null) {
    path.push(node);
    node = node.parentElement;
  }
  return path;
}

/**
 * Ignore 'selectionchange' and 'select' events that don't correspond with a
 * person's intent to select text.
 */
export function hasValidSelection(domEvent: Event): boolean {
  if (domEvent.type === 'selectionchange') {
    return isSelectionValid();
  }

  try {
    const { selectionStart, selectionEnd } = domEvent.target as
      | HTMLInputElement
      | HTMLTextAreaElement;

    if (
      typeof selectionStart === 'number' &&
      typeof selectionEnd === 'number'
    ) {
      return selectionStart !== selectionEnd;
    }
  } catch {
    // Some engines throw InvalidStateError when reading selection properties
    // on unsupported types (e.g. type="number")
  }

  return true;
}
