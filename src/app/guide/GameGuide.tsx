import { useEffect } from 'react';
import { GAME_GUIDES } from './games';
import { canonicalGameId } from '../games';
import { GameGuideArt } from './GameGuideArt';
import { WorkshopHeader } from '../GamePicker';
import './GameGuide.css';

export default function GameGuide() {
  useEffect(() => {
    document.title = 'Game guide · Card Workshop';
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  const current = canonicalGameId(new URLSearchParams(location.search).get('game'));
  return (
    <>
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
            <article
              id={`guide-${game.id}`}
              key={game.id}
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
                <a
                  className="game-guide-play"
                  href={`?game=${game.id}`}
                  aria-label={`Play ${game.name}`}
                >
                  Play <span aria-hidden="true">→</span>
                </a>
                <details>
                  <summary>How to play</summary>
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
                  <a
                    className="game-guide-terms"
                    href={`?guide=glossary&group=${game.id}&game=${current ?? game.id}`}
                  >
                    Terms for {game.name} →
                  </a>
                </details>
              </div>
            </article>
          ))}
        </div>
        <footer>
          <a href="#guide-title">Back to top ↑</a>
        </footer>
      </main>
    </>
  );
}
