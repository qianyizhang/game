import { ContentBoundary } from './ContentBoundary';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { GamePicker, type GameId } from './GamePicker';
import { canonicalGameId, GAME_METADATA } from './games';
import { I18nProvider, useI18n } from './i18n';
import './Hub.css';

const BlindsidePolicyReview = lazy(() => import('../games/balatro/agent/Review'));
const SpirePolicyReview = lazy(() => import('../games/spire/agent/Review'));
const HearthPolicyReview = lazy(() => import('../games/battlegrounds/agent/Review'));
const EmberwakePolicyReview = lazy(() => import('../../packages/diablo2/src/agent/Review'));
const CartographerPolicyReview = lazy(() => import('../games/cartographer/agent/Review'));
const CartographerApp = lazy(() => import('../games/cartographer/ui/CartographerApp'));
const DiabloApp = lazy(() => import('@card-workshop/diablo2'));
const NightPassageApp = lazy(() => import('../games/night-passage/ui/NightPassageApp'));
const ScrapyardApp = lazy(() => import('../games/scrapyard/ui/ScrapyardApp'));
const BalatroApp = lazy(() =>
  import('../games/balatro/ui/BlindsideApp').then((module) => ({ default: module.BlindsideApp })),
);
const Challenges = lazy(() => import('./Challenges'));
const ArtStudio = lazy(() => import('../art3d/gallery/Studio'));
const DccWorkbench = lazy(() => import('@card-workshop/dcc-workbench'));
const SpireApp = lazy(() =>
  import('../games/spire/ui/SpireApp').then((module) => ({ default: module.SpireApp })),
);
const BattlegroundsApp = lazy(() =>
  import('../games/battlegrounds/ui/BattlegroundsApp').then((module) => ({
    default: module.BattlegroundsApp,
  })),
);

const KEY = 'card-workshop.active-game';
const GameGuide = lazy(() => import('./guide/GameGuide'));
const Glossary = lazy(() => import('./guide/GameGlossary'));
export default function Hub() {
  return (
    <I18nProvider>
      <HubRouter />
    </I18nProvider>
  );
}

function HubRouter() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const query = new URLSearchParams(location.search);
  if (query.get('prototype') === 'scrapyard')
    return (
      <ContentBoundary>
        <Suspense
          fallback={<p role="status">{zh ? '正在打开 Scrapyard…' : 'Opening Scrapyard…'}</p>}
        >
          <ScrapyardApp />
        </Suspense>
      </ContentBoundary>
    );
  const requested = canonicalGameId(query.get('game'));
  const library =
    !query.has('game') &&
    query.get('art') !== '3d' &&
    query.get('workbench') !== 'dcc' &&
    query.get('screen') !== 'challenges';
  if (library || query.get('guide') === 'games' || query.get('guide') === 'glossary')
    return (
      <ContentBoundary>
        <Suspense
          fallback={
            <main className="game-loading">
              <p role="status">{zh ? '正在打开游戏库…' : 'Opening the game guide…'}</p>
            </main>
          }
        >
          {query.get('guide') === 'glossary' ? <Glossary /> : <GameGuide />}
        </Suspense>
      </ContentBoundary>
    );
  if (query.get('review') === 'policy' && requested && requested !== 'night-passage')
    return (
      <ContentBoundary>
        <Suspense
          fallback={
            <main className="game-loading">
              <p role="status">{zh ? '正在打开策略评审…' : 'Opening policy review…'}</p>
            </main>
          }
        >
          {requested === 'cartographer' ? (
            <CartographerPolicyReview />
          ) : requested === 'diablo2' ? (
            <EmberwakePolicyReview />
          ) : requested === 'battlegrounds' ? (
            <HearthPolicyReview />
          ) : requested === 'spire' ? (
            <SpirePolicyReview />
          ) : (
            <BlindsidePolicyReview />
          )}
        </Suspense>
      </ContentBoundary>
    );
  return <GameHub />;
}

