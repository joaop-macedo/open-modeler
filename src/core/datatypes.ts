import type { Platform } from './types';

export interface TypeRef {
  dataType: string;
  length?: number;
  scale?: number;
}

/** Length value that stands for MAX (SQL Server VARCHAR(MAX) etc.). */
export const MAX = -1;

/** Logical types and how many parameters they take (0 none, 1 length, 2 precision+scale). */
export const LOGICAL_TYPES: Record<string, 0 | 1 | 2> = {
  CHAR: 1, VARCHAR: 1, NCHAR: 1, NVARCHAR: 1, TEXT: 0, NTEXT: 0,
  INTEGER: 0, SMALLINT: 0, BIGINT: 0, TINYINT: 0,
  DECIMAL: 2, NUMERIC: 2, FLOAT: 0, REAL: 0, DOUBLE: 0, MONEY: 0,
  BOOLEAN: 0, DATE: 0, TIME: 0, DATETIME: 0, TIMESTAMP: 0, TIMESTAMPTZ: 0,
  BINARY: 1, VARBINARY: 1, BLOB: 0, UNIQUEID: 0, XML: 0, JSON: 0,
};

/**
 * Logical type -> platform type spec.
 * (L) required length, (L?) optional length, (P,S) precision/scale, (MAX), or fixed numbers.
 */
