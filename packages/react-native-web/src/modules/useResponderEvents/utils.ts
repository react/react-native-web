/**
 * Copyright (c) Nicolas Gallagher
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import isSelectionValid from '../../modules/isSelectionValid';

export type ResponderNode = HTMLElement & { __reactResponderId?: number };

/**
 * The registered nodes of an event path, deepest first
 */
export function getResponderPath(
  eventPath: ReadonlyArray<EventTarget>
): Array<ResponderNode> {
  return eventPath.filter(
    (node): node is ResponderNode =>
      (node as ResponderNode).__reactResponderId != null
  );
}

/**
 * The 'selectionchange' event targets the document: start the path from the
 * node where the selection starts
 */
export function getSelectionPath(): Array<EventTarget> {
  const path: Array<EventTarget> = [];
  let node = window.getSelection()?.anchorNode ?? null;
  while (node != null) {
    path.push(node);
    node = node.parentNode;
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
