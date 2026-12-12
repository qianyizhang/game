import { ARENA } from '../../domain/content';
import { ENEMY_SHOT_RADIUS, PLAYER_SHOT_RADIUS } from '../../domain/effects';
import { clearLine } from '../../domain/geometry';
import { actionMove, shotPattern } from '../../domain/moves';
import { ENEMY_SHOT_LIFE, enemyShotSpeed, projectileAngles } from '../../domain/threats';
import type { Enemy, Point, StateView } from '../../domain/types';

// Stop the guide at the last visible point, within one ground unit. The combat
// rules still resolve movement, enemy radii and impacts at the actual hit tick.
function visibleReach(state: StateView, p: Point, aim: number, reach: number, clearance: number) {
  const dx = Math.cos(aim),
    dy = Math.sin(aim);
  const clear = (length: number) =>
    clearLine(state, p, { x: p.x + dx * length, y: p.y + dy * length }, clearance);
  if (clear(reach)) return reach;
  let near = 0,
    far = reach;
  while (far - near > 1) {
    const middle = (near + far) / 2;
    if (clear(middle)) near = middle;
    else far = middle;
  }
  return near;
}

function clipArena(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.rect(
    ARENA.margin,
    ARENA.margin,
    ARENA.width - 2 * ARENA.margin,
    ARENA.height - 2 * ARENA.margin,
  );
  ctx.clip();
}

export function drawEnemyShots(ctx: CanvasRenderingContext2D, state: StateView, enemy: Enemy) {
  const angles = projectileAngles(enemy, state.region);
  if (!angles.length) return;
  const reach = enemyShotSpeed(state.region) * ENEMY_SHOT_LIFE;
  ctx.save();
  clipArena(ctx);
  ctx.beginPath();
  for (const aim of angles) {
    const length = visibleReach(state, enemy, aim, reach, ENEMY_SHOT_RADIUS);
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(aim) * length, enemy.y + Math.sin(aim) * length);
  }
  ctx.setLineDash([11, 7]);
  ctx.strokeStyle = '#471e2ac9';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#ffb18c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** Draw beneath hostile warnings in both views. Repeated draws of a tick stay identical. */
export function drawWindup(ctx: CanvasRenderingContext2D, state: StateView) {
  const p = state.player;
  const strike = p.strike;
  if (state.phase !== 'combat' || !strike || p.hp <= 0) return;
  const move = actionMove(state, strike.action, strike.dashed);
  const progress = 1 - strike.left / move.windup;
  const { aim } = strike;
  ctx.save();
  clipArena(ctx);
  ctx.translate(p.x, p.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trace = (width: number) => {
    ctx.strokeStyle = '#0b3640aa';
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.strokeStyle = '#a1ffec';
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.globalAlpha = 0.55 + 0.35 * progress;
  ctx.beginPath();
  if (move.kind === 'shot' || move.kind === 'fan') {
    const { angles, speed, life } = shotPattern(move, aim);
    for (const direction of angles) {
      const length = visibleReach(state, p, direction, life * speed, PLAYER_SHOT_RADIUS);
      if (length <= 24) continue;
      const dx = Math.cos(direction),
        dy = Math.sin(direction);
      ctx.moveTo(dx * 24, dy * 24);
      ctx.lineTo(dx * length, dy * length);
    }
    trace(2.75);
  } else {
    const full = move.arc >= Math.PI * 2;
    const segments = Math.ceil((move.arc * move.reach) / 6);
    if (!full) ctx.moveTo(0, 0);
    for (let i = 0; i <= segments; i++) {
      const direction = aim + move.arc * (i / segments - 0.5);
      const radius = visibleReach(state, p, direction, move.reach, 0);
      ctx.lineTo(Math.cos(direction) * radius, Math.sin(direction) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = '#68edd327';
    ctx.fill();
    trace(2.5);
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  trace(4);
  ctx.restore();
}
