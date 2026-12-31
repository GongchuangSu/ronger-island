// Shared by speech, input and rendering. A page restored from the back/forward
// cache can receive pageshow without another visibilitychange.
let paused = false;
export const isPaused = () => paused || document.hidden;
export const activityEvent = 'ronger:activity';
export function setPaused(next: boolean) {
  if (next === paused) return;
  paused = next;
  document.dispatchEvent(new Event(activityEvent));
}