const FROM_LOGICAL: Record<string, Record<string, string>> = {
  sqlserver: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'NCHAR(L)', NVARCHAR: 'NVARCHAR(L)',
    TEXT: 'VARCHAR(MAX)', NTEXT: 'NVARCHAR(MAX)', INTEGER: 'INT', SMALLINT: 'SMALLINT',
    BIGINT: 'BIGINT', TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'NUMERIC(P,S)',
    FLOAT: 'FLOAT', REAL: 'REAL', DOUBLE: 'FLOAT', MONEY: 'MONEY', BOOLEAN: 'BIT', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'DATETIME2', TIMESTAMP: 'DATETIME2', TIMESTAMPTZ: 'DATETIMEOFFSET',
    BINARY: 'BINARY(L)', VARBINARY: 'VARBINARY(L)', BLOB: 'VARBINARY(MAX)',
    UNIQUEID: 'UNIQUEIDENTIFIER', XML: 'XML', JSON: 'NVARCHAR(MAX)',
  },
  postgres: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L?)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L?)',
    TEXT: 'TEXT', NTEXT: 'TEXT', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'SMALLINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'NUMERIC(P,S)',
    FLOAT: 'DOUBLE PRECISION', REAL: 'REAL', DOUBLE: 'DOUBLE PRECISION', MONEY: 'NUMERIC(19,4)',
    BOOLEAN: 'BOOLEAN', DATE: 'DATE', TIME: 'TIME', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP',
    TIMESTAMPTZ: 'TIMESTAMPTZ', BINARY: 'BYTEA', VARBINARY: 'BYTEA', BLOB: 'BYTEA',
    UNIQUEID: 'UUID', XML: 'XML', JSON: 'JSONB',
  },
  mysql: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'LONGTEXT', NTEXT: 'LONGTEXT', INTEGER: 'INT', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'DOUBLE',
    REAL: 'FLOAT', DOUBLE: 'DOUBLE', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'TINYINT(1)', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'DATETIME', TIMESTAMP: 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMP',
    BINARY: 'BINARY(L)', VARBINARY: 'VARBINARY(L)', BLOB: 'LONGBLOB', UNIQUEID: 'CHAR(36)',
    XML: 'LONGTEXT', JSON: 'JSON',
  },
  oracle: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR2(L)', NCHAR: 'NCHAR(L)', NVARCHAR: 'NVARCHAR2(L)',
    TEXT: 'CLOB', NTEXT: 'NCLOB', INTEGER: 'NUMBER(10)', SMALLINT: 'NUMBER(5)',
    BIGINT: 'NUMBER(19)', TINYINT: 'NUMBER(3)', DECIMAL: 'NUMBER(P,S)', NUMERIC: 'NUMBER(P,S)',
    FLOAT: 'BINARY_DOUBLE', REAL: 'BINARY_FLOAT', DOUBLE: 'BINARY_DOUBLE', MONEY: 'NUMBER(19,4)',
    BOOLEAN: 'NUMBER(1)', DATE: 'DATE', TIME: 'TIMESTAMP', DATETIME: 'TIMESTAMP',
    TIMESTAMP: 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMP WITH TIME ZONE', BINARY: 'RAW(L)',
    VARBINARY: 'RAW(L)', BLOB: 'BLOB', UNIQUEID: 'RAW(16)', XML: 'XMLTYPE', JSON: 'CLOB',
  },
  snowflake: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L?)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L?)',
    TEXT: 'VARCHAR', NTEXT: 'VARCHAR', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'TINYINT', DECIMAL: 'NUMBER(P,S)', NUMERIC: 'NUMBER(P,S)', FLOAT: 'FLOAT',
    REAL: 'FLOAT', DOUBLE: 'FLOAT', MONEY: 'NUMBER(19,4)', BOOLEAN: 'BOOLEAN', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'TIMESTAMP_NTZ', TIMESTAMP: 'TIMESTAMP_NTZ',
    TIMESTAMPTZ: 'TIMESTAMP_TZ', BINARY: 'BINARY(L?)', VARBINARY: 'VARBINARY(L?)',
    BLOB: 'BINARY', UNIQUEID: 'VARCHAR(36)', XML: 'VARIANT', JSON: 'VARIANT',
  },
  bigquery: {
    CHAR: 'STRING(L)', VARCHAR: 'STRING(L?)', NCHAR: 'STRING(L)', NVARCHAR: 'STRING(L?)',
    TEXT: 'STRING', NTEXT: 'STRING', INTEGER: 'INT64', SMALLINT: 'INT64', BIGINT: 'INT64',
    TINYINT: 'INT64', DECIMAL: 'NUMERIC(P,S)', NUMERIC: 'NUMERIC(P,S)', FLOAT: 'FLOAT64',
    REAL: 'FLOAT64', DOUBLE: 'FLOAT64', MONEY: 'NUMERIC(19,4)', BOOLEAN: 'BOOL', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'DATETIME', TIMESTAMP: 'DATETIME', TIMESTAMPTZ: 'TIMESTAMP',
    BINARY: 'BYTES(L?)', VARBINARY: 'BYTES(L?)', BLOB: 'BYTES', UNIQUEID: 'STRING(36)',
    XML: 'STRING', JSON: 'JSON',
  },
  redshift: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'VARCHAR(65535)', NTEXT: 'VARCHAR(65535)', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT',
    BIGINT: 'BIGINT', TINYINT: 'SMALLINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)',
    FLOAT: 'DOUBLE PRECISION', REAL: 'REAL', DOUBLE: 'DOUBLE PRECISION', MONEY: 'DECIMAL(19,4)',
    BOOLEAN: 'BOOLEAN', DATE: 'DATE', TIME: 'TIME', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP',
    TIMESTAMPTZ: 'TIMESTAMPTZ', BINARY: 'VARBYTE(L)', VARBINARY: 'VARBYTE(L)',
    BLOB: 'VARBYTE(1024000)', UNIQUEID: 'CHAR(36)', XML: 'VARCHAR(65535)', JSON: 'SUPER',
  },
  databricks: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'STRING', NTEXT: 'STRING', INTEGER: 'INT', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'DOUBLE',
    REAL: 'FLOAT', DOUBLE: 'DOUBLE', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BOOLEAN', DATE: 'DATE',
    TIME: 'STRING', DATETIME: 'TIMESTAMP_NTZ', TIMESTAMP: 'TIMESTAMP_NTZ',
    TIMESTAMPTZ: 'TIMESTAMP', BINARY: 'BINARY', VARBINARY: 'BINARY', BLOB: 'BINARY',
    UNIQUEID: 'STRING', XML: 'STRING', JSON: 'VARIANT',
  },
  synapse: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'NCHAR(L)', NVARCHAR: 'NVARCHAR(L)',
    TEXT: 'VARCHAR(8000)', NTEXT: 'NVARCHAR(4000)', INTEGER: 'INT', SMALLINT: 'SMALLINT',
    BIGINT: 'BIGINT', TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'NUMERIC(P,S)',
    FLOAT: 'FLOAT', REAL: 'REAL', DOUBLE: 'FLOAT', MONEY: 'MONEY', BOOLEAN: 'BIT', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'DATETIME2', TIMESTAMP: 'DATETIME2', TIMESTAMPTZ: 'DATETIMEOFFSET',
    BINARY: 'BINARY(L)', VARBINARY: 'VARBINARY(L)', BLOB: 'VARBINARY(8000)',
    UNIQUEID: 'UNIQUEIDENTIFIER', XML: 'NVARCHAR(4000)', JSON: 'NVARCHAR(4000)',
  },
};

