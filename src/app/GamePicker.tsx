import { useId, useRef, useState, type ReactNode } from 'react';
import { GAME_METADATA, type GameId } from './games';
export type { GameId } from './games';
export function GamePicker({
  current,
  onSwitch,
  children,
  workshopLinks,
}: {
  current: GameId;
  onSwitch: (id: GameId) => void;
  children?: ReactNode;
  workshopLinks?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const links = useId();
  return (
    <div
      className="game-picker"
      data-open={open}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open || !toggle.current?.getClientRects().length) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        toggle.current.focus();
      }}
    >
      <div className="game-switcher">
        <label htmlFor="game-picker">PLAY A GAME</label>
        <select
          id="game-picker"
          aria-label="Choose game"
          value={current}
          onChange={(event) => onSwitch(event.target.value as GameId)}
        >
          {Object.entries(GAME_METADATA).map(([id, game]) => (
            <option key={id} value={id}>
              {game.name}
              {game.detail ? ` · ${game.detail}` : ''}
            </option>
          ))}
        </select>
        <button
          type="button"
          ref={toggle}
          className="game-more"
          aria-expanded={open}
          aria-controls={workshopLinks ? `${links} ${links}-workshop` : links}
          onClick={() => setOpen(!open)}
        >
          More <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      </div>
      <div className="game-guides" id={links}>
        <a className="game-guide-entry" href={`?guide=games&game=${current}`}>
          Explore all games →
        </a>
        <a className="game-guide-entry" href={`?guide=glossary&game=${current}`}>
          Look up a term →
        </a>
        <a className="game-guide-entry" href="?prototype=scrapyard">
          Try Scrapyard · horde prototype →
        </a>
      </div>
      {children}
      {/* A player may enter on desktop and return at phone width. Keep the trigger focusable. */}
      {workshopLinks && (
        <div
          className="game-workshop"
          id={`${links}-workshop`}
          onClickCapture={() => setOpen(true)}
        >
          {workshopLinks}
        </div>
      )}
    </div>
  );
}
