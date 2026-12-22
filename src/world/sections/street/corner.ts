// From the garden to the big block: a lamp for a bridge, a swinging signal, a crossroads, a turning coffee cup, lamp tops, a car on a hook, steps.
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, letters, clod, lump, mat4, polar, put, ring, sp, torus, type Part } from './kit.ts';
import { aircon, bench, bollard, car, CREAM, INK, IRON, lamp, meter, MINT, neon, phoneBox, PINK, planter, signal, STUCCO } from './furniture.ts';
import { GARDEN, pigeon } from './houses.ts';
import { frameGeom } from './facade.ts';

export function corner(b: Builder): void {
  const { a, r, y } = GARDEN;
  // Lamp standing out from the back wall of the garden: a level bridge.
  let sig = '';
  ring(b, a, r, y, () => {
    b.way([-1.95, 0.02, 4.7], { tol: 0.7 });
    b.at([-2, 0, 5.9], -22, () => {
      b.at([0, -0.24, 0], [90, 0, 0], () => lamp(b, 8.6, 1.2));
      b.way([0, 0, 8.0], { tol: 0.6, note: 'level lamp' });
      // A giant signal lying level on two wires.
      sig = b.mover('signal', [0, 0.4, 13.0], { k: 'swing', axis: [0, 0, 1], amp: 0.18, period: 5.2, pivot: [0, 8, 0] }, () => {
        b.at([0, -0.5, 0], [0, 90, 90], () => signal(b, 2, 2.6, false));
        block(b, [0, -0.5, 0], [0.9, 1.05, 3.24], 'metal');
        draw(b, 'paint', [bar([0, 0, 1.2], [0, 8, 0.3], 0.03), bar([0, 0, -1.2], [0, 8, -0.3], 0.03), cb(0, 8.05, 0, 0.3, 0.3, 1.0, 0.05), cb(0, 0.02, 1.2, 0.3, 0.06, 0.3, 0.02), cb(0, 0.02, -1.2, 0.3, 0.06, 0.3, 0.02)], IRON);
      });
    });
  });
  b.trigger('hard', polar(a + 9, r, y), 4, 'street-hard');
  b.way([0, 0.02, 0], { on: sig, tol: 1.2, note: 'swinging signal' });

  // Crossroads: the calm middle of the section.
  ring(b, 214.5, 33.5, 447.4, () => {
    b.slab([0, 0, 0], [14, 0.4, 14], 'asphalt', { tint: 0xe2e4e8 });
    draw(b, 'dirt', [cb(0, -0.65, 0, 13.4, 0.6, 13.4, 0.2), put(clod(41, 2), [1, -0.9, 0], undefined, [5.8, 3.4, 5.4]), put(clod(44), [-3, -0.9, 3], undefined, [3.6, 2.2, 3.4])], 0xcdb8a0);
    block(b, [0, -0.65, 0], [13.4, 0.6, 13.4], 'dirt');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      b.slab([x * 5.2, 0.16, z * 5.2], [3.6, 0.4, 3.6], 'concrete', { tint: 0xfff0d8 });
      draw(b, 'concrete', [cb(x * 3.36, 0.03, z * 5.2, 0.18, 0.32, 3.6, 0.03), cb(x * 5.2, 0.03, z * 3.36, 3.6, 0.32, 0.18, 0.03)], 0xffffff, true);
    }
    draw(b, 'paint', [0, 90, 180, 270].flatMap((q) => Array.from({ length: 5 }, (_, i): Part => [bx(0, 0, 0, 0.55, 0.012, 1.7)[0], mat4([0, 0, 0], [0, q, 0]).multiply(mat4([-2.4 + i * 1.2, 0.004, 4.6], undefined, [0.55, 0.012, 1.7]))])), 0xeeece2);
    draw(b, 'paint', Array.from({ length: 9 }, (_, i) => bx(-2.8 + i * 0.7, 0.004, -2.8 + i * 0.7, 0.1, 0.012, 1.2, [0, 45, 0])), 0xd9b45a, true);
    for (const [x, z, q, on] of [[3.9, 3.9, 180, 0], [-3.9, -3.9, 0, 2], [3.9, -3.9, 90, 1]] as const) b.at([x, 0.16, z], q, () => { draw(b, 'paint', [cy(0, 1.6, 0, 0.07, 3.2, 'y', 8), cy(0, 0.1, 0, 0.14, 0.2, 'y', 10)], IRON); block(b, [0, 1.6, 0], [0.14, 3.2, 0.14], 'metal', 0, { noGrab: true }); b.at([0, 2.85, 0.2], 0, () => signal(b, on)); });
    phoneBox(b, [5.4, 0.16, -5.0], 20); bench(b, [-5.6, 0.16, -5.2], 45); meter(b, [-3.8, 0.16, 6.2], 0);
    car(b, [1.7, 0, 0.2], 8, PINK, 'hatch');
    b.model('trashcan', [5.9, 0.16, 4.6], { rot: -60, collide: 'hull', surface: 'metal' });
    // Newspaper kiosk: the way up.
    b.at([-4.4, 0.16, 5.0], 205, () => kiosk(b));
    b.at([-6.2, 0.16, 3.5], 0, () => lamp(b, 4.6, 1.1, { power: 0.5 }));
  });
  b.way(polar(204.5, 34.5, 447.42), { tol: 1, note: 'crossroads' });
  ring(b, 214.5, 33.5, 447.4, () => { b.way([-3.6, 2.62, 4.6], { tol: 0.8, note: 'kiosk roof' }); });

  // The coffee cup from a café sign, still turning.
  const cup = b.mover('cup', polar(231, 27.5, 451), { k: 'spin', axis: [0, 1, 0], period: 9 }, () => {
    draw(b, 'porcelain', [cy(0, -0.12, 0, 1.4, 0.14, 'y', 40), [cy(0, 0, 0, 1, 1, 'y', 40, 1.55)[0], mat4([0, -0.05, 0], undefined, [1.7, 0.16, 1.7])], torus(0, 0.03, 0, 2.62, 0.05, [90, 0, 0], 48, 6)], 0xf6f1e4);
    draw(b, 'porcelain', [torus(0, 0.045, 0, 2.35, 0.03, [90, 0, 0], 48, 4)], 0x5cae9c, true);
    draw(b, 'porcelain', [[cy(0, 0, 0, 1, 1, 'y', 32, 1.45)[0], mat4([0, 0.85, 0], undefined, [0.85, 1.5, 0.85])], cy(0, 0.1, 0, 0.75, 0.12, 'y', 28), torus(0, 1.6, 0, 1.23, 0.05, [90, 0, 0], 36, 6), torus(1.35, 0.95, 0, 0.42, 0.1, undefined, 20, 8)], 0xf6f1e4);
    draw(b, 'porcelain', [torus(0, 1.25, 0, 1.17, 0.03, [90, 0, 0], 36, 4)], 0x5cae9c, true);
    draw(b, 'paint', [cy(0, 1.5, 0, 1.18, 0.04, 'y', 32)], 0x4a2a18); draw(b, 'paint', [put(lump(2, 0.1), [0.1, 1.52, 0], undefined, [0.6, 0.03, 0.5])], 0xe8cda2, true);
    draw(b, 'steel', [cb(-1.75, 0.12, 0.2, 0.12, 0.05, 1.9, 0.02, [0, 18, 0]), sp(-1.42, 0.13, 1.2, [0.24, 0.05, 0.34], 12)], 0xd8dcde, true);
    b.collider({ t: 'cyl', r: 2.65, hh: 0.09 }, [0, -0.04, 0], 0, 'glass'); b.collider({ t: 'cyl', r: 1.2, hh: 0.8 }, [0, 0.82, 0], 0, 'glass', { noGrab: true });
  });
  b.at(polar(231, 27.5, 451), 0, () => { draw(b, 'paint', [cy(0, -1.1, 0, 0.12, 1.9, 'y', 12), cy(0, -2.1, 0, 0.5, 0.2, 'y', 16), torus(0, -0.35, 0, 0.3, 0.05, [90, 0, 0], 20, 6)], IRON); b.at([0, -2.9, 0], -231 + 180, () => { neon(b, 'OPEN', 0.62, 0xffc26a, [3.8, 1.3, 0.16]); b.at([0, 0, -0.24], 180, () => neon(b, 'OPEN', 0.62, 0xffc26a)); }); });
  b.way([0, 0.05, 0], { on: cup, tol: 2.6, note: 'coffee cup' });
  ring(b, 231, 27.5, 451, () => { b.way([-1.9, 0.05, -0.2], { tol: 0.7 }); b.way([-0.4, 0.05, 1.95], { tol: 0.6 }); });

  // Lamp tops, their posts dropping away into the haze.
  const tops = [[240.8, 26.4, 451.8], [249, 27.2, 452.8], [257.2, 26.6, 453.7]] as const;
  tops.forEach(([aa, rr, yy], i) => {
    b.at(polar(aa, rr, yy), -aa, () => {
      const L = 9 + i * 2;
      draw(b, 'paint', [cy(0, -0.12, 0, 0.66, 0.24, 'y', 20, 0.8), cy(0, -0.3, 0, 0.72, 0.12, 'y', 20), ...[0, 60, 120, 180, 240, 300].map((q) => { const c = Math.cos(q * Math.PI / 180), s = Math.sin(q * Math.PI / 180); return bar([c * 0.6, -0.34, s * 0.6], [c * 0.36, -1.15, s * 0.36], 0.03, 4); }), cy(0, -1.22, 0, 0.4, 0.14, 'y', 16, 1.1), cy(0, -1.2 - L / 2, 0, 0.13, L, 'y', 10), torus(0, -2.3, 0, 0.2, 0.05, [90, 0, 0], 16, 6), cy(0, -1 - L, 0, 0.3, 0.9, 'y', 14, 0.6), bar([-0.6, -2.0, 0], [0.6, -2.0, 0], 0.04)], IRON);
      draw(b, 'glow', [cy(0, -0.72, 0, 0.3, 0.7, 'y', 12, 1.3)], 0xffd9a0); b.light([0, -0.75, 0], 0xffc787, 1.7, i === 1 ? 0.6 : 0);
      b.disc([0, -1.4 - L, 0], 1.0, 0.4, 'concrete', { tint: 0xfff0d8, segs: 9 });
      b.collider({ t: 'cyl', r: 0.68, hh: 0.17 }, [0, -0.17, 0], 0, 'metal');
      b.collider({ t: 'cyl', r: 0.36, hh: 0.45 }, [0, -0.8, 0], 0, 'glass', { noGrab: true });
      b.collider({ t: 'cyl', r: 0.16, hh: L / 2 }, [0, -1.2 - L / 2, 0], 0, 'metal', { noGrab: true });
    });
    b.way(polar(aa, rr, yy + 0.02), { tol: 0.45, note: 'lamp top' });
  });

  // A car being towed by something nobody can see.
  const hook = b.mover('tow', polar(267.3, 26.2, 452.9), { k: 'swing', axis: [1, 0, 0], amp: 0.16, period: 6, pivot: [0, 10, 0] }, () => {
    car(b, [0, 0, 0], 0, MINT, 'sedan');
    draw(b, 'steel', [...[-1, 1].flatMap((x) => [-1.2, 1.2].map((z) => bar([x * 0.86, 0.75, z], [0, 4.4, 0], 0.025, 4))), bar([0, 4.4, 0], [0, 14, 0], 0.04, 6), torus(0, 4.5, 0, 0.22, 0.06, undefined, 16, 6)], 0x9aa3a5);
    draw(b, 'paint', [cb(0, 5.1, 0, 0.5, 0.8, 0.36, 0.08), bx(0, 5.1, 0.19, 0.36, 0.12, 0.02)], 0xd9a53a);
  }, -267.3);
  b.way([0, 1.45, -0.35], { on: hook, tol: 0.9, note: 'towed car' });

  // Steps between two missing houses.
  ring(b, 282.3, 27.2, 453.6, () => {
    const L = 7.2, R = 4.6, W = 3;
    b.slab([0, 0, -1.3], [W + 1.6, 0.5, 2.4], 'cobble', { tint: 0xf0e4d0 });
    b.stairs([0, 0, -0.2], [0, R, L], W, 'cobble', { tint: 0xf4ead8 });
    b.slab([0, R, L + 1.3], [W + 1.6, 0.5, 2.7], 'cobble', { tint: 0xf0e4d0 });
    draw(b, 'dirt', [put(clod(51), [0, R * 0.42 - 0.35, L * 0.5], [-32.5, 0, 0], [1.5, 1.5, 4.0]), put(clod(53), [0, R - 0.48, L + 1.3], undefined, [2, 1.6, 1.2]), put(clod(54), [0, -0.48, -1.3], undefined, [2, 1.3, 1.1])], 0xcdb8a0);
    // Wall with a door, a lit window and a cat, following the steps.
    const X = -W / 2 - 0.35;
    b.box([X, R * 0.5 + 0.6, L * 0.5], [0.5, R + 3.2, L + 1.6], STUCCO, { tint: PINK, surface: 'stone', chamfer: 0.06 });
    draw(b, STUCCO, [cb(X, R + 2.28, L * 0.5, 0.8, 0.24, L + 1.9, 0.05), cb(X + 0.27, 1.45, 1.1, 0.1, 2.5, 1.3, 0.02), cb(X + 0.27, R + 0.55, 5.1, 0.1, 1.7, 1.5, 0.02)], CREAM);
    draw(b, 'bluewood', [cb(X + 0.31, 1.35, 1.1, 0.08, 2.2, 1.0, 0.02)], 0xa8e0d0); draw(b, 'brass', [sp(X + 0.4, 1.3, 1.45, 0.06, 8), cb(X + 0.37, 1.65, 1.1, 0.03, 0.06, 0.26, 0.01)], 0xd8b060, true);
    draw(b, 'glow', [bx(X + 0.32, R + 0.55, 5.1, 0.05, 1.45, 1.25)], 0xc98a42); draw(b, 'paint', [bx(X + 0.36, R + 0.55, 5.1, 0.05, 1.45, 0.06), bx(X + 0.36, R + 0.75, 5.1, 0.05, 0.06, 1.25)], CREAM, true);
    b.at([X + 0.26, 2.62, 3.1], 90, () => { draw(b, 'paint', [bar([0, 0, 0], [0, 0.15, 0.45], 0.035), cy(0, 0.02, 0.5, 0.16, 0.24, 'y', 10, 0.6)], IRON, true); draw(b, 'glow', [sp(0, -0.12, 0.5, 0.12, 8)], 0xffd9a0, true); b.light([0, -0.15, 0.5], 0xffc787, 0.8, 0.6); });
    b.model('cat', [X, R + 2.4, 2.4], { scale: 1.7, rot: 100, surface: 'stone' });
    planter(b, [X + 0.45, R - 0.42, 5.1], 90, 1.3, 6);
    // The far side of that wall, seen from a long way off.
    b.at([X - 0.25, 0, 0], -90, () => { for (const [z, y] of [[1.4, 2.2], [4.4, 2.2], [1.4, 5.2], [4.4, 5.2]] as const) { draw(b, 'glow', [bx(z, y, 0.02, 1.0, 1.4, 0.04)], y > 3 ? 0xc98a42 : 0x5a4426); b.mesh(frameGeom(1.2, 1.6), 'paint', mat4([z, y, 0.05]), { tint: CREAM }); draw(b, STUCCO, [bx(z, y - 0.9, 0.1, 1.5, 0.12, 0.22)], CREAM, true); } });
    // Handrail down the middle side.
    draw(b, 'paint', [bar([W / 2 - 0.12, 0.95, -0.2], [W / 2 - 0.12, R + 0.95, L], 0.04, 6), ...Array.from({ length: 6 }, (_, i) => bar([W / 2 - 0.12, i * R / 5, -0.2 + i * (L + 0.2) / 5], [W / 2 - 0.12, i * R / 5 + 0.95, -0.2 + i * (L + 0.2) / 5], 0.03, 5))], IRON);
    bollard(b, [1.5, 0, -2.0], 0.13, 0.8); bollard(b, [-1.0, 0, -2.2], 0.13, 0.8); pigeon(b, [1.7, R, L + 2.1], 30);
    aircon(b, [X - 0.27, R - 0.6, 5.9], -90, 1.1, 0.75, 0.6);
    b.way([0.3, 0.02, -1.1], { tol: 0.9, note: 'steps' }); b.way([0.3, R * 0.5 + 0.2, L * 0.5], { tol: 0.8 }); b.way([0.4, R + 0.02, L + 1.2], { tol: 0.8, note: 'top of the steps' });
  });
}

