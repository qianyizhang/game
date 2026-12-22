import { useEffect, useRef } from 'react';
import { GAME_GUIDES } from './games';
import { canonicalGameId, type GameId } from '../games';
import { GameGuideArt } from './GameGuideArt';
import { WorkshopHeader } from '../GamePicker';
import './GameGuide.css';

function LibraryEntry({
  game,
  current,
}: {
  game: (typeof GAME_GUIDES)[number];
  current: GameId | null;
}) {
  const instructions = useRef<HTMLDialogElement>(null);
  const play = (
    <a className="game-guide-play" href={`?game=${game.id}`} aria-label={`Play ${game.name}`}>
      Play <span aria-hidden="true">→</span>
    </a>
  );
  return (
    <article
      id={`guide-${game.id}`}
      className="game-guide-card"
      aria-labelledby={`title-${game.id}`}
    >
      <div className="game-guide-plate">
        <GameGuideArt game={game.id} />
      </div>
      <div className="game-guide-copy">
        <p className="game-guide-genre">{game.genre}</p>
        <h2 id={`title-${game.id}`}>{game.name}</h2>
        <p className="game-guide-hook">{game.hook}</p>
        <div className="game-guide-actions">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => instructions.current?.showModal()}
          >
            How to play
          </button>
          {play}
        </div>
      </div>
      <dialog ref={instructions} className="game-instructions" aria-labelledby={`rules-${game.id}`}>
        <header>
          <h2 id={`rules-${game.id}`}>{game.name}</h2>
          <button type="button" onClick={() => instructions.current?.close()}>
            Close
          </button>
        </header>
        <div className="game-instructions-body" tabIndex={0}>
          <p className="game-guide-reference">{game.reference}</p>
          <p>{game.description}</p>
          <h3>Your first moves</h3>
          <ol>
            {game.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <dl>
            <dt>The goal</dt>
            <dd>{game.goal}</dd>
            <dt>Controls</dt>
            <dd>{game.controls}</dd>
          </dl>
          <aside>{game.tip}</aside>
        </div>
        <div className="game-guide-actions">
          <a
            className="game-guide-terms"
            href={`?guide=glossary&group=${game.id}&game=${current ?? game.id}`}
          >
            Terms for {game.name} →
          </a>
          {play}
        </div>
      </dialog>
    </article>
  );
}

export default function GameGuide() {
  useEffect(() => {
    document.title = 'Game library · Card Workshop';
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  const current = canonicalGameId(new URLSearchParams(location.search).get('game'));
  return (
    <div className="library-shell">
      <WorkshopHeader page="games" game={current ?? undefined} />
      <main className="game-guide">
        <header className="game-guide-intro">
          <h1 id="guide-title">Game library</h1>
          <p>Each game saves separately in this browser. Play picks up where you left off.</p>
        </header>
        <nav aria-label="Games in this guide" className="guide-index">
          {GAME_GUIDES.map((game) => (
            <a key={game.id} href={`#guide-${game.id}`}>
              {game.name}
            </a>
          ))}
        </nav>
        <div className="game-guide-grid">
          {GAME_GUIDES.map((game) => (
            <LibraryEntry key={game.id} game={game} current={current} />
          ))}
        </div>
        <footer>
          <a href="#guide-title">Back to top ↑</a>
        </footer>
      </main>
    </div>
  );
}
