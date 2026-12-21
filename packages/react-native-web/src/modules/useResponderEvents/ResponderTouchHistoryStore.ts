/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * Copied from React Native at a5d3ba5455b:
 * packages/react-native/src/private/renderer/events/ResponderTouchHistoryStore.js
 */

/**
 * Tracks the position and time of each active touch by `touch.identifier`. We
 * should typically only see IDs in the range of 1-20 because IDs get recycled
 * when touches end and start again.
 */
export type TouchRecord = {
  touchActive: boolean;
  startPageX: number;
  startPageY: number;
  startTimeStamp: number;
  currentPageX: number;
  currentPageY: number;
  currentTimeStamp: number;
  previousPageX: number;
  previousPageY: number;
  previousTimeStamp: number;
};

type Touch = {
  identifier: number;
  pageX: number;
  pageY: number;
  timestamp: number;
};

export type TouchEvent = {
  changedTouches: Array<Touch>;
  touches: Array<Touch>;
};

export type TopLevelType =
  | 'topTouchStart'
  | 'topTouchMove'
  | 'topTouchEnd'
  | 'topTouchCancel'
  | 'topScroll'
  | 'topSelectionChange';

export function isStartish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchStart';
}

export function isMoveish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchMove';
}

export function isEndish(topLevelType: TopLevelType): boolean {
  return topLevelType === 'topTouchEnd' || topLevelType === 'topTouchCancel';
}

export type TouchHistory = {
  touchBank: Array<TouchRecord>;
  numberActiveTouches: number;
  indexOfSingleActiveTouch: number;
  mostRecentTimeStamp: number;
};

const touchBank: Array<TouchRecord> = [];
const touchHistory: TouchHistory = {
  touchBank,
  numberActiveTouches: 0,
  // If there is only one active touch, we remember its location. This prevents
  // us having to loop through all of the touches all the time in the most
  // common case.
  indexOfSingleActiveTouch: -1,
  mostRecentTimeStamp: 0
};

// On the web, the adapter gives each pointer the smallest free identifier, and
// records moves and ends only for pointers that started.

function recordTouchStart(touch: Touch): void {
  const { identifier, pageX, pageY, timestamp } = touch;
  touchBank[identifier] = {
    touchActive: true,
    startPageX: pageX,
    startPageY: pageY,
    startTimeStamp: timestamp,
    currentPageX: pageX,
    currentPageY: pageY,
    currentTimeStamp: timestamp,
    previousPageX: pageX,
    previousPageY: pageY,
    previousTimeStamp: timestamp
  };
  touchHistory.mostRecentTimeStamp = timestamp;
}

function recordTouchMove(touch: Touch): void {
  const touchRecord = touchBank[touch.identifier];
  if (touchRecord != null) {
    touchRecord.touchActive = true;
    touchRecord.previousPageX = touchRecord.currentPageX;
    touchRecord.previousPageY = touchRecord.currentPageY;
    touchRecord.previousTimeStamp = touchRecord.currentTimeStamp;
    touchRecord.currentPageX = touch.pageX;
    touchRecord.currentPageY = touch.pageY;
    const timestamp = touch.timestamp;
    touchRecord.currentTimeStamp = timestamp;
    touchHistory.mostRecentTimeStamp = timestamp;
  }
}

function recordTouchEnd(touch: Touch): void {
  const touchRecord = touchBank[touch.identifier];
  if (touchRecord != null) {
    touchRecord.touchActive = false;
    touchRecord.previousPageX = touchRecord.currentPageX;
    touchRecord.previousPageY = touchRecord.currentPageY;
    touchRecord.previousTimeStamp = touchRecord.currentTimeStamp;
    touchRecord.currentPageX = touch.pageX;
    touchRecord.currentPageY = touch.pageY;
    const timestamp = touch.timestamp;
    touchRecord.currentTimeStamp = timestamp;
    touchHistory.mostRecentTimeStamp = timestamp;
  }
}

const ResponderTouchHistoryStore = {
  recordTouchTrack(topLevelType: TopLevelType, nativeEvent: TouchEvent): void {
    if (isMoveish(topLevelType)) {
      nativeEvent.changedTouches.forEach(recordTouchMove);
    } else if (isStartish(topLevelType)) {
      nativeEvent.changedTouches.forEach(recordTouchStart);
      touchHistory.numberActiveTouches = nativeEvent.touches.length;
      const [firstTouch] = nativeEvent.touches;
      if (touchHistory.numberActiveTouches === 1 && firstTouch != null) {
        touchHistory.indexOfSingleActiveTouch = firstTouch.identifier;
      }
    } else if (isEndish(topLevelType)) {
      nativeEvent.changedTouches.forEach(recordTouchEnd);
      touchHistory.numberActiveTouches = nativeEvent.touches.length;
      if (touchHistory.numberActiveTouches === 1) {
        for (let i = 0; i < touchBank.length; i++) {
          const touchTrackToCheck = touchBank[i];
          if (touchTrackToCheck != null && touchTrackToCheck.touchActive) {
            touchHistory.indexOfSingleActiveTouch = i;
            break;
          }
        }
      }
    }
  },

  touchHistory
};

export default ResponderTouchHistoryStore;
