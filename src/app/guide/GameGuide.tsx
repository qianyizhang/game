import { useEffect, useRef } from 'react';
import { getGameGuides, type GameGuideEntry } from './games';
import { canonicalGameId, type GameId } from '../games';
import { GameGuideArt } from './GameGuideArt';
import { WorkshopHeader } from '../GamePicker';
import { useI18n } from '../i18n';
import './GameGuide.css';

function LibraryEntry({
  game,
  current,
  zh,
}: {
  game: GameGuideEntry;
  current: GameId | null;
  zh: boolean;
}) {
  const instructions = useRef<HTMLDialogElement>(null);
  const play = (
    <a
      className="game-guide-play"
      href={`?game=${game.id}`}
      aria-label={zh ? `开始游玩 ${game.name}` : `Play ${game.name}`}
    >
      {zh ? '开始游玩' : 'Play'} <span aria-hidden="true">→</span>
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
            {zh ? '玩法说明' : 'How to play'}
          </button>
          {play}
        </div>
      </div>
      <dialog ref={instructions} className="game-instructions" aria-labelledby={`rules-${game.id}`}>
        <header>
          <h2 id={`rules-${game.id}`}>{game.name}</h2>
          <button type="button" onClick={() => instructions.current?.close()}>
            {zh ? '关闭' : 'Close'}
          </button>
        </header>
        <div className="game-instructions-body" tabIndex={0}>
          <p className="game-guide-reference">{game.reference}</p>
          <p>{game.description}</p>
          <h3>{zh ? '新手前三步' : 'Your first moves'}</h3>
          <ol>
            {game.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <dl>
            <dt>{zh ? '目标' : 'The goal'}</dt>
            <dd>{game.goal}</dd>
            <dt>{zh ? '操作' : 'Controls'}</dt>
            <dd>{game.controls}</dd>
          </dl>
          <aside>{game.tip}</aside>
        </div>
        <div className="game-guide-actions">
          <a
            className="game-guide-terms"
            href={`?guide=glossary&group=${game.id}&game=${current ?? game.id}`}
          >
            {zh ? `查看 ${game.name} 术语 →` : `Terms for ${game.name} →`}
          </a>
          {play}
        </div>
      </dialog>
    </article>
  );
}

export default function GameGuide() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const guides = getGameGuides(lang);
  useEffect(() => {
    document.title = zh ? '游戏库 · 卡牌工坊' : 'Game library · Card Workshop';
  }, [zh]);
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  const current = canonicalGameId(new URLSearchParams(location.search).get('game'));
  return (
    <div className="library-shell">
      <WorkshopHeader page="games" game={current ?? undefined} />
      <main className="game-guide">
        <header className="game-guide-intro">
          <h1 id="guide-title">{zh ? '游戏库' : 'Game library'}</h1>
          <p>
            {zh
              ? '每款游戏的进度独立保存在当前浏览器中，点击“开始游玩”即可接着上次继续。'
              : 'Each game saves separately in this browser. Play picks up where you left off.'}
          </p>
        </header>
        <div className="game-guide-grid">
          {guides.map((game) => (
            <LibraryEntry key={game.id} game={game} current={current} zh={zh} />
          ))}
        </div>
        <footer>
          <a href="#guide-title">{zh ? '回到顶部 ↑' : 'Back to top ↑'}</a>
          <a
            href="?prototype=scrapyard"
            aria-label={zh ? '试玩 Scrapyard · 尸潮原型 →' : 'Try Scrapyard · horde prototype →'}
          >
            {zh ? 'Scrapyard 原型' : 'Scrapyard prototype'}
          </a>
        </footer>
      </main>
    </div>
  );
}