Object.assign(FROM_LOGICAL, {
  fabric: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'VARCHAR(8000)', NTEXT: 'VARCHAR(8000)', INTEGER: 'INT', SMALLINT: 'SMALLINT',
    BIGINT: 'BIGINT', TINYINT: 'SMALLINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'NUMERIC(P,S)',
    FLOAT: 'FLOAT', REAL: 'REAL', DOUBLE: 'FLOAT', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BIT',
    DATE: 'DATE', TIME: 'TIME', DATETIME: 'DATETIME2(6)', TIMESTAMP: 'DATETIME2(6)',
    TIMESTAMPTZ: 'DATETIME2(6)', BINARY: 'VARBINARY(L)', VARBINARY: 'VARBINARY(L)',
    BLOB: 'VARBINARY(8000)', UNIQUEID: 'UNIQUEIDENTIFIER', XML: 'VARCHAR(8000)', JSON: 'VARCHAR(8000)',
  },
  teradata: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'CLOB', NTEXT: 'CLOB', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'BYTEINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'FLOAT',
    REAL: 'FLOAT', DOUBLE: 'FLOAT', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BYTEINT', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP',
    TIMESTAMPTZ: 'TIMESTAMP WITH TIME ZONE', BINARY: 'BYTE(L)', VARBINARY: 'VARBYTE(L)',
    BLOB: 'BLOB', UNIQUEID: 'CHAR(36)', XML: 'XML', JSON: 'JSON',
  },
  db2: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'CLOB', NTEXT: 'CLOB', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'SMALLINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'DOUBLE',
    REAL: 'REAL', DOUBLE: 'DOUBLE', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BOOLEAN', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMP',
    BINARY: 'BINARY(L)', VARBINARY: 'VARBINARY(L)', BLOB: 'BLOB', UNIQUEID: 'CHAR(36)',
    XML: 'XML', JSON: 'CLOB',
  },
  hana: {
    CHAR: 'NCHAR(L)', VARCHAR: 'NVARCHAR(L)', NCHAR: 'NCHAR(L)', NVARCHAR: 'NVARCHAR(L)',
    TEXT: 'NCLOB', NTEXT: 'NCLOB', INTEGER: 'INTEGER', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'DOUBLE',
    REAL: 'REAL', DOUBLE: 'DOUBLE', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BOOLEAN', DATE: 'DATE',
    TIME: 'TIME', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMP',
    BINARY: 'VARBINARY(L)', VARBINARY: 'VARBINARY(L)', BLOB: 'BLOB', UNIQUEID: 'NVARCHAR(36)',
    XML: 'NCLOB', JSON: 'NCLOB',
  },
  hive: {
    CHAR: 'CHAR(L)', VARCHAR: 'VARCHAR(L)', NCHAR: 'CHAR(L)', NVARCHAR: 'VARCHAR(L)',
    TEXT: 'STRING', NTEXT: 'STRING', INTEGER: 'INT', SMALLINT: 'SMALLINT', BIGINT: 'BIGINT',
    TINYINT: 'TINYINT', DECIMAL: 'DECIMAL(P,S)', NUMERIC: 'DECIMAL(P,S)', FLOAT: 'DOUBLE',
    REAL: 'FLOAT', DOUBLE: 'DOUBLE', MONEY: 'DECIMAL(19,4)', BOOLEAN: 'BOOLEAN', DATE: 'DATE',
    TIME: 'STRING', DATETIME: 'TIMESTAMP', TIMESTAMP: 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMP',
    BINARY: 'BINARY', VARBINARY: 'BINARY', BLOB: 'BINARY', UNIQUEID: 'STRING', XML: 'STRING', JSON: 'STRING',
  },
});

/** Type names that mean something different on one platform than in the shared table below. */
const TO_LOGICAL_OVERRIDE: Partial<Record<Platform, Record<string, string>>> = {
  bigquery: { TIMESTAMP: 'TIMESTAMPTZ', BYTES: 'VARBINARY', BIGNUMERIC: 'DECIMAL' },
  databricks: { TIMESTAMP: 'TIMESTAMPTZ', FLOAT: 'REAL' },
  hive: { FLOAT: 'REAL', BINARY: 'BLOB' },
  teradata: { BYTE: 'BINARY' },
};

