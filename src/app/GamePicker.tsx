import { useId, useRef, useState, type ReactNode } from 'react';
import { GAME_METADATA, type GameId } from './games';
export type { GameId } from './games';

export function WorkshopHeader({
  game,
  page,
  children,
  links,
  extra,
}: {
  game?: GameId;
  page?: 'games' | 'glossary';
  children?: ReactNode;
  links?: string;
  extra?: ReactNode;
}) {
  const suffix = game ? `&game=${game}` : '';
  return (
    <nav className="workshop-masthead" aria-label="Card Workshop">
      <a className="workshop-brand" href="./">
        Card <em>Workshop</em>
      </a>
      {children}
      <div className="game-guides" id={links}>
        <a href={`?guide=games${suffix}`} aria-current={page === 'games' ? 'page' : undefined}>
          Explore all games
        </a>
        <a
          href={`?guide=glossary${suffix}`}
          aria-current={page === 'glossary' ? 'page' : undefined}
        >
          Look up a term
        </a>
        {page && game ? (
          <a className="return-game" href={`?game=${game}`}>
            Return to {GAME_METADATA[game].name}
          </a>
        ) : (
          <a href="?prototype=scrapyard" aria-label="Try Scrapyard · horde prototype →">
            Scrapyard <small>Prototype</small>
          </a>
        )}
        {extra}
      </div>
    </nav>
  );
}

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
      <WorkshopHeader game={current} links={links} extra={!children && workshopLinks}>
        <select
          aria-label="Choose game"
          value={current}
          onChange={(event) => onSwitch(event.target.value as GameId)}
        >
          {Object.entries(GAME_METADATA).map(([id, game]) => (
            <option key={id} value={id}>
              {game.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          ref={toggle}
          className="game-more"
          aria-expanded={open}
          aria-controls={children && workshopLinks ? `${links} ${links}-workshop` : links}
          onClick={() => setOpen(!open)}
        >
          More <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      </WorkshopHeader>
      {children && (
        <nav className="sidebar" aria-label="Main navigation">
          {children}
          {/* Keep the trigger focusable when returning at a narrower width. */}
          {workshopLinks && (
            <div
              className="game-workshop"
              id={`${links}-workshop`}
              onClickCapture={() => setOpen(true)}
            >
              {workshopLinks}
            </div>
          )}
        </nav>
      )}
    </div>
  );
}
