export type Language = 'es' | 'en';

export type ElementType = 'Fire' | 'Ice' | 'Wind' | 'Earth' | 'Light' | 'Dark' | 'Unknown';

export type UnitSpecialRuleKind =
  | 'crit_cap'
  | 'no_crit'
  | 'no_attack'
  | 'buff_immune'
  | 'cdr_ignore'
  | 'stack_cap'
  | 'self_debuff'
  | 'locked_gear';

export interface UnitSpecialRule {
  kind: UnitSpecialRuleKind;
  es: string;
  en: string;
}

export type DamageCategory = 'PHYSICAL' | 'MAGICAL' | 'UNKNOWN';

export type UnitRarity =
  | 'Cosmic'
  | 'Divine'
  | 'Secret'
  | 'Mythic'
  | 'Legendary'
  | 'Epic'
  | 'Rare'
  | 'Uncommon'
  | 'Common'
  | 'Exclusive'
  | 'Event'
  | 'Raid'
  | 'Tower'
  | 'Champion'
  | 'Admin';

export type UnitRoleTag =
  | 'Boss Killer'
  | 'AoE / Wave Clear'
  | 'DoT (Burn/Bleed)'
  | 'Support / Buff'
  | 'CC / Freeze / Stun'
  | 'Summoner'
  | 'Crit Scaler';

export interface UnitTransformation {
  name: string;
  dmg: number;
  spa: number;
  dmgBonusPct?: number; // e.g. 0.20 from Slayer Mark (+20% DMG)
  critChanceBonus?: number; // e.g. 0.20 from Slayer Mark (+20% Crit Chance)
  critDmgBonus?: number; // e.g. 0.20 from Slayer Mark (+20% Crit DMG)
  bossDmgBonus?: number; // e.g. 0.30 from Dominator (White) (+30% Boss DMG)
  ability?: string;
  passives: string[];
  threeStarPassive?: string;
  synergyEffect?: string;
}

export interface UnitSynergyEntry {
  name: string;
  effect: string;
}

export interface UnitRecord {
  id: string;
  shortLink: string;
  idShort: number;
  name: string;
  displayName: string;
  alias: string;
  listName: string;
  section: string;
  rarity: UnitRarity;
  element: ElementType;
  damageType: DamageCategory;
  factions: string[];
  obtainable: boolean;
  obtainMethods: string[];
  labels: string[];
  dmg: number;
  spa: number;
  critChance: number; // e.g. 0.10
  critDmg: number; // e.g. 0.25 (bonus crit damage)
  baseDps: number;
  effectiveCritDps: number;
  ability?: string;
  abilityDetails: string[];
  passives: string[];
  threeStarPassive?: string;
  bonds: string[];
  synergyName?: string;
  synergyEffect?: string;
  synergies?: UnitSynergyEntry[];
  synergyGroupIds: string[];
  evolvesFromId?: string;
  evolvesIntoIds: string[];
  evolutionMaterials: { materialId?: string; name: string }[];
  evolutionNote?: string;
  exclusiveAccessoryId?: string;
  transformation?: UnitTransformation;
  roleTags: UnitRoleTag[];
  specialRules?: UnitSpecialRule[];
  imageUrl?: string;
  archived: boolean;
  auditWarnings: string[];
  rawDesc: string;
}

export interface MaterialSource {
  type:
    | 'Zone'
    | 'Raid'
    | 'Raid Shop'
    | 'Infinite Tower'
    | 'Challenges'
    | 'Merchant'
    | 'Guild Shop'
    | 'Trophy Shop'
    | 'Event'
    | 'Special';
  name: string;
  targetId?: string;
  dropRatePct?: number;
  note?: string;
}

export interface MaterialRecord {
  id: string;
  shortLink: string;
  name: string;
  category: 'Crafting Items' | 'Essences' | 'Miscellaneous Items' | 'Potions' | 'Currencies';
  description: string;
  merchantPrice?: string;
  merchantPriceNum?: number;
  sources: MaterialSource[];
  usedForUnitIds: string[];
  usedForAccessoryIds: string[];
  imageUrl?: string;
}

