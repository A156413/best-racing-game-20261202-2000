// The track: a closed loop through the control points in config, resampled with a
// Catmull-Rom spline so the centreline is smooth. Each sample knows its position,
// heading, elevation and distance along the lap, which the race logic and the
// renderer both read. Obstacles are placed by progress fraction along the lap.

import { TRACK } from './config.js';

/** Catmull-Rom interpolation of one coordinate between four control points. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function createTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const perSeg = Math.max(4, Math.round(TRACK.samples / n));
  const xs = [];
  const ys = [];
  const elevs = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < perSeg; s += 1) {
      const t = s / perSeg;
      xs.push(catmull(p0.x, p1.x, p2.x, p3.x, t));
      ys.push(catmull(p0.y, p1.y, p2.y, p3.y, t));
      elevs.push(catmull(p0.elev, p1.elev, p2.elev, p3.elev, t));
    }
  }
  const count = xs.length;
  const dist = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    dist[i + 1] = dist[i] + Math.hypot(xs[j] - xs[i], ys[j] - ys[i]);
  }
  const length = dist[count];
  const angle = new Float64Array(count);
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = (i - 1 + count) % count;
    const b = (i + 1) % count;
    angle[i] = Math.atan2(ys[b] - ys[a], xs[b] - xs[a]);
  }
  // Curvature from the heading change over a ±6-sample window (~85 world units),
  // so it measures the bend of the road, not sample-to-sample jitter.
  for (let i = 0; i < count; i += 1) {
    const a = (i - 6 + count) % count;
    const b = (i + 6) % count;
    let turn = angle[b] - angle[a];
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const span = dist[(i + 6) % count] - dist[i] + (i + 6 >= count ? length : 0);
    curvature[i] = Math.abs(turn) / Math.max(1, Math.abs(span) || 84);
  }

  const track = {
    count,
    length,
    xs,
    ys,
    elevs,
    dist,
    angle,
    curvature,
    /** Distance along the lap of a sample index. */
    distanceAt(i) {
      return dist[((i % count) + count) % count];
    },
    /** Sample index nearest a distance along the lap. */
    indexAt(distance) {
      let d = ((distance % length) + length) % length;
      let lo = 0;
      let hi = count;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (dist[mid] < d) lo = mid + 1;
        else hi = mid;
      }
      return Math.max(0, lo - 1);
    },
    /** World position of the centreline at a distance along the lap. */
    pointAt(distance) {
      const i = this.indexAt(distance);
      const j = (i + 1) % count;
      const seg = dist[i + 1] - dist[i] || 1;
      const t = Math.min(1, Math.max(0, ((((distance % length) + length) % length) - dist[i]) / seg));
      return {
        x: xs[i] + (xs[j] - xs[i]) * t,
        y: ys[i] + (ys[j] - ys[i]) * t,
        angle: angle[i],
        elev: elevs[i] + (elevs[j] - elevs[i]) * t,
        index: i,
      };
    },
    /** World position at a progress fraction (0..1) of the lap, offset sideways by `off`. */
    pointAtFraction(frac, off = 0) {
      const p = this.pointAt(frac * length);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      return { x: p.x + nx * off, y: p.y + ny * off, angle: p.angle, elev: p.elev };
    },
    /**
     * Nearest centreline sample to (x, y), searching a window around `hint` (the car's
     * last known sample) so a car never snaps to the far side of the loop.
     */
    nearest(x, y, hint) {
      const window = 48;
      let best = hint;
      let bestD = Infinity;
      for (let k = -window; k <= window; k += 1) {
        const i = ((hint + k) % count + count) % count;
        const dx = xs[i] - x;
        const dy = ys[i] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      // If the window found nothing close (a fresh spawn), fall back to a full scan.
      if (bestD > 120 * 120) {
        for (let i = 0; i < count; i += 1) {
          const dx = xs[i] - x;
          const dy = ys[i] - y;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      }
      return { index: best, dist: Math.sqrt(bestD) };
    },
  };

  // Obstacles in world coordinates, placed once from the config fractions.
  track.oil = TRACK.oil.map((o) => ({ ...track.pointAtFraction(o.at, o.off), radius: 26 }));
  track.boost = TRACK.boost.map((b) => ({ ...track.pointAtFraction(b.at, b.off), radius: 30 }));
  track.walls = TRACK.walls.map((w) => {
    const p = track.pointAtFraction(w.at, w.side * (TRACK.halfWidth - 8));
    return { ...p, side: w.side, radius: 20 };
  });
  return track;
}
