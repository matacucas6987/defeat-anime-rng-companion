import type {
  AccessoryRecord,
  CodeRecord,
  DamageCategory,
  ElementType,
  GamepassRecord,
  MaterialRecord,
  MaterialSource,
  NormalizedDatabase,
  RaidRecord,
  ShopEntry,
  SynergyGroupRecord,
  TowerData,
  UnitRarity,
  UnitRecord,
  UnitRoleTag,
  UnitSpecialRule,
  UnitSynergyEntry,
  UnitTransformation,
  WeaponRecord,
  ZoneRecord,
} from '../types/database.ts';
import { DEFAULT_LIMIT_BREAK_TIERS } from '../data/traitsAndMutations.ts';

interface RawTrelloLabel {
  id: string;
  name: string;
  color: string;
}

interface RawTrelloAttachment {
  id: string;
  name: string;
  url: string;
  bytes?: number;
  previews?: { url: string; width: number; height: number }[];
}

interface RawTrelloCard {
  id: string;
  idShort: number;
  shortLink: string;
  idList: string;
  name: string;
  desc: string;
  closed: boolean;
  pos: number;
  labels: RawTrelloLabel[];
  attachments?: RawTrelloAttachment[];
  cover?: { idAttachment?: string | null };
  dateLastActivity?: string;
}

interface RawTrelloList {
  id: string;
  name: string;
  closed: boolean;
  pos: number;
}

interface RawTrelloAction {
  id: string;
  type: string;
  date: string;
  data?: {
    card?: { id?: string; name?: string; desc?: string };
    old?: { desc?: string; name?: string };
  };
}

export interface RawTrelloBoard {
  id: string;
  name: string;
  shortLink: string;
  dateLastActivity?: string;
  lists: RawTrelloList[];
  cards: RawTrelloCard[];
  labels?: RawTrelloLabel[];
  actions?: RawTrelloAction[];
}

const ELEMENT_SET = new Set<ElementType>(['Fire', 'Ice', 'Wind', 'Earth', 'Light', 'Dark']);
const UNIT_LISTS = new Set([
  'Rollable & Event Units',
  'Craftable & Exclusive Units',
  'Gamemodes & Limited Units',
]);

export function parseStatNumber(raw: string): number {
  const cleaned = raw
    .replace(/\*\*/g, '')
    .replace(/,/g, '')
    .replace(/¥/g, '')
    .trim();
  const m = cleaned.match(/^([\d.]+)\s*([a-zA-Z]*)/);
  if (!m) return 0;
  const val = parseFloat(m[1]);
  if (Number.isNaN(val)) return 0;
  const suffix = m[2].toLowerCase();
  if (suffix === 'k') return val * 1_000;
  if (suffix === 'm') return val * 1_000_000;
  if (suffix === 'b') return val * 1_000_000_000;
  if (suffix === 't') return val * 1_000_000_000_000;
  if (suffix === 'qa') return val * 1_000_000_000_000_000;
  return val;
}

function cleanMarkdown(text: string): string {
  return text
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/\\([-+])/g, '$1')
    .replace(/\$(\d+(?:\.\d+)?)\\%\$/g, '$1%')
    .replace(/\*\*/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/(?:\s|^)#{1,6}\s+/g, ' · ')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^·\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractTrelloShortLinks(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of text.matchAll(/https:\/\/trello\.com\/c\/([A-Za-z0-9]+)/g)) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      out.push(m[1]);
    }
  }
  return out;
}

