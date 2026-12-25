import { GAME_METADATA, type GameId } from '../games';
import type { Lang } from '../i18n';

type GuideCopy = {
  id: GameId;
  reference: string;
  genre: string;
  hook: string;
  description: string;
  steps: [string, string, string];
  goal: string;
  controls: string;
  tip: string;
};

const guides: GuideCopy[] = [
  {
    id: 'balatro',
    reference: 'A study of Balatro',
    genre: 'Poker · Turn-based',
    hook: 'Make a small hand score big.',
    description:
      'Build poker hands and bend their scoring with Jokers. Each round sets a score to beat; your limited hands and discards make every card count.',
    steps: [
      'Select up to five cards. Play a poker hand or discard to draw again.',
      'Earn chips and multipliers, with Jokers adding effects in order.',
      'Spend your winnings in the shop, then face a tougher blind.',
    ],
    goal: 'Beat the final boss blind in ante 8.',
    controls: 'Click cards to select them, then choose Play or Discard.',
    tip: 'Start with pairs and flushes. Read the scoring breakdown before chasing a more elaborate hand.',
  },
  {
    id: 'spire',
    reference: 'A study of Slay the Spire 1',
    genre: 'Deck building · Turn-based',
    hook: 'Build the deck that gets you to the top.',
    description:
      'Choose Ironclad or Silent and climb a branching route of battles, events and rests. Cards cost energy; enemies show what they intend to do next.',
    steps: [
      'Read enemy intents and spend energy on attacks, block or setup.',
      'End your turn to let enemies act, then draw a fresh hand.',
      'Choose cards and relics, improve your deck and plot your route.',
    ],
    goal: 'Defeat the boss at the end of each of three acts.',
    controls: 'Click a card and, when needed, its target. End Turn when ready.',
    tip: 'Compare incoming damage with your block. Taking every card reward can make your best cards harder to draw.',
  },
  {
    id: 'battlegrounds',
    reference: 'A study of Hearthstone Battlegrounds',
    genre: 'Recruitment · Auto-battler',
    hook: 'Build a warband. Let it fight.',
    description:
      'Recruit creatures in a tavern, combine matching copies and arrange your board. You make the preparation decisions; combat plays out automatically.',
    steps: [
      'Spend gold on recruits, refresh the shop or upgrade the tavern.',
      'Combine three matching recruits and arrange your warband.',
      'Choose Ready, watch the battle and rebuild for the next rival.',
    ],
    goal: 'Outlast the rival warbands.',
    controls: 'Use shop and board controls, then Ready to begin auto-combat.',
    tip: 'Look for creatures whose effects support one another. Position matters even though you do not control attacks.',
  },
  {
    id: 'diablo2',
    reference: 'Inspired by Diablo II',
    genre: 'Action RPG · Real-time',
    hook: 'Follow the embers. Bring better gear.',
    description:
      'Take a Barbarian, Sorceress or Necromancer through connected wilderness and dungeons. Fight in real time, gather loot and develop a persistent hero.',
    steps: [
      'Choose a hero, leave the refuge and explore connected regions.',
      'Fight enemies, collect equipment and invest your level-up points.',
      'Find ward stones to open the way to each act’s boss.',
    ],
    goal: 'Clear four acts and defeat Lucent, Unlit King.',
    controls:
      'WASD / arrows to move; click an enemy or Space to attack; Q / E / R for skills; F to interact.',
    tip: 'Keep life and mana potions ready on 1 and 2. Open Inventory to equip the loot you find.',
  },
  {
    id: 'cartographer',
    reference: 'An original room-drafting roguelike',
    genre: 'Room drafting · Turn-based tactics',
    hook: 'Draw the dungeon you have to survive.',
    description:
      'Explore the Sunken Archive as the Lantern Keeper. You choose and rotate the next room, then solve its combat one action at a time.',
    steps: [
      'Reach a doorway, choose Explore and draft a chamber.',
      'Rotate it to connect exits and shape your route.',
      'Read marked enemy attacks, fight and choose relics along the way.',
    ],
    goal: 'Defeat the Unwritten King in the ninth room.',
    controls:
      'WASD / arrows to move; E to explore; select an enemy and choose Strike, Shove or Flare.',
    tip: 'Movement also advances combat. Shove an enemy to interrupt its attack or push it into a hazard.',
  },
  {
    id: 'night-passage',
    reference: 'An original action roguelite',
    genre: 'Arena combat · Real-time',
    hook: 'Carry a little light through the dark.',
    description:
      'Leave Lantern Quay with a weapon and cross four regions of hostile chambers. Dodge announced attacks and combine blessings from five patrons.',
    steps: [
      'Choose a weapon and runes at the quay, then begin a passage.',
      'Clear chambers and choose routes for blessings, healing or upgrades.',
      'Face each region’s guardian and bank ash for future passages.',
    ],
    goal: 'Defeat the Unlit Sovereign and escape.',
    controls:
      'Click the arena to focus. WASD to move; mouse to aim; left click / J to attack; Space to dodge; Q to cast.',
    tip: 'Desktop keyboard and mouse required for combat. Watch orange warnings and use pillars for cover.',
  },
];

