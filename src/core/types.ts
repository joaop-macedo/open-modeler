export type Id = string;
export type Platform = 'sqlserver' | 'postgres' | 'mysql' | 'oracle' | 'snowflake' | 'bigquery' | 'redshift' | 'databricks' | 'synapse' | 'fabric' | 'teradata' | 'db2' | 'hana' | 'hive';
export type ModelKind = 'conceptual' | 'logical' | 'physical';
export const KIND_LABEL: Record<ModelKind, string> = { conceptual: 'Conceptual', logical: 'Logical', physical: 'Physical' };

/** Role of an entity in a dimensional or Data Vault design. Drives a diagram badge and validation rules. */
export type EntityRole = 'fact' | 'dimension' | 'bridge' | 'hub' | 'link' | 'satellite' | 'reference' | 'staging';
export const ENTITY_ROLES: { role: EntityRole; label: string; badge: string; group: string }[] = [
  { role: 'fact', label: 'Fact', badge: 'F', group: 'Dimensional' },
  { role: 'dimension', label: 'Dimension', badge: 'D', group: 'Dimensional' },
  { role: 'bridge', label: 'Bridge', badge: 'B', group: 'Dimensional' },
  { role: 'hub', label: 'Hub', badge: 'H', group: 'Data Vault' },
  { role: 'link', label: 'Link', badge: 'L', group: 'Data Vault' },
  { role: 'satellite', label: 'Satellite', badge: 'S', group: 'Data Vault' },
  { role: 'reference', label: 'Reference', badge: 'R', group: 'Other' },
  { role: 'staging', label: 'Staging', badge: 'T', group: 'Other' },
];
export type Notation = 'ie' | 'idef1x' | 'barker' | 'uml';
export const NOTATIONS: { id: Notation; label: string }[] = [
  { id: 'ie', label: "IE (crow's foot)" },
  { id: 'idef1x', label: 'IDEF1X' },
  { id: 'barker', label: 'Barker' },
  { id: 'uml', label: 'UML class style' },
];
export type RelType = 'identifying' | 'non-identifying' | 'many-to-many';
/** Cardinality on the child end of a relationship. */
export type Cardinality = 'zero-or-more' | 'one-or-more' | 'zero-or-one' | 'exactly-one';
export type RefAction = 'NO ACTION' | 'CASCADE' | 'SET NULL' | 'SET DEFAULT' | 'RESTRICT';

export const PLATFORMS: Platform[] = ['sqlserver', 'postgres', 'mysql', 'oracle', 'snowflake', 'bigquery', 'redshift', 'databricks', 'synapse', 'fabric', 'teradata', 'db2', 'hana', 'hive'];
export const PLATFORM_LABEL: Record<Platform, string> = {
  sqlserver: 'Microsoft SQL Server',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  oracle: 'Oracle',
  snowflake: 'Snowflake',
  bigquery: 'Google BigQuery',
  redshift: 'Amazon Redshift',
  databricks: 'Databricks (Delta Lake)',
  synapse: 'Azure Synapse (dedicated SQL pool)',
  fabric: 'Microsoft Fabric Warehouse',
  teradata: 'Teradata',
  db2: 'IBM Db2 (LUW)',
  hana: 'SAP HANA',
  hive: 'Apache Hive',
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
  /** Classification tag names (see ModelDocument.tags). */
  tags?: string[];
  /** Bound business glossary term. */
  termId?: Id;
  /** How the value is protected when shown or copied (hash, partial, redact, tokenise...). */
  masking?: string;
  /** User-defined properties. */
  props?: Record<string, string>;
}

/** Index access method or organisation, beyond the platform's default B-tree. */
export type IndexKind = 'clustered' | 'columnstore' | 'hash' | 'gin' | 'gist' | 'brin' | 'bitmap' | 'fulltext';
export const INDEX_KINDS: { id: IndexKind; label: string }[] = [
  { id: 'clustered', label: 'Clustered' },
  { id: 'columnstore', label: 'Columnstore' },
  { id: 'hash', label: 'Hash' },
  { id: 'gin', label: 'GIN' },
  { id: 'gist', label: 'GiST' },
  { id: 'brin', label: 'BRIN' },
  { id: 'bitmap', label: 'Bitmap' },
  { id: 'fulltext', label: 'Full text' },
];

export interface CheckConstraint {
  id: Id;
  name: string;
  /** Boolean SQL expression, without the surrounding CHECK ( ). */
  expression: string;
  /** Set when the check was generated from a domain (its value list or its rule) for one column. */
  generated?: { domainId: Id; attrId: Id; kind: 'values' | 'rule' };
}