/** Platform (or alias) type name -> logical type. Shared across platforms. */
const TO_LOGICAL: Record<string, string> = {
  CHAR: 'CHAR', CHARACTER: 'CHAR', BPCHAR: 'CHAR', VARCHAR: 'VARCHAR', VARCHAR2: 'VARCHAR',
  'CHARACTER VARYING': 'VARCHAR', 'CHAR VARYING': 'VARCHAR', NCHAR: 'NCHAR',
  'NATIONAL CHARACTER': 'NCHAR', 'NATIONAL CHAR': 'NCHAR', NVARCHAR: 'NVARCHAR',
  NVARCHAR2: 'NVARCHAR', 'NATIONAL CHARACTER VARYING': 'NVARCHAR', 'NCHAR VARYING': 'NVARCHAR',
  TEXT: 'TEXT', TINYTEXT: 'TEXT', MEDIUMTEXT: 'TEXT', LONGTEXT: 'TEXT', CLOB: 'TEXT',
  STRING: 'TEXT', LONG: 'TEXT', NTEXT: 'NTEXT', NCLOB: 'NTEXT',
  INT: 'INTEGER', INTEGER: 'INTEGER', INT4: 'INTEGER', MEDIUMINT: 'INTEGER', SERIAL: 'INTEGER',
  SMALLINT: 'SMALLINT', INT2: 'SMALLINT', SMALLSERIAL: 'SMALLINT', BIGINT: 'BIGINT',
  INT8: 'BIGINT', BIGSERIAL: 'BIGINT', TINYINT: 'TINYINT', BYTEINT: 'TINYINT',
  DECIMAL: 'DECIMAL', DEC: 'DECIMAL', NUMBER: 'DECIMAL', NUMERIC: 'NUMERIC',
  FLOAT: 'FLOAT', FLOAT8: 'DOUBLE', DOUBLE: 'DOUBLE', 'DOUBLE PRECISION': 'DOUBLE',
  BINARY_DOUBLE: 'DOUBLE', REAL: 'REAL', FLOAT4: 'REAL', BINARY_FLOAT: 'REAL',
  MONEY: 'MONEY', SMALLMONEY: 'MONEY', BIT: 'BOOLEAN', BOOLEAN: 'BOOLEAN', BOOL: 'BOOLEAN',
  DATE: 'DATE', TIME: 'TIME', 'TIME WITHOUT TIME ZONE': 'TIME', DATETIME: 'DATETIME', DATETIME2: 'DATETIME',
  SMALLDATETIME: 'DATETIME', TIMESTAMP: 'TIMESTAMP', TIMESTAMP_NTZ: 'TIMESTAMP',
  'TIMESTAMP WITHOUT TIME ZONE': 'TIMESTAMP', TIMESTAMPTZ: 'TIMESTAMPTZ',
  TIMESTAMP_TZ: 'TIMESTAMPTZ', TIMESTAMP_LTZ: 'TIMESTAMPTZ',
  'TIMESTAMP WITH TIME ZONE': 'TIMESTAMPTZ', 'TIMESTAMP WITH LOCAL TIME ZONE': 'TIMESTAMPTZ',
  DATETIMEOFFSET: 'TIMESTAMPTZ', BINARY: 'BINARY', VARBINARY: 'VARBINARY', RAW: 'VARBINARY',
  BLOB: 'BLOB', TINYBLOB: 'BLOB', MEDIUMBLOB: 'BLOB', LONGBLOB: 'BLOB', BYTEA: 'BLOB',
  IMAGE: 'BLOB', 'LONG RAW': 'BLOB', UNIQUEIDENTIFIER: 'UNIQUEID', UUID: 'UNIQUEID',
  XML: 'XML', XMLTYPE: 'XML', JSON: 'JSON', JSONB: 'JSON', VARIANT: 'JSON', OBJECT: 'JSON',
  INT64: 'BIGINT', FLOAT64: 'DOUBLE', BYTES: 'VARBINARY', VARBYTE: 'VARBINARY', SUPER: 'JSON',
};

const ORACLE_INT: Record<number, string> = { 1: 'BOOLEAN', 3: 'TINYINT', 5: 'SMALLINT', 10: 'INTEGER', 19: 'BIGINT' };

function defaultLength(base: string): number {
  return /^(VAR|NVAR)/.test(base) ? 255 : 1;
}

