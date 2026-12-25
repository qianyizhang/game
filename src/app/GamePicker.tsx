import { useId, useRef, useState, type ReactNode } from 'react';
import { GAME_METADATA, type GameId } from './games';
import { useI18n } from './i18n';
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
  const { lang, toggleLang } = useI18n();
  const zh = lang === 'zh';
  const suffix = game ? `&game=${game}` : '';
  return (
    <nav className="workshop-masthead" aria-label={zh ? '卡牌工坊' : 'Card Workshop'}>
      <a className="workshop-brand" href="./">
        {zh ? (
          <>
            卡牌<em>工坊</em>
          </>
        ) : (
          <>
            Card <em>Workshop</em>
          </>
        )}
      </a>
      {children}
      <div className="game-guides" id={links}>
        <a href={`?guide=games${suffix}`} aria-current={page === 'games' ? 'page' : undefined}>
          {zh ? '探索全部游戏' : 'Explore all games'}
        </a>
        <a
          href={`?guide=glossary${suffix}`}
          aria-current={page === 'glossary' ? 'page' : undefined}
        >
          {zh ? '术语速查' : 'Look up a term'}
        </a>
        {page && game && (
          <a className="return-game" href={`?game=${game}`}>
            {zh ? `返回 ${GAME_METADATA[game].name}` : `Return to ${GAME_METADATA[game].name}`}
          </a>
        )}
        <a href="https://github.com/qianyizhang/game" target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
        <a href="https://qianyizhang.github.io/">{zh ? '← 项目索引' : '← Projects'}</a>
        <button
          type="button"
          className="lang-toggle"
          title={zh ? 'Switch to English' : '切换到中文'}
          onClick={toggleLang}
        >
          {zh ? 'EN' : '中文'}
        </button>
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
  const { lang } = useI18n();
  const zh = lang === 'zh';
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
          aria-label={zh ? '选择游戏' : 'Choose game'}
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
          {zh ? '更多' : 'More'} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      </WorkshopHeader>
      {children && (
        <nav className="sidebar" aria-label={zh ? '主导航' : 'Main navigation'}>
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