export interface IndexDef {
  id: Id;
  name: string;
  unique: boolean;
  attributeIds: Id[];
  /** Undefined = the platform default (B-tree). */
  kind?: IndexKind;
  /** Filter predicate of a partial (filtered) index, without the WHERE keyword. */
  where?: string;
  /** Non-key columns stored in the index (INCLUDE). */
  includeIds?: Id[];
  /** Key columns sorted in descending order. */
  descIds?: Id[];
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
  role?: EntityRole;
  checks?: CheckConstraint[];
  tags?: string[];
  termId?: Id;
  /** Accountable business owner and day-to-day data steward. */
  owner?: string;
  steward?: string;
  /** Physical only: text placed after the column list (partitioning, clustering, tablespace...). */
  storage?: string;
  /** Slowly changing dimension type applied to this entity. */
  scd?: 1 | 2;
  /** Retention policy, free text ("7 years", "until account closure"). */
  retention?: string;
  /** User-defined properties. */
  props?: Record<string, string>;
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
  /** Set when this relationship is a supertype -> subtype link of a subtype cluster. */
  clusterId?: Id;
  /** Document stores: the child is stored inside the parent document (MongoDB containment). */
  embedded?: boolean;
}

/** Supertype/subtype (generalization) cluster. Its members are the relationships carrying its id. */
export interface SubtypeCluster {
  id: Id;
  supertypeId: Id;
  /** Complete: every supertype instance is one of the subtypes. */
  complete: boolean;
  /** Exclusive: an instance is at most one subtype. Inclusive otherwise. */
  exclusive: boolean;
  /** Supertype attribute that tells the subtypes apart. */
  discriminatorAttrId?: Id;
}

export type SchemaObjectKind = 'schema' | 'sequence' | 'materialized view' | 'function' | 'procedure' | 'trigger' | 'synonym' | 'grant' | 'other';
export const SCHEMA_OBJECT_KINDS: SchemaObjectKind[] = ['schema', 'sequence', 'materialized view', 'function', 'procedure', 'trigger', 'synonym', 'grant', 'other'];

/** A database object kept as its own SQL statement (sequence, trigger, procedure...). */
export interface SchemaObject {
  id: Id;
  kind: SchemaObjectKind;
  name: string;
  sql: string;
}

export interface Point {
  x: number;
  y: number;
}

/** Free text box on a diagram. */
export interface Annotation {
  id: Id;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
}

export interface Submodel {
  id: Id;
  name: string;
  /** The main submodel always shows every entity; entityIds is ignored for it. */
  isMain: boolean;
  entityIds: Id[];
  positions: Record<Id, Point>;
  notes?: Annotation[];
  /** Manual routing: relationship id -> offset of the middle segment of its line, in diagram units. */
  bends?: Record<Id, number>;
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
  /** SQL emitted verbatim before / after the generated DDL (deployment hooks). */
  preSql?: string;
  postSql?: string;
  /** Set on a baseline: the model it is a frozen snapshot of, and when it was taken. */
  baselineOf?: Id;
  baselineAt?: string;
  clusters?: SubtypeCluster[];
  objects?: SchemaObject[];
  /** Physical models: database roles and privileges, generated as CREATE ROLE and GRANT. */
  roles?: Role[];
  groups?: EntityGroup[];
}

/** Business glossary term. */
export interface Term {
  id: Id;
  name: string;
  definition?: string;
  /** Comma-separated synonyms and acronyms. */
  synonyms?: string;
  parentId?: Id;
  steward?: string;
}

/** Classification tag (PII, GDPR, retention tier...). */
export interface TagDef {
  name: string;
  color: string;
  description?: string;
}

/** Source-to-target mapping: one lineage edge at entity or attribute level. */
export interface Mapping {
  id: Id;
  sourceModelId: Id;
  sourceEntityId: Id;
  sourceAttrId?: Id;
  targetModelId: Id;
  targetEntityId: Id;
  targetAttrId?: Id;
  /** Transformation rule or SQL expression. */
  expression?: string;
  notes?: string;
  /** Entity-level detail: how the source is joined, which rows are taken, and what must hold afterwards. */
  join?: string;
  filter?: string;
  assertion?: string;
}

/** A business process and what it does to the data: the rows of a CRUD matrix. */
export interface BusinessProcess {
  id: Id;
  name: string;
  description?: string;
  /** ops is a subset of the letters C, R, U, D. */
  usage: { modelId: Id; entityId: Id; ops: string }[];
}

// --- BPMN process diagrams ---------------------------------------------------------------------

export type BpmnNodeKind =
  | 'startEvent' | 'intermediateEvent' | 'endEvent'
  | 'task' | 'userTask' | 'serviceTask' | 'scriptTask' | 'manualTask' | 'businessRuleTask' | 'sendTask' | 'receiveTask' | 'subProcess'
  | 'exclusiveGateway' | 'parallelGateway' | 'inclusiveGateway' | 'eventBasedGateway'
  | 'dataObject' | 'dataStore' | 'annotation';