function kiosk(b: Builder): void {
  b.at([0, 0, 0], 0, () => {
    draw(b, 'paint', [cy(0, 1.05, 0, 1.15, 2.1, 'y', 8)], 0x2f6f66); draw(b, 'paint', [cy(0, 0.08, 0, 1.25, 0.16, 'y', 8), cy(0, 2.18, 0, 1.45, 0.1, 'y', 8), cy(0, 2.35, 0, 1.38, 0.24, 'y', 8, 0.95)], CREAM);
    draw(b, 'glow', [cb(0, 1.35, 1.06, 0.85, 0.8, 0.06, 0.01)], 0xd9a060); draw(b, 'paint', [cb(0, 0.9, 1.2, 1.0, 0.06, 0.36, 0.01), cb(-0.02, 1.85, 1.2, 1.0, 0.05, 0.5, 0.01, [16, 0, 0])], CREAM, true);
    draw(b, 'paper', Array.from({ length: 8 }, (_, i) => cb(-0.36 + (i % 4) * 0.24, 0.96 + Math.floor(i / 4) * 0.04, 1.2, 0.2, 0.04, 0.26, 0.004, [0, i * 9 - 20, 0])), 0xf4efe0, true);
    draw(b, 'paper', [-50, 50].flatMap((q) => [0.7, 1.15, 1.6].map((y): Part => [bx(0, 0, 0, 1, 1, 1)[0], mat4([0, 0, 0], [0, q, 0]).multiply(mat4([0, y, 1.09], undefined, [0.55, 0.36, 0.03]))])), 0xe8d8b0, true);
    draw(b, 'paint', letters('NEWS', 0.2, 0.05).map(([g, m]): Part => [g, mat4([0, 2.0, 1.12]).multiply(m)]), INK, true);
    b.light([0, 1.4, 1.3], 0xffc787, 1.0, 0.5);
    b.collider({ t: 'cyl', r: 1.36, hh: 1.235 }, [0, 1.235, 0], 0, 'metal');
  });
}
