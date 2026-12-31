import { isPaused, activityEvent } from './activity.ts';
export function sceneProfile(cores: number, memoryGB?: number, reducedMotion = false) {
  const limited = (cores > 0 && cores <= 4) || (memoryGB !== undefined && memoryGB <= 4);
  return {
    fps: limited || reducedMotion ? 30 : 60,
    shadowSize: limited ? 512 : 1024,
    pixels: limited ? 650_000 : 1_500_000,
    maxRatio: limited ? 1.5 : 2,
  };
}

export function deviceProfile() {
  return sceneProfile(navigator.hardwareConcurrency,
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function pixelRatio(width: number, height: number, dpr: number, profile: ReturnType<typeof sceneProfile>) {
  return Math.min(dpr || 1, profile.maxRatio, Math.sqrt(profile.pixels / Math.max(1, width * height)));
}

// Returning false from draw puts a static scene to sleep until invalidate().
// Pauses never advance simulation time, and multiple updates share one frame.
export function runScene(canvas: HTMLCanvasElement, draw: (dt: number, elapsed: number) => boolean | void,
  fallback: () => void, fps = 60) {
  let frame: number | null = null;
  let visible = true;
  let stopped = false;
  let drawing = false;
  let last: number | null = null;
  let due = 0;
  let elapsed = 0;
  const interval = 1000 / fps;
  function cancel() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    last = null;
  }
  function fail() {
    if (stopped) return;
    stopped = true;
    cancel();
    fallback();
  }
  function invalidate() {
    if (!stopped && !drawing && frame === null && visible && !isPaused()) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now: number) {
    frame = null;
    if (stopped || !visible || isPaused()) return;
    if (last !== null && now < due - 0.5) return invalidate();
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
    due = (last === null || now - due >= interval ? now : due) + interval;
    last = now;
    elapsed += dt;
    drawing = true;
    try {
      if (draw(dt, elapsed) === false) {
        last = null;
        return;
      }
    } catch (error) {
      console.warn('3D 场景已暂停', error);
      fail();
    } finally {
      drawing = false;
    }
    invalidate();
  }
  function sync() {
    cancel();
    invalidate();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener(activityEvent, sync);
  canvas.addEventListener('webglcontextlost', fail);
  invalidate();
  function stop() {
    stopped = true;
    cancel();
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    document.removeEventListener(activityEvent, sync);
    canvas.removeEventListener('webglcontextlost', fail);
  }
  return Object.assign(stop, { invalidate });
}
