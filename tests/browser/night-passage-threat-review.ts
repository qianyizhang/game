import { drawThreat } from '../../src/games/night-passage/ui/presentation/threats';
import { threatens, type ThreatShape } from '../../src/games/night-passage/domain/threats';
import { applyCommand, createGame } from '../../src/games/night-passage/domain/game';
import { drawWindup, drawEnemyShots } from '../../src/games/night-passage/ui/presentation/windup';

/** Raster containment in rules geometry, allowing one backing pixel for antialiasing. */
export function inspectThreatBoundaries() {
  const shapes: ThreatShape[] = [];
  const center = { x: 200, y: 200 };
  for (const radius of [1, 8, 25, 75, 165]) shapes.push({ kind: 'circle', center, radius });
  for (const aim of [-3, -1, 1, 3])
    for (const radius of [5, 20, 165])
      for (const arc of [0.3, Math.PI * 1.25, Math.PI * 1.8])
        shapes.push({ kind: 'sector', center, radius, aim, arc });
  for (const aim of [-3, -1, 1, 3])
    for (const radius of [1, 8, 25])
      shapes.push({
        kind: 'line',
        from: { x: 180, y: 180 },
        to: { x: 180 + Math.cos(aim) * 120, y: 180 + Math.sin(aim) * 120 },
        radius,
      });
  for (const width of [2, 10, 30, 125])
    shapes.push({ kind: 'annulus', center, radius: 165, inner: 165 - width });
  const violations: { shape: ThreatShape; scale: number; outside: number }[] = [];
  let painted = 0,
    restored = true,
    clearHoles = true;
  for (const scale of [1, 2]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 400 * scale;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.scale(scale, scale);
    for (const shape of shapes) {
      ctx.clearRect(0, 0, 400, 400);
      ctx.fillStyle = '#00ff00';
      ctx.lineWidth = 13;
      ctx.lineJoin = 'round';
      drawThreat(ctx, shape);
      restored &&= ctx.fillStyle === '#00ff00' && ctx.lineWidth === 13 && ctx.lineJoin === 'round';
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let outside = 0;
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++) {
          if (!pixels[(y * canvas.width + x) * 4 + 3]) continue;
          painted++;
          // Continuous expansion includes narrow apex coverage missed by grid-neighbor sampling.
          if (!threatens(shape, { x: (x + 0.5) / scale, y: (y + 0.5) / scale }, 1 / scale))
            outside++;
        }
      if (outside) violations.push({ shape, scale, outside });
      if (shape.kind === 'annulus')
        clearHoles &&= ctx.getImageData(200 * scale, 200 * scale, 1, 1).data[3] === 0;
      ctx.fillRect(0, 0, 1, 1);
      const marker = ctx.getImageData(0, 0, 1, 1).data;
      restored &&= marker[1] === 255 && marker[3] === 255;
    }
  }
  return { cases: shapes.length * 2, violations, painted, restored, clearHoles };
}

/** Fire the five lanes after changing aim mid-draw. Then isolate a blocked enemy shot. */
export function inspectShotGuides(scale: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 960 * scale;
  canvas.height = 600 * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(scale, scale);
  const input = {
    x: 0,
    y: 0,
    aim: -Math.PI / 2,
    attack: false,
    special: false,
    cast: false,
    call: false,
    dash: false,
  };
  const start = applyCommand(createGame('MORNING-STAR'), {
    type: 'start',
    weapon: 'bow',
    runes: [],
  }).state;
  const aiming = applyCommand(start, {
    type: 'frame',
    ticks: 1,
    input: { ...input, aim: 0, special: true },
  }).state;
  const ready = applyCommand(aiming, { type: 'frame', ticks: 16, input }).state;
  const snapshot = JSON.stringify(ready);
  const alpha = (x: number, y: number) =>
    ctx.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data[3];
  drawWindup(ctx, ready);
  const held = canvas.toDataURL();
  ctx.clearRect(0, 0, 960, 600);
  drawWindup(ctx, ready);
  const stable = held === canvas.toDataURL() && JSON.stringify(ready) === snapshot;
  const released = applyCommand(ready, { type: 'frame', ticks: 1, input }).state;
  const paths = released.projectiles
    .filter((s) => !s.hostile)
    .map((shot) => {
      const aim = Math.atan2(shot.vy, shot.vx);
      const sample = (range: number) =>
        alpha(ready.player.x + Math.cos(aim) * range, ready.player.y + Math.sin(aim) * range) > 0;
      return [sample(100), sample(340)];
    });
  const oldAim = alpha(ready.player.x + 100, ready.player.y);
  ctx.clearRect(0, 0, 960, 600);
  drawWindup(ctx, released);
  const onRelease = alpha(480, 370);
  // The wall interrupts the orange warning as well as the actual projectile.
  const archer = start.enemies.find((e) => e.kind === 'archer')!;
  start.enemies = [archer];
  Object.assign(archer, { x: 180, y: 265, aim: 0, windup: 1 });
  drawEnemyShots(ctx, start, archer);
  const beforeCover = alpha(240, 265),
    behindCover = alpha(400, 265);
  const airborne = applyCommand(start, { type: 'frame', ticks: 20, input }).state;
  const stopped = applyCommand(airborne, { type: 'frame', ticks: 15, input }).state;
  return {
    stable,
    paths,
    oldAim,
    onRelease,
    beforeCover,
    behindCover,
    inFlight: airborne.projectiles.length,
    pastCover: stopped.projectiles.length,
  };
}