function GameHub() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const [dccOpen, setDccOpen] = useState(
    () => new URLSearchParams(location.search).get('workbench') === 'dcc',
  );
  const dccEntry = useRef<HTMLButtonElement>(null);
  const dccRestoreFocus = useRef(false);
  const showDcc = (open: boolean) => {
    setDccOpen(open);
    const url = new URL(location.href);
    if (open) url.searchParams.set('workbench', 'dcc');
    else {
      url.searchParams.delete('workbench');
      url.searchParams.delete('compare');
      dccRestoreFocus.current = true;
    }
    history.replaceState(null, '', url);
  };
  useEffect(() => {
    if (!dccOpen && dccRestoreFocus.current) {
      dccRestoreFocus.current = false;
      dccEntry.current?.focus();
    }
  }, [dccOpen]);
  const [artOpen, setArtOpen] = useState(
    () => new URLSearchParams(location.search).get('art') === '3d',
  );
  const artEntry = useRef<HTMLButtonElement>(null);
  const artRestoreFocus = useRef(false);
  const showArt = (open: boolean) => {
    setArtOpen(open);
    const url = new URL(location.href);
    if (open) url.searchParams.set('art', '3d');
    else {
      url.searchParams.delete('art');
      artRestoreFocus.current = true;
    }
    history.replaceState(null, '', url);
  };
  useEffect(() => {
    if (!artOpen && artRestoreFocus.current) {
      artRestoreFocus.current = false;
      artEntry.current?.focus();
    }
  }, [artOpen]);
  const challengeEntry = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const [challengeOpen, setChallengeOpen] = useState(
    () => new URLSearchParams(location.search).get('screen') === 'challenges',
  );
  const showChallenges = (open: boolean) => {
    if (open) challengeEntry.current = document.activeElement as HTMLElement | null;
    else restoreFocus.current = true;
    setChallengeOpen(open);
    const url = new URL(location.href);
    if (open) url.searchParams.set('screen', 'challenges');
    else url.searchParams.delete('screen');
    history.replaceState(null, '', url);
  };
  useEffect(() => {
    if (!challengeOpen && restoreFocus.current) {
      restoreFocus.current = false;
      const entry = challengeEntry.current;
      if (entry?.isConnected && entry !== document.body) entry.focus();
      else document.querySelector<HTMLElement>('[data-challenge-entry]')?.focus();
    }
  }, [challengeOpen]);
  const [game, setGame] = useState<GameId>(() => {
    const requested = canonicalGameId(new URLSearchParams(location.search).get('game'));
    if (requested) return requested;
    try {
      return canonicalGameId(localStorage.getItem(KEY)) ?? 'balatro';
    } catch {
      return 'balatro';
    }
  });
  useEffect(() => {
    const brand = zh ? '卡牌工坊' : 'Card Workshop';
    const section = dccOpen
      ? zh
        ? 'DCC 工作台'
        : 'DCC Workbench'
      : artOpen
        ? zh
          ? '3D 物件研究'
          : '3D Object Studies'
        : challengeOpen
          ? zh
            ? '挑战'
            : 'Challenges'
          : GAME_METADATA[game].name;
    document.title = `${section} · ${brand}`;
  }, [game, challengeOpen, artOpen, dccOpen, zh]);
  const change = (id: GameId) => {
    setGame(id);
    const url = new URL(location.href);
    url.searchParams.set('game', id);
    history.replaceState(null, '', url);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* Game saves report storage failure separately. */
    }
  };
  const recoverGame = (id: GameId) => {
    if (challengeOpen) showChallenges(false);
    if (artOpen) showArt(false);
    if (dccOpen) showDcc(false);
    change(id);
  };
  const workshopLinks = (
    <>
      <button
        hidden={!GAME_METADATA[game].workshopTools}
        ref={dccEntry}
        className="dcc-workbench-entry"
        onClick={() => showDcc(true)}
      >
        {zh ? '↗ DCC 工作台' : '↗ DCC workbench'}
      </button>
      <button
        hidden={!GAME_METADATA[game].workshopTools}
        ref={artEntry}
        className="art-studio-entry"
        onClick={() => showArt(true)}
      >
        {zh ? '↗ 3D 美术馆' : '↗ 3D art gallery'}
      </button>
      <a
        href="?prototype=scrapyard"
        className="scrapyard-entry"
        aria-label={zh ? '试玩 Scrapyard · 尸潮原型 →' : 'Try Scrapyard · horde prototype →'}
      >
        {zh ? '↗ Scrapyard 原型' : '↗ Scrapyard prototype'}
      </a>
      {import.meta.env.DEV && (
        <a href="/__art/" className="art-history-entry">
          {zh ? '↗ 2D 素材库' : '↗ 2D asset gallery'}
        </a>
      )}
    </>
  );
  const cardGameProps = {
    onSwitch: change,
    onChallenges: () => showChallenges(true),
    workshopLinks: !challengeOpen && (
      <div role="group" aria-label={zh ? '工坊工具' : 'Workshop tools'} className="workshop-links">
        <span className="eyebrow">{zh ? '工坊工具' : 'Workshop tools'}</span>
        {workshopLinks}
      </div>
    ),
  };
  return (
    <ContentBoundary key={game} navigation={<GamePicker current={game} onSwitch={recoverGame} />}>
      <div hidden={artOpen || dccOpen}>
        <div hidden={challengeOpen}>
          <Suspense
            key={game}
            fallback={
              <main className="game-loading">
                <GamePicker current={game} onSwitch={change} />
                <p role="status">{zh ? '正在打开牌桌…' : 'Opening your table…'}</p>
              </main>
            }
          >
            {game === 'night-passage' || game === 'cartographer' || game === 'diablo2' ? (
              <div className="standalone-game">
                <GamePicker
                  current={game}
                  onSwitch={change}
                  workshopLinks={!challengeOpen && workshopLinks}
                />
                <div className="standalone-stage">
                  {game === 'night-passage' ? (
                    <NightPassageApp />
                  ) : game === 'cartographer' ? (
                    <CartographerApp />
                  ) : (
                    <DiabloApp />
                  )}
                </div>
              </div>
            ) : game === 'spire' ? (
              <SpireApp {...cardGameProps} />
            ) : game === 'battlegrounds' ? (
              <BattlegroundsApp {...cardGameProps} />
            ) : (
              <BalatroApp {...cardGameProps} />
            )}
          </Suspense>
        </div>
        {challengeOpen && (
          <Suspense
            fallback={
              <main className="game-loading">
                <button onClick={() => showChallenges(false)}>
                  {zh ? '← 返回当前对局' : '← Return to my run'}
                </button>
                <p role="status">{zh ? '正在打开挑战…' : 'Opening challenges…'}</p>
              </main>
            }
          >
            <Challenges onExit={() => showChallenges(false)} tools={workshopLinks} />
          </Suspense>
        )}
      </div>
      {artOpen && !dccOpen && (
        <Suspense
          fallback={
            <main className="game-loading">
              <p role="status">{zh ? '正在打开 3D 物件研究…' : 'Opening object studies…'}</p>
            </main>
          }
        >
          <ArtStudio onExit={() => showArt(false)} />
        </Suspense>
      )}
      {dccOpen && (
        <Suspense
          fallback={
            <main className="game-loading">
              <button onClick={() => showDcc(false)}>
                {zh ? '← 返回牌桌' : '← Return to my table'}
              </button>
              <p role="status">{zh ? '正在打开 DCC 工作台…' : 'Opening the DCC workbench…'}</p>
            </main>
          }
        >
          <DccWorkbench onExit={() => showDcc(false)} />
        </Suspense>
      )}
    </ContentBoundary>
  );
}