export interface AccessoryRecord {
  id: string;
  shortLink: string;
  name: string;
  slot: 'Special' | 'Top' | 'Bottom';
  setName?: string;
  setBonus?: string;
  exclusiveUnitId?: string;
  exclusiveUnitName?: string;
  specialDmgBonusPct?: number;
  specialEffects: string[];
  mainStatOptions: string[];
  subStatOptions: string[];
  obtainNote: string;
  craftingMaterialIds: string[];
  sourceRefs: { name: string; targetId?: string }[];
  imageUrl?: string;
}

export interface ZoneDrop {
  itemId?: string;
  itemName: string;
  dropRatePct: number;
}

export interface ZoneRecord {
  id: string;
  shortLink: string;
  name: string;
  zoneNumber: number;
  world: 1 | 2;
  unlockRequirement: string;
  drops: ZoneDrop[];
  imageUrl?: string;
  auditWarnings: string[];
}

export interface ShopEntry {
  itemId?: string;
  itemName: string;
  cost: string;
  stock?: string;
}

export interface RaidRecord {
  id: string;
  shortLink: string;
  name: string;
  group: string;
  kind: 'Raid' | 'Shop' | 'Event Raid' | 'World Raid' | 'Guild Raid';
  description: string;
  shopItems: ShopEntry[];
  imageUrl?: string;
  archived: boolean;
}

export interface SynergyGroupRecord {
  id: string;
  shortLink: string;
  name: string;
  unitIds: string[];
  imageUrl?: string;
}

export interface WeaponRecord {
  id: string;
  shortLink: string;
  name: string;
  tier: string;
  damage: number;
  damageLabel: string;
  speed: number;
  cost?: string;
  obtainable: boolean;
  note?: string;
  imageUrl?: string;
}

export interface GamepassRecord {
  id: string;
  shortLink: string;
  name: string;
  kind: 'Crate' | 'Gamepass';
  description: string;
  obtainable: boolean;
  unitIds: string[];
  imageUrl?: string;
}

export interface CodeRecord {
  code: string;
  reward: string;
  active: boolean;
  updateTag: string;
}

export interface TowerData {
  unitDrops: { unitId?: string; unitName: string; floors: string }[];
  materialDrops: { materialId?: string; materialName: string; dropRatePct?: number; note: string }[];
  trophyShop: ShopEntry[];
  guildShop: ShopEntry[];
  elementSchedule: { day: string; element: string }[];
}

export interface LimitBreakTier {
  stars: number;
  label: string;
  kind: 'gold' | 'rainbow';
  stepMultiplier: number;
  totalMultiplier: number;
  note: string;
}

export interface BoardMeta {
  boardId: string;
  boardName: string;
  shortLink: string;
  dateLastActivity: string;
  parsedAt: string;
  rawCardCount: number;
  openCardCount: number;
  archivedCardCount: number;
  listCount: number;
  sourceLabel: string;
  auditFixesApplied: string[];
}

export interface NormalizedDatabase {
  meta: BoardMeta;
  units: UnitRecord[];
  materials: MaterialRecord[];
  accessories: AccessoryRecord[];
  zones: ZoneRecord[];
  raids: RaidRecord[];
  synergies: SynergyGroupRecord[];
  weapons: WeaponRecord[];
  gamepasses: GamepassRecord[];
  codes: CodeRecord[];
  tower: TowerData;
  limitBreakTiers: LimitBreakTier[];
  schedules: {
    weathersMinutes: number[];
    merchantMinutes: number[];
    mutationHierarchyFromTrello: string[];
  };
}

export interface MutationDefinition {
  id: string;
  name: string;
  englishName?: string;
  sourceGroup: 'Base' | 'Weather' | 'From Rolling';
  rank: number;
  dmgMult: number; // e.g. 3.0 (+200% DMG), 2.5 (+150%), 2.0 (+100%), 1.5 (+50%)
  attackSpeedMult: number; // e.g. 1.15 (Serafín), 1.10 (Angélico) -> SPA divides by this
  critChanceBonus: number; // additive: 0.15 (Genio), 0.10 (Flor)
  critDmgMult: number; // final multiplier on crit multiplier: 1.25 (Genio), 1.15 (Flor)
  abilityCdBonus: number; // ignores 50% cap: 0.15 (Reconocido), 0.10 (Astral)
  sellValueMult: number; // 2.0 (Diamante), 1.5 (Oro)
  valueMult: number; // trade value multiplier
  color: string;
  description: string;
  sourceNote: string;
}

