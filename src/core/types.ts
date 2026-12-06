export type Id = string;
export type Platform = 'sqlserver' | 'postgres' | 'mysql' | 'oracle' | 'snowflake';
export type ModelKind = 'logical' | 'physical';
export type Notation = 'ie' | 'idef1x';
export type RelType = 'identifying' | 'non-identifying' | 'many-to-many';
/** Cardinality on the child end of a relationship. */
export type Cardinality = 'zero-or-more' | 'one-or-more' | 'zero-or-one' | 'exactly-one';
export type RefAction = 'NO ACTION' | 'CASCADE' | 'SET NULL' | 'SET DEFAULT' | 'RESTRICT';

export const PLATFORMS: Platform[] = ['sqlserver', 'postgres', 'mysql', 'oracle', 'snowflake'];
export const PLATFORM_LABEL: Record<Platform, string> = {
  sqlserver: 'Microsoft SQL Server',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  oracle: 'Oracle',
  snowflake: 'Snowflake',
};
export const REF_ACTIONS: RefAction[] = ['NO ACTION', 'CASCADE', 'SET NULL', 'SET DEFAULT', 'RESTRICT'];
export const CARDINALITIES: Cardinality[] = ['zero-or-more', 'one-or-more', 'zero-or-one', 'exactly-one'];

export interface Attribute {
  id: Id;
  name: string;
  /** Logical type name in logical models, platform type name in physical models. */
  dataType: string;
  /** Length or precision. -1 means MAX. */
  length?: number;
  scale?: number;
  nullable: boolean;
  isPK: boolean;
  identity?: boolean;
  defaultValue?: string;
  domainId?: Id;
  definition?: string;
  /** Id of the object this one was generated from (logical <-> physical link). */
  sourceId?: Id;
}

export interface IndexDef {
  id: Id;
  name: string;
  unique: boolean;
  attributeIds: Id[];
}

export interface Entity {
  id: Id;
  kind: 'table' | 'view';
  name: string;
  schema?: string;
  attributes: Attribute[];
  indexes: IndexDef[];
  pkName?: string;
  definition?: string;
  note?: string;
  viewSql?: string;
  color?: string;
  sourceId?: Id;
}

export interface FkPair {
  parentAttrId: Id;
  childAttrId: Id;
  /** True when the child attribute exists only because of this relationship. */
  migrated: boolean;
  /** True when the child attribute name is intentionally different from the parent name. */
  roleNamed?: boolean;
}

export interface Relationship {
  id: Id;
  name: string;
  parentId: Id;
  childId: Id;
  type: RelType;
  /** Non-identifying only: parent is optional, so foreign key columns are nullable. */
  optional: boolean;
  cardinality: Cardinality;
  verbPhrase?: string;
  inversePhrase?: string;
  onDelete: RefAction;
  onUpdate: RefAction;
  pairs: FkPair[];
  definition?: string;
  sourceId?: Id;
}

export interface Point {
  x: number;
  y: number;
}

export interface Submodel {
  id: Id;
  name: string;
  /** The main submodel always shows every entity; entityIds is ignored for it. */
  isMain: boolean;
  entityIds: Id[];
  positions: Record<Id, Point>;
}

export interface DataModel {
  id: Id;
  name: string;
  kind: ModelKind;
  platform?: Platform;
  notation: Notation;
  entities: Entity[];
  relationships: Relationship[];
  submodels: Submodel[];
  sourceModelId?: Id;
}

export interface Domain {
  id: Id;
  name: string;
  /** Always a logical type. */
  dataType: string;
  length?: number;
  scale?: number;
  nullable: boolean;
  defaultValue?: string;
  definition?: string;
}

export interface NamingStandards {
  case: 'upper' | 'lower' | 'preserve';
  separator: string;
  /** 0 = unlimited. */
  maxLength: number;
  abbreviations: { word: string; abbr: string }[];
}

export interface ModelDocument {
  format: 'modeler-dm';
  version: 1;
  name: string;
  models: DataModel[];
  domains: Domain[];
  naming: NamingStandards;
}
