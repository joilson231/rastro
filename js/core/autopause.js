import { haversine } from './geo.js';

export const AUTOPAUSE = {
  run: { stopSpeed: 0.5, resumeSpeed: 1.0, holdMs: 5000 },
  ride: { stopSpeed: 1.0, resumeSpeed: 2.0, holdMs: 5000 },
};

export function createAutoPause({ stopSpeed, resumeSpeed, holdMs }) {
  let last = null, state = 'moving', slowSince = null;
  return {
    get state() { return state; },
    update(p) {
      if (last) {
        const dt = (p.t - last.t) / 1000;
        const v = dt > 0 ? haversine(last, p) / dt : 0;
        if (state === 'moving') {
          if (v < stopSpeed) {
            if (slowSince == null) slowSince = p.t;
            if (p.t - slowSince >= holdMs) state = 'paused';
          } else slowSince = null;
        } else if (v >= resumeSpeed) { state = 'moving'; slowSince = null; }
      }
      last = p;
      return state;
    },
  };
}
