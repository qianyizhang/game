import { useEffect, useState } from 'react';
import { WorkshopHeader } from '../GamePicker';
import { canonicalGameId } from '../games';
import { useI18n } from '../i18n';
import { getGlossaryGroups, GLOSSARY, GLOSSARY_GROUPS } from './glossary';
import { TermDiagram } from './TermDiagram';
import './GameGuide.css';
import './Glossary.css';

export default function Glossary() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const groups = getGlossaryGroups(lang);
  const [initial] = useState(() => {
    const params = new URLSearchParams(location.search);
    const selected = GLOSSARY.find((term) => term.id === params.get('term'));
    return {
      selected,
      group:
        selected?.group ?? canonicalGameId(params.get('group')) ?? params.get('group') ?? 'all',
      search: params.get('q') ?? '',
      game: canonicalGameId(params.get('game')) ?? undefined,
    };
  });
  const [group, setGroup] = useState(
    GLOSSARY_GROUPS.some((entry) => entry.id === initial.group) ? initial.group : 'all',
  );
  const [search, setSearch] = useState(initial.search);
  const query = search.trim().toLocaleLowerCase();
  const matches = GLOSSARY.filter(
    (term) =>
      (group === 'all' || term.group === group) &&
      (!query ||
        [term.name, term.meaning, term.example, ...term.aliases]
          .join(' ')
          .toLocaleLowerCase()
          .includes(query)),
  );
  useEffect(() => {
    document.title = zh ? '术语速查 · 卡牌工坊' : 'Visual glossary · Card Workshop';
  }, [zh]);
  useEffect(() => {
    if (initial.selected) document.getElementById(`term-${initial.selected.id}`)?.focus();
  }, [initial]);
  useEffect(() => {
    const url = new URL(location.href);
    if (group === 'all') url.searchParams.delete('group');
    else url.searchParams.set('group', group);
    if (search) url.searchParams.set('q', search);
    else url.searchParams.delete('q');
    if (search || (initial.selected && group !== initial.selected.group)) {
      url.searchParams.delete('term');
      url.hash = '';
    }
    history.replaceState(null, '', url);
  }, [group, search, initial]);
  const termHref = (id: string) =>
    `?guide=glossary&term=${id}${initial.game ? '&game=' + initial.game : ''}#term-${id}`;
  const activeGroupName = groups.find((entry) => entry.id === group)?.name;
  return (
    <div className="library-shell">
      <WorkshopHeader page="glossary" game={initial.game} />
      <main className="game-guide glossary">
        <header className="game-guide-intro">
          <h1 id="glossary-title">{zh ? '术语速查' : 'Visual glossary'}</h1>
          <p>
            {zh
              ? '查阅游戏规则、计分示例，以及工坊 AI 评测中的常用术语。'
              : 'Find a game rule, a scoring example or a term from the workshop’s AI experiments.'}
          </p>
        </header>
        <section className="glossary-lookup" aria-label={zh ? '查找术语' : 'Find a term'}>
          <div className="glossary-controls">
            <label>
              {zh ? '搜索术语或缩写' : 'Search terms and abbreviations'}
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  zh ? '试试 Block、A0、rollout、seed…' : 'Try Block, A0, rollout, seed…'
                }
              />
            </label>
            <label>
              {zh ? '分类' : 'Topic'}
              <select
                aria-label={zh ? '术语分类' : 'Glossary topic'}
                value={group}
                onChange={(event) => setGroup(event.target.value)}
              >
                <option value="all">{zh ? '全部分类' : 'All topics'}</option>
                {groups.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                setGroup('all');
                setSearch('');
              }}
            >
              {zh ? '重置' : 'Reset'}
            </button>
          </div>
          <p role="status">
            {zh ? (
              <>
                共 {matches.length} 条术语
                {group !== 'all' && activeGroupName ? `（${activeGroupName}）` : ''}。
                {query ? '已自动展开匹配释义。' : '选择分类或展开下方分组浏览。'}
              </>
            ) : (
              <>
                {matches.length} {matches.length === 1 ? 'term' : 'terms'}
                {group !== 'all' ? ` in ${activeGroupName}` : ''}.{' '}
                {query
                  ? 'Matching definitions are expanded.'
                  : 'Choose a topic or open a section to browse.'}
              </>
            )}
          </p>
        </section>
        <div className="glossary-shortcuts" aria-label={zh ? '常见术语' : 'Common terms'}>
          {['block', 'ascension', 'policy', 'rollout', 'calibration'].map((id) => (
            <a key={id} href={termHref(id)}>
              {GLOSSARY.find((term) => term.id === id)?.name} ↗
            </a>
          ))}
        </div>
        <details className="glossary-translations">
          <summary>{zh ? '工坊讨论语境示例' : 'Examples from a workshop discussion'}</summary>
          <article>
            <blockquote>
              “Survival spent 47 turns losing to a Spheric Guardian while discounting damage to its
              persistent Block”
            </blockquote>
            {zh ? (
              <p>
                这里的 <a href={termHref('strategies')}>Survival 策略</a> 低估了削减敌方{' '}
                <a href={termHref('block')}>格挡（Block）</a> 的价值。
                <a href={termHref('spheric-guardian')}>球形守卫（Spheric Guardian）</a>
                的护盾会跨回合保留，因此持续消耗它的格挡同样关键。
              </p>
            ) : (
              <p>
                The <a href={termHref('strategies')}>Survival bot</a> undervalued attacks that
                removed the enemy’s <a href={termHref('block')}>protective Block</a>. The{' '}
                <a href={termHref('spheric-guardian')}>Spheric Guardian</a> keeps that protection
                across turns, so chipping it away matters.
              </p>
            )}
          </article>
          <article>
            <blockquote>“earlier upgrades helped Tempo, but Classic still led”</blockquote>
            {zh ? (
              <p>
                更早升级 <a href={termHref('tavern-tier')}>酒馆等级</a> 有助于{' '}
                <a href={termHref('hearth-styles')}>Tempo 策略</a> 发挥，但在该次实验中{' '}
                <a href={termHref('mixed-rivals')}>Classic 参照策略</a>
                依然排名更高。这些名称代表不同的策略风格，而非难度分级。
              </p>
            ) : (
              <p>
                Buying better <a href={termHref('tavern-tier')}>shop access sooner</a> helped the{' '}
                <a href={termHref('hearth-styles')}>Tempo bot</a>. The{' '}
                <a href={termHref('mixed-rivals')}>Classic comparison bot</a> still finished better
                in that study. These are bot styles, not difficulty labels.
              </p>
            )}
          </article>
          <article>
            <blockquote>“All 1,440 cases completed and passed four audits.”</blockquote>
            {zh ? (
              <p>
                所有记录的对局样本都通过了 <a href={termHref('audit')}>证据审计</a>
                检查，但这本身并不意味着机器人胜率很高，也不说明难度阶梯已经{' '}
                <a href={termHref('calibration')}>校准得当</a>。
              </p>
            ) : (
              <p>
                The recorded attempts passed their <a href={termHref('audit')}>evidence checks</a>.
                That alone does not say the bots won often or that the difficulty levels were{' '}
                <a href={termHref('calibration')}>well calibrated</a>.
              </p>
            )}
          </article>
          <p className="glossary-source">
            {zh
              ? '以上示例用于解释开发讨论中的措辞，不代表当前版本的实际表现。'
              : 'These examples explain wording from a development discussion. They do not report current performance.'}
            {import.meta.env.DEV && (
              <a href="codex://threads/01a1420e-5f0f-7fb2-a556-740f14d15046">
                {' '}
                {zh ? '查看后续 AI 引擎工作' : 'Find next AI engine work'}
              </a>
            )}
          </p>
        </details>
        {matches.length === 0 ? (
          <div className="glossary-empty">
            <h2>{zh ? '没有匹配的术语' : 'No matching terms'}</h2>
            <p>
              {zh
                ? '试试更短的关键词，或切换为“全部分类”。'
                : 'Try a shorter word or select All topics.'}
            </p>
            {group !== 'all' && (
              <button onClick={() => setGroup('all')}>
                {zh ? '在全部分类中搜索' : 'Search all topics'}
              </button>
            )}
          </div>
        ) : (
          <div className="glossary-sections">
            {groups.map((entry) => {
              const terms = matches
                .filter((term) => term.group === entry.id)
                .sort((a, b) => a.name.localeCompare(b.name));
              if (!terms.length) return null;
              return (
                <details
                  key={entry.id}
                  open={Boolean(query) || group !== 'all'}
                  className="glossary-section"
                >
                  <summary>
                    <span>{entry.name}</span>
                    <small>{zh ? `${terms.length} 条` : `${terms.length} terms`}</small>
                  </summary>
                  <div className="glossary-terms">
                    {terms.map((term) => (
                      <article
                        className="glossary-term"
                        key={term.id}
                        aria-labelledby={`title-${term.id}`}
                      >
                        <div className="glossary-term-heading">
                          <h3 id={`term-${term.id}`} tabIndex={-1}>
                            <span id={`title-${term.id}`}>{term.name}</span>
                          </h3>
                          <a
                            href={termHref(term.id)}
                            aria-label={zh ? `定位到 ${term.name}` : `Link to ${term.name}`}
                          >
                            #
                          </a>
                        </div>
                        <p>{term.meaning}</p>
                        <p className="glossary-example">
                          <strong>{zh ? '示例' : 'For example'}</strong>
                          {term.example}
                        </p>
                        {term.visual && <TermDiagram kind={term.visual} />}
                        {term.aliases.length > 0 && (
                          <p className="glossary-aliases">
                            <strong>{zh ? '相关词：' : 'Look up also:'}</strong>{' '}
                            {term.aliases.join(' · ')}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
        )}
        <footer>
          <strong>{zh ? '同名不同义？' : 'Same word, different game?'}</strong>
          <p>
            {zh
              ? '术语按所属语境分组：《杀戮尖塔》的遗物、《Dungeon Cartographer》的遗物与《Night Passage》的符文各司其职。以下说明均以本工坊实现为准。'
              : 'Terms are grouped by context: a Spire relic, a Cartographer relic and a Night Passage rune do different jobs. These explanations describe the workshop versions.'}
          </p>
          <a href="#glossary-title">{zh ? '回到顶部 ↑' : 'Back to top ↑'}</a>
        </footer>
      </main>
    </div>
  );
}