export const BPMN_NODE_KINDS: BpmnNodeKind[] = [
  'startEvent', 'intermediateEvent', 'endEvent',
  'task', 'userTask', 'serviceTask', 'scriptTask', 'manualTask', 'businessRuleTask', 'sendTask', 'receiveTask', 'subProcess',
  'exclusiveGateway', 'parallelGateway', 'inclusiveGateway', 'eventBasedGateway',
  'dataObject', 'dataStore', 'annotation',
];
export type BpmnEventDef = 'message' | 'timer' | 'error' | 'signal' | 'escalation' | 'conditional' | 'terminate' | 'compensation';
export const BPMN_EVENT_DEFS: BpmnEventDef[] = ['message', 'timer', 'error', 'signal', 'escalation', 'conditional', 'terminate', 'compensation'];

export interface BpmnNode {
  id: Id;
  kind: BpmnNodeKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  eventDef?: BpmnEventDef;
  /** Intermediate events: throwing (true) or catching (absent). */
  throwing?: boolean;
  /** Activities: the business process (CRUD matrix row) this activity carries out. */
  processId?: Id;
  /** Data objects and data stores: the entities they hold. */
  entities?: { modelId: Id; entityId: Id }[];
  documentation?: string;
  /** Sub-processes: the process diagram holding the content (each diagram belongs to one sub-process at most). */
  childId?: Id;
}

export type BpmnFlowKind = 'sequence' | 'message' | 'association' | 'data';
export const BPMN_FLOW_KINDS: BpmnFlowKind[] = ['sequence', 'message', 'association', 'data'];
/** Size limits of process diagrams, shared by the editor, the BPMN import and the file loader. */
export const BPMN_LIMITS = { diagrams: 200, pools: 100, lanes: 50, nodes: 5000, flows: 10000, depth: 20 } as const;

export interface BpmnFlow {
  id: Id;
  kind: BpmnFlowKind;
  /** Node ids; message flows may also start or end at a pool. */
  sourceId: Id;
  targetId: Id;
  name?: string;
  /** Sequence flows: condition expression (shown as the label when there is no name). */
  condition?: string;
  /** Sequence flows: the default path out of an exclusive or inclusive gateway or an activity. */
  isDefault?: boolean;
  /** Data associations: what the activity does to the data, letters C, R, U, D. */
  crud?: string;
}

export interface BpmnLane {
  id: Id;
  name: string;
  /** Lanes stack from the top of their pool; the heights add up to the pool height. */
  h: number;
}

export interface BpmnPool {
  id: Id;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lanes: BpmnLane[];
}

export interface ProcessDiagram {
  id: Id;
  name: string;
  documentation?: string;
  pools: BpmnPool[];
  nodes: BpmnNode[];
  flows: BpmnFlow[];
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
  /** Reference values: the only values allowed. Becomes a CHECK ... IN (...) on physical columns. */
  values?: string[];
  /** Validation rule as a boolean SQL expression on the word VALUE, e.g. "VALUE > 0". */
  rule?: string;
  /** Declare the domain as a database type where the platform has one (PostgreSQL domain, SQL Server alias type). */
  dbType?: boolean;
}

export type PropertyType = 'text' | 'number' | 'date' | 'boolean' | 'list';
export const PROPERTY_TYPES: PropertyType[] = ['text', 'number', 'date', 'boolean', 'list'];

/** Definition of a user-defined property: its type, where it applies, and whether it is required. */
export interface PropertyDef {
  id: Id;
  name: string;
  type: PropertyType;
  /** Allowed values of a list property. */
  options?: string[];
  appliesTo: 'entity' | 'attribute' | 'both';
  required?: boolean;
  description?: string;
}

/** Database role and its object privileges (S = select, I = insert, U = update, D = delete). */
export interface Role {
  id: Id;
  name: string;
  description?: string;
  privileges: { entityId: Id; ops: string }[];
}

/** Business data object: a named group of entities drawn as a container on the diagram. */
export interface EntityGroup {
  id: Id;
  name: string;
  entityIds: Id[];
  color?: string;
  description?: string;
}

export interface NamingStandards {
  case: 'upper' | 'lower' | 'preserve';
  separator: string;
  /** 0 = unlimited. */
  maxLength: number;
  abbreviations: { word: string; abbr: string }[];
  /** Added in front of every generated table name. */
  tablePrefix?: string;
  /** Constraint name templates; placeholders {table}, {child}, {parent}, {columns}. */
  pkTemplate?: string;
  fkTemplate?: string;
  ixTemplate?: string;
  /** Class words: when set, every logical attribute name must end with one of them. */
  classWords?: string[];
}

export interface ModelDocument {
  format: 'modeler-dm';
  version: 1;
  name: string;
  models: DataModel[];
  domains: Domain[];
  naming: NamingStandards;
  glossary: Term[];
  tags: TagDef[];
  mappings: Mapping[];
  /** Validation rule overrides: rule id -> severity, or 'off'. */
  rules?: Record<string, 'error' | 'warning' | 'info' | 'off'>;
  processes?: BusinessProcess[];
  propertyDefs?: PropertyDef[];
  /** BPMN 2.0 process diagrams. */
  processDiagrams?: ProcessDiagram[];
}
