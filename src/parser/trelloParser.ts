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
    const displayName = parts[0];
    const alias = parts[1].replace(/^"+|"+$/g, '').trim();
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
  const t = rawTag.replace(/\*\*/g, '').trim();
  if (/^ball race$/i.test(t)) return 'Ball Race';
  if (/^egoist$/i.test(t)) return 'Egoist';
  if (/^super warrior$/i.test(t)) return 'Super Warrior';
  if (/^dungeon expert$/i.test(t)) return 'Leveling';
  if (/^hunter mark$/i.test(t)) return 'Slayer Mark';
  if (/^slayer\s+kamaboko$/i.test(t)) return 'Slayer / Kamaboko';
  return t;
}

function inferRoleTags(desc: string, dmg: number, spa: number): UnitRoleTag[] {
  const tags = new Set<UnitRoleTag>();
  const lower = desc.toLowerCase();
  if (/boss|fixate|execute|deteriorate|highest hp|most hp|titan killer|600% dmg|2000% dmg/.test(lower)) {
    tags.add('Boss Killer');
  }
  if (/full map|entire map|all enemies|every enemy|large aoe|big aoe|huge aoe|pierc|ricochet|splash|cone aoe|line aoe/.test(lower)) {
    tags.add('AoE / Wave Clear');
  }
  if (/burn|bleed|laceration|infinite spin|amaterasu|pyro|blaze|hemorrhage|cauteriz|dot dmg|spirit burn/.test(lower)) {
    tags.add('DoT (Burn/Bleed)');
  }
  if (/allies|your team|buff|splendor|vulnerable|exposed|broken|reverb|pass to|heal all/.test(lower)) {
    tags.add('Support / Buff');
  }
  if (/stun|freeze|slow|time stop|walk backward|walking backwards|suspend|silence|fear|confusion/.test(lower)) {
    tags.add('CC / Freeze / Stun');
  }
  if (/summon|clone|shadow soldier|nightveil|zodd|titan|big raga|death knight|doom lord|high orc/.test(lower)) {
    tags.add('Summoner');
  }
  if (/crit chance|crit dmg|critical strike|guaranteed crit|crit rate/.test(lower)) {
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
    auditWarnings.push('Alerta Trello: [PASSIVE 2] y [PASSIVE 3] tienen texto duplicado en el Trello original.');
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

  // Split transformation if a second DMG: block exists after an embedded image
  let mainText = desc;
  let transformation: UnitTransformation | undefined;
  const secondDmgIdx = desc.search(/!\[image\.webp\][^\n]+\n+\s*#*\s*\**\s*DMG:/i);
  if (secondDmgIdx !== -1) {
    mainText = desc.slice(0, secondDmgIdx);
    const transText = desc.slice(secondDmgIdx);
    const tStats = parseStatsBlock(transText);
    const tAbilityMatch = transText.match(/\[ABILITY[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
    const tPassives = [...transText.matchAll(/\[PASSIVE[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi)].map((m) =>
      cleanMarkdown(m[1]),
    );
    const tThreeStar = transText.match(/\[?3★\s*Stars?\s*Passive[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
    let transName = 'Transformed Form';
    const nameHint =
      mainText.match(/transform(?:s| temporarily)? into ([^.,\n(]+(?:\([^)]+\))?)/i) ||
      transText.match(/([A-Za-z0-9 ]+\((?:Marked|White|Capri|\?\?\?%)\))/i);
    if (nameHint) transName = nameHint[1].trim();
    transformation = {
      name: transName,
      dmg: tStats.dmg,
      spa: tStats.spa,
      ability: tAbilityMatch ? cleanMarkdown(tAbilityMatch[1]) : undefined,
      passives: tPassives,
      threeStarPassive: tThreeStar ? cleanMarkdown(tThreeStar[1]) : undefined,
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

  // Extract Ability, Passives, 3★ Passive, Bonds, Synergy
  const abilityMatch = mainText.match(/\[ABILITY[^\]]*\]\s*[-–:]?\s*([^\n]+)/i);
  const ability = abilityMatch ? cleanMarkdown(abilityMatch[1]) : undefined;

  const passives = [...mainText.matchAll(/\[PASSIVE[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi)].map((m) =>
    cleanMarkdown(m[1]),
  );

  const threeStarMatches = [
    ...mainText.matchAll(/\[?3★\s*Stars?\s*Passive[^\]]*\]\s*[-–:]?\s*([^\n]+)/gi),
  ].map((m) => cleanMarkdown(m[1]));
  const threeStarPassive = threeStarMatches.length ? threeStarMatches.join(' | ') : undefined;

  const bonds = [
    ...mainText.matchAll(/(?:\[BOND[^\]]*\]|Bond:)\s*[-–:]?\s*([^\n]+)/gi),
  ].map((m) => cleanMarkdown(m[1]));

  let synergyName: string | undefined;
  let synergyEffect: string | undefined;
  const synMatch = mainText.match(/S(?:y)?nergy(?:\s*\d)?\s*\|\s*([^\n*]+)\**\s*\n+([^\n]+)/i);
  if (synMatch) {
    synergyName = cleanMarkdown(synMatch[1]).replace(/:$/, '').trim();
    synergyEffect = cleanMarkdown(stripTrelloLinks(synMatch[2], cardByShortLink));
  }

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
        synergyGroupIds: [],
        evolvesIntoIds: [],
        evolutionMaterials: [],
        evolutionNote: parsed.evolutionNote,
        transformation: parsed.transformation,
        roleTags: inferRoleTags(c.desc || '', parsed.dmg, parsed.spa),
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
        if (/zone kills|drops from kills on/i.test(l)) {
          const target = links.map((sl) => cardByShortLink.get(sl)).find(Boolean);
          sources.push({
            type: 'Zone',
            name: target ? target.name : cleanMarkdown(stripTrelloLinks(l, cardByShortLink)),
            targetId: target?.id,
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
          const waveNote = l.match(/wave clear\s*\(([^)]+)\)/i)?.[1];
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
          const pct = l.match(/\((\d+(?:\.\d+)?)%\)/)?.[1];
          const diff = l.match(/\(([^)%]+)\)/)?.[1];
          sources.push({
            type: 'Raid',
            name: target ? target.name : cleanMarkdown(stripTrelloLinks(l, cardByShortLink)),
            targetId: target?.id,
            dropRatePct: pct ? parseFloat(pct) : undefined,
            note: diff && !pct ? diff : undefined,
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

      // Clean first descriptive sentence (keep before "Obtainable from" since sources are structured separately)
      const beforeObtainable = desc.split(/##?\s*Obtainable|##?\s*Can be dropped/i)[0] || desc;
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

  // Cross-link evolution materials to units (from both Craftable unit cards AND Material descriptions)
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
  // Also match material cards like "Bald (Serious)'s Evolution Material"
  for (const mat of materials) {
    const firstLine = mat.description.split('\n')[0] || '';
    for (const u of units) {
      if (
        (u.alias.length >= 4 && firstLine.toLowerCase().includes(u.alias.toLowerCase())) ||
        (u.displayName.length >= 4 && firstLine.toLowerCase().includes(u.displayName.toLowerCase()))
      ) {
        if (/evolution material|crusher/i.test(firstLine)) {
          if (!mat.usedForUnitIds.includes(u.id)) mat.usedForUnitIds.push(u.id);
          if (!u.evolutionMaterials.some((m) => m.materialId === mat.id)) {
            u.evolutionMaterials.push({ materialId: mat.id, name: mat.name });
          }
        }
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

      let exclusiveUnitId: string | undefined;
      let exclusiveUnitName: string | undefined;
      if (slot === 'Special') {
        const firstLine = desc.split('\n')[0] || '';
        const unitSl = extractTrelloShortLinks(firstLine).find((sl) => unitByShortLink.has(sl));
        if (unitSl) {
          const targetUnit = unitByShortLink.get(unitSl)!;
          exclusiveUnitId = targetUnit.id;
          exclusiveUnitName = targetUnit.displayName;
          targetUnit.exclusiveAccessoryId = c.id;
        }
      }

      const setMatch = desc.match(/Full Set \(([^)]+)\):\s*(?:Set\s+)?([^\n]+)/i);
      const specialSetMatch = desc.match(/Set\s*-\s*([^:]+):\s*\+(\d+)%\s*DMG/i);
      const setName = setMatch?.[1]?.trim() || specialSetMatch?.[1]?.trim();
      const setBonus = setMatch
        ? cleanMarkdown(setMatch[2])
        : specialSetMatch
          ? `+${specialSetMatch[2]}% DMG`
          : undefined;

      const specialDmgBonusPct = specialSetMatch ? parseInt(specialSetMatch[2], 10) : undefined;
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
          const costMatch = line.match(/can be bought with\s+([^(]+?)(?:\(|$)/i);
          const stockMatch = line.match(/\((?:STOCK:\s*)?([^)]+)\)/i);
          shopItems.push({
            itemId: target?.id,
            itemName: target?.name || cleanMarkdown(stripTrelloLinks(line, cardByShortLink)),
            cost: costMatch ? costMatch[1].trim() : '',
            stock: stockMatch ? stockMatch[1].trim() : undefined,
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
        const pct = rest.match(/(\d+(?:\.\d+)?)%?/)?.[1];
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
