import { haversine } from './geo.js';

// para: velocidade abaixo de stopSpeed por holdMs; volta: afastar-se resumeDistance do ponto onde parou
export const AUTOPAUSE = {
  run: { stopSpeed: 0.5, resumeDistance: 10, holdMs: 5000 },
  ride: { stopSpeed: 1.0, resumeDistance: 15, holdMs: 5000 },
};

export function createAutoPause({ stopSpeed, resumeDistance, holdMs }) {
  let last = null, state = 'moving', slowSince = null, anchor = null;
  return {
    get state() { return state; },
    update(p) {
      if (last) {
        if (state === 'moving') {
          const dt = (p.t - last.t) / 1000;
          const v = dt > 0 ? haversine(last, p) / dt : 0;
          if (v < stopSpeed) {
            if (slowSince == null) slowSince = p.t;
            if (p.t - slowSince >= holdMs) { state = 'paused'; anchor = p; }
          } else slowSince = null;
        } else if (haversine(anchor, p) >= resumeDistance) {
          state = 'moving'; slowSince = null; anchor = null;
        }
      }
      last = p;
      return state;
    },
  };
}