const guidesZh: GuideCopy[] = [
  {
    id: 'balatro',
    reference: '《小丑牌》（Balatro）规则研究',
    genre: '扑克构筑 · 回合制',
    hook: '用一手小牌，打出惊人高分。',
    description:
      '组合扑克牌型，并借助小丑牌改写计分规则。每一回合都有必须跨越的目标分数，有限的出牌与弃牌次数让每一张牌都至关重要。',
    steps: [
      '最多选中五张牌，选择出牌计分，或弃牌重新抽取。',
      '累积筹码与倍率，小丑牌会按摆放顺序依次触发效果。',
      '在商店花掉奖金强化牌组，再迎战更严苛的盲注。',
    ],
    goal: '击败第 8 底注的最终 Boss 盲注。',
    controls: '点击手牌进行选中，再选择“出牌”或“弃牌”。',
    tip: '初期从对子和同花入手最稳妥，追求复杂牌型前先看清计分拆解。',
  },
  {
    id: 'spire',
    reference: '《杀戮尖塔 1》（Slay the Spire 1）规则研究',
    genre: '牌组构筑 · 回合制',
    hook: '构筑足以登顶的专属牌组。',
    description:
      '选择铁甲战士或静默猎手，沿分支路线经历战斗、事件与营火。出牌消耗能量，敌人也会提前亮出下一回合的行动意图。',
    steps: [
      '观察敌人意图，合理分配能量用于进攻、格挡或铺垫。',
      '结束回合让敌人行动，随后抽取新的手牌。',
      '挑选卡牌与遗物，精简强化牌组并规划攀塔路线。',
    ],
    goal: '依次击败三幕终点处的首领。',
    controls: '点击卡牌（需要时再选目标）即可出牌，准备就绪后点击“结束回合”。',
    tip: '随时对比敌方伤害与自身格挡。逢牌必拿反而会稀释牌库，让你更难抽到核心牌。',
  },
  {
    id: 'battlegrounds',
    reference: '《炉石传说：酒馆战棋》规则研究',
    genre: '随从招募 · 自走棋',
    hook: '组建战队，放手一搏。',
    description:
      '在酒馆招募随从、三连合成强化单位并排兵布阵。备战决策全由你掌控，开战后双方战队自动交锋。',
    steps: [
      '花费铸币招募随从、刷新商店或升级酒馆等级。',
      '凑齐三张相同随从触发合成，并调整战队站位。',
      '点击“准备就绪”观看自动对战，再针对下一位对手调整阵容。',
    ],
    goal: '在所有对手战队中笑到最后。',
    controls: '操作商店与棋盘控件排布随从，点击“准备就绪”进入自动战斗。',
    tip: '优先寻找效果能相互配合的随从。即便战斗自动进行，站位顺序依然举足轻重。',
  },
  {
    id: 'diablo2',
    reference: '灵感源自《暗黑破坏神 II》（Diablo II）',
    genre: '动作角色扮演 · 即时制',
    hook: '追寻余烬，换上更强装备。',
    description:
      '化身野蛮人、法师或死灵法师，穿梭于相连的荒野与地下城。即时迎战强敌、搜集战利品，并持续养成你的英雄。',
    steps: [
      '选定英雄，离开避难所，探索相互连通的区域。',
      '击败敌人、拾取装备，并分配升级获得的属性与技能点。',
      '寻获护符石，开启通往每一幕首领的道路。',
    ],
    goal: '通关全部四幕，击败暗焰之王 Lucent。',
    controls: 'WASD / 方向键移动；点击敌人或按空格攻击；Q / E / R 施放技能；F 交互。',
    tip: '数字键 1、2 常备生命与法力药水，随时打开背包穿戴新打到的装备。',
  },
  {
    id: 'cartographer',
    reference: '原创房间轮抽 Roguelike',
    genre: '房间轮抽 · 回合制战术',
    hook: '亲手拼出你要闯过的地牢。',
    description:
      '化身提灯守望者探索沉没档案库。每到一处门廊，由你挑选并旋转下一个房间，再一步一策化解其中的战局。',
    steps: [
      '走到门廊处，选择“探索”并轮抽一间新密室。',
      '旋转房间衔接出口，亲手塑造前行路线。',
      '读懂敌方标示的攻击预告，伺机交战并沿途选取遗物。',
    ],
    goal: '在第九间密室击败未写之王（Unwritten King）。',
    controls: 'WASD / 方向键移动；E 探索；选中敌人后使用“斩击”、“推撞”或“耀光”。',
    tip: '移动同样会推进战局。善用“推撞”打断敌人蓄力，或将其推入陷阱。',
  },
  {
    id: 'night-passage',
    reference: '原创动作 Roguelite',
    genre: '竞技场战斗 · 即时制',
    hook: '携一缕微光，穿行长夜。',
    description:
      '从提灯码头携兵器启程，横跨四大危机四伏的战室区域。闪避敌方预警攻击，并将五位庇护者的祝福融会贯通。',
    steps: [
      '在码头选好武器与符文，启程踏入长夜。',
      '清空战室并抉择路线，获取祝福、回复或强化。',
      '迎战各区域守护者，积攒余灰用于后续征程。',
    ],
    goal: '击败暗冕君主（Unlit Sovereign），成功逃离。',
    controls: '点击战区聚焦；WASD 移动，鼠标瞄准，左键 / J 攻击，空格闪避，Q 施法。',
    tip: '战斗需使用桌面端键盘与鼠标。留意橙色攻击预警，并善用立柱掩体。',
  },
];

export const GAME_GUIDES = guides.map((game) => ({ ...game, name: GAME_METADATA[game.id].name }));

export type GameGuideEntry = (typeof GAME_GUIDES)[number];

const GAME_GUIDES_ZH: GameGuideEntry[] = guidesZh.map((game) => ({
  ...game,
  name: GAME_METADATA[game.id].name,
}));

export function getGameGuides(lang: Lang): GameGuideEntry[] {
  return lang === 'zh' ? GAME_GUIDES_ZH : GAME_GUIDES;
}