export interface TraitDefinition {
  id: string;
  name: string;
  rarity: 'Mythical' | 'Divine' | 'Secret' | 'Legendary' | 'Epic' | 'Rare';
  dmgMult: number; // 1.0 unless custom calibrated
  spaReduction: number; // e.g. 0.35 (-35% SPA)
  critChanceBonus: number; // e.g. 0.25 (+25% Crit Chance)
  critDmgBonus: number; // e.g. 0.50 (+50% Crit Damage)
  abilityCdReduction: number; // e.g. 0.30 (-30% Ability CD, capped at 50% with accessories)
  bossDmgBonus: number; // e.g. 0.35 (+35% Boss DMG, applied after crits)
  bossTier: 'S+' | 'S' | 'A' | 'B' | 'C';
  aoeTier: 'S+' | 'S' | 'A' | 'B' | 'C';
  doubleTraitEligible: boolean;
  summary: string;
  bestFor: string;
}

export interface DoubleTraitCombo {
  id: string;
  name: string;
  traitAId: string;
  traitBId: string;
  role: 'Single-Target Boss' | 'AoE / Infinite' | 'Ability / Cooldown' | 'No-Crit / Especial';
  synergySummary: string;
  recommendedArchetypes: string[];
}

export interface CalibrationConfig {
  mutations: MutationDefinition[];
  traits: TraitDefinition[];
  starMultipliers: number[]; // indices 0..10: 0★-5★ Gold + 1★-5★ Rainbow
  doubleTraitSecondaryEfficiency: number; // default 1.0
}

export type AccessoryMainStat = 'dmg' | 'critDmg' | 'cdr';
export type AccessorySubStat = 'critChance' | 'abilityCd' | 'dotDmg';

export type BattleScenarioId =
  | 'neutral'
  | 'zone13_dungeon'
  | 'zone18_invisible_empire'
  | 'zone21_paradise'
  | 'world_raid_crusher';

export interface BattleScenarioConfig {
  scenarioId: BattleScenarioId;
  enemyElement: ElementType | 'Neutral';
}

export interface TeamSlotConfig {
  id: string;
  unitId: string;
  starLevel: number; // 0-5 = Gold Stars, 6-10 = 1★-5★ Rainbow
  mutationId: string;
  trait1Id: string;
  trait2Id: string; // 'none' or second trait
  unitUpgradeDmgPct: number; // 0 to 0.05 (Mejora_Unidad hasta +5%)
  unitUpgradeCritPct: number; // 0 to 0.15 (Mejora_Crit hasta +15%)
  accessoryTopId: string;
  accessoryBottomId: string;
  accessoryStars: 1 | 2 | 3;
  topMainStat: AccessoryMainStat;
  bottomMainStat: AccessoryMainStat;
  topSubStat: AccessorySubStat;
  bottomSubStat: AccessorySubStat;
  useExclusiveAccessory: boolean;
  useTransformation: boolean;
}

export type CrusherKillSpeedBonus = 0 | 5 | 10 | 25;

export interface RngTrackerItem {
  id: string;
  label: string;
  sourceName: string;
  dropRatePct: number;
  runs: number;
  x2DropsActive: boolean;
  crusherSpeedBonusPct?: CrusherKillSpeedBonus; // +25% <3m, +10% <6m, +5% <9m
  targetQuantity: number;
  obtainedCount: number;
  createdAt: string;
}

export interface EvolutionChecklistEntry {
  id: string;
  targetUnitId: string;
  targetUnitName: string;
  materials: {
    name: string;
    materialId?: string;
    needed: number;
    owned: number;
  }[];
  createdAt: string;
}

export interface InventoryUnitEntry extends TeamSlotConfig {
  nickname?: string;
  createdAt: string;
  updatedAt: string;
}

export type AutoTeamGoal = 'tower' | 'crusher' | 'boss' | 'elemental_zone';

export interface AppVersionManifest {
  version: string;
  builtAt: string;
  highlightsEs: string[];
  highlightsEn: string[];
}
