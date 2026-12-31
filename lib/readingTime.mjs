/*
 * WHY
 * A page view and a tap tell us nothing about time spent on a page.
 * Estimate foreground reading in a focused tab, starting on arrival.
 * A long pause is ambiguous, so cap each unattended stretch at 30 seconds.
 * Scroll, pointer and keyboard activity renew that allowance.
 * Never record the key, pointer location or text being read.
 * Neither a reporting tick nor a delayed callback can renew the allowance.
 * Stop on blur, hiding, navigation and pagehide, including bfcache.
 * Send deltas so replaying a hide event cannot count an interval twice.
 * Keep fractions until the next flush, and retain time if Pulse loads late.
 * Attribute to the captured route even when Next has changed the URL.
 * No new identifiers, cookies, or database writes outside existing Pulse.
 * This is an estimate of engaged page time, not proof of comprehension.
 * The clock takes monotonic timestamps so offline tests need no delays.
 */
export function isReadingPage(path) {
  return /^\/(?:words|verses|books|topics|bible-reading-plan|names-of-god)(?:\/[a-z0-9-]+)?\/?$/.test(path)
    || /^\/(?:old-testament-books-in-order|new-testament-books-in-order|books-of-the-bible-in-order|books-of-the-bible|bible-statistics|bible-by-the-numbers|how-long-is-the-bible|how-many-authors-wrote-the-bible)\/?$/.test(path);
}

export function readingClock(send) {
  let last = null;
  let until = 0;
  let pending = 0;
  return (action, now) => {
    if (last !== null) {
      pending += Math.max(0, Math.min(now, until) - last);
      last = now;
    }
    if (action === "resume" && last === null) last = now;
    else if (action !== "activity" || last === null) {
      if (action === "pause") last = null;
      if (action === "pause" || action === "flush") {
        const seconds = Math.floor(pending / 1000);
        if (seconds && send(seconds)) pending -= seconds * 1000;
      }
      return;
    }
    until = now + 30000;
  };
}