function stripTrelloLinks(text: string, cardByShortLink: Map<string, RawTrelloCard>): string {
  return text
    .replace(
      /\[https:\/\/trello\.com\/c\/([A-Za-z0-9]+)[^\]]*\]\(https:\/\/trello\.com\/c\/[A-Za-z0-9]+[^)]*\)/g,
      (_full, sl: string) => {
        const target = cardByShortLink.get(sl);
        return target ? ` ${target.name} ` : '';
      },
    )
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/https?:\/\/trello\.com\/c\/([A-Za-z0-9]+)[^\s)]*/g, (_full, sl: string) => {
      const target = cardByShortLink.get(sl);
      return target ? ` ${target.name} ` : '';
    })
    .replace(/"smartCard-(?:inline|block)"/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function getCardImageUrl(card: RawTrelloCard): string | undefined {
  const atts = card.attachments || [];
  if (!atts.length) return undefined;
  const coverAtt = card.cover?.idAttachment
    ? atts.find((a) => a.id === card.cover?.idAttachment)
    : undefined;
  const chosen = coverAtt || atts[0];
  if (chosen.previews && chosen.previews.length > 0) {
    const medium = chosen.previews.find((p) => p.width >= 300 && p.width <= 700);
    return (medium || chosen.previews[chosen.previews.length - 1]).url;
  }
  return chosen.url;
}

function splitUnitName(rawName: string): { displayName: string; alias: string } {
  const cleaned = rawName
    .replace(/\b(OBTAINABLE|UNOBTAINABLE|BATTLEPASS UNIT|HALLOWEEN UNIT)\b/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const parts = cleaned.split('|').map((s) => s.trim());
  if (parts.length >= 2) {
    let displayName = parts[0];
    const alias = parts[1].replace(/^"+|"+$/g, '').trim();

    // Disambiguate colliding displayNames (Joker Clown vs Phantom, Tanjiro Water/Sun,
    // Genos Tanktop, Baek Yoonho Beast, Garou Monster) so every unit has a unique displayName.
    if (displayName === 'Joker' && (alias === 'Clown' || alias === 'Phantom')) {
      displayName = `Joker (${alias})`;
    } else if (!/\([^)]+\)/.test(displayName)) {
      const formMatch = alias.match(/\((Sun|Water|Tanktop|Beast|Monster)\)/i);
      if (formMatch) {
        displayName = `${displayName} (${formMatch[1]})`;
      }
    }

    return { displayName, alias };
  }
  if (cleaned === 'Mob') {
    return { displayName: 'Mob', alias: 'Mab' };
  }
  return { displayName: cleaned, alias: cleaned };
}

function inferRarity(listName: string, section: string, labels: string[], cardName: string): UnitRarity {
  if (/admin/i.test(cardName) || section === 'Admin') return 'Admin';
  if (section === 'Cosmic' || section === 'Craftable Cosmics') return 'Cosmic';
  if (section === 'Divine' || section === 'Craftable Divines') return 'Divine';
  if (section === 'Secret' || section === 'Craftable Secrets') return 'Secret';
  if (section === 'Mythic' || section === 'Craftable Mythics') return 'Mythic';
  if (section === 'Legendary' || section === 'Craftable Legendaries') return 'Legendary';
  if (section === 'Epic') return 'Epic';
  if (section === 'Rare') return 'Rare';
  if (section === 'Uncommon') return 'Uncommon';
  if (section === 'Common') return 'Common';
  if (labels.includes('Robux Only') || section.includes('Exclusive')) return 'Exclusive';
  if (labels.includes('Raid Only Unit')) return 'Raid';
  if (labels.includes('Infinite Tower Only Unit')) {
    return /Dante|Jinx|Cha Hae-In|Himmel|Unohana/i.test(cardName) ? 'Champion' : 'Tower';
  }
  if (labels.includes('Event Only Unit') || labels.includes('Battlepass Unit')) return 'Event';
  if (listName === 'Gamemodes & Limited Units') return 'Event';
  return 'Cosmic';
}

function normalizeFactionTag(rawTag: string): string {
  const t = rawTag.replace(/\*\*/g, '').replace(/[\u2018\u2019]/g, "'").trim();
  if (/^ball race$/i.test(t)) return 'Ball Race';
  if (/^egoist$/i.test(t)) return 'Egoist';
  if (/^super warrior$/i.test(t)) return 'Super Warrior';
  if (/^dungeon expert$/i.test(t)) return 'Leveling';
  if (/^hunter mark$/i.test(t)) return 'Slayer Mark';
  if (/^slayer\s+kamaboko$/i.test(t)) return 'Slayer / Kamaboko';
  if (/^adventurer's party$/i.test(t)) return "Adventurer's Party";
  return t;
}

function extractSpecialRules(
  displayName: string,
  desc: string,
  baseCritChance: number,
): UnitSpecialRule[] {
  const rules: UnitSpecialRule[] = [];
  const lower = desc.toLowerCase();

  if (displayName === 'Saitama (Serious)' || /innate 50% crit chance that cannot be raised higher/i.test(desc)) {
    rules.push({
      kind: 'crit_cap',
      es: 'Tope duro de Crítico: 50% Crit Chance innato que NO puede subirse más (solo baja a 0% con Berserker Set).',
      en: 'Hard Crit Cap: Innate 50% Crit Chance that CANNOT be raised higher (only drops to 0% with Berserker Set).',
    });
  }

  if (displayName === 'Guts (Berserk)' || baseCritChance === 0) {
    rules.push({
      kind: 'no_crit',
      es: 'Sin Crítico (0% fijo): Berserker Set bloqueado permanentemente (+30% DMG, 0% Crit Chance).',
      en: 'No Crit (Locked 0%): Permanently locked Berserker Set (+30% DMG, 0% Crit Chance).',
    });
  }

  if (/cannot unequip accessories anymore after evolving/i.test(desc) && displayName === 'Guts') {
    rules.push({
      kind: 'locked_gear',
      es: 'Accesorios bloqueados al evolucionar: una vez evoluciona a Guts (Berserk) no se pueden desequipar.',
      en: 'Locked Gear on Evo: Once evolved to Guts (Berserk), accessories can no longer be unequipped.',
    });
  }

  if (displayName === 'Joker (Phantom)') {
    rules.push({
      kind: 'no_crit',
      es: 'Invocación Nightveil: copia 50% de DMG y CD de Phantom, es intargeteable y NO puede hacer Crítico.',
      en: 'Nightveil Summon: Copies 50% of Phantom’s DMG & CD, untargetable, and CANNOT Crit.',
    });
    rules.push({
      kind: 'stack_cap',
      es: 'Topes de kit: Arcana The Fool máx. 100% Hope (+50% DMG); buff de Crit DMG aliado máx. +15% por partida.',
      en: 'Kit Caps: The Fool Arcana caps at 100% Hope (+50% DMG); ally Crit DMG buff caps at +15% per run.',
    });
  }

  if (displayName === 'Griffith') {
    rules.push({
      kind: 'no_attack',
      es: 'No ataca en forma base: solo aplica Brand of Sacrifice (+15% DMG recibido a 3 enemigos). Requiere evolución.',
      en: 'Cannot attack in base form: Only applies Brand of Sacrifice (+15% DMG taken to 3 enemies). Evolution required.',
    });
  }

  if (displayName === 'Sae') {
    rules.push({
      kind: 'no_attack',
      es: 'Soporte pasador (no ataca enemigos): pasa a aliados; en Flow State gana +1 pase por cada 50% Crit y +10% ATK Speed por cada 25% Crit.',
      en: 'Pure passer support (does not attack enemies): Passes to allies; Flow State adds +1 Ball per 50% Crit & +10% ATK Speed per 25% Crit.',
    });
  }

  if (displayName === 'Zenitsu') {
    rules.push({
      kind: 'no_attack',
      es: 'Ataque condicional: no ataca por defecto; duerme 7s (3s con sinergia Rookie Slayers) cuando un enemigo entra a 100 studs de la base y lanza 1000% DMG.',
      en: 'Conditional attacker: Does not attack by default; sleeps 7s (3s with Rookie Slayers synergy) when enemies enter 100 studs of base, then unleashes 1000% DMG.',
    });
  }

  if (displayName === 'Adam Smasher' || /unable to be affected by any ally buffs/i.test(lower)) {
    rules.push({
      kind: 'buff_immune',
      es: 'Inmune a buffs y debuffs aliados (+25% DMG y +50% Crit DMG innatos; Streetkid Set y buffers de equipo NO le afectan).',
      en: 'Immune to all ally buffs & debuffs (+25% DMG & +50% Crit DMG innate; Streetkid Set and team buffers have NO effect).',
    });
  }

  if (displayName === 'David (Ts)') {
    rules.push({
      kind: 'cdr_ignore',
      es: 'Immunoblockers ignora Ability CDR; Cyberpsychosis dura 12 min (al llegar a 0 ataca aliados con 40% chance y los stunea 5s).',
      en: 'Immunoblockers ignores Ability CDR; 12m Cyberpsychosis timer (at 0 permanently turns Cyberpsycho with 40% ally-stun chance).',
    });
    rules.push({
      kind: 'stack_cap',
      es: 'Sinergia Edgerunner: acumula +1% Crit DMG por crítico consecutivo (tope 100%, reinicia al fallar crítico).',
      en: 'Edgerunner Synergy: Stacks +1% Crit DMG per consecutive Crit (cap 100%, resets on non-crit).',
    });
  }

  if (displayName === 'Dante') {
    rules.push({
      kind: 'stack_cap',
      es: 'Style Points (tope 100, Rango SSS = +35% DMG; decae 1/s tras 2s sin baja; bajas por DoT no suman) · Jackpot! tope +10% DMG aliado.',
      en: 'Style Points (cap 100, SSS Rank = +35% DMG; decays 1/s after 2s; DoT kills grant 0) · Jackpot! caps at +10% ally DMG.',
    });
  }

  if (displayName === 'Cha Hae-In') {
    rules.push({
      kind: 'stack_cap',
      es: 'Sword of Light: +3s de duración por baja hasta un tope de 30s activos simultáneos (+50% Crit DMG a Bosses, +30% ATK Speed).',
      en: 'Sword of Light: +3s duration per takedown capped at 30s at once (+50% Crit DMG vs Bosses, +30% ATK Speed).',
    });
  }

  if (displayName === '2B') {
    rules.push({
      kind: 'cdr_ignore',
      es: 'CDR NO afecta al enfriamiento interno de cada Pod (solo al cambio de modo).',
      en: 'CD Reduction does NOT affect each Pod’s internal cooldown (only the mode-switch ability).',
    });
    rules.push({
      kind: 'self_debuff',
      es: 'Sinergia Self Destruct: se auto-stunea 5s, stunea a los 2 aliados adyacentes 2s y aplica -35% DMG por 120s.',
      en: 'Self Destruct Synergy: Self-stuns 5s, stuns both adjacent allies 2s, and applies -35% DMG for 120s.',
    });
  }

  if (displayName === 'Rengoku') {
    rules.push({
      kind: 'self_debuff',
      es: 'Ninth Form: Rengoku aplica auto-stun de 999s (indispelable e inesquivable). Ablaze tope 3 cargas.',
      en: 'Ninth Form: Rengoku self-stuns for 999s (undispellable & undodgeable). Ablaze stacks cap at 3.',
    });
  }

  if (displayName === 'Levi') {
    rules.push({
      kind: 'stack_cap',
      es: 'Titan Killer: cada jefe derrotado extiende +10s (tope 60s simultáneos).',
      en: 'Titan Killer: Each Boss kill extends duration by +10s (cap 60s at once).',
    });
  }

  if (displayName === 'Beru') {
    rules.push({
      kind: 'stack_cap',
      es: 'Bond Jin-Woo: +0.015% DMG por crítico (tope 83.33%) · Sinergia Monarch Servant: +5% ATK Speed por Fear (tope 15%).',
      en: 'Jin-Woo Bond: +0.015% DMG per Crit (cap 83.33%) · Monarch Servant Synergy: +5% ATK Speed on Fear (cap 15%).',
    });
  }

  if (displayName === 'Jotaro (PT 4)') {
    rules.push({
      kind: 'stack_cap',
      es: 'Time Experience: tope 100 (150 con sinergia Joestar) · Bonus ATK Speed máx. +25%.',
      en: 'Time Experience: Cap 100 (150 with Joestar synergy) · ATK Speed bonus caps at +25%.',
    });
  }

  if (displayName === 'Kaneki (Kakuja)') {
    rules.push({
      kind: 'stack_cap',
      es: 'Hunger: máx. 120 (+1/s, -10 por baja). A 100+ Hunger: +100% DMG, +100% Crit Chance, +50% Crit DMG.',
      en: 'Hunger: Max 120 (+1/s, -10 per kill). At 100+ Hunger: +100% DMG, +100% Crit Chance, +50% Crit DMG.',
    });
  }

  if (displayName === 'Boros') {
    rules.push({
      kind: 'stack_cap',
      es: 'True Power tope 60 cargas (activa Meteoric Burst); en forma White carga Energía hasta tope 60.',
      en: 'True Power caps at 60 charges (unlocks Meteoric Burst); White form charges Energy up to cap 60.',
    });
  }

  if (displayName === 'Mob (100%)') {
    rules.push({
      kind: 'stack_cap',
      es: '5 Barras de Emoción (tope 100% c/u): Anger (+25% DMG cap), Rejection (+25% Vuln cap), Animosity (+25% Crit DMG cap).',
      en: '5 Emotion Bars (cap 100% each): Anger (+25% DMG cap), Rejection (+25% Vuln cap), Animosity (+25% Crit DMG cap).',
    });
  }

  if (displayName === 'Jinx') {
    rules.push({
      kind: 'stack_cap',
      es: 'Minigun: +5% ATK Speed por ataque hasta 6 acumulaciones (tope +30%, se reinicia tras 3s sin atacar).',
      en: 'Minigun: +5% ATK Speed per attack up to 6 stacks (cap +30%, resets after 3s idle).',
    });
  }

  if (displayName === 'Tatsumaki') {
    rules.push({
      kind: 'stack_cap',
      es: 'Psychic Suspension: +5% DMG recibido por enemigo suspendido (tope +50% DMG).',
      en: 'Psychic Suspension: +5% DMG taken per suspended enemy (cap +50% DMG).',
    });
  }

  if (displayName === 'Mask de Masculine') {
    rules.push({
      kind: 'stack_cap',
      es: 'Hype: +5% DMG por cada 5 cargas (tope +35% permanente; +35% Crit DMG adicional con sinergia Quincy Blood).',
      en: 'Hype: +5% DMG per 5 stacks (permanent cap +35%; extra +35% Crit DMG cap with Quincy Blood synergy).',
    });
  }

  if (displayName === 'Madara') {
    rules.push({
      kind: 'stack_cap',
      es: 'Bloodlust: tope 50 (se reinicia tras 10s sin baja; hitos a 25 y 50 Bloodlust).',
      en: 'Bloodlust: Cap 50 (resets after 10s without a takedown; milestones at 25 and 50 Bloodlust).',
    });
  }

  if (displayName === 'Igris') {
    rules.push({
      kind: 'stack_cap',
      es: 'Extensión de Slow: +1s por ataque a enemigos ralentizados (tope +10s por instancia/enemigo).',
      en: 'Slow Extension: +1s per attack on Slowed enemies (cap +10s per instance/enemy).',
    });
  }

  return rules;
}

function inferRoleTags(desc: string, dmg: number, spa: number, baseCritChance = 0.1): UnitRoleTag[] {
  const tags = new Set<UnitRoleTag>();

  // Strip stat header lines (DMG:, SPA:, CRIT:, CRIT DMG:, CATEGORY:), URLs, and evolution notes
  // so base stat labels like "CRIT DMG: 25%" or URLs like "buffy-joy" never cause false tags.
  const kitText = desc
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .split('\n')
    .filter(
      (line) =>
        !/^\s*#*\s*\**\s*(?:DMG|SPA|CRIT|CRIT\s+DMG|CATEGORY)\s*:/i.test(line) &&
        !/evolv(?:e|es|ed|ing)\s+(?:into|him)|evolution requires|how to evolve|seasoning city/i.test(line),
    )
    .join('\n');

  const lower = kitText.toLowerCase();
  const doesNotAttack = /doesn't attack enemies|unable to attack/i.test(lower);

  // Pure non-attacking passers (Sae) only buff/pass and scale with Crit Chance
  if (/doesn't attack enemies/i.test(lower) && /pass to/i.test(lower)) {
    return ['Support / Buff', 'Crit Scaler'];
  }

  // Boss Killer: ignore "non-boss" clauses and non-attacking pure passers (Sae)
  const bossText = lower.replace(/non-boss/g, '');
  if (
    !doesNotAttack &&
    /\bboss\b|\bbosses\b|fixate|execute|highest hp|most hp|titan killer|600% dmg|2000% dmg|1000% dmg|2500% dmg/.test(
      bossText,
    )
  ) {
    tags.add('Boss Killer');
  }

  // AoE / Wave Clear
  if (
    /full map|entire map|all enemies|every enemy|whole battlefield|whole zone|large aoe|big aoe|huge aoe|massive aoe|giant cone aoe|line aoe|pierc|ricochet|splash|cone aoe|within 15 studs|within 25 studs|within 40 studs|within 50 studs|chained attack|bounce up to/.test(
      lower,
    )
  ) {
    tags.add('AoE / Wave Clear');
  }

  // DoT (Burn / Bleed / Laceration / Spin)
  if (
    /\bburn\b|\bburning\b|\bbleed\b|\bbleeding\b|laceration|infinite spin|amaterasu|\bpyro\b|ticks of blaze|hemorrhage|cauteriz|dot dmg|spirit burn/.test(
      lower,
    )
  ) {
    tags.add('DoT (Burn/Bleed)');
  }

  // Support / Buff / Team Debuff (word-bounded, excludes "invulnerable", "buffy", "self buff", "ally buffs immunity")
  const supportText = lower
    .replace(/unable to be affected by any ally buffs/g, '')
    .replace(/self buff/g, '')
    .replace(/stuns the two allies/g, '')
    .replace(/target allied units/g, '')
    .replace(/cannot be dispelled by allies/g, '')
    .replace(/removes every numbered buff[^.\n]*/g, '')
    .replace(/if both allies adjacent to atomic are magical/g, '')
    .replace(/if allies adjacent to[^.\n]*/g, '')
    .replace(/if an ally adjacent to[^.\n]*/g, '')
    .replace(/typing-specific buffs/g, '')
    .replace(/gains buffs when/g, '')
    .replace(/his rank buffs him/g, '');

  if (
    /increase(?:s)?(?: the)? attack of allies|your team gains|your magical units get|all allies gain|allies placed adjacent|allies within \d+ tile|all allied units gain|allied critical strikes|grant(?:s)?(?: \+\d+% atk speed)? to all|pass to|world-class assist|splendor|\bvulnerable\b|\bexposed\b|\bbroken\b|\breverb\b|heal all summons|brand of sacrifice|dark radiance|enemies within 50 studs[^\n]*take \d+% more/.test(
      supportText,
    )
  ) {
    tags.add('Support / Buff');
  }

  // CC / Freeze / Stun (exclude self-stun or ally-stun only)
  const ccText = lower
    .replace(/self-?stuns? for \d+s/g, '')
    .replace(/stuns the two allies adjacent to you/g, '')
    .replace(/stunning them for 5s each attack/g, '')
    .replace(/is stunned whenever/g, '')
    .replace(/blocks? stun/g, '')
    .replace(/halves any[^\n]*stun/g, '')
    .replace(/\(e\.g\.\s*stunned\)/g, '')
    .replace(/if[^\n]*stunned\s*\/\s*attacked/g, '')
    .replace(/if[^\n]*silenced or stunned/g, '')
    .replace(/with a \d+s stun/g, '');

  if (
    /\bstun\b|\bstuns\b|\bstunned\b|\bstunning\b|\bfreeze\b|\bfreezes\b|\bslow\b|\bslows\b|\bslowed\b|\bslowing\b|time stop|walk(?:ing)? backwards?|suspended|\bsilence\b|\bsilences\b|\bfear\b|\bconfusion\b/.test(
      ccText,
    )
  ) {
    tags.add('CC / Freeze / Stun');
  }

  // Summoner: ONLY actual spawned allied entities/clones/soldiers (never "summon rain/flame spear/aura" or "Titan Killer")
  if (
    /summons? a titan|summons? (?:a )?(?:high orc|paper clone|clone|5 clones|3 clones|beru and igris|zodd|big raga|5 floating rifles)|raises undead summons|permanently summons nightveil|shadow soldier|bonus ally soldier|re-summon as a vampire|resurrected as an ally|death knight|doom lord/.test(
      lower,
    )
  ) {
    tags.add('Summoner');
  }

  // Crit Scaler: ONLY units that actually cannot be 0%-crit locked and whose kit mentions crit mechanics
  const critText = lower.replace(/cannot crit/g, '');
  if (
    baseCritChance > 0 &&
    /crit chance|crit dmg|crit damage|crit rate|critical strike|critical hit|guaranteed crit|critically vulnerable/.test(
      critText,
    )
  ) {
    tags.add('Crit Scaler');
  }

  if (tags.size === 0) {
    if (dmg / Math.max(spa, 0.1) >= 120_000) tags.add('Boss Killer');
    else tags.add('AoE / Wave Clear');
  }
  return [...tags];
}

function parseStatsBlock(text: string): {
  dmg: number;
  spa: number;
  critChance: number;
  critDmg: number;
} {
  const dmgMatch = text.match(/DMG:\s*\**\s*([\d.,]+\s*[kmbtKM]*)/i);
  const spaMatch = text.match(/SPA:\s*\**\s*([\d.]+)\s*s?/i);
  const critMatch = text.match(/CRIT:\s*\**\s*([\d.]+)\s*%/i);
  const critDmgMatch = text.match(/CRIT DMG:\s*\**\s*([\d.]+)\s*%/i);
  return {
    dmg: dmgMatch ? parseStatNumber(dmgMatch[1]) : 0,
    spa: spaMatch ? parseFloat(spaMatch[1]) : 5.0,
    critChance: critMatch ? parseFloat(critMatch[1]) / 100 : 0.1,
    critDmg: critDmgMatch ? parseFloat(critDmgMatch[1]) / 100 : 0.25,
  };
}

function parseUnitDetails(
  card: RawTrelloCard,
  cardByShortLink: Map<string, RawTrelloCard>,
): {
  dmg: number;
  spa: number;
  critChance: number;
  critDmg: number;
  damageType: DamageCategory;
  factions: string[];
  ability?: string;
  abilityDetails: string[];
  passives: string[];
  threeStarPassive?: string;
  bonds: string[];
  synergyName?: string;
  synergyEffect?: string;
  synergies: UnitSynergyEntry[];
  transformation?: UnitTransformation;
  evolvesIntoLinks: string[];
  evolutionNote?: string;
  auditWarnings: string[];
} {
  const auditWarnings: string[] = [];
  let desc = (card.desc || '').replace(/[\u200B-\u200F\uFEFF]/g, '');

  // Clean known Trello issues while recording audit note
  if (/\(faltou o limite/i.test(desc)) {
    auditWarnings.push('Nota interna en portugués limpiada de la descripción original del Trello.');
    desc = desc.replace(/"_\s*\(faltou o limite[^)]*\)/gi, '').replace(/_For each/g, 'For each');
  }
  if (/\$20\\%\$/.test(desc)) {
    auditWarnings.push('Sintaxis LaTeX cruda ($20\\%$) corregida a 20%.');
    desc = desc.replace(/\$(\d+)\\%\$/g, '$1%');
  }
  if (card.name.includes('Arima') && /When Hunger is 10 or above/i.test(desc)) {
    auditWarnings.push(
      'Alerta Trello: El [3★ Stars Passive] en el Trello original copia por error el texto de Hunger de Kaneki (Kakuja).',
    );
  }
  if (card.name.includes('Hutao') && /\(55\)/.test(desc)) {
    auditWarnings.push('Typo Trello corregido: max stacks (55) → (5) según la descripción de Blazing Spirit.');
    desc = desc.replace(/\(55\)/g, '(5)');
  }
  if (card.name.includes('Rengoku') && /3 Ablaze:[^\n]*3% Chance/i.test(desc)) {
    auditWarnings.push('Alerta Trello: 3 Ablaze indica "3% Chance" (posible typo de 35% tras 15% y 25%).');
  }
  if (card.name.includes('Dante') && /\*\*B \(30-44\):\*\*\s*\+5% DMG/i.test(desc)) {
    auditWarnings.push('Alerta Trello: Style Rank B indica +5% DMG igual que C (posible typo de +10%).');
  }
  if (card.name.includes('Johnny (Act 3)') && /\[PASSIVE 2\][\s\S]*\[PASSIVE 3\]/.test(desc)) {
    auditWarnings.push('Alerta Trello: [PASSIVE 2] y [PASSIVE 3] tienen texto duplicado en el Trello original (deduplicado).');
  }
  if (card.name.includes('Gray') && !/DMG:/i.test(desc)) {
    auditWarnings.push('Alerta Trello: Esta tarjeta no tiene estadísticas base (DMG/SPA/CATEGORY) en el Trello oficial.');
  }
  if (card.name.includes('Nelliel') && /\(3 cap\)/i.test(desc) && /7\+ Doble Charge/i.test(desc)) {
    auditWarnings.push('Alerta Trello: La habilidad escala a 7+ Doble Charge pero la pasiva dice "(3 cap)".');
  }
  if (card.name.includes('Sasuke | "Tasuke"') && /Summons 2 shadow clones/i.test(desc)) {
    auditWarnings.push('Alerta Trello: La sinergia de Sasuke copia por error el texto de clones de Naruto.');
  }
  if (card.name.includes('Saitama (Serious)') && /cannot be raised higher/i.test(desc)) {
    auditWarnings.push(
      'Regla oficial: 50% Crit Chance innato con tope estricto del 50% (NO puede subirse más; solo baja a 0% con Berserker Set).',
    );
  }

  // Split transformation if a second DMG: block exists after an embedded image,
  // OR if an embedded image is followed directly by a transformed form [ABILITY] (e.g. Mob (100%) -> Mab (???%))
  let mainText = desc;
  let transformation: UnitTransformation | undefined;
  const secondDmgIdx = desc.search(/!\[image\.webp\][^\n]+\n+\s*#*\s*\**\s*DMG:/i);
  const altTransformIdx =
    secondDmgIdx === -1
      ? desc.search(/!\[image\.webp\][^\n]+\n+\s*#*\s*\**\s*\[ABILITY[^\]]*\][^\n]*\?\?\?%/i)
      : -1;
  const splitIdx = secondDmgIdx !== -1 ? secondDmgIdx : altTransformIdx;

  const baseStatsPreview = parseStatsBlock(splitIdx !== -1 ? desc.slice(0, splitIdx) : desc);

  if (splitIdx !== -1) {
    mainText = desc.slice(0, splitIdx);
    const transText = desc.slice(splitIdx);
    const hasOwnStats = /DMG:\s*\**\s*[\d]/i.test(transText);
    const tStats = hasOwnStats ? parseStatsBlock(transText) : baseStatsPreview;
    const tAbilityMatch = transText.match(/\[ABILITY[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
    const tPassives = [...transText.matchAll(/\[PASSIVE[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi)].map((m) =>
      cleanMarkdown(m[1]),
    );
    const tThreeStar = transText.match(/\[?3★\s*Stars?\s*Passive[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
    const tSynMatch = transText.match(/S(?:y)?nergy(?:\s*\d)?\s*\|\s*([^\n*]+)\**\s*\n+([^\n]+)/i);

    // Extract transformation passive combat stats (e.g. Slayer Mark +20% DMG/+20% Crit/+20% Crit DMG, Boros +30% Boss DMG)
    let dmgBonusPct: number | undefined;
    let critChanceBonus: number | undefined;
    let critDmgBonus: number | undefined;
    let bossDmgBonus: number | undefined;

    if (/Slayer Mark/i.test(transText)) {
      const mDmg = transText.match(/-\s*\+(\d+(?:\.\d+)?)%\s*DMG/i);
      const mCrit = transText.match(/-\s*\+(\d+(?:\.\d+)?)%\s*Crit Chance/i);
      const mCritDmg = transText.match(/-\s*\+(\d+(?:\.\d+)?)%\s*Crit DMG/i);
      if (mDmg) dmgBonusPct = parseFloat(mDmg[1]) / 100;
      if (mCrit) critChanceBonus = parseFloat(mCrit[1]) / 100;
      if (mCritDmg) critDmgBonus = parseFloat(mCritDmg[1]) / 100;
    }
    const bossFormMatch = transText.match(/attacks in this form deal \+(\d+(?:\.\d+)?)% DMG to Boss-Class/i);
    if (bossFormMatch) {
      bossDmgBonus = parseFloat(bossFormMatch[1]) / 100;
    }

    let transName = 'Transformed Form';
    const nameHint =
      mainText.match(/transform(?:s| temporarily)? into ([^.,\n(]+(?:\([^)]+\))?)/i) ||
      transText.match(/([A-Za-z0-9 ]+\((?:Marked|White|Capri|\?\?\?%)\))/i);
    if (nameHint) transName = nameHint[1].trim();
    transformation = {
      name: transName,
      dmg: tStats.dmg,
      spa: tStats.spa,
      dmgBonusPct,
      critChanceBonus,
      critDmgBonus,
      bossDmgBonus,
      ability: tAbilityMatch ? cleanMarkdown(tAbilityMatch[1]) : undefined,
      passives: tPassives,
      threeStarPassive: tThreeStar ? cleanMarkdown(tThreeStar[1]) : undefined,
      synergyEffect: tSynMatch ? cleanMarkdown(stripTrelloLinks(tSynMatch[2], cardByShortLink)) : undefined,
    };
  }

  const stats = parseStatsBlock(mainText);

  // Category & factions
  let damageType: DamageCategory = 'UNKNOWN';
  const factions: string[] = [];
  const catMatch = mainText.match(/CATEGORY:\s*\**\s*([^\n]+)/i);
  if (catMatch) {
    const rawParts = catMatch[1]
      .replace(/\*\*/g, '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of rawParts) {
      if (/^phyi?sical$/i.test(part)) {
        damageType = 'PHYSICAL';
      } else if (/^magical$/i.test(part)) {
        damageType = 'MAGICAL';
      } else {
        const normalized = normalizeFactionTag(part);
        for (const sub of normalized.split('/').map((x) => x.trim())) {
          if (sub && !factions.includes(sub)) factions.push(sub);
        }
      }
    }
  } else if (!card.name.includes('Gray')) {
    auditWarnings.push('Falta la línea CATEGORY en el Trello original.');
  }

  // Infer missing faction from synergy text when Trello omitted CATEGORY (e.g. Lee Joohee -> Leveling, Gray -> Fairy Tail)
  if (factions.length === 0) {
    if (/unique\s+"?Leveling"?\s+units/i.test(mainText) || /Dungeon Expert/i.test(mainText)) {
      factions.push('Leveling');
    } else if (/unique\s+Fairy Tail\s+units/i.test(mainText) || /Tail Guild/i.test(mainText)) {
      factions.push('Fairy Tail');
    }
  }

  // Extract Ability, Passives, 3★ Passive, Bonds, Synergies
  const abilityMatch = mainText.match(/\[ABILITY[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
  const ability = abilityMatch ? cleanMarkdown(abilityMatch[1]) : undefined;

  const rawPassives = [...mainText.matchAll(/\[PASSIVE[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi)].map((m) =>
    cleanMarkdown(m[1]),
  );
  // Deduplicate identical passives (fixes Johnny Act 3 Trello copy-paste duplicate)
  const passives = rawPassives.filter((p, idx) => rawPassives.indexOf(p) === idx);

  const threeStarMatches = [
    ...mainText.matchAll(/\[?3★\s*Stars?\s*Passive[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi),
  ].map((m) => cleanMarkdown(m[1]));
  const threeStarPassive = threeStarMatches.length ? threeStarMatches.join(' | ') : undefined;

  const bonds = [
    ...mainText.matchAll(/(?:\[BOND[^\]]*\]|Bond:)\s*[-–:]?\s*([^\n]+)/gi),
  ].map((m) => cleanMarkdown(m[1]));

  // Capture ALL synergies (supports dual-synergy units like Power, Denji, Makima, Sasuke Susanoo)
  // plus immediate bullet sub-lines belonging to each synergy (e.g. Cha Hae-In, Obanai, Rebecca, Bambietta)
  const synergies: UnitSynergyEntry[] = [];
  const rawLines = mainText.split('\n');
  for (let i = 0; i < rawLines.length; i++) {
    const hdr = rawLines[i].match(/S(?:y)?nergy(?:\s*\d)?\s*\|\s*([^\n*]+)\**/i);
    if (!hdr) continue;
    const sName = cleanMarkdown(hdr[1]).replace(/:$/, '').trim();
    // Collect following non-empty effect lines until next section/link/synergy
    const effectParts: string[] = [];
    for (let j = i + 1; j < rawLines.length; j++) {
      const next = rawLines[j].trim();
      if (!next) continue;
      if (
        /S(?:y)?nergy(?:\s*\d)?\s*\|/i.test(next) ||
        /^!\[/.test(next) ||
        /^####\s*\[?https:\/\/trello\.com\//i.test(next) ||
        /^\[https:\/\/trello\.com\//i.test(next) ||
        /(?:can )?evolves? into|will evolve into/i.test(next) ||
        /^####\s*Bond:/i.test(next)
      ) {
        break;
      }
      if (effectParts.length === 0) {
        const eff = cleanMarkdown(stripTrelloLinks(next, cardByShortLink))
          .replace(/^Requires \d+ [A-Za-z ]+ units placed \(\d+\/\d+ placed\)\s*/i, '')
          .trim();
        if (eff) effectParts.push(eff);
      } else if (/^(?:[-•]|\\-|\+)|^###\s+/.test(next) && !next.includes('https://trello.com/')) {
        const sub = cleanMarkdown(next.replace(/^[-•\\+ ]+/, ''));
        if (sub && sub.length < 180) effectParts.push(sub);
      } else {
        break;
      }
    }
    if (sName && effectParts.length > 0) {
      synergies.push({ name: sName, effect: effectParts.join(' · ') });
    }
  }
  const synergyName = synergies[0]?.name;
  const synergyEffect = synergies[0]?.effect;

  // Collect structured bullet/sub-heading details for ability/passive richness
  const lines = mainText.split('\n').map((l) => l.trim()).filter(Boolean);
  const abilityDetails: string[] = [];
  for (const line of lines) {
    if (
      /^(?:[-•]|\\-|\+)|^###\s+/.test(line) &&
      !/^###\s*Evolves into/i.test(line) &&
      !line.includes('https://trello.com/')
    ) {
      const cleanedLine = cleanMarkdown(line.replace(/^[-•\\+ ]+/, ''));
      if (cleanedLine.length > 2 && cleanedLine.length < 260) {
        abilityDetails.push(cleanedLine);
      }
    }
  }

  // Evolutions mentioned in unit text
  const evolvesIntoLinks: string[] = [];
  let evolutionNote: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/(?:can )?evolves? into|will evolve into|how to evolve|evolution requires/i.test(l)) {
      const chunk = [l, lines[i + 1] || ''].join(' ');
      for (const sl of extractTrelloShortLinks(chunk)) {
        if (!evolvesIntoLinks.includes(sl)) evolvesIntoLinks.push(sl);
      }
      if (/waves \d|takedowns|sacrifices|psychic trait|accessories/i.test(chunk)) {
        evolutionNote = cleanMarkdown(stripTrelloLinks(chunk, cardByShortLink));
      }
    }
  }

  return {
    ...stats,
    damageType,
    factions,
    ability,
    abilityDetails: abilityDetails.slice(0, 18),
    passives,
    threeStarPassive,
    bonds,
    synergyName,
    synergyEffect,
    synergies,
    transformation,
    evolvesIntoLinks,
    evolutionNote,
    auditWarnings,
  };
}

export function parseTrelloBoard(
  board: RawTrelloBoard,
  sourceLabel = 'Trello JSON oficial',
): NormalizedDatabase {
  const listById = new Map<string, RawTrelloList>();
  for (const l of board.lists || []) listById.set(l.id, l);

  const cardByShortLink = new Map<string, RawTrelloCard>();
  const cardById = new Map<string, RawTrelloCard>();
  for (const c of board.cards || []) {
    cardByShortLink.set(c.shortLink, c);
    cardById.set(c.id, c);
  }

  const auditFixesApplied: string[] = [];
  const sortedLists = [...(board.lists || [])].sort((a, b) => a.pos - b.pos);

  // Build section mapping per card based on empty header cards
  const sectionOfCard = new Map<string, string>();
  for (const l of sortedLists) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === l.id)
      .sort((a, b) => a.pos - b.pos);
    let currentSection = l.name;
    for (const c of cards) {
      if (!(c.desc || '').trim()) {
        currentSection = c.name.trim();
      } else {
        sectionOfCard.set(c.id, currentSection);
      }
    }
  }

  // 1. Parse Units (all open units + archived admin joke units Victor & Lancer)
  const units: UnitRecord[] = [];
  const unitById = new Map<string, UnitRecord>();
  const unitByShortLink = new Map<string, UnitRecord>();

  for (const l of sortedLists) {
    if (!UNIT_LISTS.has(l.name)) continue;
    const cards = (board.cards || [])
      .filter((c) => c.idList === l.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      // Skip old duplicate archived Mob card (#166), keep Victor (#190) and Lancer (#96) as archived Admin units
      if (c.closed && !/admin/i.test(c.desc || '')) continue;

      const labelNames = (c.labels || []).map((lb) => lb.name).filter(Boolean);
      const section = c.closed ? 'Admin' : sectionOfCard.get(c.id) || l.name;
      const { displayName, alias } = splitUnitName(c.name);
      const parsed = parseUnitDetails(c, cardByShortLink);

      const element =
        (labelNames.find((lb) => ELEMENT_SET.has(lb as ElementType)) as ElementType | undefined) ||
        'Unknown';
      if (element === 'Unknown' && !c.closed) {
        parsed.auditWarnings.push('Falta etiqueta de elemento en el Trello original.');
      }

      const obtainable =
        !c.closed &&
        !labelNames.includes('Unobtainable') &&
        !/\bUNOBTAINABLE\b/i.test(c.name) &&
        section !== 'Unobtainable Units';

      const obtainMethods: string[] = [];
      if (c.closed) obtainMethods.push('Admin');
      if (labelNames.includes('Craftable Unit') || section.startsWith('Craftable'))
        obtainMethods.push('Craftable');
      if (labelNames.includes('Robux Only')) obtainMethods.push('Robux Only');
      if (labelNames.includes('Event Only Unit')) obtainMethods.push('Event Only');
      if (labelNames.includes('Battlepass Unit')) obtainMethods.push('Battlepass');
      if (labelNames.includes('Raid Only Unit')) obtainMethods.push('Raid Only');
      if (labelNames.includes('Infinite Tower Only Unit')) {
        if (/Dante|Jinx|Cha Hae-In|Himmel|Unohana/i.test(c.name)) {
          obtainMethods.push('Trophy Shop');
        } else {
          obtainMethods.push('Infinite Tower');
        }
      }
      if (!obtainable) obtainMethods.push('Unobtainable');
      if (obtainMethods.length === 0) obtainMethods.push('Rollable');

      const baseDps = parsed.spa > 0 ? parsed.dmg / parsed.spa : 0;
      const effectiveCritDps = baseDps * (1 + parsed.critChance * parsed.critDmg);

      const unit: UnitRecord = {
        id: c.id,
        shortLink: c.shortLink,
        idShort: c.idShort,
        name: c.name,
        displayName,
        alias,
        listName: l.name,
        section,
        rarity: inferRarity(l.name, section, labelNames, c.name),
        element,
        damageType: parsed.damageType,
        factions: parsed.factions,
        obtainable,
        obtainMethods,
        labels: labelNames,
        dmg: parsed.dmg,
        spa: parsed.spa,
        critChance: parsed.critChance,
        critDmg: parsed.critDmg,
        baseDps: Math.round(baseDps),
        effectiveCritDps: Math.round(effectiveCritDps),
        ability: parsed.ability,
        abilityDetails: parsed.abilityDetails,
        passives: parsed.passives,
        threeStarPassive: parsed.threeStarPassive,
        bonds: parsed.bonds,
        synergyName: parsed.synergyName,
        synergyEffect: parsed.synergyEffect,
        synergies: parsed.synergies.length > 0 ? parsed.synergies : undefined,
        synergyGroupIds: [],
        evolvesIntoIds: [],
        evolutionMaterials: [],
        evolutionNote: parsed.evolutionNote,
        transformation: parsed.transformation,
        roleTags: inferRoleTags(c.desc || '', parsed.dmg, parsed.spa, parsed.critChance),
        specialRules: extractSpecialRules(displayName, c.desc || '', parsed.critChance),
        imageUrl: getCardImageUrl(c),
        archived: c.closed,
        auditWarnings: parsed.auditWarnings,
        rawDesc: c.desc || '',
      };

      units.push(unit);
      unitById.set(unit.id, unit);
      unitByShortLink.set(unit.shortLink, unit);
    }
  }

  // Link unit evolution chains (A -> B and B.evolvesFromId = A)
  for (const u of units) {
    const rawCard = cardById.get(u.id)!;
    const desc = rawCard.desc || '';
    for (const line of desc.split('\n')) {
      if (/evolves? into|will evolve into|evolve him into/i.test(line)) {
        for (const sl of extractTrelloShortLinks(line)) {
          const target = unitByShortLink.get(sl);
          if (target && target.id !== u.id) {
            if (!u.evolvesIntoIds.includes(target.id)) u.evolvesIntoIds.push(target.id);
            target.evolvesFromId = u.id;
          }
        }
      }
    }
    // Check next-line smartCard-block for Guts and Mob
    const blockMatch = desc.match(/(?:evolves? into|will evolve into)[^\n]*\n+\s*\[https:\/\/trello\.com\/c\/([A-Za-z0-9]+)/i);
    if (blockMatch) {
      const target = unitByShortLink.get(blockMatch[1]);
      if (target && target.id !== u.id) {
        if (!u.evolvesIntoIds.includes(target.id)) u.evolvesIntoIds.push(target.id);
        target.evolvesFromId = u.id;
      }
    }
  }

  // Complete known multi-stage evolution chains omitted on intermediate Trello cards
  const EXTRA_EVO_CHAINS: [string, string][] = [
    ['Ichigo (Hollow)', 'Ichigo (Mugetsu)'],
    ['Ichigo (Mugetsu)', 'Ichigo (Bloodchains)'],
    ['Naruto (Sage)', 'Naruto (Six Path)'],
    ['Sasuke (Ts)', 'Sasuke (Susanoo)'],
  ];
  const unitByDisplayName = new Map(units.map((u) => [u.displayName, u]));
  for (const [fromName, toName] of EXTRA_EVO_CHAINS) {
    const fromU = unitByDisplayName.get(fromName);
    const toU = unitByDisplayName.get(toName);
    if (fromU && toU) {
      if (!fromU.evolvesIntoIds.includes(toU.id)) fromU.evolvesIntoIds.push(toU.id);
      if (!toU.evolvesFromId) toU.evolvesFromId = fromU.id;
    }
  }

  // 2. Parse Materials & Items
  const materials: MaterialRecord[] = [];
  const materialById = new Map<string, MaterialRecord>();
  const materialByShortLink = new Map<string, MaterialRecord>();

  const matList = sortedLists.find((l) => l.name === 'Materials & Items');
  if (matList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === matList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      const sec = (sectionOfCard.get(c.id) || 'Crafting Items') as MaterialRecord['category'];
      const desc = c.desc || '';
      const priceMatch = desc.match(/for\s+(¥[\d.,]+[kmbtKM]*)/i);
      const merchantPrice = priceMatch ? priceMatch[1] : undefined;
      const merchantPriceNum = merchantPrice ? parseStatNumber(merchantPrice) : undefined;

      const sources: MaterialSource[] = [];
      for (const line of desc.split('\n')) {
        const l = line.trim();
        if (!l) continue;
        const links = extractTrelloShortLinks(l);
        const cleanLine = cleanMarkdown(stripTrelloLinks(l, cardByShortLink));
        if (/zone kills|drops from kills on|-zone-\d+/i.test(l)) {
          const target = links.map((sl) => cardByShortLink.get(sl)).find(Boolean);
          const pct = cleanLine.match(/\((\d+(?:\.\d+)?)%\)/)?.[1];
          sources.push({
            type: 'Zone',
            name: target ? target.name : cleanLine,
            targetId: target?.id,
            dropRatePct: pct ? parseFloat(pct) : undefined,
          });
        } else if (/challenges/i.test(l)) {
          sources.push({ type: 'Challenges', name: 'Challenges (Daily/Weekly)' });
        } else if (/traveling-merchant/i.test(l)) {
          sources.push({
            type: 'Merchant',
            name: 'Traveling Merchant',
            note: merchantPrice ? `Precio: ${merchantPrice}` : undefined,
          });
        } else if (/infinite-tower|infinite tower/i.test(l)) {
          const waveNote = cleanLine.match(/wave clear\s*\(([^)]+)\)/i)?.[1];
          sources.push({
            type: 'Infinite Tower',
            name: 'Infinite Tower',
            note: waveNote ? `Waves ${waveNote}` : 'Wave Clears',
          });
        } else if (/raid-shop|blood-vial-shop|shadow-energy-shop|Bysb0OOD|B7AfJ35w|xWsWA6qN/i.test(l)) {
          const target = links.map((sl) => cardByShortLink.get(sl)).find(Boolean);
          sources.push({
            type: 'Raid Shop',
            name: target ? target.name : 'Raid Shop',
            targetId: target?.id,
          });
        } else if (/raid|gates|night-city/i.test(l)) {
          const target = links.map((sl) => cardByShortLink.get(sl)).find(Boolean);
          const pct = cleanLine.match(/\((\d+(?:\.\d+)?)%\)/)?.[1];
          const diffMatch = cleanLine.match(/\(([^)%]+)\)/)?.[1]?.trim();
          const safeNote =
            diffMatch && !pct && !/https?:|trello\.com|smartCard/i.test(diffMatch)
              ? diffMatch
              : undefined;
          sources.push({
            type: 'Raid',
            name: target ? target.name : cleanLine,
            targetId: target?.id,
            dropRatePct: pct ? parseFloat(pct) : undefined,
            note: safeNote,
          });
        } else if (/golden zones/i.test(l)) {
          const pctMatch = desc.match(/rolls a\s+0?(\d+(?:\.\d+)?)%/i);
          sources.push({
            type: 'Special',
            name: 'Golden Zones (Pasiva de Johnny)',
            dropRatePct: pctMatch ? parseFloat(pctMatch[1]) : undefined,
          });
        } else if (/guild-shop|guild/i.test(l) && /obtained|guild/i.test(l)) {
          sources.push({ type: 'Guild Shop', name: 'Guild Raids & Leaderboard' });
        } else if (/robux/i.test(l)) {
          sources.push({ type: 'Special', name: 'Robux Shop' });
        } else if (/atomizer/i.test(l)) {
          sources.push({ type: 'Special', name: 'Atomizer (Sacrificar Mythic+)' });
        } else if (/events shops/i.test(l)) {
          sources.push({ type: 'Event', name: 'Event Shops (Roll Tickets)' });
        }
      }

      // Clean first descriptive sentence (keep before "Obtainable" or "Can be dropped" since sources are structured separately)
      const beforeObtainable = desc.split(/(?:##?\s*)?Obtainable|(?:##?\s*)?Can be dropped/i)[0] || desc;
      const cleanedDesc = cleanMarkdown(stripTrelloLinks(beforeObtainable, cardByShortLink))
        .replace(/^sed with/i, 'Used with')
        .replace(/from the when/i, 'when')
        .replace(/Maruto \(Sage\)/g, 'Maturo (Sage)')
        .replace(/00\.1%/g, '0.1%');

      const mat: MaterialRecord = {
        id: c.id,
        shortLink: c.shortLink,
        name: c.name,
        category: sec,
        description: cleanedDesc,
        merchantPrice,
        merchantPriceNum,
        sources,
        usedForUnitIds: [],
        usedForAccessoryIds: [],
        imageUrl: getCardImageUrl(c),
      };

      materials.push(mat);
      materialById.set(mat.id, mat);
      materialByShortLink.set(mat.shortLink, mat);
    }
  }

  // Cross-link evolution materials to units (from Craftable unit cards AND exact Material targets)
  for (const u of units) {
    const raw = cardById.get(u.id)!;
    for (const sl of extractTrelloShortLinks(raw.desc || '')) {
      const mat = materialByShortLink.get(sl);
      if (mat) {
        if (!u.evolutionMaterials.some((m) => m.materialId === mat.id)) {
          u.evolutionMaterials.push({ materialId: mat.id, name: mat.name });
        }
        if (!mat.usedForUnitIds.includes(u.id)) mat.usedForUnitIds.push(u.id);
      }
    }
  }

  // Match material cards like "Bald (Serious)'s Evolution Material" or "Corpse Part (Act 4)"
  // using exact normalized subject matching so short aliases ("Beast", "Light", "Demon", "Ibiko")
  // NEVER cross-contaminate unrelated units (Zeke, Cha Hae-In, Diablo, base Ichigo/Naruto/Sasuke).
  const normKey = (s: string) => s.toLowerCase().replace(/['’"`]/g, '').replace(/\s+/g, ' ').trim();
  const unitByExactKey = new Map<string, UnitRecord>();
  for (const u of units) {
    unitByExactKey.set(normKey(u.alias), u);
    unitByExactKey.set(normKey(u.displayName), u);
  }

  for (const mat of materials) {
    const firstLine = (mat.description.split('\n')[0] || '').trim();
    const rawMatDesc = cardById.get(mat.id)?.desc || '';
    let targetUnit: UnitRecord | undefined;

    // 1. Corpse Part (Act N) -> explicitly "the evolution material for Joe (Act N)"
    const forTargetMatch = rawMatDesc.match(/evolution material for\s+([A-Za-z0-9 ()]+?)(?:\n|$|\.)/i);
    if (forTargetMatch) {
      targetUnit = unitByExactKey.get(normKey(forTargetMatch[1]));
    }

    // 2. "<Unit Alias>'s Evolution Material" or "<Unit Alias> Evolution Material"
    if (!targetUnit) {
      const subjMatch = firstLine.match(/^(.+?)(?:'s|’s)?\s+Evolution Material\b/i);
      if (subjMatch) {
        targetUnit = unitByExactKey.get(normKey(subjMatch[1]));
      }
    }

    // 3. Adam Smasher ("Crusher") crafting parts ("Crusher's Artillery", etc.)
    if (!targetUnit && /\bcrusher\b/i.test(mat.name)) {
      targetUnit = unitByExactKey.get('crusher');
    }

    if (targetUnit) {
      if (!mat.usedForUnitIds.includes(targetUnit.id)) mat.usedForUnitIds.push(targetUnit.id);
      if (!targetUnit.evolutionMaterials.some((m) => m.materialId === mat.id)) {
        targetUnit.evolutionMaterials.push({ materialId: mat.id, name: mat.name });
      }
    }
  }

  // 3. Parse Accessories
  const accessories: AccessoryRecord[] = [];
  const accByShortLink = new Map<string, AccessoryRecord>();
  const accList = sortedLists.find((l) => l.name === 'Accessories');
  if (accList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === accList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    const cakeMat = materials.find((m) => m.name === 'Cake');

    for (const c of cards) {
      const sec = sectionOfCard.get(c.id) || 'Top';
      const slot: AccessoryRecord['slot'] =
        sec === 'Special Accessories' ? 'Special' : sec === 'Bottom' ? 'Bottom' : 'Top';
      const desc = c.desc || '';
      const links = extractTrelloShortLinks(desc);

      const setMatch = desc.match(/Full Set \(([^)]+)\):\s*(?:Set\s+)?([^\n]+)/i);
      const specialSetMatch = desc.match(/Set\s*-\s*([^:]+):\s*\+(\d+)%\s*DMG/i);
      const setName = setMatch?.[1]?.trim() || specialSetMatch?.[1]?.trim();
      const setBonus = setMatch
        ? cleanMarkdown(setMatch[2])
        : specialSetMatch
          ? `+${specialSetMatch[2]}% DMG`
          : undefined;

      const specialDmgBonusPct = specialSetMatch ? parseInt(specialSetMatch[2], 10) : undefined;

      let exclusiveUnitId: string | undefined;
      let exclusiveUnitName: string | undefined;
      if (slot === 'Special') {
        const firstLine = desc.split('\n')[0] || '';
        const unitSl = extractTrelloShortLinks(firstLine).find((sl) => unitByShortLink.has(sl));
        if (unitSl) {
          const targetUnit = unitByShortLink.get(unitSl)!;
          exclusiveUnitId = targetUnit.id;
          exclusiveUnitName = targetUnit.displayName;
          // Only set combat exclusiveAccessoryId for actual combat relics (exclude Griffith's evo Egg / Completed Egg)
          if (specialDmgBonusPct !== undefined) {
            targetUnit.exclusiveAccessoryId = c.id;
          }
        }
      }
      const specialEffects: string[] = [];
      if (slot === 'Special') {
        for (const line of desc.split('\n')) {
          const cl = cleanMarkdown(stripTrelloLinks(line, cardByShortLink));
          if (
            cl &&
            !/^exclusive accessory|^can be crafted|^can be obtained|^only equippable|^obtainable from/i.test(cl)
          ) {
            specialEffects.push(cl);
          }
        }
      }

      const craftingMaterialIds: string[] = [];
      const sourceRefs: { name: string; targetId?: string }[] = [];
      for (const sl of links) {
        const mat = materialByShortLink.get(sl);
        if (mat) {
          // Audit fix: Emperor Hat & Emperor Sword wrongly link to Blaze instead of Cake
          if ((c.name === 'Emperor Hat' || c.name === 'Emperor Sword') && mat.name === 'Blaze' && cakeMat) {
            if (!craftingMaterialIds.includes(cakeMat.id)) craftingMaterialIds.push(cakeMat.id);
            if (!cakeMat.usedForAccessoryIds.includes(c.id)) cakeMat.usedForAccessoryIds.push(c.id);
            const fixMsg = `${c.name}: material corregido de Blaze → Cake (según tarjeta #334 Cake).`;
            if (!auditFixesApplied.includes(fixMsg)) auditFixesApplied.push(fixMsg);
          } else {
            if (!craftingMaterialIds.includes(mat.id)) craftingMaterialIds.push(mat.id);
            if (!mat.usedForAccessoryIds.includes(c.id)) mat.usedForAccessoryIds.push(c.id);
          }
        } else {
          const target = cardByShortLink.get(sl);
          if (target && !unitByShortLink.has(sl)) {
            sourceRefs.push({ name: target.name, targetId: target.id });
          }
        }
      }

      const firstTwoLines = desc
        .split('\n')
        .filter((l) => l.trim())
        .slice(0, 2)
        .map((l) => cleanMarkdown(stripTrelloLinks(l, cardByShortLink)))
        .join(' · ');

      const acc: AccessoryRecord = {
        id: c.id,
        shortLink: c.shortLink,
        name: c.name.replace(/\s*\|\s*Special Accessory/i, '').trim(),
        slot,
        setName,
        setBonus,
        exclusiveUnitId,
        exclusiveUnitName,
        specialDmgBonusPct,
        specialEffects,
        mainStatOptions:
          slot === 'Special'
            ? []
            : ['Crit Damage (5% / 10% / 15%)', 'Cooldown Reduction (5% / 10% / 15%)', 'Damage Buff (5% / 10% / 15%)'],
        subStatOptions:
          slot === 'Special'
            ? []
            : ['Crit Chance (5% / 10% / 15%)', 'Ability CD Reduction (5% / 10% / 15%)', 'DOT Damage Buff (5% / 10% / 15%)'],
        obtainNote: firstTwoLines,
        craftingMaterialIds,
        sourceRefs,
        imageUrl: getCardImageUrl(c),
      };

      accessories.push(acc);
      accByShortLink.set(acc.shortLink, acc);
    }
  }

  // 4. Parse Zones
  const zones: ZoneRecord[] = [];
  const zoneList = sortedLists.find((l) => l.name === 'Zones');
  if (zoneList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === zoneList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    const slayerMaskMat = materials.find((m) => m.name === 'Slayer Mask');

    for (const c of cards) {
      const desc = c.desc || '';
      const zMatch = c.name.match(/Zone\s+(\d+)/i);
      const zoneNumber = zMatch ? parseInt(zMatch[1], 10) : 0;
      const world: 1 | 2 = zoneNumber >= 21 ? 2 : 1;
      const auditWarnings: string[] = [];

      const reqLine =
        desc
          .split('\n')
          .find((l) => /Requirement|Cost|Starter Zone/i.test(l)) || 'Starter Zone';
      let unlockRequirement = cleanMarkdown(stripTrelloLinks(reqLine, cardByShortLink));
      if (zoneNumber === 24 && /11th Ward/i.test(unlockRequirement)) {
        auditWarnings.push('En el Trello original dice "11th Ward" (Zona 22) en vez de "Falconia - Zone 23".');
      }

      const drops: ZoneRecord['drops'] = [];
      for (const line of desc.split('\n')) {
        const pctMatch = line.match(/-\s*(\d+(?:\.\d+)?)%/);
        if (!pctMatch) continue;
        const sl = extractTrelloShortLinks(line)[0];
        const targetMat = sl ? materialByShortLink.get(sl) : undefined;
        const targetCard = sl ? cardByShortLink.get(sl) : undefined;
        const dropRatePct = parseFloat(pctMatch[1]);
        const itemName = targetMat?.name || targetCard?.name || 'Drop';
        drops.push({
          itemId: targetMat?.id || targetCard?.id,
          itemName,
          dropRatePct,
        });
        // Enrich material source with exact zone drop rate
        if (targetMat) {
          const existing = targetMat.sources.find((s) => s.targetId === c.id);
          if (existing) {
            existing.dropRatePct = dropRatePct;
          } else {
            targetMat.sources.push({
              type: 'Zone',
              name: c.name,
              targetId: c.id,
              dropRatePct,
            });
          }
        }
      }

      // Audit fix: Wisteria Zone 1 drops Slayer Mask per card #461
      if (zoneNumber === 1 && slayerMaskMat && !drops.some((d) => d.itemId === slayerMaskMat.id)) {
        drops.unshift({
          itemId: slayerMaskMat.id,
          itemName: slayerMaskMat.name,
          dropRatePct: 0.5,
        });
        auditFixesApplied.push('Wisteria - Zone 1: añadido drop de Slayer Mask (referenciado en #461).');
      }

      zones.push({
        id: c.id,
        shortLink: c.shortLink,
        name: c.name,
        zoneNumber,
        world,
        unlockRequirement,
        drops,
        imageUrl: getCardImageUrl(c),
        auditWarnings,
      });
    }
    zones.sort((a, b) => a.zoneNumber - b.zoneNumber);
  }

  // 5. Parse Raids and Misc Raids
  const raids: RaidRecord[] = [];
  const raidList = sortedLists.find((l) => l.name === 'Raids and Misc Raids');
  if (raidList) {
    const cards = (board.cards || [])
      .filter((c) => c.idList === raidList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      const desc = c.desc || '';
      const group = c.closed ? 'Limited Time Raid (Archivado)' : sectionOfCard.get(c.id) || 'Event Raid';
      const isShop = /shop/i.test(c.name);
      const kind: RaidRecord['kind'] = isShop
        ? 'Shop'
        : /guild/i.test(c.name)
          ? 'Guild Raid'
          : /world raid/i.test(c.name)
            ? 'World Raid'
            : /crossover|halloween/i.test(c.name)
              ? 'Event Raid'
              : 'Raid';

      const shopItems: ShopEntry[] = [];
      for (const line of desc.split('\n')) {
        if (/can be bought with/i.test(line)) {
          const sl = extractTrelloShortLinks(line)[0];
          const target = sl ? cardByShortLink.get(sl) : undefined;
          const strippedLine = cleanMarkdown(stripTrelloLinks(line, cardByShortLink));
          const costMatch = strippedLine.match(/can be bought with\s+([^(]+?)(?:\(|$)/i);
          const stockMatch = strippedLine.match(/\((?:STOCK:\s*)?([^)]+)\)/i);
          const rawStock = stockMatch ? stockMatch[1].trim() : undefined;
          const safeStock =
            rawStock && !/https?:|trello\.com|smartCard/i.test(rawStock) ? rawStock : undefined;
          shopItems.push({
            itemId: target?.id,
            itemName: target?.name || strippedLine,
            cost: costMatch ? costMatch[1].trim() : '',
            stock: safeStock,
          });
        }
      }

      const beforeShopList = desc.split(/####\s*\[https:\/\/trello\.com\/c\//i)[0] || desc;
      let cleanedDesc = cleanMarkdown(stripTrelloLinks(beforeShopList, cardByShortLink));
      if (c.name === 'Blood Vial Shop' && /Tree Hideout/i.test(cleanedDesc)) {
        cleanedDesc = cleanedDesc.replace(/Tree Hideout/gi, "Rio's Mansion");
        auditFixesApplied.push("Blood Vial Shop: corregido enlace erróneo de Tree Hideout → Rio's Mansion.");
      }

      raids.push({
        id: c.id,
        shortLink: c.shortLink,
        name: c.name,
        group,
        kind,
        description: cleanedDesc,
        shopItems,
        imageUrl: getCardImageUrl(c),
        archived: c.closed,
      });
    }
  }

  // 6. Parse Synergies + auto-heal missing units that link to a synergy card
  const synergies: SynergyGroupRecord[] = [];
  const synById = new Map<string, SynergyGroupRecord>();
  const synList = sortedLists.find((l) => !l.closed && l.name === 'Synergies');
  if (synList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === synList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      const unitIds: string[] = [];
      for (const sl of extractTrelloShortLinks(c.desc || '')) {
        const u = unitByShortLink.get(sl);
        if (u && !unitIds.includes(u.id)) {
          unitIds.push(u.id);
          if (!u.synergyGroupIds.includes(c.id)) u.synergyGroupIds.push(c.id);
        }
      }
      const cleanName = c.name === 'Fairy Tail' ? 'Fairy Tail Synergies' : c.name === 'Jojo Synergy' ? 'Jojo Synergies' : c.name;
      const rec: SynergyGroupRecord = {
        id: c.id,
        shortLink: c.shortLink,
        name: cleanName,
        unitIds,
        imageUrl: getCardImageUrl(c),
      };
      synergies.push(rec);
      synById.set(rec.id, rec);
    }

    // Auto-heal the 8 units that reference a synergy card but were forgotten inside that synergy card
    let healedCount = 0;
    for (const u of units) {
      const raw = cardById.get(u.id)!;
      for (const sl of extractTrelloShortLinks(raw.desc || '')) {
        const target = cardByShortLink.get(sl);
        if (target && synById.has(target.id)) {
          const group = synById.get(target.id)!;
          if (!group.unitIds.includes(u.id)) {
            group.unitIds.push(u.id);
            healedCount++;
          }
          if (!u.synergyGroupIds.includes(group.id)) {
            u.synergyGroupIds.push(group.id);
          }
        }
      }
    }
    if (healedCount > 0) {
      auditFixesApplied.push(
        `Synergies: sincronizadas automáticamente ${healedCount} unidades que faltaban en sus tarjetas de sinergia.`,
      );
    }
  }

  // 7. Parse Weapons
  const weapons: WeaponRecord[] = [];
  const weaponList = sortedLists.find((l) => !l.closed && l.name === 'Weapons');
  if (weaponList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === weaponList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      const desc = c.desc || '';
      const tier = sectionOfCard.get(c.id) || 'Swords';
      const dmgLine = desc.match(/Damage\s*:\s*\**\s*([^\n*]+)/i)?.[1]?.trim() || '0';
      const speedLine = desc.match(/Speed\s*:\s*\**\s*([\d.]+)/i)?.[1];
      const costLine = desc.match(/Yen Cost:\s*([^\n]+)/i)?.[1]?.trim();
      const noteLine =
        desc.match(/\((Was only[^)]+)\)/i)?.[1] ||
        desc.match(/Can be bought[^\n]+/i)?.[0];
      const obtainable =
        !(c.labels || []).some((lb) => lb.name === 'Unobtainable') &&
        !/\bUNOBTAINABLE\b/i.test(c.name);

      weapons.push({
        id: c.id,
        shortLink: c.shortLink,
        name: c.name.replace(/\s*\|\s*(OBTAINABLE|UNOBTAINABLE)/gi, '').trim(),
        tier,
        damage: parseStatNumber(dmgLine),
        damageLabel: dmgLine,
        speed: speedLine ? parseFloat(speedLine) : 1,
        cost: costLine,
        obtainable,
        note: noteLine ? cleanMarkdown(stripTrelloLinks(noteLine, cardByShortLink)) : undefined,
        imageUrl: getCardImageUrl(c),
      });
    }
  }

  // 8. Parse Gamepasses & Crates
  const gamepasses: GamepassRecord[] = [];
  const gpList = sortedLists.find((l) => l.name === 'Gamepasses & Consumables');
  if (gpList) {
    const cards = (board.cards || [])
      .filter((c) => !c.closed && c.idList === gpList.id && (c.desc || '').trim().length > 0)
      .sort((a, b) => a.pos - b.pos);

    for (const c of cards) {
      const sec = sectionOfCard.get(c.id) || 'Gamepasses';
      const unitIds = extractTrelloShortLinks(c.desc || '')
        .map((sl) => unitByShortLink.get(sl)?.id)
        .filter((id): id is string => Boolean(id));

      gamepasses.push({
        id: c.id,
        shortLink: c.shortLink,
        name: c.name,
        kind: sec === 'Crates' ? 'Crate' : 'Gamepass',
        description: cleanMarkdown(stripTrelloLinks(c.desc || '', cardByShortLink)),
        obtainable: !/no longer obtainable/i.test(c.desc || ''),
        unitIds,
        imageUrl: getCardImageUrl(c),
      });
    }
  }

  // 9. Parse Tower, Trophy Shop, Guild Shop & Element Towers
  const tower: TowerData = {
    unitDrops: [],
    materialDrops: [],
    trophyShop: [],
    guildShop: [],
    elementSchedule: [],
  };

  const itCard = (board.cards || []).find(
    (c) => !c.closed && c.name === 'Infinite Tower' && listById.get(c.idList)?.name === 'Mechanics',
  );
  if (itCard) {
    let inMaterials = false;
    for (const line of (itCard.desc || '').split('\n')) {
      if (/##\s*Materials/i.test(line)) {
        inMaterials = true;
        continue;
      }
      const sl = extractTrelloShortLinks(line)[0];
      if (!sl) continue;
      const target = cardByShortLink.get(sl);
      const rest = cleanMarkdown(stripTrelloLinks(line, cardByShortLink))
        .replace(target?.name || '', '')
        .trim();
      if (!inMaterials) {
        tower.unitDrops.push({
          unitId: unitByShortLink.get(sl)?.id,
          unitName: target?.name || rest,
          floors: rest,
        });
      } else {
        // Strip "Floor 50+" / "Floor 150+" before extracting drop rate so floor numbers aren't mistaken for drop %
        const withoutFloor = rest.replace(/Floor\s*\d+\s*\+?/gi, '').trim();
        const pct =
          withoutFloor.match(/\((\d+(?:\.\d+)?)%\)/)?.[1] ||
          withoutFloor.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ||
          withoutFloor.match(/^(\d+(?:\.\d+)?)\b/)?.[1];
        tower.materialDrops.push({
          materialId: materialByShortLink.get(sl)?.id,
          materialName: target?.name || rest,
          dropRatePct: pct ? parseFloat(pct) : undefined,
          note: rest,
        });
      }
    }
    // Audit fix: add Core (Waves 75-150) which is documented on card #404
    const coreMat = materials.find((m) => m.name === 'Core');
    if (coreMat && !tower.materialDrops.some((d) => d.materialId === coreMat.id)) {
      tower.materialDrops.push({
        materialId: coreMat.id,
        materialName: coreMat.name,
        note: 'Wave Clear 75-150 (añadido desde ficha #404 Core)',
      });
      auditFixesApplied.push('Infinite Tower: añadido drop de Core (Waves 75-150 según #404).');
    }
  }

  const trophyCard = (board.cards || []).find((c) => !c.closed && c.name === 'Trophy Shop');
  if (trophyCard) {
    for (const line of (trophyCard.desc || '').split('\n')) {
      if (!/can be bought with/i.test(line)) continue;
      const sl = extractTrelloShortLinks(line)[0];
      const target = sl ? cardByShortLink.get(sl) : undefined;
      const costMatch = line.match(/can be bought with\s+([^(]+)/i);
      const stockMatch = line.match(/\(STOCK:\s*([^)]+)\)/i);
      tower.trophyShop.push({
        itemId: target?.id,
        itemName: target?.name || 'Item',
        cost: costMatch ? costMatch[1].trim() : '',
        stock: stockMatch ? stockMatch[1].trim() : undefined,
      });
    }
  }

  const guildCard = (board.cards || []).find((c) => !c.closed && c.name === 'Guild Shop');
  if (guildCard) {
    for (const line of (guildCard.desc || '').split('\n')) {
      if (!/Guild Coins/i.test(line)) continue;
      const sl = extractTrelloShortLinks(line)[0];
      if (!sl) continue;
      const target = cardByShortLink.get(sl);
      const costMatch = line.match(/(\d+\s*Guild Coins)/i);
      tower.guildShop.push({
        itemId: target?.id,
        itemName: target?.name || 'Item',
        cost: costMatch ? costMatch[1] : '',
      });
    }
  }

  const elemTowerCard = (board.cards || []).find((c) => !c.closed && c.name === 'Element Towers');
  if (elemTowerCard) {
    for (const line of (elemTowerCard.desc || '').split('\n')) {
      const m = line.match(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):\s*(.+)/i);
      if (m) {
        tower.elementSchedule.push({
          day: m[1],
          element: cleanMarkdown(m[2]),
        });
      }
    }
  }

  // 10. Parse Working Codes (+ historical codes from actions)
  const codes: CodeRecord[] = [];
  const seenCodes = new Set<string>();
  const codesCard = (board.cards || []).find((c) => !c.closed && c.name === 'Working Codes');
  if (codesCard) {
    for (const line of (codesCard.desc || '').split('\n')) {
      const cl = cleanMarkdown(line);
      const m = cl.match(/^([A-Za-z0-9_!]+)\s*[-–]\s*(.+)$/);
      if (m && !seenCodes.has(m[1].toLowerCase())) {
        seenCodes.add(m[1].toLowerCase());
        codes.push({
          code: m[1],
          reward: m[2].trim(),
          active: true,
          updateTag: 'UPD 15 (Activo)',
        });
      }
    }
  }
  // Extract previous update codes from board actions history
  for (const a of board.actions || []) {
    if (a.type === 'updateCard' && a.data?.card?.name === 'Working Codes' && a.data?.old?.desc) {
      const oldDesc = a.data.old.desc;
      const updHint = oldDesc.match(/upd(\d+)/i)?.[1];
      const tag = updHint ? `UPD ${updHint} (Histórico)` : 'Histórico';
      for (const line of oldDesc.split('\n')) {
        const cl = cleanMarkdown(line);
        const m = cl.match(/^([A-Za-z0-9_!]+)\s*[-–]\s*(.+)$/);
        if (m && !seenCodes.has(m[1].toLowerCase())) {
          seenCodes.add(m[1].toLowerCase());
          codes.push({
            code: m[1],
            reward: m[2].trim(),
            active: false,
            updateTag: tag,
          });
        }
      }
    }
  }

  const openCardCount = (board.cards || []).filter((c) => !c.closed).length;
  const archivedCardCount = (board.cards || []).filter((c) => c.closed).length;

  return {
    meta: {
      boardId: board.id,
      boardName: board.name,
      shortLink: board.shortLink,
      dateLastActivity: board.dateLastActivity || new Date().toISOString(),
      parsedAt: new Date().toISOString(),
      rawCardCount: (board.cards || []).length,
      openCardCount,
      archivedCardCount,
      listCount: (board.lists || []).length,
      sourceLabel,
      auditFixesApplied,
    },
    units,
    materials,
    accessories,
    zones,
    raids,
    synergies,
    weapons,
    gamepasses,
    codes,
    tower,
    limitBreakTiers: DEFAULT_LIMIT_BREAK_TIERS,
    schedules: {
      weathersMinutes: [0, 15, 30, 45],
      merchantMinutes: [0, 30],
      mutationHierarchyFromTrello: ['Genius', 'Honored', 'Angelic', 'Blossom', 'Diamond', 'Gold'],
    },
  };
}