function specToType(spec: string, src: TypeRef): TypeRef {
  const m = /^([^(]+?)(?:\((.+)\))?$/.exec(spec);
  if (!m) return { dataType: spec };
  const base = m[1];
  const args = m[2];
  const srcLen = src.length !== undefined && src.length !== MAX ? src.length : undefined;
  if (!args) return { dataType: base };
  if (args === 'L') return { dataType: base, length: srcLen ?? defaultLength(base) };
  if (args === 'L?') return srcLen !== undefined ? { dataType: base, length: srcLen } : { dataType: base };
  if (args === 'P,S') {
    return srcLen !== undefined ? { dataType: base, length: srcLen, scale: src.scale ?? 0 } : { dataType: base };
  }
  if (args === 'MAX') return { dataType: base, length: MAX };
  const nums = args.split(',').map((n) => Number(n));
  return nums.length > 1 ? { dataType: base, length: nums[0], scale: nums[1] } : { dataType: base, length: nums[0] };
}

/** Logical type -> platform type. Unknown (custom) types pass through unchanged. */
export function toPlatformType(t: TypeRef, platform: Platform): TypeRef {
  const spec = FROM_LOGICAL[platform][t.dataType.toUpperCase()];
  if (!spec) return { dataType: t.dataType, length: t.length, scale: t.scale };
  return specToType(spec, t);
}

/** Platform type -> logical type. Unknown types pass through unchanged. */
export function toLogicalType(t: TypeRef, platform: Platform): TypeRef {
  const base = t.dataType.toUpperCase();
  if (t.length === MAX) {
    if (base === 'VARCHAR') return { dataType: 'TEXT' };
    if (base === 'NVARCHAR') return { dataType: 'NTEXT' };
    if (base === 'VARBINARY') return { dataType: 'BLOB' };
  }
  if (platform === 'mysql' && base === 'TINYINT' && t.length === 1) return { dataType: 'BOOLEAN' };
  if (platform === 'oracle' && base === 'NUMBER' && t.length !== undefined && !t.scale && ORACLE_INT[t.length]) {
    return { dataType: ORACLE_INT[t.length] };
  }
  // A sized STRING (BigQuery) is a VARCHAR; an unsized one is unbounded text.
  if (base === 'STRING' && t.length !== undefined && t.length !== MAX) return { dataType: 'VARCHAR', length: t.length };
  const logical = TO_LOGICAL_OVERRIDE[platform]?.[base] ?? TO_LOGICAL[base];
  if (!logical) return { dataType: t.dataType, length: t.length, scale: t.scale };
  const arity = LOGICAL_TYPES[logical];
  if (arity === 0 || t.length === undefined || t.length === MAX) return { dataType: logical };
  if (arity === 1) return { dataType: logical, length: t.length };
  return { dataType: logical, length: t.length, scale: t.scale ?? 0 };
}

/** Converts a type between platforms. `undefined` platform means the logical type system. */
export function convertType(t: TypeRef, from: Platform | undefined, to: Platform | undefined): TypeRef {
  if (from === to) return { dataType: t.dataType, length: t.length, scale: t.scale };
  const logical = from ? toLogicalType(t, from) : t;
  return to ? toPlatformType(logical, to) : { dataType: logical.dataType, length: logical.length, scale: logical.scale };
}

export function formatType(t: TypeRef): string {
  if (t.length === undefined || t.length === null) return t.dataType;
  const args = `(${t.length === MAX ? 'MAX' : t.length}${t.scale !== undefined && t.scale !== null ? ',' + t.scale : ''})`;
  // Types such as "TIMESTAMP WITH TIME ZONE" take their precision after the first word.
  const sp = t.dataType.indexOf(' WITH');
  return sp > 0 ? t.dataType.slice(0, sp) + args + t.dataType.slice(sp) : t.dataType + args;
}

/** Parses "varchar(50)", "DECIMAL(10, 2)", "timestamp(6) with time zone", "nvarchar(max)". */
export function parseType(text: string): TypeRef {
  const m = /^\s*([A-Za-z_][\w$]*(?:\s+[A-Za-z_][\w$]*)*?)\s*(?:\(\s*(max|\d+)\s*(?:,\s*(-?\d+)\s*)?\))?\s*((?:with|without)\b.*)?$/i.exec(text);
  if (!m) return { dataType: text.trim().toUpperCase() };
  const dataType = (m[1] + (m[4] ? ' ' + m[4] : '')).replace(/\s+/g, ' ').trim().toUpperCase();
  const out: TypeRef = { dataType };
  if (m[2] !== undefined) out.length = /max/i.test(m[2]) ? MAX : Number(m[2]);
  if (m[3] !== undefined) out.scale = Number(m[3]);
  return out;
}

/** Two types are the same when name, length and scale match (scale undefined == 0 when a length is set). */
export function sameType(a: TypeRef, b: TypeRef): boolean {
  const norm = (t: TypeRef) =>
    `${t.dataType.toUpperCase()}|${t.length ?? ''}|${t.length === undefined ? '' : (t.scale ?? 0)}`;
  return norm(a) === norm(b);
}

/** Type names offered in editors for a platform (or the logical type system). */
export function typeNames(platform: Platform | undefined): string[] {
  if (!platform) return Object.keys(LOGICAL_TYPES);
  const names = new Set<string>();
  for (const spec of Object.values(FROM_LOGICAL[platform])) names.add(spec.replace(/\(.*$/, ''));
  return [...names].sort();
}
