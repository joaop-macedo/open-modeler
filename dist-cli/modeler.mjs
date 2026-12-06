import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
// src/core/types.ts
var KIND_LABEL = {
	conceptual: "Conceptual",
	logical: "Logical",
	physical: "Physical"
};
var ENTITY_ROLES = [
	{
		role: "fact",
		label: "Fact",
		badge: "F",
		group: "Dimensional"
	},
	{
		role: "dimension",
		label: "Dimension",
		badge: "D",
		group: "Dimensional"
	},
	{
		role: "bridge",
		label: "Bridge",
		badge: "B",
		group: "Dimensional"
	},
	{
		role: "hub",
		label: "Hub",
		badge: "H",
		group: "Data Vault"
	},
	{
		role: "link",
		label: "Link",
		badge: "L",
		group: "Data Vault"
	},
	{
		role: "satellite",
		label: "Satellite",
		badge: "S",
		group: "Data Vault"
	},
	{
		role: "reference",
		label: "Reference",
		badge: "R",
		group: "Other"
	},
	{
		role: "staging",
		label: "Staging",
		badge: "T",
		group: "Other"
	}
];
var NOTATIONS = [
	{
		id: "ie",
		label: "IE (crow's foot)"
	},
	{
		id: "idef1x",
		label: "IDEF1X"
	},
	{
		id: "barker",
		label: "Barker"
	},
	{
		id: "uml",
		label: "UML class style"
	}
];
var PLATFORMS = [
	"sqlserver",
	"postgres",
	"mysql",
	"oracle",
	"snowflake",
	"bigquery",
	"redshift",
	"databricks",
	"synapse",
	"fabric",
	"teradata",
	"db2",
	"hana"
];
var PLATFORM_LABEL = {
	sqlserver: "Microsoft SQL Server",
	postgres: "PostgreSQL",
	mysql: "MySQL",
	oracle: "Oracle",
	snowflake: "Snowflake",
	bigquery: "Google BigQuery",
	redshift: "Amazon Redshift",
	databricks: "Databricks (Delta Lake)",
	synapse: "Azure Synapse (dedicated SQL pool)",
	fabric: "Microsoft Fabric Warehouse",
	teradata: "Teradata",
	db2: "IBM Db2 (LUW)",
	hana: "SAP HANA"
};
var REF_ACTIONS = [
	"NO ACTION",
	"CASCADE",
	"SET NULL",
	"SET DEFAULT",
	"RESTRICT"
];
var CARDINALITIES = [
	"zero-or-more",
	"one-or-more",
	"zero-or-one",
	"exactly-one"
];
var INDEX_KINDS = [
	{
		id: "clustered",
		label: "Clustered"
	},
	{
		id: "columnstore",
		label: "Columnstore"
	},
	{
		id: "hash",
		label: "Hash"
	},
	{
		id: "gin",
		label: "GIN"
	},
	{
		id: "gist",
		label: "GiST"
	},
	{
		id: "brin",
		label: "BRIN"
	},
	{
		id: "bitmap",
		label: "Bitmap"
	},
	{
		id: "fulltext",
		label: "Full text"
	}
];
var SCHEMA_OBJECT_KINDS = [
	"schema",
	"sequence",
	"materialized view",
	"function",
	"procedure",
	"trigger",
	"synonym",
	"grant",
	"other"
];
/** Logical types and how many parameters they take (0 none, 1 length, 2 precision+scale). */
var LOGICAL_TYPES = {
	CHAR: 1,
	VARCHAR: 1,
	NCHAR: 1,
	NVARCHAR: 1,
	TEXT: 0,
	NTEXT: 0,
	INTEGER: 0,
	SMALLINT: 0,
	BIGINT: 0,
	TINYINT: 0,
	DECIMAL: 2,
	NUMERIC: 2,
	FLOAT: 0,
	REAL: 0,
	DOUBLE: 0,
	MONEY: 0,
	BOOLEAN: 0,
	DATE: 0,
	TIME: 0,
	DATETIME: 0,
	TIMESTAMP: 0,
	TIMESTAMPTZ: 0,
	BINARY: 1,
	VARBINARY: 1,
	BLOB: 0,
	UNIQUEID: 0,
	XML: 0,
	JSON: 0
};
/**
* Logical type -> platform type spec.
* (L) required length, (L?) optional length, (P,S) precision/scale, (MAX), or fixed numbers.
*/
var FROM_LOGICAL = {
	sqlserver: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "NCHAR(L)",
		NVARCHAR: "NVARCHAR(L)",
		TEXT: "VARCHAR(MAX)",
		NTEXT: "NVARCHAR(MAX)",
		INTEGER: "INT",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "NUMERIC(P,S)",
		FLOAT: "FLOAT",
		REAL: "REAL",
		DOUBLE: "FLOAT",
		MONEY: "MONEY",
		BOOLEAN: "BIT",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "DATETIME2",
		TIMESTAMP: "DATETIME2",
		TIMESTAMPTZ: "DATETIMEOFFSET",
		BINARY: "BINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "VARBINARY(MAX)",
		UNIQUEID: "UNIQUEIDENTIFIER",
		XML: "XML",
		JSON: "NVARCHAR(MAX)"
	},
	postgres: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L?)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L?)",
		TEXT: "TEXT",
		NTEXT: "TEXT",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "SMALLINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "NUMERIC(P,S)",
		FLOAT: "DOUBLE PRECISION",
		REAL: "REAL",
		DOUBLE: "DOUBLE PRECISION",
		MONEY: "NUMERIC(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMPTZ",
		BINARY: "BYTEA",
		VARBINARY: "BYTEA",
		BLOB: "BYTEA",
		UNIQUEID: "UUID",
		XML: "XML",
		JSON: "JSONB"
	},
	mysql: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "LONGTEXT",
		NTEXT: "LONGTEXT",
		INTEGER: "INT",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "DOUBLE",
		REAL: "FLOAT",
		DOUBLE: "DOUBLE",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "TINYINT(1)",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "DATETIME",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "BINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "LONGBLOB",
		UNIQUEID: "CHAR(36)",
		XML: "LONGTEXT",
		JSON: "JSON"
	},
	oracle: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR2(L)",
		NCHAR: "NCHAR(L)",
		NVARCHAR: "NVARCHAR2(L)",
		TEXT: "CLOB",
		NTEXT: "NCLOB",
		INTEGER: "NUMBER(10)",
		SMALLINT: "NUMBER(5)",
		BIGINT: "NUMBER(19)",
		TINYINT: "NUMBER(3)",
		DECIMAL: "NUMBER(P,S)",
		NUMERIC: "NUMBER(P,S)",
		FLOAT: "BINARY_DOUBLE",
		REAL: "BINARY_FLOAT",
		DOUBLE: "BINARY_DOUBLE",
		MONEY: "NUMBER(19,4)",
		BOOLEAN: "NUMBER(1)",
		DATE: "DATE",
		TIME: "TIMESTAMP",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP WITH TIME ZONE",
		BINARY: "RAW(L)",
		VARBINARY: "RAW(L)",
		BLOB: "BLOB",
		UNIQUEID: "RAW(16)",
		XML: "XMLTYPE",
		JSON: "CLOB"
	},
	snowflake: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L?)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L?)",
		TEXT: "VARCHAR",
		NTEXT: "VARCHAR",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "NUMBER(P,S)",
		NUMERIC: "NUMBER(P,S)",
		FLOAT: "FLOAT",
		REAL: "FLOAT",
		DOUBLE: "FLOAT",
		MONEY: "NUMBER(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP_NTZ",
		TIMESTAMP: "TIMESTAMP_NTZ",
		TIMESTAMPTZ: "TIMESTAMP_TZ",
		BINARY: "BINARY(L?)",
		VARBINARY: "VARBINARY(L?)",
		BLOB: "BINARY",
		UNIQUEID: "VARCHAR(36)",
		XML: "VARIANT",
		JSON: "VARIANT"
	},
	bigquery: {
		CHAR: "STRING(L)",
		VARCHAR: "STRING(L?)",
		NCHAR: "STRING(L)",
		NVARCHAR: "STRING(L?)",
		TEXT: "STRING",
		NTEXT: "STRING",
		INTEGER: "INT64",
		SMALLINT: "INT64",
		BIGINT: "INT64",
		TINYINT: "INT64",
		DECIMAL: "NUMERIC(P,S)",
		NUMERIC: "NUMERIC(P,S)",
		FLOAT: "FLOAT64",
		REAL: "FLOAT64",
		DOUBLE: "FLOAT64",
		MONEY: "NUMERIC(19,4)",
		BOOLEAN: "BOOL",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "DATETIME",
		TIMESTAMP: "DATETIME",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "BYTES(L?)",
		VARBINARY: "BYTES(L?)",
		BLOB: "BYTES",
		UNIQUEID: "STRING(36)",
		XML: "STRING",
		JSON: "JSON"
	},
	redshift: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "VARCHAR(65535)",
		NTEXT: "VARCHAR(65535)",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "SMALLINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "DOUBLE PRECISION",
		REAL: "REAL",
		DOUBLE: "DOUBLE PRECISION",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMPTZ",
		BINARY: "VARBYTE(L)",
		VARBINARY: "VARBYTE(L)",
		BLOB: "VARBYTE(1024000)",
		UNIQUEID: "CHAR(36)",
		XML: "VARCHAR(65535)",
		JSON: "SUPER"
	},
	databricks: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "STRING",
		NTEXT: "STRING",
		INTEGER: "INT",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "DOUBLE",
		REAL: "FLOAT",
		DOUBLE: "DOUBLE",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "STRING",
		DATETIME: "TIMESTAMP_NTZ",
		TIMESTAMP: "TIMESTAMP_NTZ",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "BINARY",
		VARBINARY: "BINARY",
		BLOB: "BINARY",
		UNIQUEID: "STRING",
		XML: "STRING",
		JSON: "VARIANT"
	},
	synapse: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "NCHAR(L)",
		NVARCHAR: "NVARCHAR(L)",
		TEXT: "VARCHAR(8000)",
		NTEXT: "NVARCHAR(4000)",
		INTEGER: "INT",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "NUMERIC(P,S)",
		FLOAT: "FLOAT",
		REAL: "REAL",
		DOUBLE: "FLOAT",
		MONEY: "MONEY",
		BOOLEAN: "BIT",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "DATETIME2",
		TIMESTAMP: "DATETIME2",
		TIMESTAMPTZ: "DATETIMEOFFSET",
		BINARY: "BINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "VARBINARY(8000)",
		UNIQUEID: "UNIQUEIDENTIFIER",
		XML: "NVARCHAR(4000)",
		JSON: "NVARCHAR(4000)"
	}
};
Object.assign(FROM_LOGICAL, {
	fabric: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "VARCHAR(8000)",
		NTEXT: "VARCHAR(8000)",
		INTEGER: "INT",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "SMALLINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "NUMERIC(P,S)",
		FLOAT: "FLOAT",
		REAL: "REAL",
		DOUBLE: "FLOAT",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BIT",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "DATETIME2(6)",
		TIMESTAMP: "DATETIME2(6)",
		TIMESTAMPTZ: "DATETIME2(6)",
		BINARY: "VARBINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "VARBINARY(8000)",
		UNIQUEID: "UNIQUEIDENTIFIER",
		XML: "VARCHAR(8000)",
		JSON: "VARCHAR(8000)"
	},
	teradata: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "CLOB",
		NTEXT: "CLOB",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "BYTEINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "FLOAT",
		REAL: "FLOAT",
		DOUBLE: "FLOAT",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BYTEINT",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP WITH TIME ZONE",
		BINARY: "BYTE(L)",
		VARBINARY: "VARBYTE(L)",
		BLOB: "BLOB",
		UNIQUEID: "CHAR(36)",
		XML: "XML",
		JSON: "JSON"
	},
	db2: {
		CHAR: "CHAR(L)",
		VARCHAR: "VARCHAR(L)",
		NCHAR: "CHAR(L)",
		NVARCHAR: "VARCHAR(L)",
		TEXT: "CLOB",
		NTEXT: "CLOB",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "SMALLINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "DOUBLE",
		REAL: "REAL",
		DOUBLE: "DOUBLE",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "BINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "BLOB",
		UNIQUEID: "CHAR(36)",
		XML: "XML",
		JSON: "CLOB"
	},
	hana: {
		CHAR: "NCHAR(L)",
		VARCHAR: "NVARCHAR(L)",
		NCHAR: "NCHAR(L)",
		NVARCHAR: "NVARCHAR(L)",
		TEXT: "NCLOB",
		NTEXT: "NCLOB",
		INTEGER: "INTEGER",
		SMALLINT: "SMALLINT",
		BIGINT: "BIGINT",
		TINYINT: "TINYINT",
		DECIMAL: "DECIMAL(P,S)",
		NUMERIC: "DECIMAL(P,S)",
		FLOAT: "DOUBLE",
		REAL: "REAL",
		DOUBLE: "DOUBLE",
		MONEY: "DECIMAL(19,4)",
		BOOLEAN: "BOOLEAN",
		DATE: "DATE",
		TIME: "TIME",
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "VARBINARY(L)",
		VARBINARY: "VARBINARY(L)",
		BLOB: "BLOB",
		UNIQUEID: "NVARCHAR(36)",
		XML: "NCLOB",
		JSON: "NCLOB"
	}
});
/** Type names that mean something different on one platform than in the shared table below. */
var TO_LOGICAL_OVERRIDE = {
	bigquery: {
		TIMESTAMP: "TIMESTAMPTZ",
		BYTES: "VARBINARY",
		BIGNUMERIC: "DECIMAL"
	},
	databricks: {
		TIMESTAMP: "TIMESTAMPTZ",
		FLOAT: "REAL"
	},
	teradata: { BYTE: "BINARY" }
};
/** Platform (or alias) type name -> logical type. Shared across platforms. */
var TO_LOGICAL = {
	CHAR: "CHAR",
	CHARACTER: "CHAR",
	BPCHAR: "CHAR",
	VARCHAR: "VARCHAR",
	VARCHAR2: "VARCHAR",
	"CHARACTER VARYING": "VARCHAR",
	"CHAR VARYING": "VARCHAR",
	NCHAR: "NCHAR",
	"NATIONAL CHARACTER": "NCHAR",
	"NATIONAL CHAR": "NCHAR",
	NVARCHAR: "NVARCHAR",
	NVARCHAR2: "NVARCHAR",
	"NATIONAL CHARACTER VARYING": "NVARCHAR",
	"NCHAR VARYING": "NVARCHAR",
	TEXT: "TEXT",
	TINYTEXT: "TEXT",
	MEDIUMTEXT: "TEXT",
	LONGTEXT: "TEXT",
	CLOB: "TEXT",
	STRING: "TEXT",
	LONG: "TEXT",
	NTEXT: "NTEXT",
	NCLOB: "NTEXT",
	INT: "INTEGER",
	INTEGER: "INTEGER",
	INT4: "INTEGER",
	MEDIUMINT: "INTEGER",
	SERIAL: "INTEGER",
	SMALLINT: "SMALLINT",
	INT2: "SMALLINT",
	SMALLSERIAL: "SMALLINT",
	BIGINT: "BIGINT",
	INT8: "BIGINT",
	BIGSERIAL: "BIGINT",
	TINYINT: "TINYINT",
	BYTEINT: "TINYINT",
	DECIMAL: "DECIMAL",
	DEC: "DECIMAL",
	NUMBER: "DECIMAL",
	NUMERIC: "NUMERIC",
	FLOAT: "FLOAT",
	FLOAT8: "DOUBLE",
	DOUBLE: "DOUBLE",
	"DOUBLE PRECISION": "DOUBLE",
	BINARY_DOUBLE: "DOUBLE",
	REAL: "REAL",
	FLOAT4: "REAL",
	BINARY_FLOAT: "REAL",
	MONEY: "MONEY",
	SMALLMONEY: "MONEY",
	BIT: "BOOLEAN",
	BOOLEAN: "BOOLEAN",
	BOOL: "BOOLEAN",
	DATE: "DATE",
	TIME: "TIME",
	"TIME WITHOUT TIME ZONE": "TIME",
	DATETIME: "DATETIME",
	DATETIME2: "DATETIME",
	SMALLDATETIME: "DATETIME",
	TIMESTAMP: "TIMESTAMP",
	TIMESTAMP_NTZ: "TIMESTAMP",
	"TIMESTAMP WITHOUT TIME ZONE": "TIMESTAMP",
	TIMESTAMPTZ: "TIMESTAMPTZ",
	TIMESTAMP_TZ: "TIMESTAMPTZ",
	TIMESTAMP_LTZ: "TIMESTAMPTZ",
	"TIMESTAMP WITH TIME ZONE": "TIMESTAMPTZ",
	"TIMESTAMP WITH LOCAL TIME ZONE": "TIMESTAMPTZ",
	DATETIMEOFFSET: "TIMESTAMPTZ",
	BINARY: "BINARY",
	VARBINARY: "VARBINARY",
	RAW: "VARBINARY",
	BLOB: "BLOB",
	TINYBLOB: "BLOB",
	MEDIUMBLOB: "BLOB",
	LONGBLOB: "BLOB",
	BYTEA: "BLOB",
	IMAGE: "BLOB",
	"LONG RAW": "BLOB",
	UNIQUEIDENTIFIER: "UNIQUEID",
	UUID: "UNIQUEID",
	XML: "XML",
	XMLTYPE: "XML",
	JSON: "JSON",
	JSONB: "JSON",
	VARIANT: "JSON",
	OBJECT: "JSON",
	INT64: "BIGINT",
	FLOAT64: "DOUBLE",
	BYTES: "VARBINARY",
	VARBYTE: "VARBINARY",
	SUPER: "JSON"
};
var ORACLE_INT = {
	1: "BOOLEAN",
	3: "TINYINT",
	5: "SMALLINT",
	10: "INTEGER",
	19: "BIGINT"
};
function defaultLength(base) {
	return /^(VAR|NVAR)/.test(base) ? 255 : 1;
}
function specToType(spec, src) {
	const m = /^([^(]+?)(?:\((.+)\))?$/.exec(spec);
	if (!m) return { dataType: spec };
	const base = m[1];
	const args = m[2];
	const srcLen = src.length !== void 0 && src.length !== -1 ? src.length : void 0;
	if (!args) return { dataType: base };
	if (args === "L") return {
		dataType: base,
		length: srcLen ?? defaultLength(base)
	};
	if (args === "L?") return srcLen !== void 0 ? {
		dataType: base,
		length: srcLen
	} : { dataType: base };
	if (args === "P,S") return srcLen !== void 0 ? {
		dataType: base,
		length: srcLen,
		scale: src.scale ?? 0
	} : { dataType: base };
	if (args === "MAX") return {
		dataType: base,
		length: -1
	};
	const nums = args.split(",").map((n) => Number(n));
	return nums.length > 1 ? {
		dataType: base,
		length: nums[0],
		scale: nums[1]
	} : {
		dataType: base,
		length: nums[0]
	};
}
/** Logical type -> platform type. Unknown (custom) types pass through unchanged. */
function toPlatformType(t, platform) {
	const spec = FROM_LOGICAL[platform][t.dataType.toUpperCase()];
	if (!spec) return {
		dataType: t.dataType,
		length: t.length,
		scale: t.scale
	};
	return specToType(spec, t);
}
/** Platform type -> logical type. Unknown types pass through unchanged. */
function toLogicalType(t, platform) {
	const base = t.dataType.toUpperCase();
	if (t.length === -1) {
		if (base === "VARCHAR") return { dataType: "TEXT" };
		if (base === "NVARCHAR") return { dataType: "NTEXT" };
		if (base === "VARBINARY") return { dataType: "BLOB" };
	}
	if (platform === "mysql" && base === "TINYINT" && t.length === 1) return { dataType: "BOOLEAN" };
	if (platform === "oracle" && base === "NUMBER" && t.length !== void 0 && !t.scale && ORACLE_INT[t.length]) return { dataType: ORACLE_INT[t.length] };
	if (base === "STRING" && t.length !== void 0 && t.length !== -1) return {
		dataType: "VARCHAR",
		length: t.length
	};
	const logical = TO_LOGICAL_OVERRIDE[platform]?.[base] ?? TO_LOGICAL[base];
	if (!logical) return {
		dataType: t.dataType,
		length: t.length,
		scale: t.scale
	};
	const arity = LOGICAL_TYPES[logical];
	if (arity === 0 || t.length === void 0 || t.length === -1) return { dataType: logical };
	if (arity === 1) return {
		dataType: logical,
		length: t.length
	};
	return {
		dataType: logical,
		length: t.length,
		scale: t.scale ?? 0
	};
}
/** Converts a type between platforms. `undefined` platform means the logical type system. */
function convertType(t, from, to) {
	if (from === to) return {
		dataType: t.dataType,
		length: t.length,
		scale: t.scale
	};
	const logical = from ? toLogicalType(t, from) : t;
	return to ? toPlatformType(logical, to) : {
		dataType: logical.dataType,
		length: logical.length,
		scale: logical.scale
	};
}
function formatType(t) {
	if (t.length === void 0 || t.length === null) return t.dataType;
	const args = `(${t.length === -1 ? "MAX" : t.length}${t.scale !== void 0 && t.scale !== null ? "," + t.scale : ""})`;
	const sp = t.dataType.indexOf(" WITH");
	return sp > 0 ? t.dataType.slice(0, sp) + args + t.dataType.slice(sp) : t.dataType + args;
}
/** Parses "varchar(50)", "DECIMAL(10, 2)", "timestamp(6) with time zone", "nvarchar(max)". */
function parseType(text) {
	const m = /^\s*([A-Za-z_][\w$]*(?:\s+[A-Za-z_][\w$]*)*?)\s*(?:\(\s*(max|\d+)\s*(?:,\s*(-?\d+)\s*)?\))?\s*((?:with|without)\b.*)?$/i.exec(text);
	if (!m) return { dataType: text.trim().toUpperCase() };
	const out = { dataType: (m[1] + (m[4] ? " " + m[4] : "")).replace(/\s+/g, " ").trim().toUpperCase() };
	if (m[2] !== void 0) out.length = /max/i.test(m[2]) ? -1 : Number(m[2]);
	if (m[3] !== void 0) out.scale = Number(m[3]);
	return out;
}
/** Two types are the same when name, length and scale match (scale undefined == 0 when a length is set). */
function sameType(a, b) {
	const norm = (t) => `${t.dataType.toUpperCase()}|${t.length ?? ""}|${t.length === void 0 ? "" : t.scale ?? 0}`;
	return norm(a) === norm(b);
}
// src/core/ddl.ts
var DEFAULT_DDL = {
	dropFirst: false,
	foreignKeys: true,
	indexes: true,
	comments: true,
	quoteAll: false
};
var RESERVED = /* @__PURE__ */ new Set([
	"ADD",
	"ALL",
	"ALTER",
	"AND",
	"ANY",
	"AS",
	"ASC",
	"BETWEEN",
	"BY",
	"CASE",
	"CHECK",
	"COLUMN",
	"COMMENT",
	"CONSTRAINT",
	"CREATE",
	"CROSS",
	"CURRENT",
	"DATABASE",
	"DATE",
	"DEFAULT",
	"DELETE",
	"DESC",
	"DISTINCT",
	"DROP",
	"ELSE",
	"END",
	"EXISTS",
	"FOREIGN",
	"FROM",
	"FULL",
	"GRANT",
	"GROUP",
	"HAVING",
	"IN",
	"INDEX",
	"INNER",
	"INSERT",
	"INTO",
	"IS",
	"JOIN",
	"KEY",
	"LEFT",
	"LIKE",
	"LIMIT",
	"NOT",
	"NULL",
	"ON",
	"OR",
	"ORDER",
	"OUTER",
	"PRIMARY",
	"REFERENCES",
	"RIGHT",
	"ROW",
	"ROWS",
	"SELECT",
	"SET",
	"TABLE",
	"THEN",
	"TO",
	"UNION",
	"UNIQUE",
	"UPDATE",
	"USER",
	"VALUES",
	"VIEW",
	"WHEN",
	"WHERE",
	"WITH"
]);
var isReserved = (name) => RESERVED.has(name.toUpperCase());
var named = (suffix = "") => (name, cols) => `CONSTRAINT ${name} PRIMARY KEY (${cols})${suffix}`;
var BASE = {
	quote: "double",
	identity: "GENERATED BY DEFAULT AS IDENTITY",
	nullKeyword: true,
	pk: named(),
	fk: "enforced",
	fkSuffix: "",
	fkActions: true,
	indexes: "full",
	uniqueConstraint: "",
	checks: "inline",
	comments: "on",
	batch: false,
	nameLimit: 128
};
var DIALECT = {
	sqlserver: {
		...BASE,
		quote: "bracket",
		identity: "IDENTITY(1,1)",
		comments: "extended",
		batch: true
	},
	postgres: {
		...BASE,
		nameLimit: 63
	},
	mysql: {
		...BASE,
		quote: "backtick",
		identity: "AUTO_INCREMENT",
		comments: "inline",
		nameLimit: 64
	},
	oracle: { ...BASE },
	snowflake: {
		...BASE,
		identity: "AUTOINCREMENT",
		indexes: "none",
		checks: "none",
		nameLimit: 255
	},
	bigquery: {
		...BASE,
		quote: "backtick",
		identity: null,
		nullKeyword: false,
		pk: (_n, cols) => `PRIMARY KEY (${cols}) NOT ENFORCED`,
		fk: "declared",
		fkSuffix: " NOT ENFORCED",
		fkActions: false,
		indexes: "none",
		uniqueConstraint: null,
		checks: "none",
		comments: "options",
		nameLimit: 300
	},
	redshift: {
		...BASE,
		identity: "IDENTITY(1,1)",
		fk: "declared",
		fkActions: false,
		indexes: "none",
		checks: "none",
		nameLimit: 127
	},
	databricks: {
		...BASE,
		quote: "backtick",
		nullKeyword: false,
		fk: "declared",
		fkActions: false,
		indexes: "none",
		uniqueConstraint: null,
		checks: "alter",
		comments: "databricks",
		nameLimit: 255
	},
	synapse: {
		...BASE,
		quote: "bracket",
		identity: "IDENTITY(1,1)",
		pk: (name, cols) => `CONSTRAINT ${name} PRIMARY KEY NONCLUSTERED (${cols}) NOT ENFORCED`,
		fk: "none",
		fkActions: false,
		indexes: "non-unique",
		uniqueConstraint: " NOT ENFORCED",
		checks: "none",
		comments: "none",
		batch: true
	},
	fabric: {
		...BASE,
		quote: "bracket",
		identity: "IDENTITY",
		pk: (name, cols) => `CONSTRAINT ${name} PRIMARY KEY NONCLUSTERED (${cols}) NOT ENFORCED`,
		pkByAlter: true,
		defaults: false,
		fk: "declared",
		fkSuffix: " NOT ENFORCED",
		fkActions: false,
		indexes: "none",
		uniqueConstraint: " NOT ENFORCED",
		uniqueKeyword: "UNIQUE NONCLUSTERED",
		checks: "none",
		comments: "none",
		batch: true
	},
	teradata: {
		...BASE,
		nullKeyword: false,
		fkActions: false
	},
	db2: {
		...BASE,
		nullKeyword: false
	},
	hana: {
		...BASE,
		nameLimit: 127
	}
};
/** Maximum identifier length per platform. */
var NAME_LIMIT = Object.fromEntries(Object.entries(DIALECT).map(([p, d]) => [p, d.nameLimit]));
/** Platforms whose string literals use backslash escapes. */
var BACKSLASH_STRINGS = /* @__PURE__ */ new Set([
	"mysql",
	"bigquery",
	"databricks"
]);
/** Dialect-aware SQL text helpers. */
var Sql = class {
	platform;
	quoteAll;
	d;
	constructor(platform, quoteAll = false) {
		this.platform = platform;
		this.quoteAll = quoteAll;
		this.d = DIALECT[platform];
	}
	q(name) {
		if (!this.quoteAll && /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !isReserved(name)) return name;
		if (this.d.quote === "bracket") return `[${name.replace(/]/g, "]]")}]`;
		if (this.d.quote === "backtick") return "`" + name.replace(/`/g, this.platform === "mysql" ? "``" : "") + "`";
		return `"${name.replace(/"/g, "\"\"")}"`;
	}
	qn(obj) {
		return obj.schema ? `${this.q(obj.schema)}.${this.q(obj.name)}` : this.q(obj.name);
	}
	str(text) {
		let s;
		if (BACKSLASH_STRINGS.has(this.platform)) {
			s = text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n");
			s = this.platform === "mysql" ? s.replace(/'/g, "''") : s.replace(/'/g, "\\'");
		} else s = text.replace(/'/g, "''");
		return (this.platform === "sqlserver" || this.platform === "synapse" ? "N'" : "'") + s + "'";
	}
	cols(names) {
		return names.map((n) => this.q(n)).join(", ");
	}
};
/** Collects statements and renders them with the platform's batch separator. */
var Script = class {
	platform;
	parts = [];
	constructor(platform) {
		this.platform = platform;
	}
	comment(text) {
		this.parts.push(text.split("\n").map((l) => `-- ${l}`).join("\n"));
	}
	add(stmt) {
		this.parts.push(DIALECT[this.platform].batch ? `${stmt};\nGO` : `${stmt};`);
	}
	/** Adds text exactly as given (deployment hooks). */
	raw(text) {
		if (text.trim()) this.parts.push(text.trim());
	}
	get length() {
		return this.parts.length;
	}
	toString() {
		return this.parts.join("\n\n") + "\n";
	}
};
function columnDef(sql, a, comments = true) {
	const d = sql.d;
	const identity = !!a.identity && d.identity !== null;
	const parts = [sql.q(a.name), formatType(a)];
	if (identity && sql.platform !== "mysql") parts.push(d.identity);
	if (a.defaultValue && !identity && d.defaults !== false) parts.push(`DEFAULT ${a.defaultValue}`);
	if (!a.nullable || identity) parts.push("NOT NULL");
	else if (d.nullKeyword) parts.push("NULL");
	if (identity && sql.platform === "mysql") parts.push(d.identity);
	if (comments && a.definition) {
		if (d.comments === "inline" || d.comments === "databricks") parts.push(`COMMENT ${sql.str(a.definition)}`);
		else if (d.comments === "options") parts.push(`OPTIONS(description=${sql.str(a.definition)})`);
	}
	return parts.join(" ");
}
var pkName = (e) => e.pkName || `PK_${e.name}`;
function createTable(sql, e, comments = true) {
	const d = sql.d;
	const lines = e.attributes.map((a) => "    " + columnDef(sql, a, comments));
	const pk = e.attributes.filter((a) => a.isPK);
	if (pk.length && !d.pkByAlter) {
		let text = d.pk(sql.q(pkName(e)), sql.cols(pk.map((a) => a.name)));
		if (sql.platform === "sqlserver" && e.indexes.some((ix) => ix.kind === "clustered")) text = text.replace("PRIMARY KEY (", "PRIMARY KEY NONCLUSTERED (");
		lines.push("    " + text);
	}
	if (d.checks === "inline") for (const c of e.checks ?? []) lines.push(`    CONSTRAINT ${sql.q(c.name)} CHECK (${c.expression})`);
	let stmt = `CREATE TABLE ${sql.qn(e)} (\n${lines.join(",\n")}\n)`;
	if (e.storage?.trim()) stmt += `\n${e.storage.trim()}`;
	if (comments && e.definition) {
		if (sql.platform === "mysql") stmt += ` COMMENT=${sql.str(e.definition)}`;
		else if (d.comments === "databricks") stmt += `\nCOMMENT ${sql.str(e.definition)}`;
		else if (d.comments === "options") stmt += `\nOPTIONS(description=${sql.str(e.definition)})`;
	}
	if (sql.platform === "databricks" && e.attributes.some((a) => a.defaultValue && !a.identity)) stmt += `\nTBLPROPERTIES ('delta.feature.allowColumnDefaults' = 'supported')`;
	return stmt;
}
function fkInfo(model, r) {
	if (r.type === "many-to-many" || !r.pairs.length) return null;
	const parent = model.entities.find((e) => e.id === r.parentId);
	const child = model.entities.find((e) => e.id === r.childId);
	if (!parent || !child) return null;
	const childCols = [];
	const parentCols = [];
	for (const pa of parent.attributes) {
		const pair = r.pairs.find((p) => p.parentAttrId === pa.id);
		const ca = pair && child.attributes.find((a) => a.id === pair.childAttrId);
		if (!ca) continue;
		parentCols.push(pa.name);
		childCols.push(ca.name);
	}
	if (!childCols.length) return null;
	return {
		name: r.name,
		child: {
			schema: child.schema,
			name: child.name
		},
		childCols,
		parent: {
			schema: parent.schema,
			name: parent.name
		},
		parentCols,
		onDelete: r.onDelete,
		onUpdate: r.onUpdate
	};
}
function refAction(sql, event, action) {
	const p = sql.platform;
	if (action === "NO ACTION" || !sql.d.fkActions) return "";
	if (p === "db2" && event === "UPDATE" && action !== "RESTRICT") return "";
	if (p === "oracle" && (event === "UPDATE" || action !== "CASCADE" && action !== "SET NULL")) return "";
	if (p === "sqlserver" && action === "RESTRICT") return "";
	return ` ON ${event} ${action}`;
}
/** Returns the statement, or null when the platform has no foreign keys. */
function addFkSql(sql, fk) {
	if (sql.d.fk === "none") return null;
	return `ALTER TABLE ${sql.qn(fk.child)} ADD CONSTRAINT ${sql.q(fk.name)} FOREIGN KEY (${sql.cols(fk.childCols)}) REFERENCES ${sql.qn(fk.parent)} (${sql.cols(fk.parentCols)})` + refAction(sql, "DELETE", fk.onDelete) + refAction(sql, "UPDATE", fk.onUpdate) + sql.d.fkSuffix;
}
function indexInfo(e, ix) {
	const nameOf = (id) => e.attributes.find((a) => a.id === id)?.name;
	const cols = ix.attributeIds.map(nameOf).filter((n) => !!n);
	const include = (ix.includeIds ?? []).map(nameOf).filter((n) => !!n);
	return {
		name: ix.name,
		unique: ix.unique,
		cols,
		kind: ix.kind,
		where: ix.where?.trim() || void 0,
		include: include.length ? include : void 0
	};
}
/** Index features beyond a plain B-tree, per platform. Platforms not listed have none. */
var INDEX_FEATURES = {
	sqlserver: {
		kinds: ["clustered", "columnstore"],
		where: true,
		include: true
	},
	postgres: {
		kinds: [
			"hash",
			"gin",
			"gist",
			"brin"
		],
		where: true,
		include: true
	},
	mysql: {
		kinds: ["fulltext"],
		where: false,
		include: false
	},
	oracle: {
		kinds: ["bitmap"],
		where: false,
		include: false
	}
};
var NEVER_UNIQUE = /* @__PURE__ */ new Set([
	"columnstore",
	"hash",
	"gin",
	"gist",
	"brin",
	"bitmap",
	"fulltext"
]);
/** The index as the platform will really create it: unsupported options are dropped, not guessed. */
function effectiveIndex(platform, ix) {
	const feat = INDEX_FEATURES[platform];
	const kind = ix.kind && feat?.kinds.includes(ix.kind) ? ix.kind : void 0;
	const include = feat?.include && (!kind || kind === "gist") && ix.include?.length ? ix.include : void 0;
	return {
		name: ix.name,
		cols: ix.cols,
		kind,
		unique: ix.unique && !(kind && NEVER_UNIQUE.has(kind)),
		where: feat?.where && kind !== "clustered" ? ix.where : void 0,
		include
	};
}
/** Returns the statement, or null when the platform cannot create this index. */
function createIndexSql(sql, table, requested) {
	if (!requested.cols.length) return null;
	const d = sql.d;
	const p = sql.platform;
	const ix = effectiveIndex(p, requested);
	if (d.indexes === "full" || d.indexes === "non-unique" && !ix.unique) {
		const unique = ix.unique ? "UNIQUE " : "";
		if (p === "teradata") return `CREATE ${unique}INDEX ${sql.q(ix.name)} (${sql.cols(ix.cols)}) ON ${sql.qn(table)}`;
		const word = ix.kind === "clustered" ? "CLUSTERED " : ix.kind === "columnstore" ? "NONCLUSTERED COLUMNSTORE " : ix.kind === "bitmap" ? "BITMAP " : ix.kind === "fulltext" ? "FULLTEXT " : "";
		const using = p === "postgres" && ix.kind ? ` USING ${ix.kind}` : "";
		return `CREATE ${unique}${word}INDEX ${sql.q(ix.name)} ON ${sql.qn(table)}${using} (${sql.cols(ix.cols)})` + (ix.include ? ` INCLUDE (${sql.cols(ix.include)})` : "") + (ix.where ? ` WHERE ${ix.where}` : "");
	}
	if (ix.unique && d.uniqueConstraint !== null) return `ALTER TABLE ${sql.qn(table)} ADD CONSTRAINT ${sql.q(ix.name)} ${d.uniqueKeyword ?? "UNIQUE"} (${sql.cols(ix.cols)})${d.uniqueConstraint}`;
	return null;
}
function addPkSql(sql, e) {
	return `ALTER TABLE ${sql.qn(e)} ADD ${sql.d.pk(sql.q(pkName(e)), sql.cols(e.attributes.filter((a) => a.isPK).map((a) => a.name)))}`;
}
/** Check constraints that must be added after CREATE TABLE (Delta Lake). */
function addCheckSql(sql, table, name, expression) {
	if (sql.d.checks === "none") return null;
	return `ALTER TABLE ${sql.qn(table)} ADD CONSTRAINT ${sql.q(name)} CHECK (${expression})`;
}
function commentStatements(sql, e) {
	const mode = sql.d.comments;
	const out = [];
	const view = e.kind === "view";
	if (mode === "extended") {
		const base = (text) => `EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = ${sql.str(text)}, @level0type = N'SCHEMA', @level0name = ${sql.str(e.schema || "dbo")}, @level1type = N'${view ? "VIEW" : "TABLE"}', @level1name = ${sql.str(e.name)}`;
		if (e.definition) out.push(base(e.definition));
		if (!view) {
			for (const a of e.attributes) if (a.definition) out.push(`${base(a.definition)}, @level2type = N'COLUMN', @level2name = ${sql.str(a.name)}`);
		}
		return out;
	}
	if (mode === "on") {
		if (e.definition) out.push(`COMMENT ON ${view ? "VIEW" : "TABLE"} ${sql.qn(e)} IS ${sql.str(e.definition)}`);
		if (!view) {
			for (const a of e.attributes) if (a.definition) out.push(`COMMENT ON COLUMN ${sql.qn(e)}.${sql.q(a.name)} IS ${sql.str(a.definition)}`);
		}
	}
	return out;
}
function dropTableSql(sql, e) {
	switch (sql.platform) {
		case "oracle": return `DROP TABLE ${sql.qn(e)} CASCADE CONSTRAINTS`;
		case "hana": return `DROP TABLE ${sql.qn(e)} CASCADE`;
		case "teradata":
		case "db2": return `DROP TABLE ${sql.qn(e)}`;
		case "postgres":
		case "redshift": return `DROP TABLE IF EXISTS ${sql.qn(e)} CASCADE`;
		case "synapse": return `IF OBJECT_ID(${sql.str(`${e.schema ? e.schema + "." : ""}${e.name}`)}, N'U') IS NOT NULL DROP TABLE ${sql.qn(e)}`;
		default: return `DROP TABLE IF EXISTS ${sql.qn(e)}`;
	}
}
function dropViewSql(sql, v) {
	if ([
		"oracle",
		"teradata",
		"db2",
		"hana"
	].includes(sql.platform)) return `DROP VIEW ${sql.qn(v)}`;
	if (sql.platform === "synapse") return `IF OBJECT_ID(${sql.str(`${v.schema ? v.schema + "." : ""}${v.name}`)}, N'V') IS NOT NULL DROP VIEW ${sql.qn(v)}`;
	return `DROP VIEW IF EXISTS ${sql.qn(v)}`;
}
var viewBody = (v) => (v.viewSql ?? "").trim().replace(/;+\s*$/, "");
var createViewSql = (sql, v) => `CREATE VIEW ${sql.qn(v)} AS\n${viewBody(v)}`;
/** True when SQL text mentions an object name as a whole word. */
function mentions(sqlText, name) {
	if (!name) return false;
	return new RegExp(`(^|[^A-Za-z0-9_])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Za-z0-9_]|$)`, "i").test(sqlText);
}
/** Views ordered so that a view comes after the views its SQL selects from. */
function viewOrder(views) {
	const depth = /* @__PURE__ */ new Map();
	const visit = (v, trail) => {
		const known = depth.get(v);
		if (known !== void 0) return known;
		if (trail.has(v)) return 0;
		trail.add(v);
		let d = 0;
		for (const other of views) if (other !== v && mentions(v.viewSql ?? "", other.name)) d = Math.max(d, visit(other, trail) + 1);
		trail.delete(v);
		depth.set(v, d);
		return d;
	};
	for (const v of views) visit(v, /* @__PURE__ */ new Set());
	return [...views].sort((a, b) => depth.get(a) - depth.get(b));
}
/** Tables ordered so that parents come before their children (cycles are appended as-is). */
function dependencyOrder(model, tables) {
	const ids = new Set(tables.map((t) => t.id));
	const indeg = new Map(tables.map((t) => [t.id, 0]));
	const out = /* @__PURE__ */ new Map();
	const seen = /* @__PURE__ */ new Set();
	for (const r of model.relationships) {
		if (r.parentId === r.childId || !ids.has(r.parentId) || !ids.has(r.childId) || r.type === "many-to-many") continue;
		const key = `${r.parentId}>${r.childId}`;
		if (seen.has(key)) continue;
		seen.add(key);
		out.set(r.parentId, [...out.get(r.parentId) ?? [], r.childId]);
		indeg.set(r.childId, indeg.get(r.childId) + 1);
	}
	const byId = new Map(tables.map((t) => [t.id, t]));
	const queue = tables.filter((t) => indeg.get(t.id) === 0).map((t) => t.id);
	const done = /* @__PURE__ */ new Set();
	const order = [];
	for (let i = 0; i < queue.length; i++) {
		const id = queue[i];
		done.add(id);
		order.push(byId.get(id));
		for (const c of out.get(id) ?? []) {
			indeg.set(c, indeg.get(c) - 1);
			if (indeg.get(c) === 0) queue.push(c);
		}
	}
	for (const t of tables) if (!done.has(t.id)) order.push(t);
	return order;
}
/** Schema objects created before the tables; the rest follow the views, grants last. */
var EARLY = ["schema", "sequence"];
/** Forward-engineers a physical model into a DDL script. */
function generateDDL(model, options = {}, entityIds) {
	if (model.kind !== "physical" || !model.platform) throw new Error("DDL can only be generated from a physical model. Generate a physical model first.");
	const opts = {
		...DEFAULT_DDL,
		...options
	};
	const platform = model.platform;
	const sql = new Sql(platform, opts.quoteAll);
	const d = sql.d;
	const script = new Script(platform);
	const scope = entityIds ? new Set(entityIds) : null;
	const inScope = (e) => !scope || scope.has(e.id);
	const tables = dependencyOrder(model, model.entities.filter((e) => e.kind === "table" && inScope(e)));
	const views = model.entities.filter((e) => e.kind === "view" && inScope(e));
	const objects = scope ? [] : (model.objects ?? []).filter((o) => o.sql.trim());
	const emitObject = (o) => {
		script.comment(`${o.kind}: ${o.name}`);
		script.add(o.sql.trim().replace(/;+\s*$/, ""));
	};
	script.comment(`Model: ${model.name}\nPlatform: ${platform}\nTables: ${tables.length}, views: ${views.length}`);
	if (model.preSql?.trim()) {
		script.comment("Pre-deployment script");
		script.raw(model.preSql);
	}
	if (opts.dropFirst) {
		for (const v of views) script.add(dropViewSql(sql, v));
		for (const t of [...tables].reverse()) script.add(dropTableSql(sql, t));
	}
	for (const o of objects) if (EARLY.includes(o.kind)) emitObject(o);
	for (const t of tables) {
		if (!t.attributes.length) {
			script.comment(`Table ${t.name} has no columns and was skipped.`);
			continue;
		}
		script.add(createTable(sql, t, opts.comments));
		if (d.pkByAlter && t.attributes.some((a) => a.isPK)) script.add(addPkSql(sql, t));
		if (d.defaults === false && t.attributes.some((a) => a.defaultValue)) script.comment(`Column defaults on ${t.name} skipped: not supported on ${platform}.`);
		if (t.checks?.length) {
			if (d.checks === "none") script.comment(`${t.checks.length} check constraint(s) on ${t.name} skipped: not supported on ${platform}.`);
			if (d.checks === "alter") for (const c of t.checks) script.add(addCheckSql(sql, t, c.name, c.expression));
		}
		if (d.identity === null && t.attributes.some((a) => a.identity)) script.comment(`Identity on ${t.name} skipped: ${platform} has no identity columns.`);
		if (opts.indexes) for (const ix of t.indexes) {
			const stmt = createIndexSql(sql, t, indexInfo(t, ix));
			if (stmt) script.add(stmt);
			else script.comment(`Index ${ix.name} on ${t.name} skipped: not supported on ${platform}.`);
		}
		if (opts.comments) for (const c of commentStatements(sql, t)) script.add(c);
	}
	if (opts.foreignKeys) {
		const tableIds = new Set(tables.filter((t) => t.attributes.length).map((t) => t.id));
		let skipped = 0;
		for (const r of model.relationships) {
			if (!tableIds.has(r.childId)) continue;
			const fk = fkInfo(model, r);
			if (!fk) continue;
			const stmt = addFkSql(sql, fk);
			if (stmt) script.add(stmt);
			else skipped++;
		}
		if (skipped) script.comment(`${skipped} foreign key(s) skipped: ${platform} has no foreign key constraints.`);
	}
	for (const v of viewOrder(views)) {
		if (!viewBody(v)) {
			script.comment(`View ${v.name} has no SQL and was skipped.`);
			continue;
		}
		script.add(createViewSql(sql, v));
		if (opts.comments) for (const c of commentStatements(sql, v)) script.add(c);
	}
	for (const o of objects) if (!EARLY.includes(o.kind) && o.kind !== "grant") emitObject(o);
	for (const o of objects) if (o.kind === "grant") emitObject(o);
	if (model.postSql?.trim()) {
		script.comment("Post-deployment script");
		script.raw(model.postSql);
	}
	return script.toString();
}
// src/core/util.ts
function uid() {
	const bytes = /* @__PURE__ */ new Uint8Array(10);
	globalThis.crypto.getRandomValues(bytes);
	let s = "";
	for (const b of bytes) s += b.toString(36).padStart(2, "0");
	return s.slice(0, 16);
}
/** Returns `base`, or `base2`, `base3`... so the result does not collide (case-insensitive). */
function uniqueName(base, existing, sep = "") {
	const taken = /* @__PURE__ */ new Set();
	for (const n of existing) taken.add(n.toLowerCase());
	if (!taken.has(base.toLowerCase())) return base;
	for (let i = 2;; i++) {
		const candidate = `${base}${sep}${i}`;
		if (!taken.has(candidate.toLowerCase())) return candidate;
	}
}
function escapeHtml(s) {
	return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
var lc = (s) => s.toLowerCase();
/** Deep copy of plain JSON data. Also works on frozen objects and immer drafts. */
function clone(value) {
	return JSON.parse(JSON.stringify(value));
}
// src/core/model.ts
var model_exports = /* @__PURE__ */ __exportAll({
	DEFAULT_NAMING: () => DEFAULT_NAMING,
	addEntity: () => addEntity,
	addRelationship: () => addRelationship,
	addSubmodel: () => addSubmodel,
	applyDomains: () => applyDomains,
	convertModelPlatform: () => convertModelPlatform,
	createBaseline: () => createBaseline,
	createDocument: () => createDocument,
	createModel: () => createModel,
	defaultDomains: () => defaultDomains,
	defaultTags: () => defaultTags,
	deleteEntities: () => deleteEntities,
	deleteRelationship: () => deleteRelationship,
	dependentEntityIds: () => dependentEntityIds,
	duplicateEntities: () => duplicateEntities,
	findEntity: () => findEntity,
	fkAttrIds: () => fkAttrIds,
	mainSubmodel: () => mainSubmodel,
	newAttribute: () => newAttribute,
	replaceEntity: () => replaceEntity,
	setSubmodelEntities: () => setSubmodelEntities,
	submodelEntities: () => submodelEntities,
	syncForeignKeys: () => syncForeignKeys,
	updateRelationship: () => updateRelationship,
	wouldCycle: () => wouldCycle
});
var DEFAULT_NAMING = {
	case: "upper",
	separator: "_",
	maxLength: 0,
	abbreviations: [
		{
			word: "Number",
			abbr: "NUM"
		},
		{
			word: "Description",
			abbr: "DESC"
		},
		{
			word: "Quantity",
			abbr: "QTY"
		},
		{
			word: "Amount",
			abbr: "AMT"
		},
		{
			word: "Identifier",
			abbr: "ID"
		}
	]
};
function defaultDomains() {
	return [
		{
			id: uid(),
			name: "ID",
			dataType: "INTEGER",
			nullable: false,
			definition: "Surrogate identifier"
		},
		{
			id: uid(),
			name: "Name",
			dataType: "VARCHAR",
			length: 100,
			nullable: false
		},
		{
			id: uid(),
			name: "Description",
			dataType: "VARCHAR",
			length: 500,
			nullable: true
		},
		{
			id: uid(),
			name: "Amount",
			dataType: "DECIMAL",
			length: 18,
			scale: 2,
			nullable: true
		},
		{
			id: uid(),
			name: "Flag",
			dataType: "BOOLEAN",
			nullable: false,
			defaultValue: "0"
		},
		{
			id: uid(),
			name: "Timestamp",
			dataType: "DATETIME",
			nullable: true
		}
	];
}
function defaultTags() {
	return [
		{
			name: "PII",
			color: "#dc2626",
			description: "Personally identifiable information"
		},
		{
			name: "Sensitive PII",
			color: "#9f1239",
			description: "Special-category personal data (GDPR art. 9, LGPD art. 11)"
		},
		{
			name: "PHI",
			color: "#c026d3",
			description: "Protected health information (HIPAA)"
		},
		{
			name: "PCI",
			color: "#ea580c",
			description: "Payment card data (PCI-DSS)"
		},
		{
			name: "Confidential",
			color: "#ca8a04",
			description: "Internal confidential data"
		},
		{
			name: "Masked",
			color: "#0891b2",
			description: "Must be masked or tokenized outside production"
		},
		{
			name: "Public",
			color: "#16a34a",
			description: "Approved for public release"
		}
	];
}
/** Frozen copy of a model. Object ids are kept so Compare can track renames against it. */
function createBaseline(model, label, at) {
	const copy = clone(model);
	copy.id = uid();
	copy.name = label;
	copy.baselineOf = model.baselineOf ?? model.id;
	copy.baselineAt = at;
	for (const s of copy.submodels) s.id = uid();
	return copy;
}
function createModel(kind, name, platform) {
	return {
		id: uid(),
		name,
		kind,
		platform: kind === "physical" ? platform ?? "sqlserver" : void 0,
		notation: "ie",
		entities: [],
		relationships: [],
		submodels: [{
			id: uid(),
			name: "Main Model",
			isMain: true,
			entityIds: [],
			positions: {}
		}]
	};
}
function createDocument(name = "Untitled") {
	return {
		format: "modeler-dm",
		version: 1,
		name,
		models: [createModel("logical", "Logical")],
		domains: defaultDomains(),
		naming: {
			...DEFAULT_NAMING,
			abbreviations: DEFAULT_NAMING.abbreviations.map((a) => ({ ...a }))
		},
		glossary: [],
		tags: defaultTags(),
		mappings: []
	};
}
var mainSubmodel = (model) => model.submodels.find((s) => s.isMain) ?? model.submodels[0];
var findEntity = (model, id) => model.entities.find((e) => e.id === id);
function submodelEntities(model, sub) {
	if (sub.isMain) return model.entities;
	const ids = new Set(sub.entityIds);
	return model.entities.filter((e) => ids.has(e.id));
}
/** Ids of every attribute that is the child side of a relationship (foreign key columns). */
function fkAttrIds(model) {
	const out = /* @__PURE__ */ new Set();
	for (const r of model.relationships) for (const p of r.pairs) out.add(p.childAttrId);
	return out;
}
/** Ids of entities that are the child of an identifying relationship (dependent entities). */
function dependentEntityIds(model) {
	const out = /* @__PURE__ */ new Set();
	for (const r of model.relationships) if (r.type === "identifying") out.add(r.childId);
	return out;
}
function newAttribute(entity, model, patch = {}) {
	const base = model.kind === "physical" ? "column" : "Attribute";
	const type = convertType({
		dataType: "VARCHAR",
		length: 50
	}, void 0, model.platform);
	return {
		id: uid(),
		name: uniqueName(base, entity.attributes.map((a) => a.name), model.kind === "physical" ? "_" : " "),
		dataType: type.dataType,
		length: type.length,
		scale: type.scale,
		nullable: true,
		isPK: false,
		...patch
	};
}
function addEntity(model, submodelId, pos, kind = "table", name) {
	const base = name ?? (kind === "view" ? "View" : model.kind === "physical" ? "Table" : "Entity");
	const entity = {
		id: uid(),
		kind,
		name: name ? uniqueName(base, model.entities.map((e) => e.name), "_") : numberedName(base, model.entities.map((e) => e.name)),
		attributes: [],
		indexes: []
	};
	if (kind === "view") entity.viewSql = "SELECT 1 AS placeholder";
	model.entities.push(entity);
	const main = mainSubmodel(model);
	main.positions[entity.id] = { ...pos };
	const sub = model.submodels.find((s) => s.id === submodelId);
	if (sub && !sub.isMain) {
		sub.entityIds.push(entity.id);
		sub.positions[entity.id] = { ...pos };
	}
	return entity;
}
function numberedName(base, existing) {
	const taken = new Set(existing.map((n) => n.toLowerCase()));
	for (let i = 1;; i++) if (!taken.has(`${base}${i}`.toLowerCase())) return `${base}${i}`;
}
/** Follows foreign key pairs upward to the attribute a (possibly migrated) attribute originates from. */
function rootAttr(model, entityId, attrId) {
	let e = entityId;
	let a = attrId;
	for (let i = 0; i < 64; i++) {
		const r = model.relationships.find((x) => x.childId === e && x.pairs.some((p) => p.childAttrId === a));
		const p = r?.pairs.find((x) => x.childAttrId === a);
		if (!r || !p || r.parentId === e && p.parentAttrId === a) break;
		e = r.parentId;
		a = p.parentAttrId;
	}
	return `${e}:${a}`;
}
function removeAttr(entity, attrId) {
	const i = entity.attributes.findIndex((a) => a.id === attrId);
	if (i >= 0) entity.attributes.splice(i, 1);
	for (const ix of entity.indexes) {
		ix.attributeIds = ix.attributeIds.filter((x) => x !== attrId);
		if (ix.includeIds) ix.includeIds = ix.includeIds.filter((x) => x !== attrId);
	}
	entity.indexes = entity.indexes.filter((ix) => ix.attributeIds.length > 0);
}
/** Relationships (other than `exceptId`) that use this child attribute as a foreign key column. */
function pairUsers(model, childId, attrId, exceptId) {
	return model.relationships.filter((r) => r.id !== exceptId && r.childId === childId && r.pairs.some((p) => p.childAttrId === attrId));
}
function dropPairs(model, r, child) {
	const pairs = r.pairs;
	r.pairs = [];
	for (const p of pairs) if (p.migrated && pairUsers(model, child.id, p.childAttrId, r.id).length === 0) removeAttr(child, p.childAttrId);
}
/** True when making parent -> child identifying would create a cycle of identifying relationships. */
function wouldCycle(model, parentId, childId, ignoreRelId) {
	if (parentId === childId) return true;
	const seen = /* @__PURE__ */ new Set([childId]);
	const stack = [childId];
	while (stack.length) {
		const cur = stack.pop();
		for (const r of model.relationships) {
			if (r.id === ignoreRelId || r.type !== "identifying" || r.parentId !== cur) continue;
			if (r.childId === parentId) return true;
			if (!seen.has(r.childId)) {
				seen.add(r.childId);
				stack.push(r.childId);
			}
		}
	}
	return false;
}
/**
* Keeps foreign key attributes consistent with parent primary keys:
* propagates new key attributes, removes stale ones, aligns names (unless role-named),
* data types, key membership (identifying) and nullability (optional vs mandatory).
* Idempotent; safe to call after any change.
*/
function syncForeignKeys(model) {
	const ents = new Map(model.entities.map((e) => [e.id, e]));
	if (model.relationships.some((r) => !ents.has(r.parentId) || !ents.has(r.childId))) model.relationships = model.relationships.filter((r) => ents.has(r.parentId) && ents.has(r.childId));
	if (model.clusters) {
		const clusters = new Map(model.clusters.map((c) => [c.id, c]));
		for (const r of model.relationships) {
			if (!r.clusterId) continue;
			const c = clusters.get(r.clusterId);
			if (!c || c.supertypeId !== r.parentId || r.type !== "identifying" || model.kind === "physical") r.clusterId = void 0;
		}
		const used = new Set(model.relationships.map((r) => r.clusterId));
		if (model.clusters.some((c) => !ents.has(c.supertypeId) || !used.has(c.id))) model.clusters = model.clusters.filter((c) => ents.has(c.supertypeId) && used.has(c.id));
		for (const c of model.clusters) if (c.discriminatorAttrId && !ents.get(c.supertypeId).attributes.some((a) => a.id === c.discriminatorAttrId)) c.discriminatorAttrId = void 0;
		if (!model.clusters.length) model.clusters = void 0;
	}
	const maxPass = model.entities.length + 3;
	for (let pass = 0; pass < maxPass; pass++) {
		let changed = false;
		for (const r of model.relationships) {
			const parent = ents.get(r.parentId);
			const child = ents.get(r.childId);
			if (r.type === "many-to-many" || parent.kind === "view" || child.kind === "view") {
				if (r.pairs.length) {
					dropPairs(model, r, child);
					changed = true;
				}
				continue;
			}
			const pk = parent.attributes.filter((a) => a.isPK);
			for (let i = r.pairs.length - 1; i >= 0; i--) {
				const p = r.pairs[i];
				const parentOk = pk.some((a) => a.id === p.parentAttrId);
				const ca = child.attributes.find((a) => a.id === p.childAttrId);
				if (parentOk && ca) continue;
				r.pairs.splice(i, 1);
				changed = true;
				if (ca && p.migrated && pairUsers(model, child.id, ca.id, r.id).length === 0) removeAttr(child, ca.id);
			}
			const recursive = parent.id === child.id;
			for (const pa of pk) {
				let pair = r.pairs.find((p) => p.parentAttrId === pa.id);
				if (!pair) {
					let ca;
					let migrated = true;
					const sameName = recursive ? void 0 : child.attributes.find((a) => a.name.toLowerCase() === pa.name.toLowerCase());
					if (sameName) {
						const users = pairUsers(model, child.id, sameName.id);
						if (users.length === 0 ? !sameName.isPK || rootAttr(model, parent.id, pa.id) === `${child.id}:${sameName.id}` : !users.some((u) => u.parentId === r.parentId) && rootAttr(model, child.id, sameName.id) === rootAttr(model, parent.id, pa.id)) {
							ca = sameName;
							migrated = users.length > 0;
						}
					}
					if (!ca) {
						const wanted = recursive ? `Parent_${pa.name}` : sameName ? `${parent.name}_${pa.name}` : pa.name;
						ca = {
							id: uid(),
							name: uniqueName(wanted, child.attributes.map((a) => a.name), "_"),
							dataType: pa.dataType,
							length: pa.length,
							scale: pa.scale,
							nullable: true,
							isPK: false
						};
						if (r.type === "identifying") {
							let at = -1;
							child.attributes.forEach((a, idx) => {
								if (a.isPK) at = idx;
							});
							child.attributes.splice(at + 1, 0, ca);
						} else child.attributes.push(ca);
					}
					pair = {
						parentAttrId: pa.id,
						childAttrId: ca.id,
						migrated,
						roleNamed: ca.name !== pa.name
					};
					r.pairs.push(pair);
					changed = true;
				}
				const childAttrId = pair.childAttrId;
				const ca = child.attributes.find((a) => a.id === childAttrId);
				if (!pair.roleNamed && ca.name !== pa.name) {
					if (child.attributes.some((a) => a.id !== ca.id && a.name.toLowerCase() === pa.name.toLowerCase())) pair.roleNamed = true;
					else ca.name = pa.name;
					changed = true;
				}
				if (ca.dataType !== pa.dataType || ca.length !== pa.length || ca.scale !== pa.scale) {
					ca.dataType = pa.dataType;
					ca.length = pa.length;
					ca.scale = pa.scale;
					changed = true;
				}
				if (r.type === "identifying" && !ca.isPK) {
					ca.isPK = true;
					changed = true;
				}
			}
		}
		if (!changed) break;
	}
	for (const e of model.entities) {
		const rels = model.relationships.filter((r) => r.childId === e.id && r.pairs.length > 0);
		for (const a of e.attributes) {
			const users = rels.filter((r) => r.pairs.some((p) => p.childAttrId === a.id));
			if (users.length) {
				const nullable = !(a.isPK || users.some((r) => r.type === "identifying" || !r.optional));
				if (a.nullable !== nullable) a.nullable = nullable;
			} else if (a.isPK && a.nullable) a.nullable = false;
		}
	}
}
function addRelationship(model, parentId, childId, type, optional = false) {
	const parent = findEntity(model, parentId);
	const child = findEntity(model, childId);
	if (!parent || !child) return {
		relationship: null,
		note: "Entity not found."
	};
	if (parent.kind === "view" || child.kind === "view") return {
		relationship: null,
		note: "Views cannot take part in relationships."
	};
	let note;
	if (type === "many-to-many" && model.kind === "physical") return {
		relationship: null,
		note: "Many-to-many relationships exist only in logical models."
	};
	if (type === "identifying" && wouldCycle(model, parentId, childId)) {
		type = "non-identifying";
		optional = parentId === childId;
		note = parentId === childId ? "A recursive relationship cannot be identifying; created as non-identifying optional." : "Identifying here would create a key cycle; created as non-identifying.";
	}
	if (parentId === childId && type === "non-identifying") optional = true;
	const base = model.kind === "physical" ? `FK_${child.name}_${parent.name}` : `${parent.name}_${child.name}`;
	const rel = {
		id: uid(),
		name: uniqueName(base, model.relationships.map((r) => r.name), "_"),
		parentId,
		childId,
		type,
		optional: type === "non-identifying" ? optional : false,
		cardinality: "zero-or-more",
		onDelete: "NO ACTION",
		onUpdate: "NO ACTION",
		pairs: []
	};
	model.relationships.push(rel);
	syncForeignKeys(model);
	if (type !== "many-to-many" && !parent.attributes.some((a) => a.isPK)) note = `${parent.name} has no primary key yet; foreign keys appear once it has one.`;
	return {
		relationship: model.relationships.find((r) => r.id === rel.id) ?? rel,
		note
	};
}
function deleteRelationship(model, relId) {
	const i = model.relationships.findIndex((r) => r.id === relId);
	if (i < 0) return;
	const r = model.relationships[i];
	const pairs = r.pairs.map((p) => ({ ...p }));
	const childId = r.childId;
	model.relationships.splice(i, 1);
	for (const s of model.submodels) if (s.bends) delete s.bends[relId];
	const child = findEntity(model, childId);
	if (child) {
		for (const p of pairs) if (p.migrated && pairUsers(model, childId, p.childAttrId).length === 0) removeAttr(child, p.childAttrId);
	}
	syncForeignKeys(model);
}
/** Returns an explanatory note when the requested type could not be applied. */
function updateRelationship(model, relId, patch) {
	const r = model.relationships.find((x) => x.id === relId);
	if (!r) return void 0;
	let note;
	const { type, ...rest } = patch;
	Object.assign(r, rest);
	if (type && type !== r.type) {
		if (type === "identifying" && wouldCycle(model, r.parentId, r.childId, r.id)) note = "Identifying would create a key cycle; type left unchanged.";
		else if (type === "many-to-many" && model.kind === "physical") note = "Many-to-many relationships exist only in logical models.";
		else {
			if (r.type === "identifying") {
				const child = findEntity(model, r.childId);
				for (const p of r.pairs) {
					const others = pairUsers(model, r.childId, p.childAttrId, r.id).some((u) => u.type === "identifying");
					const a = child?.attributes.find((x) => x.id === p.childAttrId);
					if (a && p.migrated && !others) a.isPK = false;
				}
			}
			r.type = type;
		}
	}
	if (r.type !== "non-identifying") r.optional = false;
	if (r.parentId === r.childId && r.type === "non-identifying") r.optional = true;
	syncForeignKeys(model);
	return note;
}
function deleteEntities(model, ids) {
	const kill = new Set(ids);
	for (const r of model.relationships.filter((x) => kill.has(x.parentId) || kill.has(x.childId))) deleteRelationship(model, r.id);
	model.entities = model.entities.filter((e) => !kill.has(e.id));
	for (const s of model.submodels) {
		s.entityIds = s.entityIds.filter((id) => !kill.has(id));
		for (const id of ids) delete s.positions[id];
	}
	syncForeignKeys(model);
}
/** Replaces an entity with an edited copy (same id) and re-syncs keys. */
function replaceEntity(model, updated) {
	const i = model.entities.findIndex((e) => e.id === updated.id);
	if (i < 0) return;
	const before = model.entities[i];
	const oldNames = new Map(before.attributes.map((a) => [a.id, a.name]));
	const others = model.entities.filter((e) => e.id !== updated.id).map((e) => e.name);
	const next = {
		...clone(updated),
		name: uniqueName(updated.name.trim() || before.name, others, "_")
	};
	model.entities[i] = next;
	const parentAttr = (parentId, attrId) => findEntity(model, parentId)?.attributes.find((a) => a.id === attrId);
	for (const r of model.relationships) {
		if (r.childId !== next.id) continue;
		for (const p of r.pairs) {
			const a = next.attributes.find((x) => x.id === p.childAttrId);
			if (!a) continue;
			if (oldNames.get(a.id) !== a.name) p.roleNamed = a.name !== parentAttr(r.parentId, p.parentAttrId)?.name;
		}
	}
	syncForeignKeys(model);
}
function duplicateEntities(model, submodelId, ids) {
	const sub = model.submodels.find((s) => s.id === submodelId) ?? mainSubmodel(model);
	const main = mainSubmodel(model);
	const created = [];
	for (const id of ids) {
		const src = findEntity(model, id);
		if (!src) continue;
		const attrMap = /* @__PURE__ */ new Map();
		const copy = {
			...src,
			id: uid(),
			name: uniqueName(`${src.name}_copy`, model.entities.map((e) => e.name), "_"),
			sourceId: void 0,
			attributes: src.attributes.map((a) => {
				const na = {
					...a,
					id: uid(),
					sourceId: void 0
				};
				attrMap.set(a.id, na.id);
				return na;
			}),
			indexes: src.indexes.map((ix) => ({
				...ix,
				id: uid(),
				attributeIds: ix.attributeIds.map((x) => attrMap.get(x)),
				...ix.includeIds ? { includeIds: ix.includeIds.map((x) => attrMap.get(x)) } : {}
			}))
		};
		model.entities.push(copy);
		const p = sub.positions[id] ?? main.positions[id] ?? {
			x: 0,
			y: 0
		};
		const np = {
			x: p.x + 30,
			y: p.y + 30
		};
		main.positions[copy.id] = { ...np };
		if (!sub.isMain) {
			sub.entityIds.push(copy.id);
			sub.positions[copy.id] = { ...np };
		}
		created.push(copy.id);
	}
	return created;
}
function addSubmodel(model, name, entityIds) {
	const main = mainSubmodel(model);
	const sub = {
		id: uid(),
		name: uniqueName(name.trim() || "Submodel", model.submodels.map((s) => s.name), " "),
		isMain: false,
		entityIds: [...entityIds],
		positions: {}
	};
	for (const id of entityIds) sub.positions[id] = { ...main.positions[id] ?? {
		x: 0,
		y: 0
	} };
	model.submodels.push(sub);
	return sub;
}
function setSubmodelEntities(model, submodelId, name, entityIds) {
	const sub = model.submodels.find((s) => s.id === submodelId);
	if (!sub || sub.isMain) return;
	const main = mainSubmodel(model);
	sub.name = name.trim() || sub.name;
	const keep = new Set(entityIds);
	for (const id of Object.keys(sub.positions)) if (!keep.has(id)) delete sub.positions[id];
	for (const id of entityIds) if (!sub.positions[id]) sub.positions[id] = { ...main.positions[id] ?? {
		x: 0,
		y: 0
	} };
	sub.entityIds = [...entityIds];
}
/** Pushes domain settings to every attribute bound to a domain. */
function applyDomains(doc) {
	const byId = new Map(doc.domains.map((d) => [d.id, d]));
	for (const model of doc.models) {
		const fk = fkAttrIds(model);
		for (const e of model.entities) for (const a of e.attributes) {
			if (!a.domainId) continue;
			const d = byId.get(a.domainId);
			if (!d) {
				a.domainId = void 0;
				continue;
			}
			if (fk.has(a.id)) continue;
			const t = convertType(d, void 0, model.platform);
			a.dataType = t.dataType;
			a.length = t.length;
			a.scale = t.scale;
			if (!a.isPK) a.nullable = d.nullable;
			a.defaultValue = d.defaultValue;
		}
		syncForeignKeys(model);
	}
}
/** Converts every column type of a physical model to another platform. */
function convertModelPlatform(model, platform) {
	if (model.kind !== "physical" || model.platform === platform) return;
	for (const e of model.entities) for (const a of e.attributes) {
		const t = convertType(a, model.platform, platform);
		a.dataType = t.dataType;
		a.length = t.length;
		a.scale = t.scale;
	}
	model.platform = platform;
	syncForeignKeys(model);
}
// src/core/compare.ts
var PHASES = [
	"dropFK",
	"dropCheck",
	"dropIndex",
	"dropView",
	"dropTable",
	"renameTable",
	"renameColumn",
	"addTable",
	"addColumn",
	"alterColumn",
	"changePK",
	"dropColumn",
	"addIndex",
	"addCheck",
	"addFK",
	"addView",
	"replaceView"
];
function sortOps(ops) {
	return [...ops].sort((a, b) => PHASES.indexOf(a.kind) - PHASES.indexOf(b.kind));
}
function describeOp(op) {
	switch (op.kind) {
		case "addTable": return `Create table ${op.entity.name} (${op.entity.attributes.length} columns)`;
		case "dropTable": return `Drop table ${op.table.name}`;
		case "renameTable": return `Rename table ${op.table.name} to ${op.newName}`;
		case "addColumn": return `${op.table.name}: add column ${op.column.name} ${formatType(op.column)}`;
		case "dropColumn": return `${op.table.name}: drop column ${op.column}`;
		case "renameColumn": return `${op.table.name}: rename column ${op.column} to ${op.newName}`;
		case "alterColumn": {
			const parts = [];
			if (op.changes.includes("type")) parts.push(`type ${formatType(op.from)} -> ${formatType(op.to)}`);
			if (op.changes.includes("null")) parts.push(op.to.nullable ? "NOT NULL -> NULL" : "NULL -> NOT NULL");
			if (op.changes.includes("default")) parts.push(`default ${op.from.defaultValue ?? "(none)"} -> ${op.to.defaultValue ?? "(none)"}`);
			if (op.changes.includes("identity")) parts.push(op.to.identity ? "identity added" : "identity removed");
			return `${op.table.name}.${op.from.name}: ${parts.join("; ")}`;
		}
		case "changePK": return `${op.table.name}: primary key (${op.from.join(", ") || "none"}) -> (${op.to.join(", ") || "none"})`;
		case "addIndex": return `${op.table.name}: add ${op.index.unique ? "unique " : ""}${op.index.kind ? op.index.kind + " " : ""}index ${op.index.name} (${op.index.cols.join(", ")})${op.index.where ? " where " + op.index.where : ""}`;
		case "dropIndex": return `${op.table.name}: drop index ${op.index.name} (${op.index.cols.join(", ")})`;
		case "addFK": return `${op.fk.child.name}: add foreign key ${op.fk.name} (${op.fk.childCols.join(", ")}) -> ${op.fk.parent.name}`;
		case "dropFK": return `${op.fk.child.name}: drop foreign key ${op.fk.name} (${op.fk.childCols.join(", ")}) -> ${op.fk.parent.name}`;
		case "addCheck": return `${op.table.name}: add check ${op.name} (${op.expression})`;
		case "dropCheck": return `${op.table.name}: drop check ${op.name} (${op.expression})`;
		case "addView": return `Create view ${op.view.name}`;
		case "replaceView": return `Replace view ${op.view.name} (SQL changed)`;
		case "dropView": return `Drop view ${op.table.name}`;
	}
}
/** Pairs objects of two lists: first by generation link (ids), then by case-insensitive name. */
function matchUp(src, tgt) {
	const byId = new Map(tgt.map((t) => [t.id, t]));
	const bySource = /* @__PURE__ */ new Map();
	const byName = /* @__PURE__ */ new Map();
	for (const t of tgt) {
		if (t.sourceId && !bySource.has(t.sourceId)) bySource.set(t.sourceId, t);
		if (!byName.has(lc(t.name))) byName.set(lc(t.name), t);
	}
	const used = /* @__PURE__ */ new Set();
	const pairs = [];
	const pending = [];
	for (const s of src) {
		const linked = byId.get(s.id) ?? bySource.get(s.id) ?? (s.sourceId ? byId.get(s.sourceId) ?? bySource.get(s.sourceId) : void 0);
		if (linked && !used.has(linked)) {
			used.add(linked);
			pairs.push([
				s,
				linked,
				true
			]);
		} else pending.push(s);
	}
	const onlySrc = [];
	for (const s of pending) {
		const named = byName.get(lc(s.name));
		if (named && !used.has(named)) {
			used.add(named);
			pairs.push([
				s,
				named,
				false
			]);
		} else onlySrc.push(s);
	}
	return {
		pairs,
		onlySrc,
		onlyTgt: tgt.filter((t) => !used.has(t))
	};
}
/**
* Normal form of an expression for comparison. Database servers hand SQL back rewritten:
* extra parentheses, explicit casts, LIKE as ~~, other spacing and case. Those are removed so
* that a model can be compared with a live catalog; operator precedence is not analysed.
*/
var squash = (text) => text.replace(/::\s*(character varying|double precision|bit varying|time(stamp)? with(out)? time zone|"?[a-z_][a-z0-9_]*"?)(\(\d+(,\s*\d+)?\))?(\[\])?/gi, "").replace(/!~~/g, " not like ").replace(/~~/g, " like ").replace(/[\s()]+/g, "").replace(/;+$/, "").toLowerCase().replace(/=anyarray\[([^\]]*)\]/g, "in$1").replace(/<>allarray\[([^\]]*)\]/g, "notin$1");
var sameDefault = (a, b) => squash(a ?? "") === squash(b ?? "");
var fkSig = (fk) => lc(`${fk.child.name}(${fk.childCols.join(",")})>${fk.parent.name}(${fk.parentCols.join(",")})`);
/** Identity of an index for comparison. With a platform, only what that platform can create counts. */
var ixSig = (index, platform) => {
	const ix = platform ? effectiveIndex(platform, index) : index;
	return lc(`${ix.unique ? "u" : "i"}${ix.kind ?? ""}(${ix.cols.join(",")})[${[...ix.include ?? []].sort().join(",")}]`) + squash(ix.where ?? "");
};
/**
* Compares two models and returns the operations that turn `target` into `source`.
* `rename` maps a source name to a target-style name for objects that only exist in the
* source (used when the source is logical and the target physical).
*/
function compareModels(source, target, rename = (n) => n) {
	const sp = source.kind === "physical" ? source.platform : void 0;
	const tp = target.kind === "physical" ? target.platform : void 0;
	const bothPhysical = !!sp && !!tp;
	const ops = [];
	const eName = /* @__PURE__ */ new Map();
	const aName = /* @__PURE__ */ new Map();
	const logicalKey = (a, p) => {
		const l = convertType(a, p, void 0);
		return `${l.dataType.toUpperCase().replace(/^NUMERIC$/, "DECIMAL")}|${l.length ?? ""}|${l.length === void 0 ? "" : l.scale ?? 0}`;
	};
	const typeEqual = (s, t) => sameType(convertType(s, sp, tp), t) || sameType(convertType(t, tp, sp), s) || logicalKey(s, sp) === logicalKey(t, tp);
	const project = (s, name) => {
		const type = convertType(s, sp, tp);
		return {
			...s,
			name,
			dataType: type.dataType,
			length: type.length,
			scale: type.scale,
			identity: tp ? s.identity : void 0
		};
	};
	const tables = matchUp(source.entities.filter((e) => e.kind === "table"), target.entities.filter((e) => e.kind === "table"));
	for (const s of tables.onlySrc) {
		const name = rename(s.name);
		eName.set(s.id, name);
		const attributes = s.attributes.map((a) => {
			const n = rename(a.name);
			aName.set(a.id, n);
			return project(a, n);
		});
		ops.push({
			kind: "addTable",
			entity: {
				...s,
				name,
				attributes,
				indexes: s.indexes.map((ix) => ({ ...ix }))
			}
		});
		for (const ix of s.indexes) {
			const info = indexInfo({
				...s,
				attributes
			}, ix);
			if (info.cols.length) ops.push({
				kind: "addIndex",
				table: {
					schema: s.schema,
					name
				},
				index: info
			});
		}
	}
	for (const t of tables.onlyTgt) ops.push({
		kind: "dropTable",
		table: {
			schema: t.schema,
			name: t.name
		}
	});
	for (const [s, t, linked] of tables.pairs) {
		const tableRef = {
			schema: t.schema,
			name: t.name
		};
		let nowName = t.name;
		if (linked && bothPhysical && lc(s.name) !== lc(t.name)) {
			ops.push({
				kind: "renameTable",
				table: tableRef,
				newName: s.name
			});
			nowName = s.name;
		}
		eName.set(s.id, nowName);
		const after = {
			schema: t.schema,
			name: nowName
		};
		const cols = matchUp(s.attributes, t.attributes);
		const tgtColNow = /* @__PURE__ */ new Map();
		for (const a of t.attributes) tgtColNow.set(a.id, a.name);
		for (const sa of cols.onlySrc) {
			const n = uniqueName(rename(sa.name), t.attributes.map((a) => a.name), "_");
			aName.set(sa.id, n);
			ops.push({
				kind: "addColumn",
				table: after,
				column: project(sa, n)
			});
		}
		for (const ta of cols.onlyTgt) ops.push({
			kind: "dropColumn",
			table: after,
			column: ta.name
		});
		for (const [sa, ta, colLinked] of cols.pairs) {
			let colName = ta.name;
			if (colLinked && bothPhysical && lc(sa.name) !== lc(ta.name)) {
				ops.push({
					kind: "renameColumn",
					table: after,
					column: ta.name,
					newName: sa.name
				});
				colName = sa.name;
				tgtColNow.set(ta.id, colName);
			}
			aName.set(sa.id, colName);
			const changes = [];
			if (!typeEqual(sa, ta)) changes.push("type");
			if (sa.nullable !== ta.nullable) changes.push("null");
			if (!sameDefault(sa.defaultValue, ta.defaultValue)) changes.push("default");
			if (bothPhysical && !!sa.identity !== !!ta.identity) changes.push("identity");
			if (changes.length) {
				const to = project(sa, colName);
				if (!changes.includes("type")) {
					to.dataType = ta.dataType;
					to.length = ta.length;
					to.scale = ta.scale;
				}
				ops.push({
					kind: "alterColumn",
					table: after,
					from: {
						...ta,
						name: colName
					},
					to,
					changes
				});
			}
		}
		const srcPk = s.attributes.filter((a) => a.isPK).map((a) => aName.get(a.id));
		const tgtPk = t.attributes.filter((a) => a.isPK).map((a) => tgtColNow.get(a.id));
		if (srcPk.map(lc).join(",") !== tgtPk.map(lc).join(",")) {
			const defaultPk = tp === "postgres" && !t.pkName ? `${t.name}_pkey` : pkName(t);
			ops.push({
				kind: "changePK",
				table: after,
				pkName: defaultPk,
				from: tgtPk,
				to: srcPk
			});
		}
		const srcIx = s.indexes.map((ix) => {
			return {
				...indexInfo(s, ix),
				cols: ix.attributeIds.map((id) => aName.get(id)).filter((n) => !!n)
			};
		});
		const tgtIx = t.indexes.map((ix) => ({
			...indexInfo(t, ix),
			cols: ix.attributeIds.map((id) => tgtColNow.get(id)).filter((n) => !!n)
		}));
		const tgtSigs = new Set(tgtIx.map((ix) => ixSig(ix, tp)));
		const srcSigs = new Set(srcIx.map((ix) => ixSig(ix, tp)));
		for (const ix of srcIx) if (ix.cols.length && !tgtSigs.has(ixSig(ix, tp))) ops.push({
			kind: "addIndex",
			table: after,
			index: tp ? effectiveIndex(tp, ix) : ix
		});
		for (const ix of tgtIx) if (ix.cols.length && !srcSigs.has(ixSig(ix, tp))) ops.push({
			kind: "dropIndex",
			table: after,
			index: ix
		});
		const srcChecks = new Set((s.checks ?? []).map((c) => squash(c.expression)));
		const tgtChecks = new Set((t.checks ?? []).map((c) => squash(c.expression)));
		for (const c of s.checks ?? []) if (!tgtChecks.has(squash(c.expression))) ops.push({
			kind: "addCheck",
			table: after,
			name: c.name,
			expression: c.expression
		});
		for (const c of t.checks ?? []) if (!srcChecks.has(squash(c.expression))) ops.push({
			kind: "dropCheck",
			table: after,
			name: c.name,
			expression: c.expression
		});
	}
	const views = matchUp(source.entities.filter((e) => e.kind === "view"), target.entities.filter((e) => e.kind === "view"));
	for (const v of views.onlySrc) ops.push({
		kind: "addView",
		view: v
	});
	for (const v of views.onlyTgt) ops.push({
		kind: "dropView",
		table: {
			schema: v.schema,
			name: v.name
		}
	});
	const replaced = /* @__PURE__ */ new Set();
	for (const [sv, tv] of views.pairs) if (squash(viewBody(sv)) !== squash(viewBody(tv))) {
		ops.push({
			kind: "replaceView",
			view: {
				...sv,
				name: tv.name,
				schema: tv.schema
			}
		});
		replaced.add(tv);
	}
	if (tp === "postgres" || tp === "redshift") {
		const touched = /* @__PURE__ */ new Set();
		for (const op of ops) {
			if (op.kind === "alterColumn" && op.changes.includes("type") || op.kind === "dropColumn" || op.kind === "dropTable") touched.add(op.table.name);
			if (op.kind === "renameTable") touched.add(op.table.name);
		}
		for (const op of ops) if (op.kind === "renameTable" && touched.has(op.newName)) touched.add(op.table.name);
		const recreate = /* @__PURE__ */ new Set();
		for (const [, tv] of views.pairs) if ([...touched].some((n) => mentions(viewBody(tv), n))) recreate.add(tv);
		for (let grew = true; grew;) {
			grew = false;
			const changing = [
				...recreate,
				...replaced,
				...views.onlyTgt
			];
			for (const [, tv] of views.pairs) {
				if (recreate.has(tv)) continue;
				const dependsOnChanging = changing.some((v) => v !== tv && mentions(viewBody(tv), v.name));
				const replacedUnderDependents = replaced.has(tv) && [...recreate].some((v) => mentions(viewBody(v), tv.name));
				if (dependsOnChanging || replacedUnderDependents) {
					recreate.add(tv);
					grew = true;
				}
			}
		}
		for (const [sv, tv] of views.pairs) {
			if (!recreate.has(tv)) continue;
			const i = ops.findIndex((op) => op.kind === "replaceView" && op.view.id === sv.id);
			if (i >= 0) ops.splice(i, 1);
			ops.push({
				kind: "dropView",
				table: {
					schema: tv.schema,
					name: tv.name
				}
			});
			ops.push({
				kind: "addView",
				view: {
					...sv,
					name: tv.name,
					schema: tv.schema
				}
			});
		}
	}
	const tgtViewOrder = viewOrder(target.entities.filter((e) => e.kind === "view")).map((v) => lc(v.name));
	const srcViewOrder = viewOrder(source.entities.filter((e) => e.kind === "view")).map((v) => v.id);
	const dropViews = ops.filter((op) => op.kind === "dropView").sort((a, b) => tgtViewOrder.indexOf(lc(b.table.name)) - tgtViewOrder.indexOf(lc(a.table.name)));
	const addViews = ops.filter((op) => op.kind === "addView").sort((a, b) => srcViewOrder.indexOf(a.view.id) - srcViewOrder.indexOf(b.view.id));
	const others = ops.filter((op) => op.kind !== "dropView" && op.kind !== "addView");
	ops.length = 0;
	ops.push(...others, ...dropViews, ...addViews);
	const projectFk = (r) => {
		const fk = fkInfo(source, r);
		if (!fk) return null;
		const parent = source.entities.find((e) => e.id === r.parentId);
		const child = source.entities.find((e) => e.id === r.childId);
		const parentCols = [];
		const childCols = [];
		for (const pa of parent.attributes) {
			const pair = r.pairs.find((p) => p.parentAttrId === pa.id);
			if (!pair) continue;
			const pn = aName.get(pa.id);
			const cn = aName.get(pair.childAttrId);
			if (!pn || !cn) return null;
			parentCols.push(pn);
			childCols.push(cn);
		}
		return {
			...fk,
			name: rename(r.name),
			parent: {
				schema: parent.schema,
				name: eName.get(parent.id) ?? parent.name
			},
			child: {
				schema: child.schema,
				name: eName.get(child.id) ?? child.name
			},
			parentCols,
			childCols
		};
	};
	const renamedTables = /* @__PURE__ */ new Map();
	const renamedCols = /* @__PURE__ */ new Map();
	for (const op of ops) {
		if (op.kind === "renameTable") renamedTables.set(lc(op.table.name), op.newName);
		if (op.kind === "renameColumn") renamedCols.set(lc(`${op.table.name}.${op.newName}`), op.column);
	}
	const srcFks = source.relationships.map(projectFk).filter((f) => !!f);
	const tgtFks = target.relationships.map((r) => fkInfo(target, r)).filter((f) => !!f);
	const tgtSigAfter = (fk) => {
		const child = renamedTables.get(lc(fk.child.name)) ?? fk.child.name;
		const parent = renamedTables.get(lc(fk.parent.name)) ?? fk.parent.name;
		const fwd = (table, col) => {
			for (const [key, oldName] of renamedCols) if (lc(oldName) === lc(col) && key.startsWith(lc(table) + ".")) return key.slice(lc(table).length + 1);
			return col;
		};
		return lc(`${child}(${fk.childCols.map((c) => fwd(child, c)).join(",")})>${parent}(${fk.parentCols.map((c) => fwd(parent, c)).join(",")})`);
	};
	const srcSigs = new Set(srcFks.map(fkSig));
	const tgtSigs = new Set(tgtFks.map(tgtSigAfter));
	for (const fk of srcFks) if (!tgtSigs.has(fkSig(fk))) ops.push({
		kind: "addFK",
		fk
	});
	for (const fk of tgtFks) if (!srcSigs.has(tgtSigAfter(fk))) ops.push({
		kind: "dropFK",
		fk
	});
	return sortOps(ops);
}
function alterColumnSql(sql, op, script) {
	const p = sql.platform;
	const t = sql.qn(op.table);
	const c = sql.q(op.to.name);
	const type = formatType(op.to);
	const has = (x) => op.changes.includes(x);
	const nullSql = op.to.nullable ? "NULL" : "NOT NULL";
	const where = `${op.table.name}.${op.to.name}`;
	if (has("identity")) script.comment(`${where}: identity change must be applied manually (column rebuild).`);
	switch (p) {
		case "fabric":
			script.comment(`${where}: Fabric Warehouse supports ALTER COLUMN only in preview; rebuild the table (CTAS) to change ${op.changes.join(", ")}.`);
			break;
		case "teradata":
			if (has("type")) script.add(`ALTER TABLE ${t} ADD ${c} ${type}`);
			if (has("null")) script.add(`ALTER TABLE ${t} ADD ${c} ${nullSql}`);
			if (has("default")) script.add(`ALTER TABLE ${t} ADD ${c} DEFAULT ${op.to.defaultValue ?? "NULL"}`);
			break;
		case "db2":
			if (has("type")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DATA TYPE ${type}`);
			if (has("null")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? "DROP" : "SET"} NOT NULL`);
			if (has("default")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : "DROP DEFAULT"}`);
			break;
		case "hana":
			script.add(`ALTER TABLE ${t} ALTER (${c} ${type}${op.to.defaultValue ? ` DEFAULT ${op.to.defaultValue}` : ""} ${nullSql})`);
			break;
		case "sqlserver":
		case "synapse":
			if (has("type") || has("null")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${type} ${nullSql}`);
			if (has("default")) {
				if (op.from.defaultValue) script.comment(`${where}: drop the existing default constraint first (its name is system-generated).`);
				if (op.to.defaultValue) script.add(`ALTER TABLE ${t} ADD DEFAULT ${op.to.defaultValue} FOR ${c}`);
			}
			break;
		case "postgres":
			if (has("type")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
			if (has("null")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? "DROP" : "SET"} NOT NULL`);
			if (has("default")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : "DROP DEFAULT"}`);
			break;
		case "mysql":
			script.add(`ALTER TABLE ${t} MODIFY COLUMN ${columnDef(sql, op.to)}`);
			break;
		case "oracle": {
			const parts = [c];
			if (has("type")) parts.push(type);
			if (has("default")) parts.push(`DEFAULT ${op.to.defaultValue ?? "NULL"}`);
			if (has("null")) parts.push(nullSql);
			if (parts.length > 1) script.add(`ALTER TABLE ${t} MODIFY (${parts.join(" ")})`);
			break;
		}
		case "snowflake":
		case "bigquery":
			if (has("type")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DATA TYPE ${type}`);
			if (has("null")) {
				if (p === "bigquery" && !op.to.nullable) script.comment(`${where}: BigQuery cannot make an existing column NOT NULL; recreate the table.`);
				else script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? "DROP" : "SET"} NOT NULL`);
			}
			if (has("default")) {
				if (!op.to.defaultValue) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} DROP DEFAULT`);
				else if (p === "bigquery") script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DEFAULT ${op.to.defaultValue}`);
				else script.comment(`${where}: Snowflake cannot change a column default in place (wanted: ${op.to.defaultValue}).`);
			}
			break;
		case "redshift":
			if (has("type")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
			if (has("null") || has("default")) script.comment(`${where}: Redshift cannot change nullability or default in place; add a new column, copy, drop, rename.`);
			break;
		case "databricks":
			if (has("type")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
			if (has("null")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? "DROP" : "SET"} NOT NULL`);
			if (has("default")) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : "DROP DEFAULT"}`);
	}
}
/** Renders diff operations as an ALTER script for the target platform. */
function opsToSql(ops, platform, quoteAll = false) {
	const sql = new Sql(platform, quoteAll);
	const script = new Script(platform);
	const p = platform;
	const d = sql.d;
	const tsql = p === "sqlserver" || p === "synapse" || p === "fabric";
	const dotted = (n) => `${n.schema ? n.schema + "." : ""}${n.name}`;
	script.comment(`Alter script (${platform}), ${ops.length} change(s). Review before running.`);
	for (const op of sortOps(ops)) switch (op.kind) {
		case "dropFK":
			if (d.fk === "none") script.comment(`Foreign key ${op.fk.name}: ${platform} has no foreign key constraints.`);
			else script.add(`ALTER TABLE ${sql.qn(op.fk.child)} DROP ${p === "mysql" ? "FOREIGN KEY" : "CONSTRAINT"} ${sql.q(op.fk.name)}`);
			break;
		case "dropCheck":
			if (d.checks === "none") script.comment(`Check ${op.name} on ${op.table.name}: ${platform} has no check constraints.`);
			else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP ${p === "mysql" ? "CHECK" : "CONSTRAINT"} ${sql.q(op.name)}`);
			break;
		case "dropIndex":
			if (d.indexes === "full" || d.indexes === "non-unique" && !op.index.unique) {
				if (tsql || p === "mysql" || p === "teradata") script.add(`DROP INDEX ${sql.q(op.index.name)} ON ${sql.qn(op.table)}`);
				else script.add(`DROP INDEX ${op.table.schema ? sql.q(op.table.schema) + "." : ""}${sql.q(op.index.name)}`);
			} else if (op.index.unique && d.uniqueConstraint !== null) script.add(`ALTER TABLE ${sql.qn(op.table)} DROP CONSTRAINT ${sql.q(op.index.name)}`);
			else script.comment(`Index ${op.index.name} on ${op.table.name}: not supported on ${platform}, nothing to drop.`);
			break;
		case "dropView":
			script.add(dropViewSql(sql, op.table));
			break;
		case "dropTable":
			script.add(dropTableSql(sql, op.table));
			break;
		case "renameTable":
			if (p === "sqlserver" || p === "fabric") script.add(`EXEC sp_rename ${sql.str(dotted(op.table))}, ${sql.str(op.newName)}`);
			else if (p === "teradata" || p === "db2" || p === "hana") script.add(`RENAME TABLE ${sql.qn(op.table)} TO ${sql.q(op.newName)}`);
			else if (p === "synapse") script.add(`RENAME OBJECT ${sql.qn(op.table)} TO ${sql.q(op.newName)}`);
			else if (p === "mysql") script.add(`RENAME TABLE ${sql.qn(op.table)} TO ${sql.qn({
				schema: op.table.schema,
				name: op.newName
			})}`);
			else script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME TO ${sql.q(op.newName)}`);
			break;
		case "renameColumn":
			if (tsql) script.add(`EXEC sp_rename ${sql.str(`${dotted(op.table)}.${op.column}`)}, ${sql.str(op.newName)}, N'COLUMN'`);
			else if (p === "teradata") script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME ${sql.q(op.column)} TO ${sql.q(op.newName)}`);
			else if (p === "hana") script.add(`RENAME COLUMN ${sql.qn(op.table)}.${sql.q(op.column)} TO ${sql.q(op.newName)}`);
			else script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME COLUMN ${sql.q(op.column)} TO ${sql.q(op.newName)}`);
			break;
		case "addTable":
			if (!op.entity.attributes.length) {
				script.comment(`Table ${op.entity.name} has no columns and was skipped.`);
				break;
			}
			script.add(createTable(sql, op.entity));
			if (d.pkByAlter && op.entity.attributes.some((a) => a.isPK)) script.add(addPkSql(sql, op.entity));
			if (d.checks === "alter") for (const c of op.entity.checks ?? []) script.add(addCheckSql(sql, op.entity, c.name, c.expression));
			break;
		case "addColumn": {
			const def = columnDef(sql, op.column);
			if (!op.column.nullable && !op.column.defaultValue && !op.column.identity) script.comment(`${op.table.name}.${op.column.name} is NOT NULL without a default: the next statement fails if the table has rows.`);
			if (tsql || p === "teradata") script.add(`ALTER TABLE ${sql.qn(op.table)} ADD ${def}`);
			else if (p === "oracle" || p === "hana") script.add(`ALTER TABLE ${sql.qn(op.table)} ADD (${def})`);
			else script.add(`ALTER TABLE ${sql.qn(op.table)} ADD COLUMN ${def}`);
			break;
		}
		case "alterColumn":
			alterColumnSql(sql, op, script);
			break;
		case "changePK":
			if (op.from.length) {
				if ([
					"mysql",
					"oracle",
					"snowflake",
					"bigquery",
					"databricks",
					"db2",
					"hana"
				].includes(p)) script.add(`ALTER TABLE ${sql.qn(op.table)} DROP PRIMARY KEY`);
				else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP CONSTRAINT ${sql.q(op.pkName)}`);
			}
			if (op.to.length) script.add(`ALTER TABLE ${sql.qn(op.table)} ADD ${d.pk(sql.q(`PK_${op.table.name}`), sql.cols(op.to))}`);
			break;
		case "dropColumn":
			if (p === "teradata") script.add(`ALTER TABLE ${sql.qn(op.table)} DROP ${sql.q(op.column)}`);
			else if (p === "hana") script.add(`ALTER TABLE ${sql.qn(op.table)} DROP (${sql.q(op.column)})`);
			else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP COLUMN ${sql.q(op.column)}`);
			break;
		case "addIndex": {
			const stmt = createIndexSql(sql, op.table, op.index);
			if (stmt) script.add(stmt);
			else script.comment(`Index ${op.index.name} on ${op.table.name} skipped: not supported on ${platform}.`);
			break;
		}
		case "addCheck": {
			const stmt = addCheckSql(sql, op.table, op.name, op.expression);
			if (stmt) script.add(stmt);
			else script.comment(`Check ${op.name} on ${op.table.name} skipped: not supported on ${platform}.`);
			break;
		}
		case "addFK": {
			const stmt = addFkSql(sql, op.fk);
			if (stmt) script.add(stmt);
			else script.comment(`Foreign key ${op.fk.name} skipped: ${platform} has no foreign key constraints.`);
			break;
		}
		case "addView":
			script.add(createViewSql(sql, op.view));
			break;
		case "replaceView":
			script.add(dropViewSql(sql, op.view));
			script.add(createViewSql(sql, op.view));
	}
	return script.toString();
}
// src/core/governance.ts
function nodeLabel(doc, n, attrId) {
	const model = doc.models.find((m) => m.id === n.modelId);
	const entity = model?.entities.find((e) => e.id === n.entityId);
	const attr = attrId ? entity?.attributes.find((a) => a.id === attrId) : void 0;
	return `${model?.name ?? "?"} / ${entity?.name ?? "?"}${attr ? "." + attr.name : ""}`;
}
/** Mappings whose two ends still exist. */
function validMappings(doc) {
	const has = (modelId, entityId, attrId) => {
		const e = doc.models.find((m) => m.id === modelId)?.entities.find((x) => x.id === entityId);
		return !!e && (!attrId || e.attributes.some((a) => a.id === attrId));
	};
	return doc.mappings.filter((m) => has(m.sourceModelId, m.sourceEntityId, m.sourceAttrId) && has(m.targetModelId, m.targetEntityId, m.targetAttrId));
}
// src/core/exporters.ts
/**
* One CSV cell. Besides quoting, values that a spreadsheet would run as a formula
* (leading = + - @ or control character) get a leading apostrophe: model content is untrusted
* and "CSV injection" is how a hostile definition would reach whoever opens the export.
*/
function csvCell(value) {
	let s = value === void 0 ? "" : String(value);
	if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, "\"\"")}"` : s;
}
var csv = (rows) => "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
/** Data dictionary as CSV (opens in Excel): one row per attribute of every live model. */
function dictionaryCsv(doc) {
	const rows = [[
		"Model",
		"Model type",
		"Platform",
		"Entity",
		"Role",
		"Attribute",
		"Data type",
		"Nullable",
		"Primary key",
		"Foreign key",
		"Default",
		"Domain",
		"Classification",
		"Business term",
		"Owner",
		"Steward",
		"Entity definition",
		"Attribute definition",
		"Masking",
		"Retention",
		"Properties"
	]];
	const props = (...maps) => maps.flatMap((m) => Object.entries(m ?? {}).map(([k, v]) => `${k}=${v}`)).join("; ");
	const domain = new Map(doc.domains.map((d) => [d.id, d.name]));
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	for (const m of doc.models) {
		if (m.baselineOf) continue;
		const fk = fkAttrIds(m);
		for (const e of m.entities) {
			const head = [
				m.name,
				KIND_LABEL[m.kind],
				m.platform ?? "",
				e.schema ? `${e.schema}.${e.name}` : e.name,
				e.role ?? ""
			];
			const tail = [
				e.owner ?? "",
				e.steward ?? "",
				e.definition ?? ""
			];
			if (!e.attributes.length) rows.push([
				...head,
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				(e.tags ?? []).join("; "),
				term.get(e.termId ?? "") ?? "",
				...tail,
				"",
				"",
				e.retention ?? "",
				props(e.props)
			]);
			for (const a of e.attributes) rows.push([
				...head,
				a.name,
				formatType(a),
				a.nullable ? "Y" : "N",
				a.isPK ? "Y" : "",
				fk.has(a.id) ? "Y" : "",
				a.defaultValue ?? "",
				domain.get(a.domainId ?? "") ?? "",
				[...e.tags ?? [], ...a.tags ?? []].join("; "),
				term.get(a.termId ?? e.termId ?? "") ?? "",
				...tail,
				a.definition ?? "",
				a.masking ?? "",
				e.retention ?? "",
				props(e.props, a.props)
			]);
		}
	}
	return csv(rows);
}
/** Source-to-target mapping specification as CSV. */
function stmCsv(doc) {
	const rows = [[
		"Target model",
		"Target entity",
		"Target attribute",
		"Target data type",
		"Source model",
		"Source entity",
		"Source attribute",
		"Source data type",
		"Transformation",
		"Notes",
		"Join",
		"Filter",
		"Assertion"
	]];
	const find = (modelId, entityId, attrId) => {
		const model = doc.models.find((m) => m.id === modelId);
		const entity = model?.entities.find((e) => e.id === entityId);
		const attr = attrId ? entity?.attributes.find((a) => a.id === attrId) : void 0;
		return [
			model?.name,
			entity?.name,
			attr?.name ?? "",
			attr ? formatType(attr) : ""
		];
	};
	for (const mp of validMappings(doc)) rows.push([
		...find(mp.targetModelId, mp.targetEntityId, mp.targetAttrId),
		...find(mp.sourceModelId, mp.sourceEntityId, mp.sourceAttrId),
		mp.expression ?? "",
		mp.notes ?? "",
		mp.join ?? "",
		mp.filter ?? "",
		mp.assertion ?? ""
	]);
	return csv(rows);
}
/** JSON Schema (draft 2020-12): one object definition per table, keyed by table name. */
function jsonSchema(model) {
	const defs = {};
	for (const e of model.entities) {
		if (e.kind !== "table") continue;
		const properties = {};
		const required = [];
		for (const a of e.attributes) {
			const t = convertType(a, model.platform, void 0);
			const base = t.dataType.toUpperCase();
			const p = {};
			if ([
				"INTEGER",
				"SMALLINT",
				"BIGINT",
				"TINYINT"
			].includes(base)) p.type = "integer";
			else if ([
				"DECIMAL",
				"NUMERIC",
				"FLOAT",
				"REAL",
				"DOUBLE",
				"MONEY"
			].includes(base)) p.type = "number";
			else if (base === "BOOLEAN") p.type = "boolean";
			else if (base !== "JSON") {
				p.type = "string";
				if (base === "DATE") p.format = "date";
				else if (base === "TIME") p.format = "time";
				else if ([
					"DATETIME",
					"TIMESTAMP",
					"TIMESTAMPTZ"
				].includes(base)) p.format = "date-time";
				else if (base === "UNIQUEID") p.format = "uuid";
				else if (t.length !== void 0 && t.length > 0 && /CHAR/.test(base)) p.maxLength = t.length;
			}
			if (a.nullable && p.type) p.type = [p.type, "null"];
			if (a.definition) p.description = a.definition;
			if (a.tags?.length) p["x-classification"] = a.tags;
			properties[a.name] = p;
			if (!a.nullable) required.push(a.name);
		}
		const def = {
			type: "object",
			properties,
			additionalProperties: false
		};
		if (required.length) def.required = required;
		if (e.definition) def.description = e.definition;
		defs[e.name] = def;
	}
	return JSON.stringify({
		$schema: "https://json-schema.org/draft/2020-12/schema",
		title: model.name,
		$defs: defs
	}, null, 2) + "\n";
}
/** dbt properties file (schema.yml) with column docs and not_null / unique / relationships tests. */
function dbtSchemaYaml(model) {
	const q = (s) => JSON.stringify(s);
	const lines = [
		"version: 2",
		"",
		"models:"
	];
	for (const e of model.entities) {
		if (e.kind !== "table") continue;
		lines.push(`  - name: ${q(e.name)}`);
		if (e.definition) lines.push(`    description: ${q(e.definition)}`);
		const meta = [];
		if (e.owner) meta.push(`      owner: ${q(e.owner)}`);
		if (e.steward) meta.push(`      steward: ${q(e.steward)}`);
		if (e.tags?.length) meta.push(`      classification: [${e.tags.map(q).join(", ")}]`);
		if (meta.length) lines.push("    meta:", ...meta);
		if (!e.attributes.length) continue;
		lines.push("    columns:");
		const pk = e.attributes.filter((a) => a.isPK);
		const uniqueCols = new Set(e.indexes.filter((ix) => ix.unique && ix.attributeIds.length === 1).map((ix) => ix.attributeIds[0]));
		for (const a of e.attributes) {
			lines.push(`      - name: ${q(a.name)}`);
			if (a.definition) lines.push(`        description: ${q(a.definition)}`);
			lines.push(`        data_type: ${q(formatType(a).toLowerCase())}`);
			if (a.tags?.length) lines.push(`        meta:`, `          classification: [${a.tags.map(q).join(", ")}]`);
			const tests = [];
			if (!a.nullable) tests.push("          - not_null");
			if (pk.length === 1 && a.isPK || uniqueCols.has(a.id)) tests.push("          - unique");
			for (const r of model.relationships) {
				if (r.childId !== e.id) continue;
				const pair = r.pairs.find((p) => p.childAttrId === a.id);
				const parent = model.entities.find((x) => x.id === r.parentId);
				const pa = pair && parent?.attributes.find((x) => x.id === pair.parentAttrId);
				if (parent && pa) tests.push("          - relationships:", `              to: ref(${q(parent.name).replace(/"/g, "'")})`, `              field: ${q(pa.name)}`);
			}
			if (tests.length) lines.push("        tests:", ...tests);
		}
	}
	return lines.join("\n") + "\n";
}
function serializeDocument(doc) {
	return JSON.stringify(doc, null, 1);
}
var FORBIDDEN_KEYS = /* @__PURE__ */ new Set([
	"__proto__",
	"constructor",
	"prototype"
]);
var isObj$1 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var arr = (v, max) => Array.isArray(v) ? v.slice(0, max) : [];
var str = (v, max, fallback = "") => typeof v === "string" ? v.slice(0, max) : fallback;
var optStr = (v, max) => typeof v === "string" && v !== "" ? v.slice(0, max) : void 0;
var bool = (v) => v === true;
var optNum = (v, min, max) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : void 0;
var oneOf = (v, allowed, fallback) => allowed.includes(v) ? v : fallback;
var id = (v) => {
	const s = typeof v === "string" ? v.slice(0, 64) : "";
	return s && !FORBIDDEN_KEYS.has(s) ? s : uid();
};
var optId = (v) => typeof v === "string" && v && !FORBIDDEN_KEYS.has(v) ? v.slice(0, 64) : void 0;
var tagList = (v) => {
	const tags = [...new Set(arr(v, 32).filter((x) => typeof x === "string" && x.trim() !== "").map((x) => x.slice(0, 64)))];
	return tags.length ? tags : void 0;
};
var COLOR = /^#[0-9a-fA-F]{6}$/;
var coord = (v, min, max, fallback) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
/** User-defined properties: a flat string map, rebuilt key by key. */
var propMap = (v) => {
	if (!isObj$1(v)) return void 0;
	const out = {};
	let n = 0;
	for (const key of Object.keys(v).slice(0, 100)) {
		const value = v[key];
		const name = key.trim().slice(0, 64);
		if (!name || FORBIDDEN_KEYS.has(name) || typeof value !== "string") continue;
		out[name] = value.slice(0, 4e3);
		n++;
	}
	return n ? out : void 0;
};
function parseAttribute(v) {
	if (!isObj$1(v)) return null;
	const isPK = bool(v.isPK);
	return {
		id: id(v.id),
		name: str(v.name, 255),
		dataType: str(v.dataType, 128),
		length: optNum(v.length, -1, 0x7fffffff),
		scale: optNum(v.scale, -127, 127),
		nullable: isPK ? false : v.nullable !== false,
		isPK,
		identity: bool(v.identity) || void 0,
		defaultValue: optStr(v.defaultValue, 4e3),
		domainId: optId(v.domainId),
		definition: optStr(v.definition, 1e5),
		sourceId: optId(v.sourceId),
		tags: tagList(v.tags),
		termId: optId(v.termId),
		masking: optStr(v.masking, 255),
		props: propMap(v.props)
	};
}
function parseEntity(v) {
	if (!isObj$1(v)) return null;
	const attributes = arr(v.attributes, 4e3).map(parseAttribute).filter((a) => !!a);
	const attrIds = new Set(attributes.map((a) => a.id));
	if (attrIds.size !== attributes.length) throw new Error(`Entity "${str(v.name, 80)}" has duplicate attribute ids.`);
	const indexes = [];
	for (const raw of arr(v.indexes, 1e3)) {
		if (!isObj$1(raw)) continue;
		const attributeIds = arr(raw.attributeIds, 64).filter((x) => typeof x === "string" && attrIds.has(x));
		if (!attributeIds.length) continue;
		const includeIds = arr(raw.includeIds, 64).filter((x) => typeof x === "string" && attrIds.has(x) && !attributeIds.includes(x));
		indexes.push({
			id: id(raw.id),
			name: str(raw.name, 255, "IX"),
			unique: bool(raw.unique),
			attributeIds,
			kind: INDEX_KINDS.some((k) => k.id === raw.kind) ? raw.kind : void 0,
			where: optStr(raw.where, 4e3),
			includeIds: includeIds.length ? includeIds : void 0
		});
	}
	const checks = [];
	for (const raw of arr(v.checks, 500)) if (isObj$1(raw) && typeof raw.expression === "string" && raw.expression.trim()) checks.push({
		id: id(raw.id),
		name: str(raw.name, 255, "CK"),
		expression: raw.expression.slice(0, 8e3)
	});
	return {
		id: id(v.id),
		kind: v.kind === "view" ? "view" : "table",
		name: str(v.name, 255),
		schema: optStr(v.schema, 255),
		attributes,
		indexes,
		pkName: optStr(v.pkName, 255),
		definition: optStr(v.definition, 1e5),
		note: optStr(v.note, 1e5),
		viewSql: optStr(v.viewSql, 1e6),
		color: typeof v.color === "string" && COLOR.test(v.color) ? v.color : void 0,
		sourceId: optId(v.sourceId),
		role: ENTITY_ROLES.some((r) => r.role === v.role) ? v.role : void 0,
		checks: checks.length ? checks : void 0,
		tags: tagList(v.tags),
		termId: optId(v.termId),
		owner: optStr(v.owner, 255),
		steward: optStr(v.steward, 255),
		storage: optStr(v.storage, 8e3),
		scd: v.scd === 1 || v.scd === 2 ? v.scd : void 0,
		retention: optStr(v.retention, 255),
		props: propMap(v.props)
	};
}
function parsePositions(v, entityIds) {
	const out = {};
	if (!isObj$1(v)) return out;
	for (const key of Object.keys(v)) {
		if (FORBIDDEN_KEYS.has(key) || !entityIds.has(key)) continue;
		const p = v[key];
		if (!isObj$1(p)) continue;
		out[key] = {
			x: optNum(p.x, -1e7, 1e7) ?? 0,
			y: optNum(p.y, -1e7, 1e7) ?? 0
		};
	}
	return out;
}
function parseModel(v) {
	if (!isObj$1(v)) return null;
	const kind = v.kind === "physical" ? "physical" : v.kind === "conceptual" ? "conceptual" : "logical";
	const entities = arr(v.entities, 5e4).map(parseEntity).filter((e) => !!e);
	const byId = new Map(entities.map((e) => [e.id, e]));
	if (byId.size !== entities.length) throw new Error(`Model "${str(v.name, 80)}" has duplicate entity ids.`);
	const entityIds = new Set(byId.keys());
	const relationships = [];
	for (const raw of arr(v.relationships, 2e5)) {
		if (!isObj$1(raw)) continue;
		const parent = byId.get(str(raw.parentId, 64));
		const child = byId.get(str(raw.childId, 64));
		if (!parent || !child) continue;
		const type = oneOf(raw.type, [
			"identifying",
			"non-identifying",
			"many-to-many"
		], "non-identifying");
		const pairs = [];
		for (const p of arr(raw.pairs, 64)) {
			if (!isObj$1(p)) continue;
			const pa = parent.attributes.find((a) => a.id === p.parentAttrId);
			const ca = child.attributes.find((a) => a.id === p.childAttrId);
			if (pa && ca) pairs.push({
				parentAttrId: pa.id,
				childAttrId: ca.id,
				migrated: bool(p.migrated),
				roleNamed: bool(p.roleNamed)
			});
		}
		relationships.push({
			id: id(raw.id),
			name: str(raw.name, 255, "Relationship"),
			parentId: parent.id,
			childId: child.id,
			type: kind === "physical" && type === "many-to-many" ? "non-identifying" : type,
			optional: bool(raw.optional),
			cardinality: oneOf(raw.cardinality, CARDINALITIES, "zero-or-more"),
			verbPhrase: optStr(raw.verbPhrase, 255),
			inversePhrase: optStr(raw.inversePhrase, 255),
			onDelete: oneOf(raw.onDelete, REF_ACTIONS, "NO ACTION"),
			onUpdate: oneOf(raw.onUpdate, REF_ACTIONS, "NO ACTION"),
			pairs,
			definition: optStr(raw.definition, 1e5),
			sourceId: optId(raw.sourceId),
			clusterId: optId(raw.clusterId)
		});
	}
	const clusters = [];
	for (const raw of arr(v.clusters, 2e4)) {
		if (!isObj$1(raw) || !byId.has(str(raw.supertypeId, 64))) continue;
		clusters.push({
			id: id(raw.id),
			supertypeId: str(raw.supertypeId, 64),
			complete: bool(raw.complete),
			exclusive: raw.exclusive !== false,
			discriminatorAttrId: optId(raw.discriminatorAttrId)
		});
	}
	const objects = [];
	for (const raw of arr(v.objects, 2e4)) {
		if (!isObj$1(raw) || typeof raw.sql !== "string") continue;
		objects.push({
			id: id(raw.id),
			kind: oneOf(raw.kind, SCHEMA_OBJECT_KINDS, "other"),
			name: str(raw.name, 255, "object"),
			sql: raw.sql.slice(0, 1e6)
		});
	}
	const submodels = [];
	const relIds = new Set(relationships.map((r) => r.id));
	for (const raw of arr(v.submodels, 2e3)) {
		if (!isObj$1(raw)) continue;
		submodels.push({
			id: id(raw.id),
			name: str(raw.name, 255, "Submodel"),
			isMain: false,
			entityIds: [...new Set(arr(raw.entityIds, 5e4).filter((x) => typeof x === "string" && entityIds.has(x)))],
			positions: parsePositions(raw.positions, entityIds)
		});
		const notes = [];
		for (const n of arr(raw.notes, 2e3)) {
			if (!isObj$1(n) || typeof n.text !== "string") continue;
			notes.push({
				id: id(n.id),
				text: n.text.slice(0, 2e4),
				x: coord(n.x, -1e7, 1e7, 40),
				y: coord(n.y, -1e7, 1e7, 40),
				w: coord(n.w, 40, 4e3, 180),
				h: coord(n.h, 24, 4e3, 80),
				color: typeof n.color === "string" && COLOR.test(n.color) ? n.color : void 0
			});
		}
		if (notes.length) submodels[submodels.length - 1].notes = notes;
		if (isObj$1(raw.bends)) {
			const bends = {};
			let count = 0;
			for (const key of Object.keys(raw.bends).slice(0, 2e5)) {
				const value = raw.bends[key];
				if (FORBIDDEN_KEYS.has(key) || !relIds.has(key) || typeof value !== "number" || !Number.isFinite(value)) continue;
				bends[key] = Math.min(5e3, Math.max(-5e3, Math.round(value)));
				count++;
			}
			if (count) submodels[submodels.length - 1].bends = bends;
		}
		if (bool(raw.isMain) && !submodels.some((s) => s.isMain)) submodels[submodels.length - 1].isMain = true;
	}
	if (!submodels.some((s) => s.isMain)) submodels.unshift({
		id: uid(),
		name: "Main Model",
		isMain: true,
		entityIds: [],
		positions: {}
	});
	const main = submodels.find((s) => s.isMain);
	main.entityIds = [];
	for (const e of entities) if (!main.positions[e.id]) main.positions[e.id] = {
		x: 40,
		y: 40
	};
	const model = {
		id: id(v.id),
		name: str(v.name, 255, "Model"),
		kind,
		platform: kind === "physical" ? oneOf(v.platform, PLATFORMS, "sqlserver") : void 0,
		notation: oneOf(v.notation, NOTATIONS.map((n) => n.id), "ie"),
		entities,
		relationships,
		submodels,
		sourceModelId: optId(v.sourceModelId),
		preSql: optStr(v.preSql, 1e6),
		postSql: optStr(v.postSql, 1e6),
		baselineOf: optId(v.baselineOf),
		baselineAt: optStr(v.baselineAt, 40),
		clusters: clusters.length ? clusters : void 0,
		objects: objects.length && kind === "physical" ? objects : void 0
	};
	syncForeignKeys(model);
	return model;
}
var wordList = (v) => {
	const words = [...new Set(arr(v, 200).filter((x) => typeof x === "string" && /^[\p{L}\p{N}]{1,40}$/u.test(x)))];
	return words.length ? words : void 0;
};
var template = (v) => typeof v === "string" && /^[A-Za-z0-9_{}]{1,100}$/.test(v) ? v : void 0;
function parseNaming(v) {
	if (!isObj$1(v)) return {
		...DEFAULT_NAMING,
		abbreviations: DEFAULT_NAMING.abbreviations.map((a) => ({ ...a }))
	};
	const abbreviations = [];
	for (const raw of arr(v.abbreviations, 2e4)) if (isObj$1(raw) && typeof raw.word === "string" && typeof raw.abbr === "string" && raw.word.trim()) abbreviations.push({
		word: raw.word.slice(0, 128),
		abbr: raw.abbr.slice(0, 128)
	});
	const separator = str(v.separator, 4, "_");
	return {
		case: oneOf(v.case, [
			"upper",
			"lower",
			"preserve"
		], "upper"),
		separator: /^[A-Za-z0-9_]*$/.test(separator) ? separator : "_",
		maxLength: optNum(v.maxLength, 0, 1e3) ?? 0,
		abbreviations,
		tablePrefix: typeof v.tablePrefix === "string" && /^[A-Za-z0-9_]{1,30}$/.test(v.tablePrefix) ? v.tablePrefix : void 0,
		pkTemplate: template(v.pkTemplate),
		fkTemplate: template(v.fkTemplate),
		ixTemplate: template(v.ixTemplate),
		classWords: wordList(v.classWords)
	};
}
var valueList = (v) => {
	const values = [...new Set(arr(v, 1e3).filter((x) => typeof x === "string" && x !== "").map((x) => x.slice(0, 255)))];
	return values.length ? values : void 0;
};
/** Parses and validates a document file. Throws an Error with a readable message on bad input. */
function parseDocument(text) {
	if (text.length > 67108864) throw new Error("File is too large.");
	let raw;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error("Not a valid model file (invalid JSON).");
	}
	if (!isObj$1(raw) || raw.format !== "modeler-dm") throw new Error("Not a Modeler file (missing format marker).");
	if (raw.version !== 1) throw new Error(`Unsupported file version: ${String(raw.version).slice(0, 20)}.`);
	const models = arr(raw.models, 500).map(parseModel).filter((m) => !!m);
	if (!models.length) throw new Error("The file contains no models.");
	if (new Set(models.map((m) => m.id)).size !== models.length) throw new Error("The file has duplicate model ids.");
	const domains = [];
	for (const d of arr(raw.domains, 2e4)) {
		if (!isObj$1(d)) continue;
		domains.push({
			id: id(d.id),
			name: str(d.name, 255, "Domain"),
			dataType: str(d.dataType, 128, "VARCHAR"),
			length: optNum(d.length, -1, 0x7fffffff),
			scale: optNum(d.scale, -127, 127),
			nullable: d.nullable !== false,
			defaultValue: optStr(d.defaultValue, 4e3),
			definition: optStr(d.definition, 1e5),
			values: valueList(d.values)
		});
	}
	const glossary = [];
	for (const t of arr(raw.glossary, 5e4)) {
		if (!isObj$1(t) || typeof t.name !== "string" || !t.name.trim()) continue;
		glossary.push({
			id: id(t.id),
			name: t.name.slice(0, 255),
			definition: optStr(t.definition, 1e5),
			synonyms: optStr(t.synonyms, 2e3),
			parentId: optId(t.parentId),
			steward: optStr(t.steward, 255)
		});
	}
	const termIds = new Set(glossary.map((t) => t.id));
	for (const t of glossary) if (t.parentId && (!termIds.has(t.parentId) || t.parentId === t.id)) t.parentId = void 0;
	let tags = [];
	if (Array.isArray(raw.tags)) {
		const seen = /* @__PURE__ */ new Set();
		for (const t of arr(raw.tags, 500)) {
			if (!isObj$1(t) || typeof t.name !== "string" || !t.name.trim() || seen.has(t.name.toLowerCase())) continue;
			seen.add(t.name.toLowerCase());
			tags.push({
				name: t.name.slice(0, 64),
				color: typeof t.color === "string" && COLOR.test(t.color) ? t.color : "#64748b",
				description: optStr(t.description, 2e3)
			});
		}
	} else tags = defaultTags();
	let rules;
	if (isObj$1(raw.rules)) for (const key of Object.keys(raw.rules).slice(0, 500)) {
		const level = raw.rules[key];
		if (FORBIDDEN_KEYS.has(key) || key.length > 200 || ![
			"error",
			"warning",
			"info",
			"off"
		].includes(level)) continue;
		(rules ??= {})[key] = level;
	}
	const modelById = new Map(models.map((m) => [m.id, m]));
	for (const m of models) for (const e of m.entities) {
		if (e.termId && !termIds.has(e.termId)) e.termId = void 0;
		for (const a of e.attributes) if (a.termId && !termIds.has(a.termId)) a.termId = void 0;
	}
	const mappings = [];
	const hasAttr = (modelId, entityId, attrId) => {
		const e = modelById.get(modelId)?.entities.find((x) => x.id === entityId);
		return !!e && (!attrId || e.attributes.some((a) => a.id === attrId));
	};
	for (const m of arr(raw.mappings, 5e5)) {
		if (!isObj$1(m)) continue;
		const mapping = {
			id: id(m.id),
			sourceModelId: str(m.sourceModelId, 64),
			sourceEntityId: str(m.sourceEntityId, 64),
			sourceAttrId: optId(m.sourceAttrId),
			targetModelId: str(m.targetModelId, 64),
			targetEntityId: str(m.targetEntityId, 64),
			targetAttrId: optId(m.targetAttrId),
			expression: optStr(m.expression, 8e3),
			notes: optStr(m.notes, 8e3),
			join: optStr(m.join, 8e3),
			filter: optStr(m.filter, 8e3),
			assertion: optStr(m.assertion, 8e3)
		};
		if (hasAttr(mapping.sourceModelId, mapping.sourceEntityId, mapping.sourceAttrId) && hasAttr(mapping.targetModelId, mapping.targetEntityId, mapping.targetAttrId)) mappings.push(mapping);
	}
	const processes = [];
	for (const p of arr(raw.processes, 5e3)) {
		if (!isObj$1(p) || typeof p.name !== "string" || !p.name.trim()) continue;
		const usage = [];
		for (const u of arr(p.usage, 5e4)) {
			if (!isObj$1(u)) continue;
			const modelId = str(u.modelId, 64);
			const entityId = str(u.entityId, 64);
			const ops = [..."CRUD"].filter((letter) => typeof u.ops === "string" && u.ops.toUpperCase().includes(letter)).join("");
			if (ops && hasAttr(modelId, entityId) && !usage.some((x) => x.modelId === modelId && x.entityId === entityId)) usage.push({
				modelId,
				entityId,
				ops
			});
		}
		processes.push({
			id: id(p.id),
			name: p.name.slice(0, 255),
			description: optStr(p.description, 8e3),
			usage
		});
	}
	return {
		format: "modeler-dm",
		version: 1,
		name: str(raw.name, 255, "Untitled"),
		models,
		domains,
		naming: parseNaming(raw.naming),
		glossary,
		tags,
		mappings,
		rules,
		processes: processes.length ? processes : void 0
	};
}
// src/core/layout.ts
var DEFAULT_DISPLAY = {
	level: "all",
	showTypes: true,
	showNulls: false
};
var FONT_FAMILY = "\"Segoe UI\", system-ui, -apple-system, \"Helvetica Neue\", Arial, sans-serif";
var ctx;
var widthCache = /* @__PURE__ */ new Map();
/** Text width in px. Uses canvas metrics in the browser and an estimate elsewhere (tests). */
function textWidth(text, bold = false) {
	const key = (bold ? "b" : "n") + text;
	const hit = widthCache.get(key);
	if (hit !== void 0) return hit;
	if (ctx === void 0) ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
	let w;
	if (ctx) {
		ctx.font = `${bold ? "bold " : ""}12px ${FONT_FAMILY}`;
		w = ctx.measureText(text).width;
	} else w = text.length * (bold ? 7.2 : 6.6);
	if (widthCache.size > 5e4) widthCache.clear();
	widthCache.set(key, w);
	return w;
}
var attrLabel = (a, fk, marks = false) => (marks ? a.isPK ? "# " : a.nullable ? "o " : "* " : "") + (fk ? `${a.name} (FK)` : a.name);
function measureEntity(e, fkIds, d) {
	const title = e.schema ? `${e.schema}.${e.name}` : e.name;
	const attrs = e.attributes.filter((a) => d.level === "all" || d.level === "keys" && (a.isPK || fkIds.has(a.id)) || d.level === "pk" && a.isPK);
	let nameW = 0;
	let typeW = 0;
	for (const a of attrs) {
		nameW = Math.max(nameW, textWidth(attrLabel(a, fkIds.has(a.id), d.attrMarks), a.isPK));
		if (d.showTypes) typeW = Math.max(typeW, textWidth(formatType(a)));
	}
	const nullW = d.showNulls && attrs.length ? textWidth("NOT NULL") : 0;
	const typeX = 8 + nameW + 16;
	const nullX = typeX + (typeW ? typeW + 14 : 0);
	const contentW = attrs.length ? nullX + (nullW ? nullW : -14) + 8 : 0;
	const badge = e.role ? 36 : 0;
	const w = Math.ceil(Math.max(textWidth(title, true) + 16 + 8 + badge, contentW, 100) / 10) * 10;
	const rows = [];
	let y = 24;
	let sepY = null;
	if (d.level !== "none") {
		const pk = attrs.filter((a) => a.isPK);
		const rest = attrs.filter((a) => !a.isPK);
		y += 2;
		for (const a of pk) {
			y += 18;
			rows.push({
				attr: a,
				y: y - 5,
				fk: fkIds.has(a.id)
			});
		}
		y += pk.length ? 4 : 8;
		sepY = y;
		y += 2;
		for (const a of rest) {
			y += 18;
			rows.push({
				attr: a,
				y: y - 5,
				fk: fkIds.has(a.id)
			});
		}
		y += rest.length ? 6 : 8;
	}
	return {
		w,
		h: y,
		title,
		rows,
		sepY,
		typeX,
		nullX
	};
}
var intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Nearest position to `start` where a w x h box overlaps none of `taken` (searched in rings). */
function findFreeSpot(taken, w, h, start, margin = 30) {
	const free = (x, y) => !taken.some((r) => intersects({
		x: x - margin,
		y: y - margin,
		w: w + 2 * margin,
		h: h + 2 * margin
	}, r));
	const snap = (v) => Math.round(v / 10) * 10;
	const sx = snap(start.x);
	const sy = snap(start.y);
	if (free(sx, sy)) return {
		x: sx,
		y: sy
	};
	const STEP = 40;
	for (let ring = 1; ring <= 60; ring++) for (let i = -ring; i <= ring; i++) {
		const candidates = [
			[i, ring],
			[i, -ring],
			[ring, i],
			[-ring, i]
		];
		for (const [cx, cy] of candidates) {
			const x = sx + cx * STEP;
			const y = sy + cy * STEP;
			if (free(x, y)) return {
				x,
				y
			};
		}
	}
	return {
		x: sx,
		y: sy
	};
}
/**
* Hierarchical (layered) auto layout: parents above children, barycenter ordering to reduce
* crossings, unrelated entities in a grid underneath. Deterministic and iterative (no recursion).
*/
function autoLayout(nodes, edges, origin = {
	x: 40,
	y: 40
}) {
	const HGAP = 60;
	const VGAP = 80;
	const ids = new Set(nodes.map((n) => n.id));
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const out = /* @__PURE__ */ new Map();
	const inc = /* @__PURE__ */ new Map();
	const indeg = /* @__PURE__ */ new Map();
	const seen = /* @__PURE__ */ new Set();
	const connected = /* @__PURE__ */ new Set();
	for (const [p, c] of edges) {
		if (p === c || !ids.has(p) || !ids.has(c) || seen.has(`${p}>${c}`) || seen.has(`${c}>${p}`)) continue;
		seen.add(`${p}>${c}`);
		out.set(p, [...out.get(p) ?? [], c]);
		inc.set(c, [...inc.get(c) ?? [], p]);
		indeg.set(c, (indeg.get(c) ?? 0) + 1);
		connected.add(p);
		connected.add(c);
	}
	const graph = nodes.filter((n) => connected.has(n.id));
	const isolated = nodes.filter((n) => !connected.has(n.id));
	const layer = /* @__PURE__ */ new Map();
	const done = /* @__PURE__ */ new Set();
	const queue = graph.filter((n) => !indeg.get(n.id)).map((n) => n.id);
	let qi = 0;
	while (done.size < graph.length) {
		if (qi >= queue.length) {
			let best;
			for (const n of graph) {
				if (done.has(n.id)) continue;
				if (best === void 0 || (indeg.get(n.id) ?? 0) < (indeg.get(best) ?? 0)) best = n.id;
			}
			indeg.set(best, 0);
			queue.push(best);
		}
		const u = queue[qi++];
		if (done.has(u)) continue;
		done.add(u);
		if (!layer.has(u)) layer.set(u, 0);
		for (const v of out.get(u) ?? []) {
			if (done.has(v)) continue;
			layer.set(v, Math.max(layer.get(v) ?? 0, layer.get(u) + 1));
			indeg.set(v, (indeg.get(v) ?? 1) - 1);
			if ((indeg.get(v) ?? 0) <= 0) queue.push(v);
		}
	}
	const layers = [];
	for (const n of graph) {
		const l = layer.get(n.id) ?? 0;
		(layers[l] ??= []).push(n.id);
	}
	for (let i = 0; i < layers.length; i++) layers[i] ??= [];
	const index = /* @__PURE__ */ new Map();
	const reindex = () => layers.forEach((row) => row.forEach((id, i) => index.set(id, i)));
	reindex();
	const bary = (id, neighbours) => {
		const ns = neighbours.get(id) ?? [];
		if (!ns.length) return index.get(id);
		return ns.reduce((sum, n) => sum + index.get(n), 0) / ns.length;
	};
	for (let sweep = 0; sweep < 4; sweep++) {
		for (let i = 1; i < layers.length; i++) {
			const keyed = layers[i].map((id) => ({
				id,
				k: bary(id, inc)
			}));
			keyed.sort((a, b) => a.k - b.k);
			layers[i] = keyed.map((x) => x.id);
			reindex();
		}
		for (let i = layers.length - 2; i >= 0; i--) {
			const keyed = layers[i].map((id) => ({
				id,
				k: bary(id, out)
			}));
			keyed.sort((a, b) => a.k - b.k);
			layers[i] = keyed.map((x) => x.id);
			reindex();
		}
	}
	for (let i = 1; i < layers.length; i++) {
		const keyed = layers[i].map((id) => ({
			id,
			k: bary(id, inc)
		}));
		keyed.sort((a, b) => a.k - b.k);
		layers[i] = keyed.map((x) => x.id);
		reindex();
	}
	const area = nodes.reduce((s, n) => s + (n.w + HGAP) * (n.h + VGAP), 0);
	const maxRowW = Math.max(1400, Math.sqrt(area) * 1.8);
	const rows = [];
	for (const row of layers) {
		let cur = [];
		let w = 0;
		for (const id of row) {
			const nw = byId.get(id).w + HGAP;
			if (cur.length && w + nw > maxRowW) {
				rows.push(cur);
				cur = [];
				w = 0;
			}
			cur.push(id);
			w += nw;
		}
		if (cur.length) rows.push(cur);
	}
	const rowW = (row) => row.reduce((s, id) => s + byId.get(id).w, 0) + HGAP * Math.max(0, row.length - 1);
	const widest = rows.reduce((m, r) => Math.max(m, rowW(r)), 0);
	const pos = {};
	const snap = (v) => Math.round(v / 10) * 10;
	let y = origin.y;
	for (const row of rows) {
		let x = origin.x + (widest - rowW(row)) / 2;
		let h = 0;
		for (const id of row) {
			const n = byId.get(id);
			pos[id] = {
				x: snap(x),
				y: snap(y)
			};
			x += n.w + HGAP;
			h = Math.max(h, n.h);
		}
		y += h + VGAP;
	}
	if (isolated.length) {
		const cols = Math.max(1, Math.ceil(Math.sqrt(isolated.length * 1.6)));
		const cellW = isolated.reduce((m, n) => Math.max(m, n.w), 0) + HGAP;
		let rowH = 0;
		isolated.forEach((n, i) => {
			const col = i % cols;
			if (col === 0 && i > 0) {
				y += rowH + 40;
				rowH = 0;
			}
			pos[n.id] = {
				x: snap(origin.x + col * cellW),
				y: snap(y)
			};
			rowH = Math.max(rowH, n.h);
		});
	}
	return pos;
}
/** Convenience: lay out a set of entities using their measured sizes. */
function layoutEntities(entities, rels, fkIds, display = DEFAULT_DISPLAY, style = "hierarchical") {
	const nodes = entities.map((e) => {
		const l = measureEntity(e, fkIds, display);
		return {
			id: e.id,
			w: l.w,
			h: l.h
		};
	});
	const edges = rels.map((r) => [r.parentId, r.childId]);
	if (style === "circular") return circularLayout(nodes, edges);
	if (style === "grid") return gridLayout(nodes);
	if (style === "force") return forceLayout(nodes, edges);
	return autoLayout(nodes, edges);
}
/**
* Force-directed layout: related entities pull together, all entities push apart, then any
* remaining overlap is removed. Deterministic (no random start). Quadratic in the number of
* entities, so large diagrams fall back to the hierarchical layout.
*/
function forceLayout(nodes, edges, origin = {
	x: 40,
	y: 40
}) {
	const n = nodes.length;
	if (n === 0) return {};
	if (n > 400) return autoLayout(nodes, edges, origin);
	const index = new Map(nodes.map((node, i) => [node.id, i]));
	const links = edges.map(([a, b]) => [index.get(a), index.get(b)]).filter((e) => e[0] !== void 0 && e[1] !== void 0 && e[0] !== e[1]);
	const k = nodes.reduce((sum, node) => sum + Math.max(node.w, node.h), 0) / n + 110;
	const radius = k * Math.max(2, n) / (2 * Math.PI);
	const x = nodes.map((_, i) => radius * Math.cos(2 * Math.PI * i / n));
	const y = nodes.map((_, i) => radius * Math.sin(2 * Math.PI * i / n));
	let temperature = radius / 2 + k;
	const rounds = 220;
	for (let round = 0; round < rounds; round++) {
		const dx = new Array(n).fill(0);
		const dy = new Array(n).fill(0);
		for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
			let vx = x[i] - x[j];
			let vy = y[i] - y[j];
			let dist = Math.hypot(vx, vy);
			if (dist < .01) {
				vx = (i - j) * .01 + .01;
				vy = .01;
				dist = Math.hypot(vx, vy);
			}
			const force = k * k / dist;
			dx[i] += vx / dist * force;
			dy[i] += vy / dist * force;
			dx[j] -= vx / dist * force;
			dy[j] -= vy / dist * force;
		}
		for (const [a, b] of links) {
			const vx = x[a] - x[b];
			const vy = y[a] - y[b];
			const dist = Math.max(.01, Math.hypot(vx, vy));
			const force = dist * dist / k;
			dx[a] -= vx / dist * force;
			dy[a] -= vy / dist * force;
			dx[b] += vx / dist * force;
			dy[b] += vy / dist * force;
		}
		for (let i = 0; i < n; i++) {
			dx[i] -= x[i] * .02;
			dy[i] -= y[i] * .02;
			const len = Math.max(.01, Math.hypot(dx[i], dy[i]));
			const step = Math.min(len, temperature);
			x[i] += dx[i] / len * step;
			y[i] += dy[i] / len * step;
		}
		temperature *= .97;
	}
	const gap = 40;
	for (let pass = 0; pass < 200; pass++) {
		let moved = false;
		for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
			const ox = (nodes[i].w + nodes[j].w) / 2 + gap - Math.abs(x[i] - x[j]);
			const oy = (nodes[i].h + nodes[j].h) / 2 + gap - Math.abs(y[i] - y[j]);
			if (ox <= 0 || oy <= 0) continue;
			moved = true;
			if (ox < oy) {
				const s = x[i] <= x[j] ? -1 : 1;
				x[i] += s * ox / 2;
				x[j] -= s * ox / 2;
			} else {
				const s = y[i] <= y[j] ? -1 : 1;
				y[i] += s * oy / 2;
				y[j] -= s * oy / 2;
			}
		}
		if (!moved) break;
	}
	const minX = Math.min(...nodes.map((node, i) => x[i] - node.w / 2));
	const minY = Math.min(...nodes.map((node, i) => y[i] - node.h / 2));
	const out = {};
	nodes.forEach((node, i) => {
		out[node.id] = {
			x: Math.round(x[i] - node.w / 2 - minX + origin.x),
			y: Math.round(y[i] - node.h / 2 - minY + origin.y)
		};
	});
	return out;
}
/** Entities on a circle, most connected first so related ones tend to sit together. */
function circularLayout(nodes, edges, origin = {
	x: 40,
	y: 40
}) {
	const pos = {};
	if (!nodes.length) return pos;
	const adj = /* @__PURE__ */ new Map();
	for (const [a, b] of edges) {
		adj.set(a, [...adj.get(a) ?? [], b]);
		adj.set(b, [...adj.get(b) ?? [], a]);
	}
	const order = [];
	const seen = /* @__PURE__ */ new Set();
	const byId = new Map(nodes.map((n) => [n.id, n]));
	for (const start of [...nodes].sort((a, b) => (adj.get(b.id)?.length ?? 0) - (adj.get(a.id)?.length ?? 0))) {
		const stack = [start.id];
		while (stack.length) {
			const id = stack.pop();
			if (seen.has(id) || !byId.has(id)) continue;
			seen.add(id);
			order.push(byId.get(id));
			for (const n of adj.get(id) ?? []) if (!seen.has(n)) stack.push(n);
		}
	}
	const perimeter = order.reduce((s, n) => s + Math.max(n.w, n.h) + 60, 0);
	const radius = Math.max(160, perimeter / (2 * Math.PI));
	const maxW = order.reduce((m, n) => Math.max(m, n.w), 0);
	const maxH = order.reduce((m, n) => Math.max(m, n.h), 0);
	order.forEach((n, i) => {
		const angle = 2 * Math.PI * i / order.length - Math.PI / 2;
		pos[n.id] = {
			x: Math.round((origin.x + maxW / 2 + radius + radius * Math.cos(angle) - n.w / 2) / 10) * 10,
			y: Math.round((origin.y + maxH / 2 + radius + radius * Math.sin(angle) - n.h / 2) / 10) * 10
		};
	});
	return pos;
}
/** Entities in rows of equal column width, in their current order. */
function gridLayout(nodes, origin = {
	x: 40,
	y: 40
}) {
	const pos = {};
	const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * 1.5)));
	const cellW = nodes.reduce((m, n) => Math.max(m, n.w), 0) + 60;
	let y = origin.y;
	let rowH = 0;
	nodes.forEach((n, i) => {
		if (i > 0 && i % cols === 0) {
			y += rowH + 60;
			rowH = 0;
		}
		pos[n.id] = {
			x: Math.round((origin.x + i % cols * cellW) / 10) * 10,
			y: Math.round(y / 10) * 10
		};
		rowH = Math.max(rowH, n.h);
	});
	return pos;
}
// src/core/naming.ts
function splitWords(name) {
	return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_\-.]+/).filter(Boolean);
}
/** Turns a logical name ("Order Line Number") into a physical name ("ORDER_LINE_NUM"). */
function applyNaming(name, ns) {
	const abbr = new Map(ns.abbreviations.map((a) => [a.word.toLowerCase(), a.abbr]));
	const words = splitWords(name.normalize("NFD").replace(/[̀-ͯ]/g, "")).map((w) => abbr.get(w.toLowerCase()) ?? w);
	const sep = /^[A-Za-z0-9_]*$/.test(ns.separator) ? ns.separator : "_";
	let out = words.join(sep).replace(/[^A-Za-z0-9_$#]/g, "");
	if (ns.case === "upper") out = out.toUpperCase();
	else if (ns.case === "lower") out = out.toLowerCase();
	if (ns.maxLength > 0 && out.length > ns.maxLength) out = out.slice(0, ns.maxLength);
	return out || name;
}
/** Turns a physical name back into a business name: CUST_ORDER_NUM -> "Customer Order Number". */
function logicalName(name, ns) {
	const full = new Map(ns.abbreviations.map((a) => [a.abbr.toLowerCase(), a.word]));
	let base = name;
	if (ns.tablePrefix && base.toLowerCase().startsWith(ns.tablePrefix.toLowerCase())) base = base.slice(ns.tablePrefix.length);
	return splitWords(base).map((w) => full.get(w.toLowerCase()) ?? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ") || name;
}
// src/core/patterns.ts
var NUMERIC = /* @__PURE__ */ new Set([
	"INTEGER",
	"SMALLINT",
	"BIGINT",
	"TINYINT",
	"DECIMAL",
	"NUMERIC",
	"FLOAT",
	"REAL",
	"DOUBLE",
	"MONEY"
]);
/** CHECK expression that limits a column to a domain's reference values, or null when it has none. */
function domainCheck(domain, column) {
	const values = domain.values ?? [];
	if (!values.length) return null;
	const numeric = NUMERIC.has(domain.dataType.toUpperCase()) && values.every((v) => /^-?\d+(\.\d+)?$/.test(v.trim()));
	return `${column} IN (${values.map((v) => numeric ? v.trim() : `'${v.replace(/'/g, "''")}'`).join(", ")})`;
}
/** Adds a CHECK constraint for every column of a physical model bound to a domain with reference values. */
function applyDomainChecks(model, domains) {
	if (model.kind !== "physical" || !model.platform) return 0;
	const sql = new Sql(model.platform);
	if (sql.d.checks === "none") return 0;
	const byId = new Map(domains.map((d) => [d.id, d]));
	const squash = (s) => s.replace(/\s+/g, "").toLowerCase();
	let added = 0;
	for (const e of model.entities) {
		if (e.kind !== "table") continue;
		for (const a of e.attributes) {
			const domain = a.domainId ? byId.get(a.domainId) : void 0;
			const expression = domain && domainCheck(domain, sql.q(a.name));
			if (!expression) continue;
			const prefix = squash(`${sql.q(a.name)} IN (`);
			const existing = (e.checks ?? []).find((c) => squash(c.expression).startsWith(prefix));
			if (existing) {
				if (squash(existing.expression) !== squash(expression)) {
					existing.expression = expression;
					added++;
				}
				continue;
			}
			(e.checks ??= []).push({
				id: uid(),
				name: uniqueName(`CK_${e.name}_${a.name}`, e.checks.map((c) => c.name), "_"),
				expression
			});
			added++;
		}
	}
	return added;
}
function addColumns(model, entity, naming, columns) {
	const added = [];
	for (const c of columns) {
		const name = model.kind === "physical" ? applyNaming(c.name, naming) : c.name;
		if (entity.attributes.some((a) => a.name.toLowerCase() === name.toLowerCase())) continue;
		const t = convertType({
			dataType: c.type,
			length: c.length
		}, void 0, model.platform);
		const attr = {
			id: uid(),
			name,
			dataType: t.dataType,
			length: t.length,
			scale: t.scale,
			nullable: c.nullable,
			isPK: false,
			definition: c.definition
		};
		entity.attributes.push(attr);
		added.push(name);
	}
	return added;
}
/**
* Slowly changing dimension columns.
* Type 1 overwrites: one "last updated" column. Type 2 keeps history: validity range and a current-row flag.
* Returns the names of the columns added; existing columns with the same names are kept.
*/
function applyScd(model, entity, type, naming) {
	entity.scd = type;
	if (type === 1) return addColumns(model, entity, naming, [{
		name: "Updated At",
		type: "DATETIME",
		nullable: false,
		definition: "When this row was last overwritten (SCD type 1)."
	}]);
	return addColumns(model, entity, naming, [
		{
			name: "Valid From",
			type: "DATETIME",
			nullable: false,
			definition: "Start of the period in which this version of the row is valid (SCD type 2)."
		},
		{
			name: "Valid To",
			type: "DATETIME",
			nullable: true,
			definition: "End of the validity period; empty for the current version (SCD type 2)."
		},
		{
			name: "Is Current",
			type: "BOOLEAN",
			nullable: false,
			definition: "True for the current version of the row (SCD type 2)."
		}
	]);
}
/** Who created and last changed a row, and when. */
function addAuditColumns(model, entity, naming) {
	return addColumns(model, entity, naming, [
		{
			name: "Created At",
			type: "DATETIME",
			nullable: false,
			definition: "When the row was created."
		},
		{
			name: "Created By",
			type: "VARCHAR",
			length: 100,
			nullable: false,
			definition: "Who created the row."
		},
		{
			name: "Updated At",
			type: "DATETIME",
			nullable: true,
			definition: "When the row was last changed."
		},
		{
			name: "Updated By",
			type: "VARCHAR",
			length: 100,
			nullable: true,
			definition: "Who last changed the row."
		}
	]);
}
// src/core/subtypes.ts
var clusterMembers = (model, clusterId) => model.relationships.filter((r) => r.clusterId === clusterId);
/**
* Makes `subtypeId` a subtype of `supertypeId`: an identifying, one-to-zero-or-one relationship
* that belongs to a cluster. Reuses the supertype's first cluster unless `clusterId` is given.
*/
function addSubtype(model, supertypeId, subtypeId, clusterId) {
	const sup = findEntity(model, supertypeId);
	const sub = findEntity(model, subtypeId);
	if (!sup || !sub || sup.kind !== "table" || sub.kind !== "table") return {
		cluster: null,
		note: "Pick two entities."
	};
	if (model.kind === "physical") return {
		cluster: null,
		note: "Subtype clusters exist in conceptual and logical models; physical models hold the resulting tables."
	};
	if (supertypeId === subtypeId) return {
		cluster: null,
		note: "An entity cannot be its own subtype."
	};
	if (model.relationships.some((r) => r.clusterId && r.parentId === supertypeId && r.childId === subtypeId)) return {
		cluster: null,
		note: `${sub.name} is already a subtype of ${sup.name}.`
	};
	if (wouldCycle(model, supertypeId, subtypeId)) return {
		cluster: null,
		note: "That would make an entity its own ancestor."
	};
	model.clusters ??= [];
	let cluster = model.clusters.find((c) => clusterId ? c.id === clusterId : c.supertypeId === supertypeId);
	if (!cluster) {
		cluster = {
			id: uid(),
			supertypeId,
			complete: false,
			exclusive: true
		};
		model.clusters.push(cluster);
	}
	model.relationships.push({
		id: uid(),
		name: uniqueName(`${sup.name} is a ${sub.name}`, model.relationships.map((r) => r.name), " "),
		parentId: supertypeId,
		childId: subtypeId,
		type: "identifying",
		optional: false,
		cardinality: "zero-or-one",
		onDelete: "CASCADE",
		onUpdate: "NO ACTION",
		pairs: [],
		clusterId: cluster.id
	});
	syncForeignKeys(model);
	const note = sup.attributes.some((a) => a.isPK) ? void 0 : `${sup.name} has no primary key yet; subtypes inherit it once it has one.`;
	return {
		cluster: model.clusters.find((c) => c.id === cluster.id) ?? cluster,
		note
	};
}
/**
* Rewrites a model so that its subtype clusters are gone, ready to become tables:
*  - rollup: one table per cluster. Subtype attributes move into the supertype as nullable
*    columns, a discriminator tells the rows apart, relationships are re-pointed.
*  - rolldown: one table per subtype. Supertype attributes are copied into every subtype and the
*    supertype disappears. Only done for complete clusters (otherwise rows would have no home).
* Mutates `model`; pass a copy.
*/
function applySubtypeStrategy(model, strategy) {
	const result = {
		origin: /* @__PURE__ */ new Map(),
		notes: []
	};
	if (strategy === "tables" || !model.clusters?.length) return result;
	const entity = (id) => model.entities.find((e) => e.id === id);
	const removeEntity = (id) => {
		model.entities = model.entities.filter((e) => e.id !== id);
		for (const s of model.submodels) {
			s.entityIds = s.entityIds.filter((x) => x !== id);
			delete s.positions[id];
		}
	};
	const isSupertype = (id) => (model.clusters ?? []).some((c) => c.supertypeId === id);
	for (let guard = 0; guard < 1e3 && model.clusters.length; guard++) {
		const members = (c) => clusterMembers(model, c.id);
		const cluster = strategy === "rollup" ? model.clusters.find((c) => members(c).every((r) => !isSupertype(r.childId))) ?? model.clusters[0] : model.clusters.find((c) => !model.relationships.some((r) => r.clusterId && r.childId === c.supertypeId)) ?? model.clusters[0];
		const sup = entity(cluster.supertypeId);
		const rels = members(cluster);
		const drop = () => {
			model.clusters = model.clusters.filter((c) => c.id !== cluster.id);
		};
		if (!sup || !rels.length) {
			drop();
			continue;
		}
		if (strategy === "rollup") {
			if (!sup.attributes.some((a) => a.id === cluster.discriminatorAttrId)) sup.attributes.push({
				id: uid(),
				name: uniqueName(`${sup.name} Type`, sup.attributes.map((a) => a.name), " "),
				dataType: "VARCHAR",
				length: 30,
				nullable: !cluster.complete,
				isPK: false,
				definition: `Discriminator: which subtype of ${sup.name} the row is.`
			});
			for (const r of rels) {
				const sub = entity(r.childId);
				if (!sub) continue;
				const toParent = new Map(r.pairs.map((p) => [p.childAttrId, p.parentAttrId]));
				for (const a of sub.attributes) {
					if (toParent.has(a.id)) continue;
					const taken = sup.attributes.map((x) => x.name);
					const clash = taken.some((n) => n.toLowerCase() === a.name.toLowerCase());
					sup.attributes.push({
						...a,
						name: uniqueName(clash ? `${sub.name} ${a.name}` : a.name, taken, " "),
						isPK: false,
						nullable: true
					});
				}
				for (const x of model.relationships) {
					if (x.id === r.id) continue;
					if (x.parentId === sub.id) {
						x.parentId = sup.id;
						for (const p of x.pairs) p.parentAttrId = toParent.get(p.parentAttrId) ?? p.parentAttrId;
					}
					if (x.childId === sub.id) {
						x.childId = sup.id;
						if (x.type === "identifying") x.type = "non-identifying";
						if (x.type === "non-identifying") x.optional = true;
						x.clusterId = void 0;
						for (const p of x.pairs) p.childAttrId = toParent.get(p.childAttrId) ?? p.childAttrId;
					}
				}
				for (const ix of sub.indexes) sup.indexes.push({
					...ix,
					unique: false,
					attributeIds: ix.attributeIds.map((x) => toParent.get(x) ?? x),
					...ix.includeIds ? { includeIds: ix.includeIds.map((x) => toParent.get(x) ?? x) } : {}
				});
				model.relationships = model.relationships.filter((x) => x.id !== r.id);
				removeEntity(sub.id);
			}
			drop();
		} else {
			if (!cluster.complete) {
				result.notes.push(`Cluster under ${sup.name} is incomplete, so ${sup.name} stays a table of its own (roll-down would lose rows that are no subtype).`);
				for (const r of rels) r.clusterId = void 0;
				drop();
				continue;
			}
			const inherited = sup.attributes.filter((a) => !a.isPK);
			const supAsChild = model.relationships.filter((x) => x.childId === sup.id && !rels.includes(x) && x.parentId !== sup.id);
			for (const r of rels) {
				const sub = entity(r.childId);
				if (!sub) continue;
				const keyOf = new Map(r.pairs.map((p) => [p.parentAttrId, p.childAttrId]));
				for (const p of r.pairs) p.migrated = false;
				const copyOf = /* @__PURE__ */ new Map();
				let at = -1;
				sub.attributes.forEach((a, i) => {
					if (a.isPK) at = i;
				});
				for (const a of inherited) {
					const copy = {
						...a,
						id: uid(),
						name: uniqueName(a.name, sub.attributes.map((x) => x.name), " ")
					};
					sub.attributes.splice(++at, 0, copy);
					copyOf.set(a.id, copy.id);
					result.origin.set(copy.id, a.id);
				}
				for (const x of supAsChild) model.relationships.push({
					...x,
					id: uid(),
					name: uniqueName(`${x.name} ${sub.name}`, model.relationships.map((y) => y.name), " "),
					childId: sub.id,
					pairs: x.pairs.map((p) => ({
						...p,
						migrated: false,
						childAttrId: copyOf.get(p.childAttrId) ?? keyOf.get(p.childAttrId) ?? p.childAttrId
					}))
				});
			}
			for (const x of model.relationships.filter((y) => y.parentId === sup.id && !rels.includes(y))) {
				const child = entity(x.childId);
				result.notes.push(`Relationship ${x.name} pointed at ${sup.name}, which no longer exists after roll-down; ${child?.name ?? "the child"} keeps the columns without a foreign key.`);
				for (const p of x.pairs) p.migrated = false;
			}
			model.relationships = model.relationships.filter((x) => x.parentId !== sup.id && x.childId !== sup.id);
			removeEntity(sup.id);
			drop();
		}
	}
	model.clusters = void 0;
	syncForeignKeys(model);
	return result;
}
// src/core/physical.ts
var fill = (template, values) => template.replace(/\{(\w+)\}/g, (m, key) => values[key] ?? m);
function deriveModel(doc, source, kind, platform, name, options = {}) {
	let src = source;
	let origin = /* @__PURE__ */ new Map();
	if (kind === "physical" && source.clusters?.length && options.subtypes && options.subtypes !== "tables") {
		src = clone(source);
		const res = applySubtypeStrategy(src, options.subtypes);
		origin = res.origin;
		options.notes?.push(...res.notes);
	}
	const ns = doc.naming;
	const target = createModel(kind, name, platform);
	const targetPlatform = target.platform;
	target.notation = src.notation;
	target.sourceModelId = source.id;
	const toPhysicalNames = src.kind !== "physical" && kind === "physical";
	const toLogicalNames = src.kind === "physical" && kind !== "physical";
	const rename = (n) => toPhysicalNames ? applyNaming(n, ns) : toLogicalNames ? logicalName(n, ns) : n;
	const tableName = (n) => toPhysicalNames && ns.tablePrefix ? ns.tablePrefix + rename(n) : rename(n);
	const eMap = /* @__PURE__ */ new Map();
	const aMap = /* @__PURE__ */ new Map();
	const tableNames = [];
	for (const e of src.entities) {
		const colNames = [];
		const ne = {
			id: uid(),
			kind: e.kind,
			name: uniqueName(tableName(e.name), tableNames, "_"),
			schema: e.schema,
			storage: kind === "physical" ? e.storage : void 0,
			definition: e.definition,
			note: e.note,
			viewSql: e.viewSql,
			color: e.color,
			role: e.role,
			tags: e.tags ? [...e.tags] : void 0,
			termId: e.termId,
			owner: e.owner,
			steward: e.steward,
			scd: e.scd,
			retention: e.retention,
			props: e.props ? { ...e.props } : void 0,
			checks: e.checks?.map((c) => ({
				...c,
				id: uid()
			})),
			sourceId: e.id,
			attributes: e.attributes.map((a) => {
				const t = convertType(a, src.platform, targetPlatform);
				const na = {
					...a,
					id: uid(),
					name: uniqueName(rename(a.name), colNames, "_"),
					dataType: t.dataType,
					length: t.length,
					scale: t.scale,
					identity: kind === "physical" ? a.identity : void 0,
					tags: a.tags ? [...a.tags] : void 0,
					props: a.props ? { ...a.props } : void 0,
					sourceId: origin.get(a.id) ?? a.id
				};
				colNames.push(na.name);
				aMap.set(a.id, na.id);
				return na;
			}),
			indexes: []
		};
		if (toPhysicalNames && ns.pkTemplate) ne.pkName = fill(ns.pkTemplate, { table: ne.name });
		ne.indexes = e.indexes.map((ix) => ({
			id: uid(),
			name: toPhysicalNames && ns.ixTemplate ? fill(ns.ixTemplate, {
				table: ne.name,
				columns: ix.attributeIds.map((x) => ne.attributes.find((a) => a.sourceId === (origin.get(x) ?? x))?.name ?? "").filter(Boolean).join("_")
			}) : rename(ix.name),
			unique: ix.unique,
			attributeIds: ix.attributeIds.map((x) => aMap.get(x)).filter(Boolean),
			...ix.kind ? { kind: ix.kind } : {},
			...ix.where ? { where: ix.where } : {},
			...ix.includeIds?.length ? { includeIds: ix.includeIds.map((x) => aMap.get(x)).filter(Boolean) } : {}
		}));
		tableNames.push(ne.name);
		eMap.set(e.id, ne.id);
		target.entities.push(ne);
	}
	target.submodels = src.submodels.map((s) => {
		const positions = {};
		for (const [id, p] of Object.entries(s.positions)) {
			const nid = eMap.get(id);
			if (nid) positions[nid] = {
				x: p.x,
				y: p.y
			};
		}
		return {
			id: uid(),
			name: s.name,
			isMain: s.isMain,
			entityIds: s.entityIds.map((id) => eMap.get(id)).filter(Boolean),
			positions,
			...s.notes?.length ? { notes: s.notes.map((n) => ({
				...n,
				id: uid()
			})) } : {}
		};
	});
	const assocs = [];
	const relNames = [];
	const pushRel = (r) => {
		r.name = uniqueName(r.name, relNames, "_");
		relNames.push(r.name);
		target.relationships.push(r);
	};
	for (const r of src.relationships) {
		const parentId = eMap.get(r.parentId);
		const childId = eMap.get(r.childId);
		if (!parentId || !childId) continue;
		if (r.type === "many-to-many" && kind === "physical") {
			const parent = src.entities.find((e) => e.id === r.parentId);
			const child = src.entities.find((e) => e.id === r.childId);
			const assoc = {
				id: uid(),
				kind: "table",
				name: uniqueName(tableName(`${parent.name} ${child.name}`), tableNames, "_"),
				attributes: [],
				indexes: [],
				definition: `Associative table resolving the many-to-many relationship "${r.name}".`
			};
			tableNames.push(assoc.name);
			target.entities.push(assoc);
			assocs.push({
				id: assoc.id,
				parentId,
				childId
			});
			src.submodels.forEach((s, i) => {
				if (!(s.isMain || s.entityIds.includes(r.parentId) && s.entityIds.includes(r.childId))) return;
				const a = s.positions[r.parentId] ?? {
					x: 0,
					y: 0
				};
				const b = s.positions[r.childId] ?? {
					x: 0,
					y: 0
				};
				const ts = target.submodels[i];
				ts.positions[assoc.id] = {
					x: Math.round((a.x + b.x) / 2),
					y: Math.round((a.y + b.y) / 2) + 120
				};
				if (!ts.isMain) ts.entityIds.push(assoc.id);
			});
			const mk = (pid, pname) => ({
				id: uid(),
				name: `FK_${assoc.name}_${pname}`,
				parentId: pid,
				childId: assoc.id,
				type: "identifying",
				optional: false,
				cardinality: "zero-or-more",
				onDelete: r.onDelete,
				onUpdate: r.onUpdate,
				pairs: [],
				sourceId: r.id
			});
			pushRel(mk(parentId, target.entities.find((e) => e.id === parentId).name));
			pushRel(mk(childId, target.entities.find((e) => e.id === childId).name));
			continue;
		}
		const nameOf = (id) => target.entities.find((e) => e.id === id)?.name ?? "";
		pushRel({
			...r,
			id: uid(),
			clusterId: void 0,
			name: toPhysicalNames ? ns.fkTemplate ? fill(ns.fkTemplate, {
				child: nameOf(childId),
				parent: nameOf(parentId)
			}) : rename(r.name) : r.name,
			parentId,
			childId,
			sourceId: r.id,
			pairs: r.pairs.map((p) => ({
				...p,
				parentAttrId: aMap.get(p.parentAttrId),
				childAttrId: aMap.get(p.childAttrId)
			})).filter((p) => p.parentAttrId && p.childAttrId)
		});
	}
	if (kind !== "physical" && src.clusters?.length) {
		target.clusters = [];
		for (const c of src.clusters) {
			const supertypeId = eMap.get(c.supertypeId);
			if (!supertypeId) continue;
			const nc = {
				id: uid(),
				supertypeId,
				complete: c.complete,
				exclusive: c.exclusive,
				discriminatorAttrId: c.discriminatorAttrId ? aMap.get(c.discriminatorAttrId) : void 0
			};
			target.clusters.push(nc);
			for (const r of target.relationships) if (src.relationships.find((x) => x.id === r.sourceId)?.clusterId === c.id) r.clusterId = nc.id;
		}
	}
	if (!mainSubmodel(target)) throw new Error("derived model has no main submodel");
	syncForeignKeys(target);
	applyDomainChecks(target, doc.domains);
	const fk = fkAttrIds(target);
	const assocIds = new Set(assocs.map((a) => a.id));
	for (const sub of target.submodels) {
		const members = submodelEntities(target, sub);
		const rectOf = (e) => {
			const l = measureEntity(e, fk, DEFAULT_DISPLAY);
			const p = sub.positions[e.id] ?? {
				x: 0,
				y: 0
			};
			return {
				x: p.x,
				y: p.y,
				w: l.w,
				h: l.h
			};
		};
		const placed = /* @__PURE__ */ new Map();
		for (const e of members) if (!assocIds.has(e.id)) placed.set(e.id, rectOf(e));
		for (const a of assocs) {
			const e = members.find((m) => m.id === a.id);
			const pr = placed.get(a.parentId);
			const cr = placed.get(a.childId);
			if (!e || !pr || !cr) continue;
			const size = rectOf(e);
			const start = {
				x: (pr.x + pr.w / 2 + cr.x + cr.w / 2) / 2 - size.w / 2,
				y: (pr.y + pr.h / 2 + cr.y + cr.h / 2) / 2 - size.h / 2
			};
			const spot = findFreeSpot([...placed.values()], size.w, size.h, start);
			sub.positions[e.id] = spot;
			placed.set(e.id, {
				...size,
				x: spot.x,
				y: spot.y
			});
		}
		const rects = members.map(rectOf);
		let overlap = false;
		for (let i = 0; i < rects.length && !overlap; i++) for (let j = i + 1; j < rects.length; j++) if (intersects({
			x: rects[i].x - 10,
			y: rects[i].y - 10,
			w: rects[i].w + 20,
			h: rects[i].h + 20
		}, rects[j])) {
			overlap = true;
			break;
		}
		if (overlap) {
			const ids = new Set(members.map((m) => m.id));
			const pos = layoutEntities(members, target.relationships.filter((r) => ids.has(r.parentId) && ids.has(r.childId)), fk);
			for (const e of members) sub.positions[e.id] = pos[e.id];
		}
	}
	return target;
}
// src/core/report.ts
/**
* Self-contained HTML data dictionary report. Every model value is HTML-escaped.
* `diagrams` optionally maps model id -> SVG markup produced by this application.
*/
function generateReport(doc, diagrams = {}) {
	const out = [];
	out.push("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">", `<title>${escapeHtml(doc.name)} - Data Dictionary</title>`, "<style>", "body{font:14px/1.45 \"Segoe UI\",system-ui,sans-serif;color:#1e293b;margin:32px;max-width:1100px}", "h1{font-size:24px;margin:0 0 4px}h2{font-size:19px;margin:36px 0 8px;border-bottom:2px solid #334155;padding-bottom:4px}", "h3{font-size:15px;margin:24px 0 6px}table{border-collapse:collapse;width:100%;margin:6px 0 12px}", "th,td{border:1px solid #cbd5e1;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9}", ".muted{color:#64748b}.diagram{overflow:auto;border:1px solid #cbd5e1;margin:8px 0;padding:8px}", "code{font-family:Consolas,monospace;font-size:13px}nav a{margin-right:12px}", ".tag{border:1px solid;border-left-width:5px;border-radius:3px;padding:0 4px;font-size:12px;white-space:nowrap}", "@page{size:A4;margin:14mm}", "@media print{body{margin:0;max-width:none;font-size:11px}nav{display:none}h2{break-before:page}h2:first-of-type{break-before:auto}", "h3{break-after:avoid}thead{display:table-header-group}tr{break-inside:avoid}.diagram{overflow:visible;border:0;padding:0}", ".diagram svg{max-width:100%;height:auto}th{background:#f1f5f9 !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}", "</style></head><body>", `<h1>${escapeHtml(doc.name)}</h1><p class="muted">Data dictionary report &middot; ${doc.models.length} model(s)</p>`, "<nav>");
	doc.models.forEach((m, i) => out.push(`<a href="#m${i}">${escapeHtml(m.name)}</a>`));
	out.push("</nav>");
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	const tagHtml = (tags) => (tags ?? []).map((t) => `<span class="tag" style="border-color:${doc.tags.find((d) => d.name === t)?.color ?? "#64748b"}">${escapeHtml(t)}</span>`).join(" ");
	doc.models.forEach((m, i) => {
		const fk = fkAttrIds(m);
		const kind = m.kind === "physical" && m.platform ? `Physical &middot; ${escapeHtml(PLATFORM_LABEL[m.platform])}` : KIND_LABEL[m.kind];
		const tables = m.entities.filter((e) => e.kind === "table");
		const views = m.entities.filter((e) => e.kind === "view");
		out.push(`<h2 id="m${i}">${escapeHtml(m.name)}</h2>`);
		out.push(`<p class="muted">${kind} &middot; ${tables.length} ${m.kind === "physical" ? "tables" : "entities"}, ${views.length} views, ${m.relationships.length} relationships</p>`);
		if (diagrams[m.id]) out.push(`<div class="diagram">${diagrams[m.id]}</div>`);
		for (const e of m.entities) {
			out.push(`<h3>${escapeHtml(e.schema ? `${e.schema}.${e.name}` : e.name)}${e.kind === "view" ? " <span class=\"muted\">(view)</span>" : ""}</h3>`);
			if (e.definition) out.push(`<p>${escapeHtml(e.definition)}</p>`);
			const facts = [
				e.role ? `Role: ${escapeHtml(ENTITY_ROLES.find((r) => r.role === e.role)?.label ?? e.role)}` : "",
				e.owner ? `Owner: ${escapeHtml(e.owner)}` : "",
				e.steward ? `Steward: ${escapeHtml(e.steward)}` : "",
				e.termId && term.has(e.termId) ? `Business term: ${escapeHtml(term.get(e.termId))}` : "",
				e.tags?.length ? `Classification: ${tagHtml(e.tags)}` : "",
				e.retention ? `Retention: ${escapeHtml(e.retention)}` : "",
				e.scd ? `SCD type ${e.scd}` : "",
				...Object.entries(e.props ?? {}).map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`)
			].filter(Boolean);
			if (facts.length) out.push(`<p class="muted">${facts.join(" &middot; ")}</p>`);
			if (e.note) out.push(`<p class="muted">${escapeHtml(e.note)}</p>`);
			if (e.kind === "view") {
				out.push(`<pre><code>${escapeHtml(e.viewSql ?? "")}</code></pre>`);
				continue;
			}
			out.push("<table><thead><tr><th>Name</th><th>Data type</th><th>Null</th><th>Key</th><th>Default</th><th>Classification</th><th>Definition</th></tr></thead>");
			for (const a of e.attributes) {
				const key = [a.isPK ? "PK" : "", fk.has(a.id) ? "FK" : ""].filter(Boolean).join(", ");
				out.push(`<tr><td>${escapeHtml(a.name)}</td><td><code>${escapeHtml(formatType(a))}</code></td><td>${a.nullable ? "Yes" : "No"}</td><td>${key}</td><td>${escapeHtml(a.defaultValue ?? "")}</td><td>${tagHtml(a.tags)}${a.masking ? ` <span class="muted">mask: ${escapeHtml(a.masking)}</span>` : ""}</td><td>${a.termId && term.has(a.termId) ? `<i>${escapeHtml(term.get(a.termId))}</i>. ` : ""}${escapeHtml(a.definition ?? "")}</td></tr>`);
			}
			out.push("</table>");
			if (e.checks?.length) {
				out.push("<table><tr><th>Check constraint</th><th>Expression</th></tr>");
				for (const c of e.checks) out.push(`<tr><td>${escapeHtml(c.name)}</td><td><code>${escapeHtml(c.expression)}</code></td></tr>`);
				out.push("</table>");
			}
			if (e.indexes.length) {
				out.push("<table><tr><th>Index</th><th>Unique</th><th>Kind</th><th>Columns</th><th>Filter</th></tr>");
				for (const ix of e.indexes) {
					const cols = ix.attributeIds.map((id) => e.attributes.find((a) => a.id === id)?.name ?? "?").join(", ");
					out.push(`<tr><td>${escapeHtml(ix.name)}</td><td>${ix.unique ? "Yes" : "No"}</td><td>${escapeHtml(ix.kind ?? "")}</td><td>${escapeHtml(cols)}</td><td><code>${escapeHtml(ix.where ?? "")}</code></td></tr>`);
				}
				out.push("</table>");
			}
		}
		if (m.relationships.length) {
			out.push("<h3>Relationships</h3><table><tr><th>Name</th><th>Parent</th><th>Child</th><th>Type</th><th>Columns</th></tr>");
			for (const r of m.relationships) {
				const parent = m.entities.find((e) => e.id === r.parentId);
				const child = m.entities.find((e) => e.id === r.childId);
				const cols = r.pairs.map((p) => {
					const pa = parent?.attributes.find((a) => a.id === p.parentAttrId)?.name ?? "?";
					return `${child?.attributes.find((a) => a.id === p.childAttrId)?.name ?? "?"} -> ${pa}`;
				}).join(", ");
				const type = r.type === "non-identifying" ? `non-identifying, ${r.optional ? "optional" : "mandatory"}` : r.type;
				out.push(`<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(parent?.name ?? "?")}</td><td>${escapeHtml(child?.name ?? "?")}</td><td>${escapeHtml(type)}</td><td>${escapeHtml(cols)}</td></tr>`);
			}
			out.push("</table>");
		}
	});
	if (doc.domains.length) {
		out.push("<h2>Domains</h2><table><tr><th>Name</th><th>Data type</th><th>Null</th><th>Default</th><th>Definition</th></tr>");
		for (const d of doc.domains) out.push(`<tr><td>${escapeHtml(d.name)}</td><td><code>${escapeHtml(formatType(d))}</code></td><td>${d.nullable ? "Yes" : "No"}</td><td>${escapeHtml(d.defaultValue ?? "")}</td><td>${escapeHtml(d.definition ?? "")}</td></tr>`);
		out.push("</table>");
	}
	if (doc.glossary.length) {
		out.push("<h2>Business Glossary</h2><table><tr><th>Term</th><th>Definition</th><th>Synonyms</th><th>Steward</th></tr>");
		for (const t of doc.glossary) out.push(`<tr><td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.definition ?? "")}</td><td>${escapeHtml(t.synonyms ?? "")}</td><td>${escapeHtml(t.steward ?? "")}</td></tr>`);
		out.push("</table>");
	}
	const mappings = validMappings(doc);
	if (mappings.length) {
		out.push("<h2>Source-to-Target Mappings</h2><table><tr><th>Target</th><th>Source</th><th>Transformation</th><th>Notes</th></tr>");
		for (const mp of mappings) out.push(`<tr><td>${escapeHtml(nodeLabel(doc, {
			modelId: mp.targetModelId,
			entityId: mp.targetEntityId
		}, mp.targetAttrId))}</td><td>${escapeHtml(nodeLabel(doc, {
			modelId: mp.sourceModelId,
			entityId: mp.sourceEntityId
		}, mp.sourceAttrId))}</td><td><code>${escapeHtml(mp.expression ?? "")}</code>${mp.join ? `<br>Join: <code>${escapeHtml(mp.join)}</code>` : ""}${mp.filter ? `<br>Filter: <code>${escapeHtml(mp.filter)}</code>` : ""}</td><td>${escapeHtml(mp.notes ?? "")}${mp.assertion ? `<br>Assertion: <code>${escapeHtml(mp.assertion)}</code>` : ""}</td></tr>`);
		out.push("</table>");
	}
	out.push("</body></html>");
	return out.join("\n");
}
// src/core/infer.ts
var singular = (s) => s.length > 3 && /s$/i.test(s) ? s.slice(0, -1) : s;
var norm$1 = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/**
* Proposes relationships for a model whose foreign keys were never declared (data lakes,
* legacy schemas). A column is taken as a reference to table P when P has a single-column
* primary key of the same data type and the column is named after it:
* the key's own (non-generic) name, or <table>_<key> / <table>id in singular or plural form.
* Ambiguous columns (more than one candidate parent) are left alone.
* Returns the relationships it added.
*/
function inferRelationships(model) {
	const tables = model.entities.filter((e) => e.kind === "table");
	const parents = [];
	for (const t of tables) {
		const pk = t.attributes.filter((a) => a.isPK);
		if (pk.length === 1) parents.push({
			table: t,
			pk: pk[0]
		});
	}
	const linked = /* @__PURE__ */ new Set();
	for (const r of model.relationships) for (const p of r.pairs) linked.add(p.childAttrId);
	const added = [];
	for (const child of tables) for (const col of child.attributes) {
		if (linked.has(col.id)) continue;
		const cn = norm$1(col.name);
		const candidates = parents.filter(({ table, pk }) => {
			if (table.id === child.id || !sameType(col, pk)) return false;
			const pkName = norm$1(pk.name);
			const tn = norm$1(table.name);
			if (!(pkName === "id" || pkName === "key" || pkName === "code") && cn === pkName) return true;
			return [tn, norm$1(singular(table.name))].some((base) => cn === base + pkName || cn === base + "id" || cn === base + "key");
		});
		if (candidates.length !== 1) continue;
		const { table: parent, pk } = candidates[0];
		const identifying = col.isPK && !wouldCycle(model, parent.id, child.id);
		const rel = {
			id: uid(),
			name: uniqueName(model.kind === "physical" ? `FK_${child.name}_${parent.name}` : `${parent.name}_${child.name}`, model.relationships.map((r) => r.name), "_"),
			parentId: parent.id,
			childId: child.id,
			type: identifying ? "identifying" : "non-identifying",
			optional: !identifying && col.nullable,
			cardinality: "zero-or-more",
			onDelete: "NO ACTION",
			onUpdate: "NO ACTION",
			pairs: [{
				parentAttrId: pk.id,
				childAttrId: col.id,
				migrated: false,
				roleNamed: col.name !== pk.name
			}],
			definition: "Inferred from column names."
		};
		model.relationships.push(rel);
		linked.add(col.id);
		added.push(rel);
	}
	if (added.length) syncForeignKeys(model);
	return added;
}
// src/core/sqlimport.ts
var WORD_START = /[A-Za-z_@#\u0080-￿]/;
var WORD_PART = /[A-Za-z0-9_@#$\u0080-￿]/;
function tokenize(src, backslashEscapes = false) {
	const out = [];
	const n = src.length;
	let i = 0;
	const quoted = (close, kind) => {
		let j = i + 1;
		let v = "";
		while (j < n) {
			if (backslashEscapes && kind === "s" && src[j] === "\\" && j + 1 < n) {
				const e = src[j + 1];
				v += e === "n" ? "\n" : e === "t" ? "	" : e;
				j += 2;
				continue;
			}
			if (src[j] === close) {
				if (src[j + 1] === close) {
					v += close;
					j += 2;
					continue;
				}
				break;
			}
			v += src[j++];
		}
		out.push({
			k: kind,
			v,
			a: i,
			b: Math.min(j + 1, n)
		});
		i = j + 1;
	};
	while (i < n) {
		const c = src[i];
		if (c <= " " || c === "\xA0") i++;
		else if (c === "-" && src[i + 1] === "-") while (i < n && src[i] !== "\n") i++;
		else if (c === "/" && src[i + 1] === "*") {
			const e = src.indexOf("*/", i + 2);
			i = e < 0 ? n : e + 2;
		} else if (c === "'") quoted("'", "s");
		else if (c === "\"" || c === "`") quoted(c, "q");
		else if (c === "[" && /[A-Za-z_#@ ]/.test(src[i + 1] ?? "")) quoted("]", "q");
		else if (c === "$" && /^\$[A-Za-z_]*\$/.test(src.slice(i, i + 64))) {
			const tag = /^\$[A-Za-z_]*\$/.exec(src.slice(i, i + 64))[0];
			const e = src.indexOf(tag, i + tag.length);
			const end = e < 0 ? n : e + tag.length;
			out.push({
				k: "s",
				v: src.slice(i + tag.length, e < 0 ? n : e),
				a: i,
				b: end
			});
			i = end;
		} else if (c >= "0" && c <= "9") {
			let j = i + 1;
			while (j < n && /[0-9.]/.test(src[j])) j++;
			out.push({
				k: "n",
				v: src.slice(i, j),
				a: i,
				b: j
			});
			i = j;
		} else if (WORD_START.test(c)) {
			let j = i + 1;
			while (j < n && WORD_PART.test(src[j])) j++;
			if (j - i === 1 && (c === "N" || c === "n") && src[j] === "'") i = j;
			else {
				out.push({
					k: "w",
					v: src.slice(i, j),
					a: i,
					b: j
				});
				i = j;
			}
		} else {
			out.push({
				k: "p",
				v: c,
				a: i,
				b: i + 1
			});
			i++;
		}
	}
	return out;
}
/** Removes parentheses that wrap the whole expression: ((a = 1)) -> a = 1. */
function stripOuterParens(text) {
	let s = text.trim();
	for (;;) {
		if (!s.startsWith("(") || !s.endsWith(")")) return s;
		let depth = 0;
		let quote = "";
		let wraps = true;
		for (let i = 0; i < s.length; i++) {
			const ch = s[i];
			if (quote) {
				if (ch === quote) quote = "";
			} else if (ch === "'" || ch === "\"") quote = ch;
			else if (ch === "(") depth++;
			else if (ch === ")" && --depth === 0 && i < s.length - 1) {
				wraps = false;
				break;
			}
		}
		if (!wraps) return s;
		s = s.slice(1, -1).trim();
	}
}
var Cursor = class {
	t;
	src;
	i = 0;
	constructor(t, src) {
		this.t = t;
		this.src = src;
	}
	peek(o = 0) {
		return this.t[this.i + o];
	}
	kw(o = 0) {
		const x = this.t[this.i + o];
		return x && x.k === "w" ? x.v.toUpperCase() : "";
	}
	done() {
		return this.i >= this.t.length;
	}
	p(ch, o = 0) {
		const x = this.t[this.i + o];
		return !!x && x.k === "p" && x.v === ch;
	}
	eatP(ch) {
		if (!this.p(ch)) return false;
		this.i++;
		return true;
	}
	/** Consumes the given keyword sequence if it is next. */
	eat(...words) {
		for (let j = 0; j < words.length; j++) if (this.kw(j) !== words[j]) return false;
		this.i += words.length;
		return true;
	}
	ident() {
		const x = this.peek();
		if (!x || x.k !== "w" && x.k !== "q") return void 0;
		this.i++;
		return x.v;
	}
	name() {
		const parts = [];
		for (;;) {
			const tok = this.peek();
			const id = this.ident();
			if (id === void 0) break;
			if (tok?.k === "q" && id.includes(".")) parts.push(...id.split(".").filter(Boolean));
			else parts.push(id);
			if (!this.eatP(".")) break;
		}
		if (!parts.length) return null;
		return {
			name: parts[parts.length - 1],
			schema: parts.length > 1 ? parts[parts.length - 2] : void 0
		};
	}
	/** At '(': skips to just after the matching ')'. */
	skipParens() {
		if (!this.p("(")) return;
		let depth = 0;
		while (!this.done()) {
			const x = this.t[this.i++];
			if (x.k !== "p") continue;
			if (x.v === "(") depth++;
			else if (x.v === ")" && --depth === 0) return;
		}
	}
	/** At '(': returns the source text between the parentheses and moves past the closing one. */
	parenText() {
		if (!this.p("(")) return null;
		const open = this.t[this.i];
		this.skipParens();
		const close = this.t[this.i - 1];
		return close && close !== open ? this.src.slice(open.b, close.a).trim() : null;
	}
	/** At '(': reads a column name list such as (a, b DESC, c(10)). */
	colList() {
		const cols = [];
		if (!this.eatP("(")) return cols;
		while (!this.done() && !this.p(")")) {
			const id = this.ident();
			if (id !== void 0) cols.push(id);
			while (!this.done() && !this.p(",") && !this.p(")")) if (this.p("(")) this.skipParens();
			else this.i++;
			this.eatP(",");
		}
		this.eatP(")");
		return cols;
	}
};
var COL_STOP = /* @__PURE__ */ new Set([
	"NOT",
	"NULL",
	"DEFAULT",
	"PRIMARY",
	"UNIQUE",
	"REFERENCES",
	"CONSTRAINT",
	"CHECK",
	"GENERATED",
	"AS",
	"IDENTITY",
	"AUTO_INCREMENT",
	"AUTOINCREMENT",
	"COLLATE",
	"COMMENT"
]);
var DEFAULT_STOP = /* @__PURE__ */ new Set([
	"NOT",
	"NULL",
	"PRIMARY",
	"UNIQUE",
	"REFERENCES",
	"CONSTRAINT",
	"CHECK",
	"COLLATE",
	"COMMENT",
	"GENERATED",
	"AUTO_INCREMENT",
	"AUTOINCREMENT",
	"IDENTITY",
	"ON",
	"ENABLE",
	"DISABLE",
	"WITH",
	"ENCODE",
	"MASKED",
	"ROWGUIDCOL",
	"VISIBLE",
	"INVISIBLE"
]);
var TYPE_CONT = {
	DOUBLE: ["PRECISION"],
	CHARACTER: ["VARYING"],
	CHAR: ["VARYING"],
	NCHAR: ["VARYING"],
	NATIONAL: ["CHARACTER", "CHAR"],
	LONG: ["RAW", "VARCHAR"],
	BIT: ["VARYING"]
};
var COMMON_TYPES = /* @__PURE__ */ new Set([
	"INT",
	"INTEGER",
	"BIGINT",
	"SMALLINT",
	"TINYINT",
	"VARCHAR",
	"VARCHAR2",
	"NVARCHAR",
	"NVARCHAR2",
	"CHAR",
	"NCHAR",
	"TEXT",
	"NUMBER",
	"NUMERIC",
	"DECIMAL",
	"DATE",
	"DATETIME",
	"TIMESTAMP",
	"BOOLEAN",
	"BIT",
	"FLOAT",
	"DOUBLE",
	"REAL",
	"UUID",
	"JSON",
	"BLOB",
	"CLOB",
	"BINARY",
	"VARBINARY",
	"STRING"
]);
var SERIAL = {
	SERIAL: "INTEGER",
	BIGSERIAL: "BIGINT",
	SMALLSERIAL: "SMALLINT"
};
function parseReferences(c) {
	if (!c.eat("REFERENCES")) return null;
	const ref = c.name();
	if (!ref) return null;
	const refCols = c.p("(") ? c.colList() : [];
	let onDelete = "NO ACTION";
	let onUpdate = "NO ACTION";
	for (;;) {
		if (c.eat("MATCH")) {
			c.i++;
			continue;
		}
		if (c.kw() !== "ON" || c.kw(1) !== "DELETE" && c.kw(1) !== "UPDATE") break;
		const event = c.kw(1);
		c.i += 2;
		let action;
		if (c.eat("SET", "NULL")) action = "SET NULL";
		else if (c.eat("SET", "DEFAULT")) action = "SET DEFAULT";
		else if (c.eat("NO", "ACTION")) action = "NO ACTION";
		else if (c.eat("CASCADE")) action = "CASCADE";
		else if (c.eat("RESTRICT")) action = "RESTRICT";
		else break;
		if (event === "DELETE") onDelete = action;
		else onUpdate = action;
	}
	return {
		ref,
		refCols,
		onDelete,
		onUpdate
	};
}
/** Parses a table-level constraint at the cursor. Returns false when it is not one. */
function parseConstraint(c, table, cname) {
	const k = c.kw();
	const skipToParen = () => {
		let name;
		while (!c.done() && !c.p("(")) {
			const u = c.kw();
			const x = c.peek();
			if (![
				"KEY",
				"INDEX",
				"CLUSTERED",
				"NONCLUSTERED"
			].includes(u) && (x.k === "w" || x.k === "q")) name ??= x.v;
			c.i++;
		}
		return name;
	};
	if (k === "PRIMARY") {
		c.eat("PRIMARY", "KEY");
		skipToParen();
		table.pk = {
			name: cname,
			cols: c.colList()
		};
		return true;
	}
	if (k === "UNIQUE") {
		c.i++;
		const inner = skipToParen();
		table.indexes.push({
			name: cname ?? inner,
			cols: c.colList(),
			unique: true
		});
		return true;
	}
	if (k === "FOREIGN") {
		c.eat("FOREIGN", "KEY");
		const inner = skipToParen();
		const cols = c.colList();
		const ref = parseReferences(c);
		if (ref) table.fks.push({
			name: cname ?? inner,
			cols,
			...ref
		});
		return true;
	}
	if (k === "CHECK" && c.p("(", 1)) {
		c.i++;
		const expression = c.parenText();
		if (expression) table.checks.push({
			name: cname,
			expression
		});
		return true;
	}
	return false;
}
/** At OPTIONS(...): returns the description option (BigQuery) and moves past the list. */
function optionsDescription(c) {
	c.i++;
	const start = c.i;
	c.skipParens();
	for (let i = start; i + 2 < c.i; i++) {
		const [k, eq, v] = [
			c.t[i],
			c.t[i + 1],
			c.t[i + 2]
		];
		if (k.k === "w" && k.v.toLowerCase() === "description" && eq.k === "p" && eq.v === "=" && (v.k === "s" || v.k === "q")) return v.v;
	}
}
function parseColumn(c, table) {
	const nameTok = c.peek();
	if (!nameTok || nameTok.k !== "w" && nameTok.k !== "q") return;
	c.i++;
	const col = {
		name: nameTok.v,
		dataType: ""
	};
	const first = c.peek();
	if (first && (first.k === "w" || first.k === "q") && !(first.k === "w" && COL_STOP.has(first.v.toUpperCase()))) {
		c.i++;
		let base = first.v.toUpperCase();
		while (c.p(".")) {
			c.i++;
			const part = c.ident();
			if (part) base = part.toUpperCase();
		}
		const words = [base];
		for (;;) {
			const next = c.kw();
			if (next && TYPE_CONT[words[words.length - 1]]?.includes(next)) {
				words.push(next);
				c.i++;
			} else break;
		}
		if (c.p("(")) {
			c.i++;
			const args = [];
			while (!c.done() && !c.p(")")) args.push(c.t[c.i++]);
			c.eatP(")");
			const nums = args.filter((a) => a.k === "n" || a.k === "w" && a.v.toUpperCase() === "MAX" || a.k === "p" && a.v === "-");
			let neg = false;
			const vals = [];
			for (const a of nums) if (a.k === "p") neg = true;
			else {
				vals.push(a.k === "w" ? -1 : (neg ? -1 : 1) * Number(a.v));
				neg = false;
			}
			if (vals.length) col.length = vals[0];
			if (vals.length > 1) col.scale = vals[1];
		}
		if ((c.kw() === "WITH" || c.kw() === "WITHOUT") && (c.kw(1) === "TIME" || c.kw(1) === "LOCAL" && c.kw(2) === "TIME")) while (!c.done()) {
			const u = c.kw();
			words.push(u);
			c.i++;
			if (u === "ZONE") break;
		}
		let type = words.join(" ");
		while (c.p("[") && c.p("]", 1)) {
			type += "[]";
			c.i += 2;
		}
		if (SERIAL[type]) {
			type = SERIAL[type];
			col.identity = true;
		}
		col.dataType = type;
	}
	let pending;
	while (!c.done()) {
		const u = c.kw();
		if (u === "NOT" && c.kw(1) === "NULL") {
			col.nullable = false;
			c.i += 2;
		} else if (u === "NULL") {
			col.nullable = true;
			c.i++;
		} else if (u === "DEFAULT") {
			c.i++;
			const start = c.i;
			let depth = 0;
			while (!c.done()) {
				const x = c.peek();
				if (x.k === "p" && x.v === "(") depth++;
				else if (x.k === "p" && x.v === ")") depth--;
				else if (depth === 0 && x.k === "w" && c.i > start && DEFAULT_STOP.has(x.v.toUpperCase())) break;
				c.i++;
			}
			if (c.i > start) {
				const text = c.src.slice(c.t[start].a, c.t[c.i - 1].b).trim();
				if (!/^null$/i.test(text)) col.defaultValue = text;
			}
		} else if (u === "PRIMARY") {
			c.i++;
			c.eat("KEY");
			col.pk = true;
		} else if (u === "UNIQUE") {
			c.i++;
			c.eat("KEY");
			col.unique = true;
		} else if (u === "IDENTITY" || u === "AUTO_INCREMENT" || u === "AUTOINCREMENT") {
			col.identity = true;
			c.i++;
			if (c.p("(")) c.skipParens();
		} else if (u === "GENERATED") {
			c.i++;
			while (!c.done() && c.kw() !== "AS") c.i++;
			c.i++;
			if (c.eat("IDENTITY")) col.identity = true;
			if (c.p("(")) c.skipParens();
		} else if (u === "REFERENCES") {
			const ref = parseReferences(c);
			if (ref) table.fks.push({
				name: pending,
				cols: [col.name],
				...ref
			});
			else c.i++;
			pending = void 0;
		} else if (u === "CONSTRAINT") {
			c.i++;
			pending = c.ident();
		} else if (u === "CHECK") {
			c.i++;
			const expression = c.parenText();
			if (expression) table.checks.push({
				name: pending,
				expression
			});
			pending = void 0;
		} else if (u === "AS") {
			c.i++;
			if (c.p("(")) c.skipParens();
		} else if (u === "COLLATE") c.i += 2;
		else if (u === "COMMENT") {
			c.i++;
			const s = c.peek();
			if (s?.k === "s") {
				col.comment = s.v;
				c.i++;
			}
		} else if (u === "OPTIONS" && c.p("(", 1)) {
			const text = optionsDescription(c);
			if (text !== void 0) col.comment = text;
		} else if (c.p("(")) c.skipParens();
		else c.i++;
	}
	table.columns.push(col);
}
function parseTableItem(c, table) {
	let cname;
	if (c.kw() === "CONSTRAINT") {
		c.i++;
		if (![
			"PRIMARY",
			"UNIQUE",
			"FOREIGN",
			"CHECK"
		].includes(c.kw())) cname = c.ident();
		parseConstraint(c, table, cname);
		return;
	}
	const k = c.kw();
	if (k === "PRIMARY" || k === "UNIQUE" || k === "FOREIGN" || k === "CHECK" && c.p("(", 1)) {
		parseConstraint(c, table);
		return;
	}
	if ([
		"PERIOD",
		"LIKE",
		"EXCLUDE"
	].includes(k)) return;
	if ([
		"INDEX",
		"KEY",
		"FULLTEXT",
		"SPATIAL"
	].includes(k)) {
		const second = c.peek(1);
		if (!!second && (second.k === "p" && second.v === "(" || (second.k === "w" || second.k === "q") && c.p("(", 2) && !(second.k === "w" && COMMON_TYPES.has(second.v.toUpperCase())) || (k === "FULLTEXT" || k === "SPATIAL") && ["INDEX", "KEY"].includes(c.kw(1)))) {
			c.i++;
			let name;
			while (!c.done() && !c.p("(")) {
				const x = c.peek();
				if (x.k === "w" || x.k === "q") name ??= x.v;
				c.i++;
			}
			const cols = c.colList();
			if (k === "INDEX" || k === "KEY") table.indexes.push({
				name,
				cols,
				unique: false
			});
			return;
		}
	}
	parseColumn(c, table);
}
var OBJECT_KINDS = {
	SEQUENCE: "sequence",
	PROCEDURE: "procedure",
	PROC: "procedure",
	FUNCTION: "function",
	TRIGGER: "trigger",
	SCHEMA: "schema",
	SYNONYM: "synonym"
};
var keyOf = (n) => n.name.toLowerCase();
function findTable(parsed, ref) {
	const candidates = parsed.tables.filter((t) => keyOf(t) === keyOf(ref));
	if (candidates.length <= 1 || !ref.schema) return candidates[0];
	return candidates.find((t) => t.schema?.toLowerCase() === ref.schema.toLowerCase()) ?? candidates[0];
}
function parseStatement(t, src, parsed) {
	const c = new Cursor(t, src);
	const first = c.kw();
	if (first === "CREATE") {
		let j = 1;
		let unique = false;
		let materialized = false;
		let kind = "";
		const mods = /* @__PURE__ */ new Set();
		while (j < Math.min(t.length, 10)) {
			const u = c.kw(j);
			mods.add(u);
			if (u === "UNIQUE") unique = true;
			if (u === "MATERIALIZED") materialized = true;
			if (u === "TABLE" || u === "VIEW" || u === "INDEX") {
				kind = u;
				break;
			}
			if (OBJECT_KINDS[u]) {
				c.i = j + 1;
				c.eat("IF", "NOT", "EXISTS");
				const nm = c.name();
				if (!nm) return;
				if ([
					"procedure",
					"function",
					"trigger"
				].includes(OBJECT_KINDS[u]) && !t.some((x) => x.k === "s" && src[x.a] === "$")) {
					parsed.warnings.push(`${OBJECT_KINDS[u]} ${nm.name} was not imported: its end cannot be determined in this script.`);
					return;
				}
				parsed.objects.push({
					kind: OBJECT_KINDS[u],
					name: nm.name,
					sql: src.slice(t[0].a, t[t.length - 1].b).trim()
				});
				return;
			}
			if ([
				"DATABASE",
				"TYPE",
				"EXTENSION",
				"ROLE",
				"USER",
				"PACKAGE"
			].includes(u)) return;
			j++;
		}
		if (!kind) return;
		if (kind === "VIEW" && materialized) {
			c.i = j + 1;
			c.eat("IF", "NOT", "EXISTS");
			const nm = c.name();
			if (nm) parsed.objects.push({
				kind: "materialized view",
				name: nm.name,
				sql: src.slice(t[0].a, t[t.length - 1].b).trim()
			});
			return;
		}
		c.i = j + 1;
		if (kind === "INDEX") c.eat("CONCURRENTLY");
		c.eat("IF", "NOT", "EXISTS");
		if (kind === "TABLE") {
			const nm = c.name();
			if (!nm) return;
			if (!c.p("(")) {
				parsed.warnings.push(`Table ${nm.name}: CREATE TABLE without a column list (e.g. AS SELECT) was skipped.`);
				return;
			}
			const table = {
				...nm,
				columns: [],
				indexes: [],
				fks: [],
				checks: []
			};
			c.i++;
			const items = [];
			let cur = [];
			let depth = 0;
			while (!c.done()) {
				const x = c.t[c.i++];
				if (x.k === "p") {
					if (x.v === "(") depth++;
					else if (x.v === ")") {
						if (depth === 0) break;
						depth--;
					} else if (x.v === "," && depth === 0) {
						items.push(cur);
						cur = [];
						continue;
					}
				}
				cur.push(x);
			}
			if (cur.length) items.push(cur);
			while (!c.done()) {
				if (c.kw() === "COMMENT") {
					c.i++;
					c.eatP("=");
					const s = c.peek();
					if (s?.k === "s") table.comment = s.v;
				} else if (c.kw() === "OPTIONS" && c.p("(", 1)) {
					const text = optionsDescription(c);
					if (text !== void 0) table.comment = text;
					continue;
				}
				c.i++;
			}
			for (const item of items) parseTableItem(new Cursor(item, src), table);
			if (findTable(parsed, table) && parsed.tables.some((x) => keyOf(x) === keyOf(table) && (x.schema ?? "").toLowerCase() === (table.schema ?? "").toLowerCase())) {
				parsed.warnings.push(`Table ${table.name} is defined more than once; the last definition wins.`);
				parsed.tables = parsed.tables.filter((x) => !(keyOf(x) === keyOf(table) && (x.schema ?? "").toLowerCase() === (table.schema ?? "").toLowerCase()));
			}
			parsed.tables.push(table);
		} else if (kind === "VIEW") {
			const nm = c.name();
			if (!nm) return;
			while (!c.done() && c.kw() !== "AS") if (c.p("(")) c.skipParens();
			else c.i++;
			const as = c.peek();
			if (!as || c.i + 1 >= t.length) return;
			parsed.views.push({
				...nm,
				sql: src.slice(as.b, t[t.length - 1].b).trim()
			});
		} else {
			const ixName = c.kw() === "ON" ? void 0 : c.name()?.name;
			const early = c.p("(") ? c.colList() : null;
			if (!c.eat("ON")) return;
			c.eat("ONLY");
			const on = c.name();
			if (!on) return;
			let ixKind = mods.has("COLUMNSTORE") ? "columnstore" : mods.has("CLUSTERED") ? "clustered" : mods.has("BITMAP") ? "bitmap" : mods.has("FULLTEXT") ? "fulltext" : void 0;
			const method = () => {
				if (!c.eat("USING")) return;
				const m = c.ident()?.toLowerCase();
				if (m === "hash" || m === "gin" || m === "gist" || m === "brin") ixKind = m;
			};
			method();
			const table = findTable(parsed, on);
			if (!table) {
				parsed.warnings.push(`Index ${ixName ?? "?"}: table ${on.name} is not defined in the script.`);
				return;
			}
			const cols = early ?? (c.p("(") ? c.colList() : null);
			if (!cols) return;
			method();
			let include;
			let where;
			while (!c.done()) {
				if (c.kw() === "INCLUDE" && c.p("(", 1)) {
					c.i++;
					include = c.colList();
					continue;
				}
				if (c.kw() === "WHERE" && c.peek(1)) {
					where = stripOuterParens(src.slice(c.peek(1).a, t[t.length - 1].b).trim());
					break;
				}
				c.i++;
			}
			table.indexes.push({
				name: ixName,
				cols,
				unique,
				kind: ixKind,
				where,
				include
			});
		}
		return;
	}
	if (first === "ALTER" && c.kw(1) === "TABLE") {
		c.i = 2;
		c.eat("ONLY");
		c.eat("IF", "EXISTS");
		c.eat("ONLY");
		const nm = c.name();
		if (!nm) return;
		const table = findTable(parsed, nm);
		let warned = false;
		while (!c.done()) {
			if (c.p("(")) {
				c.skipParens();
				continue;
			}
			if (c.kw() === "MODIFY" && table) {
				c.i++;
				c.eat("COLUMN");
				const colName = c.ident();
				const col = table.columns.find((x) => x.name.toLowerCase() === colName?.toLowerCase());
				while (!c.done() && !c.p(",")) {
					if (c.kw() === "AUTO_INCREMENT" && col) col.identity = true;
					if (c.p("(")) c.skipParens();
					else c.i++;
				}
				continue;
			}
			if (c.kw() !== "ADD") {
				c.i++;
				continue;
			}
			c.i++;
			let cname;
			if (c.eat("CONSTRAINT")) cname = c.ident();
			if ((c.kw() === "KEY" || c.kw() === "INDEX") && table) {
				c.i++;
				const ixName = c.p("(") ? void 0 : c.ident();
				if (c.p("(")) table.indexes.push({
					name: ixName,
					cols: c.colList(),
					unique: false
				});
				continue;
			}
			if (![
				"PRIMARY",
				"UNIQUE",
				"FOREIGN",
				"CHECK"
			].includes(c.kw())) continue;
			if (!table) {
				if (!warned) parsed.warnings.push(`ALTER TABLE ${nm.name}: table is not defined in the script; constraint ignored.`);
				warned = true;
				continue;
			}
			parseConstraint(c, table, cname);
		}
		return;
	}
	if ((first === "EXEC" || first === "EXECUTE") && t.some((x) => x.k === "w" && /sp_addextendedproperty$/i.test(x.v))) {
		const args = /* @__PURE__ */ new Map();
		for (let i = 0; i + 2 < t.length; i++) if (t[i].k === "w" && t[i].v.startsWith("@") && t[i + 1].k === "p" && t[i + 1].v === "=" && t[i + 2].k === "s") args.set(t[i].v.toLowerCase(), t[i + 2].v);
		if (args.get("@name") !== "MS_Description" || !args.has("@level1name")) return;
		const text = args.get("@value") ?? "";
		const owner = {
			name: args.get("@level1name"),
			schema: args.get("@level0name")
		};
		const table = findTable(parsed, owner);
		if (args.has("@level2name")) {
			const col = table?.columns.find((x) => x.name.toLowerCase() === args.get("@level2name").toLowerCase());
			if (col) col.comment = text;
		} else if (table) table.comment = text;
		else {
			const view = parsed.views.find((v) => v.name.toLowerCase() === owner.name.toLowerCase());
			if (view) view.comment = text;
		}
		return;
	}
	if (first === "COMMENT" && c.kw(1) === "ON") {
		const what = c.kw(2);
		c.i = 3;
		const parts = [];
		for (;;) {
			const id = c.ident();
			if (id === void 0) break;
			parts.push(id);
			if (!c.eatP(".")) break;
		}
		if (!c.eat("IS")) return;
		const text = c.peek();
		if (!text || text.k !== "s" || !parts.length) return;
		if (what === "TABLE") {
			const table = findTable(parsed, {
				name: parts[parts.length - 1],
				schema: parts[parts.length - 2]
			});
			if (table) table.comment = text.v;
		} else if (what === "VIEW") {
			const view = parsed.views.find((v) => v.name.toLowerCase() === parts[parts.length - 1].toLowerCase());
			if (view) view.comment = text.v;
		} else if (what === "COLUMN" && parts.length >= 2) {
			const col = findTable(parsed, {
				name: parts[parts.length - 2],
				schema: parts[parts.length - 3]
			})?.columns.find((x) => x.name.toLowerCase() === parts[parts.length - 1].toLowerCase());
			if (col) col.comment = text.v;
		}
	}
}
/** Start of a stored program whose body contains semicolons. */
var PROGRAM_HEAD = /^[ \t]*CREATE\s+(?:OR\s+REPLACE\s+)?(?:(?:NON)?EDITIONABLE\s+)?(?:DEFINER\s*=\s*\S+\s+)?(PROCEDURE|FUNCTION|TRIGGER|PACKAGE\s+BODY|PACKAGE|TYPE\s+BODY|EVENT)\s+([^\s(]+)/im;
function pushProgram(parsed, text, head) {
	const kind = OBJECT_KINDS[head[1].toUpperCase().replace(/\s+/g, " ")] ?? "other";
	const name = head[2].split(".").pop().replace(/[[\]"`]/g, "");
	parsed.objects.push({
		kind,
		name,
		sql: text.trim().replace(/;+\s*$/, "")
	});
}
/** MySQL client scripts: DELIMITER changes the statement terminator around stored programs. */
function parseDelimited(sql, backslashEscapes, parsed) {
	let delimiter = ";";
	let buffer = [];
	const flush = () => {
		const text = buffer.join("\n");
		buffer = [];
		if (!text.trim()) return;
		if (delimiter === ";") {
			parseBatch(text, backslashEscapes, parsed);
			return;
		}
		for (const part of text.split(delimiter)) {
			if (!part.trim()) continue;
			const head = PROGRAM_HEAD.exec(part);
			if (head && part.slice(0, head.index).trim() === "") pushProgram(parsed, part, head);
			else parseBatch(part, backslashEscapes, parsed);
		}
	};
	for (const line of sql.split(/\r?\n/)) {
		const m = /^[ \t]*DELIMITER[ \t]+(\S+)[ \t]*$/i.exec(line);
		if (m) {
			flush();
			delimiter = m[1];
		} else buffer.push(line);
	}
	flush();
}
/** Oracle scripts: a line holding only "/" ends a PL/SQL block. */
function parseSlashBlocks(sql, backslashEscapes, parsed) {
	const chunks = sql.split(/^[ \t]*\/[ \t]*$/m);
	chunks.forEach((chunk, i) => {
		const head = i < chunks.length - 1 ? PROGRAM_HEAD.exec(chunk) : null;
		if (!head) {
			parseBatch(chunk, backslashEscapes, parsed);
			return;
		}
		parseBatch(chunk.slice(0, head.index), backslashEscapes, parsed);
		pushProgram(parsed, chunk.slice(head.index), head);
	});
}
function parseSql(sql, backslashEscapes = false) {
	const parsed = {
		tables: [],
		views: [],
		objects: [],
		warnings: []
	};
	if (/^[ \t]*DELIMITER[ \t]+\S+[ \t]*$/im.test(sql)) {
		parseDelimited(sql, backslashEscapes, parsed);
		return parsed;
	}
	if (/^[ \t]*\/[ \t]*$/m.test(sql) && !/^[ \t]*GO[ \t]*$/im.test(sql)) {
		parseSlashBlocks(sql, backslashEscapes, parsed);
		return parsed;
	}
	for (const batch of sql.split(/^[ \t]*GO[ \t]*(?:--.*)?$/gim)) {
		const head = /^\s*(?:--.*\n\s*)*CREATE\s+(?:OR\s+ALTER\s+)?(PROC|PROCEDURE|FUNCTION|TRIGGER)\s+([^\s(]+)/i.exec(batch);
		if (head && /^[ \t]*GO[ \t]*$/im.test(sql)) {
			const kind = OBJECT_KINDS[head[1].toUpperCase()];
			const name = head[2].split(".").pop().replace(/[[\]"`]/g, "");
			parsed.objects.push({
				kind,
				name,
				sql: batch.trim().replace(/;+\s*$/, "")
			});
			continue;
		}
		parseBatch(batch, backslashEscapes, parsed);
	}
	return parsed;
}
function parseBatch(src, backslashEscapes, parsed) {
	const tokens = tokenize(src, backslashEscapes);
	let stmt = [];
	const flush = () => {
		if (stmt.length) try {
			parseStatement(stmt, src, parsed);
		} catch (err) {
			parsed.warnings.push(`Statement near "${src.slice(stmt[0].a, stmt[0].a + 40).replace(/\s+/g, " ")}" could not be parsed: ${err.message}`);
		}
		stmt = [];
	};
	for (const tok of tokens) if (tok.k === "p" && tok.v === ";") flush();
	else stmt.push(tok);
	flush();
}
function detectPlatform(sql) {
	const score = {
		sqlserver: 0,
		postgres: 0,
		mysql: 0,
		oracle: 0,
		snowflake: 0,
		bigquery: 0,
		redshift: 0,
		databricks: 0,
		synapse: 0,
		fabric: 0,
		teradata: 0,
		db2: 0,
		hana: 0
	};
	const count = (re) => (sql.match(re) ?? []).length;
	score.sqlserver = count(/\[[A-Za-z_]\w*\]/g) + 3 * count(/^\s*GO\s*$/gim) + 2 * count(/\b(NVARCHAR|DATETIME2|UNIQUEIDENTIFIER|IDENTITY\s*\()/gi);
	score.mysql = count(/`/g) / 2 + 3 * count(/\b(AUTO_INCREMENT|ENGINE\s*=)/gi);
	score.oracle = 2 * count(/\b(VARCHAR2|NVARCHAR2|NUMBER\s*\(|CLOB)\b/gi);
	score.postgres = 2 * count(/\b(SERIAL|BIGSERIAL|BYTEA|JSONB|TIMESTAMPTZ)\b/gi) + count(/::/g);
	score.snowflake = 3 * count(/\b(VARIANT|TIMESTAMP_TZ|TIMESTAMP_LTZ|AUTOINCREMENT)\b/gi) + count(/\bTIMESTAMP_NTZ\b/gi);
	score.bigquery = 3 * count(/\b(INT64|FLOAT64|BIGNUMERIC)\b/gi) + 3 * count(/\bOPTIONS\s*\(/gi) + count(/\bSTRING\b/gi);
	score.redshift = 3 * count(/\b(DISTKEY|SORTKEY|DISTSTYLE|VARBYTE|SUPER)\b/gi);
	score.databricks = 3 * count(/\b(TBLPROPERTIES|USING\s+DELTA)\b/gi) + count(/\bSTRING\b/gi);
	score.teradata = 3 * count(/\b(MULTISET|BYTEINT|VARBYTE|NO\s+FALLBACK)\b/gi);
	score.hana = 4 * count(/\bCREATE\s+(COLUMN|ROW)\s+TABLE\b/gi);
	score.synapse = 4 * count(/\b(DISTRIBUTION\s*=|NONCLUSTERED\s*\([^)]*\)\s*NOT\s+ENFORCED)/gi);
	let best = "sqlserver";
	for (const p of Object.keys(score)) if (score[p] > score[best]) best = p;
	return best;
}
/** Reverse-engineers a DDL script into a new physical model. */
function importSql(sql, platform, name = "Imported", options = {}) {
	const parsed = parseSql(sql, BACKSLASH_STRINGS.has(platform));
	const warnings = [...parsed.warnings];
	const model = createModel("physical", name, platform);
	if (parsed.objects.length) {
		model.objects = [];
		for (const o of parsed.objects) model.objects.push({
			id: uid(),
			kind: o.kind,
			name: uniqueName(o.name, model.objects.map((x) => x.name), "_"),
			sql: o.sql
		});
	}
	const entityOf = /* @__PURE__ */ new Map();
	for (const t of parsed.tables) {
		const pkCols = new Set((t.pk?.cols ?? []).map((c) => c.toLowerCase()));
		for (const c of t.columns) if (c.pk) pkCols.add(c.name.toLowerCase());
		const names = [];
		const attributes = [];
		for (const c of t.columns) {
			if (names.includes(c.name.toLowerCase())) {
				warnings.push(`Table ${t.name}: duplicate column ${c.name} ignored.`);
				continue;
			}
			names.push(c.name.toLowerCase());
			const isPK = pkCols.has(c.name.toLowerCase());
			attributes.push({
				id: uid(),
				name: c.name,
				dataType: c.dataType || "VARCHAR",
				length: c.length,
				scale: c.scale,
				nullable: isPK ? false : c.nullable ?? true,
				isPK,
				identity: c.identity || void 0,
				defaultValue: c.defaultValue,
				definition: c.comment
			});
			if (!c.dataType) warnings.push(`Table ${t.name}: column ${c.name} has no data type; VARCHAR assumed.`);
		}
		if (t.pk?.cols.length) {
			const order = t.pk.cols.map((c) => c.toLowerCase());
			const slots = attributes.map((a, i) => a.isPK ? i : -1).filter((i) => i >= 0);
			const sorted = slots.map((i) => attributes[i]).sort((a, b) => order.indexOf(a.name.toLowerCase()) - order.indexOf(b.name.toLowerCase()));
			slots.forEach((slot, k) => {
				attributes[slot] = sorted[k];
			});
		}
		const entity = {
			id: uid(),
			kind: "table",
			name: uniqueName(t.name, model.entities.map((e) => e.name), "_"),
			schema: t.schema,
			attributes,
			indexes: [],
			pkName: t.pk?.name,
			definition: t.comment
		};
		const attrId = (col) => attributes.find((a) => a.name.toLowerCase() === col.toLowerCase())?.id;
		const indexes = [...t.indexes];
		for (const c of t.columns) if (c.unique) indexes.push({
			cols: [c.name],
			unique: true
		});
		const pkSig = [...pkCols].sort().join(",");
		for (const ix of indexes) {
			const ids = ix.cols.map(attrId);
			if (!ids.length || ids.some((x) => !x)) {
				warnings.push(`Table ${t.name}: index ${ix.name ?? "(unnamed)"} uses expressions or unknown columns and was skipped.`);
				continue;
			}
			if (ix.unique && ix.cols.map((c) => c.toLowerCase()).sort().join(",") === pkSig) continue;
			const base = ix.name ?? `${ix.unique ? "UQ" : "IX"}_${t.name}_${ix.cols.join("_")}`;
			entity.indexes.push({
				id: uid(),
				name: uniqueName(base, entity.indexes.map((x) => x.name), "_"),
				unique: ix.unique,
				attributeIds: ids,
				kind: ix.kind,
				where: ix.where,
				includeIds: ix.include?.map(attrId).filter((x) => !!x && !ids.includes(x))
			});
			const last = entity.indexes[entity.indexes.length - 1];
			if (!last.includeIds?.length) delete last.includeIds;
			if (!last.kind) delete last.kind;
			if (!last.where) delete last.where;
		}
		if (t.checks.length) {
			entity.checks = [];
			for (const ck of t.checks) entity.checks.push({
				id: uid(),
				name: uniqueName(ck.name ?? `CK_${t.name}`, entity.checks.map((x) => x.name), "_"),
				expression: ck.expression
			});
		}
		model.entities.push(entity);
		entityOf.set(t, entity);
	}
	for (const v of parsed.views) model.entities.push({
		id: uid(),
		kind: "view",
		name: uniqueName(v.name, model.entities.map((e) => e.name), "_"),
		schema: v.schema,
		attributes: [],
		indexes: [],
		viewSql: v.sql,
		definition: v.comment
	});
	for (const t of parsed.tables) {
		const child = entityOf.get(t);
		for (const fk of t.fks) {
			const label = fk.name ?? `${t.name}(${fk.cols.join(", ")})`;
			const pt = findTable(parsed, fk.ref);
			const parent = pt && entityOf.get(pt);
			if (!parent) {
				warnings.push(`Foreign key ${label}: referenced table ${fk.ref.name} is not in the script; skipped.`);
				continue;
			}
			const parentPk = parent.attributes.filter((a) => a.isPK);
			const refCols = fk.refCols.length ? fk.refCols : parentPk.map((a) => a.name);
			const pkSet = parentPk.map((a) => a.name.toLowerCase()).sort().join(",");
			if (!parentPk.length || refCols.map((c) => c.toLowerCase()).sort().join(",") !== pkSet || refCols.length !== fk.cols.length) {
				warnings.push(`Foreign key ${label}: does not reference the primary key of ${parent.name}; columns kept, relationship skipped.`);
				continue;
			}
			const pairs = [];
			let ok = true;
			fk.cols.forEach((col, i) => {
				const ca = child.attributes.find((a) => a.name.toLowerCase() === col.toLowerCase());
				const pa = parent.attributes.find((a) => a.name.toLowerCase() === refCols[i].toLowerCase());
				if (!ca || !pa) {
					ok = false;
					return;
				}
				if (!sameType(ca, pa)) warnings.push(`Foreign key ${label}: ${t.name}.${ca.name} type differs from ${parent.name}.${pa.name}; aligned to the parent type.`);
				pairs.push({
					parentAttrId: pa.id,
					childAttrId: ca.id,
					migrated: true,
					roleNamed: ca.name !== pa.name
				});
			});
			if (!ok) {
				warnings.push(`Foreign key ${label}: unknown column; skipped.`);
				continue;
			}
			const childAttrs = pairs.map((p) => child.attributes.find((a) => a.id === p.childAttrId));
			const identifying = parent.id !== child.id && childAttrs.every((a) => a.isPK);
			model.relationships.push({
				id: uid(),
				name: uniqueName(fk.name ?? `FK_${child.name}_${parent.name}`, model.relationships.map((r) => r.name), "_"),
				parentId: parent.id,
				childId: child.id,
				type: identifying ? "identifying" : "non-identifying",
				optional: !identifying && childAttrs.some((a) => a.nullable),
				cardinality: "zero-or-more",
				onDelete: fk.onDelete,
				onUpdate: fk.onUpdate,
				pairs
			});
		}
	}
	syncForeignKeys(model);
	let inferred = 0;
	if (options.inferRelationships && model.relationships.length === 0) {
		inferred = inferRelationships(model).length;
		if (inferred) warnings.push(`${inferred} relationship(s) were inferred from column names; the script declares no foreign keys. Review them.`);
	}
	const tables = model.entities.filter((e) => e.kind === "table");
	mainSubmodel(model).positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
	return {
		model,
		warnings,
		tables: tables.length,
		views: model.entities.length - tables.length,
		relationships: model.relationships.length
	};
}
// src/core/validate.ts
/** Rule id of a message: quoted names and numbers are blanked, so one rule has one id. */
var ruleKey = (message) => message.replace(/"[^"]*"/g, "\"…\"").replace(/\d+/g, "N").replace(/: .*$/, "").slice(0, 200);
/** Child columns of a relationship, in parent key order. */
function fkColumns(model, r) {
	const parent = model.entities.find((e) => e.id === r.parentId);
	if (!parent) return [];
	const out = [];
	for (const pa of parent.attributes) {
		const pair = r.pairs.find((p) => p.parentAttrId === pa.id);
		if (pair) out.push(pair.childAttrId);
	}
	return out;
}
/** True when the primary key or an index of `child` starts with exactly these columns. */
function hasSupportingIndex(child, cols) {
	const starts = (list) => cols.length <= list.length && new Set(list.slice(0, cols.length)).size === cols.length && cols.every((c) => list.slice(0, cols.length).includes(c));
	return starts(child.attributes.filter((a) => a.isPK).map((a) => a.id)) || child.indexes.some((ix) => starts(ix.attributeIds));
}
var SENSITIVE_TAGS = /* @__PURE__ */ new Set([
	"pii",
	"sensitive pii",
	"phi",
	"pci"
]);
var NEEDS_LENGTH = /^(VARCHAR2?|NVARCHAR2?|VARBINARY|RAW)$/;
/**
* Model validation: structural errors, platform limits, modeling hygiene and governance.
* `overrides` changes the severity of a rule or switches it off (see ruleKey).
*/
function validateModel(model, overrides = {}, naming) {
	const issues = [];
	const add = (severity, message, entityId, relId) => issues.push({
		severity,
		message,
		entityId,
		relId,
		rule: ""
	});
	const physical = model.kind === "physical";
	const platform = model.platform;
	const limit = physical && platform ? NAME_LIMIT[platform] : 0;
	const noun = physical ? "Table" : "Entity";
	const col = physical ? "column" : "attribute";
	const names = /* @__PURE__ */ new Map();
	for (const e of model.entities) {
		const key = `${(e.schema ?? "").toLowerCase()}.${e.name.toLowerCase()}`;
		names.set(key, (names.get(key) ?? 0) + 1);
	}
	const related = /* @__PURE__ */ new Set();
	for (const r of model.relationships) {
		related.add(r.parentId);
		related.add(r.childId);
	}
	for (const e of model.entities) {
		const key = `${(e.schema ?? "").toLowerCase()}.${e.name.toLowerCase()}`;
		if (!e.name.trim()) add("error", `${noun} has no name.`, e.id);
		if ((names.get(key) ?? 0) > 1) add("error", `Duplicate name "${e.name}".`, e.id);
		if (limit && e.name.length > limit) add("error", `"${e.name}" is longer than ${limit} characters (${platform}).`, e.id);
		if (physical && isReserved(e.name)) add("warning", `"${e.name}" is a reserved word and will be quoted.`, e.id);
		if (e.kind === "view") {
			if (!e.viewSql?.trim()) add("error", `View "${e.name}" has no SQL.`, e.id);
			continue;
		}
		if (!e.attributes.length) add("error", `${noun} "${e.name}" has no ${col}s.`, e.id);
		else if (!e.attributes.some((a) => a.isPK)) add("warning", `${noun} "${e.name}" has no primary key.`, e.id);
		if (!related.has(e.id) && model.entities.length > 1) add("info", `${noun} "${e.name}" has no relationships.`, e.id);
		if (physical && !/^[A-Za-z_][A-Za-z0-9_$#]*$/.test(e.name)) add("warning", `"${e.name}" is not a plain identifier and must be quoted everywhere.`, e.id);
		if (((e.tags?.length ?? 0) > 0 || e.attributes.some((a) => a.tags?.length)) && !e.owner?.trim()) add("warning", `${noun} "${e.name}" holds classified data but has no data owner.`, e.id);
		const parentRoles = model.relationships.filter((r) => r.childId === e.id && r.parentId !== e.id).map((r) => model.entities.find((x) => x.id === r.parentId)?.role);
		if (e.role === "fact" && !parentRoles.includes("dimension")) add("warning", `Fact "${e.name}" references no dimension.`, e.id);
		if (e.role === "hub" && parentRoles.length) add("warning", `Hub "${e.name}" must not depend on other tables.`, e.id);
		if (e.role === "link" && parentRoles.filter((r) => r === "hub").length < 2) add("warning", `Link "${e.name}" should reference at least two hubs.`, e.id);
		if (e.role === "satellite" && !parentRoles.some((r) => r === "hub" || r === "link")) add("warning", `Satellite "${e.name}" must hang off a hub or a link.`, e.id);
		for (const c of e.checks ?? []) {
			if (!c.expression.trim()) add("error", `Check constraint "${c.name}" on "${e.name}" has no expression.`, e.id);
			if (platform && DIALECT[platform].checks === "none") add("warning", `Check constraint "${c.name}" on "${e.name}" is not supported on ${platform} and is left out of the DDL.`, e.id);
		}
		if (!e.definition?.trim()) add("info", `${noun} "${e.name}" has no definition.`, e.id);
		const seen = /* @__PURE__ */ new Set();
		for (const a of e.attributes) {
			const n = a.name.toLowerCase();
			if (!a.name.trim()) add("error", `"${e.name}" has an unnamed ${col}.`, e.id);
			if (seen.has(n)) add("error", `"${e.name}" has duplicate ${col} "${a.name}".`, e.id);
			seen.add(n);
			if (!a.dataType.trim()) add("error", `"${e.name}.${a.name}" has no data type.`, e.id);
			if (a.isPK && a.nullable) add("error", `"${e.name}.${a.name}" is a nullable primary key ${col}.`, e.id);
			if (limit && a.name.length > limit) add("error", `"${e.name}.${a.name}" is longer than ${limit} characters (${platform}).`, e.id);
			if (physical && isReserved(a.name)) add("warning", `"${e.name}.${a.name}" is a reserved word and will be quoted.`, e.id);
			if (physical && platform !== "postgres" && platform !== "snowflake" && NEEDS_LENGTH.test(a.dataType.toUpperCase()) && a.length === void 0) add("warning", `"${e.name}.${a.name}" (${a.dataType}) has no length.`, e.id);
			if (!physical && !(a.dataType.toUpperCase() in LOGICAL_TYPES)) add("info", `"${e.name}.${a.name}" uses non-standard logical type ${a.dataType}; it is passed through unchanged.`, e.id);
			if (a.identity && !a.isPK) add("warning", `"${e.name}.${a.name}" is an identity ${col} outside the primary key.`, e.id);
			if (a.identity && platform && DIALECT[platform].identity === null) add("warning", `"${e.name}.${a.name}" is an identity column, which ${platform} does not have.`, e.id);
			if (a.identity && platform === "databricks" && a.dataType.toUpperCase() !== "BIGINT") add("error", `"${e.name}.${a.name}": Delta identity columns must be BIGINT.`, e.id);
			if (a.identity && platform === "fabric" && a.dataType.toUpperCase() !== "BIGINT") add("error", `"${e.name}.${a.name}": Fabric Warehouse identity columns must be BIGINT.`, e.id);
			if (a.defaultValue && platform && DIALECT[platform].defaults === false) add("warning", `"${e.name}.${a.name}" has a default, which ${platform} does not support; it is left out of the DDL.`, e.id);
			if (a.scale !== void 0 && a.length !== void 0 && a.length >= 0 && a.scale > a.length) add("error", `"${e.name}.${a.name}" has scale ${a.scale} greater than precision ${a.length}.`, e.id);
		}
		const ixNames = /* @__PURE__ */ new Set();
		for (const ix of e.indexes) {
			if (ixNames.has(ix.name.toLowerCase())) add("error", `"${e.name}" has duplicate index name "${ix.name}".`, e.id);
			ixNames.add(ix.name.toLowerCase());
			if (!ix.attributeIds.length) add("error", `Index "${ix.name}" on "${e.name}" has no ${col}s.`, e.id);
			if (physical && platform && DIALECT[platform].indexes !== "none") {
				const asked = indexInfo(e, ix);
				const real = effectiveIndex(platform, asked);
				if (asked.kind && !real.kind) add("warning", `Index "${ix.name}" on "${e.name}": ${asked.kind} indexes are not available on ${platform}; a regular index is created.`, e.id);
				if (asked.unique && !real.unique) add("warning", `Index "${ix.name}" on "${e.name}": a ${asked.kind} index cannot be unique; UNIQUE is left out.`, e.id);
				if (asked.where && !real.where) add("warning", `Index "${ix.name}" on "${e.name}": the filter is not supported here and is left out; the index covers every row.`, e.id);
				if (asked.include && !real.include) add("info", `Index "${ix.name}" on "${e.name}": included columns are not supported here and are left out.`, e.id);
			}
		}
		const stems = /* @__PURE__ */ new Map();
		for (const a of e.attributes) {
			const m = /^(.*?[^\d\s_])[\s_]?(\d+)$/.exec(a.name.trim());
			if (m) stems.set(m[1].toLowerCase(), [...stems.get(m[1].toLowerCase()) ?? [], a.name]);
		}
		for (const group of stems.values()) if (group.length >= 2) add("warning", `"${e.name}" has a repeating group: ${group.join(", ")} (first normal form).`, e.id);
		for (const a of e.attributes) {
			if (!physical && naming?.classWords?.length) {
				const words = splitWords(a.name);
				const last = (words[words.length - 1] ?? "").toLowerCase();
				if (!naming.classWords.some((w) => w.toLowerCase() === last)) add("info", `"${e.name}.${a.name}" does not end with a class word.`, e.id);
			}
			const sensitive = (a.tags ?? []).find((t) => SENSITIVE_TAGS.has(t.toLowerCase()));
			if (sensitive && !a.masking?.trim()) add("info", `"${e.name}.${a.name}" is classified ${sensitive} but has no masking rule.`, e.id);
		}
	}
	const relNames = /* @__PURE__ */ new Set();
	for (const r of model.relationships) {
		const parent = model.entities.find((e) => e.id === r.parentId);
		const child = model.entities.find((e) => e.id === r.childId);
		if (!parent || !child) {
			add("error", `Relationship "${r.name}" references a missing entity.`, void 0, r.id);
			continue;
		}
		if (r.type === "many-to-many") {
			if (physical) add("error", `Many-to-many relationship "${r.name}" is not valid in a physical model.`, void 0, r.id);
			continue;
		}
		if (!r.pairs.length) add("warning", `Relationship "${r.name}": parent "${parent.name}" has no primary key, so no foreign key exists.`, void 0, r.id);
		if (physical) {
			if (relNames.has(r.name.toLowerCase())) add("error", `Duplicate foreign key name "${r.name}".`, void 0, r.id);
			relNames.add(r.name.toLowerCase());
			if (limit && r.name.length > limit) add("error", `Foreign key name "${r.name}" is longer than ${limit} characters.`, void 0, r.id);
			if (r.onDelete === "SET NULL" && !r.optional) add("error", `Relationship "${r.name}" uses ON DELETE SET NULL but its foreign key is NOT NULL.`, void 0, r.id);
		}
	}
	if (physical) {
		if (platform && DIALECT[platform].fk === "none" && model.relationships.length) add("info", `${platform} has no foreign key constraints: the ${model.relationships.length} relationships document the design but are not generated.`);
		if (platform && DIALECT[platform].indexes !== "none") for (const r of model.relationships) {
			const child = model.entities.find((e) => e.id === r.childId);
			const cols = fkColumns(model, r);
			if (child && cols.length && !hasSupportingIndex(child, cols)) issues.push({
				severity: "info",
				message: `Foreign key "${r.name}" on "${child.name}" has no supporting index.`,
				entityId: child.id,
				relId: r.id,
				fix: "index-fk",
				rule: ""
			});
		}
		const out = /* @__PURE__ */ new Map();
		for (const r of model.relationships) if (r.parentId !== r.childId && r.pairs.length) out.set(r.parentId, [...out.get(r.parentId) ?? [], r.childId]);
		const state = /* @__PURE__ */ new Map();
		const reported = /* @__PURE__ */ new Set();
		for (const start of model.entities) {
			if (state.get(start.id)) continue;
			const stack = [{
				id: start.id,
				next: 0
			}];
			state.set(start.id, 1);
			while (stack.length) {
				const top = stack[stack.length - 1];
				const kids = out.get(top.id) ?? [];
				if (top.next >= kids.length) {
					state.set(top.id, 2);
					stack.pop();
					continue;
				}
				const kid = kids[top.next++];
				if (state.get(kid) === 1) {
					const cycle = stack.slice(stack.findIndex((s) => s.id === kid)).map((s) => s.id);
					const key = [...cycle].sort().join("|");
					if (!reported.has(key)) {
						reported.add(key);
						const names = cycle.map((id) => model.entities.find((e) => e.id === id)?.name ?? "?");
						add("warning", `Circular foreign key dependency: ${[...names, names[0]].join(" -> ")}.`, kid);
					}
				} else if (!state.get(kid)) {
					state.set(kid, 1);
					stack.push({
						id: kid,
						next: 0
					});
				}
			}
		}
	}
	for (const c of model.clusters ?? []) {
		const sup = model.entities.find((e) => e.id === c.supertypeId);
		const members = model.relationships.filter((r) => r.clusterId === c.id);
		if (sup && members.length === 1) add("info", `Subtype cluster under "${sup.name}" has a single subtype.`, sup.id);
		if (sup && c.exclusive && !c.discriminatorAttrId) add("info", `Exclusive subtype cluster under "${sup.name}" has no discriminator attribute.`, sup.id);
	}
	const order = {
		error: 0,
		warning: 1,
		info: 2
	};
	const out = [];
	for (const issue of issues) {
		issue.rule = ruleKey(issue.message);
		const override = overrides[issue.rule];
		if (override === "off") continue;
		if (override) issue.severity = override;
		out.push(issue);
	}
	return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
// src/core/zip.ts
var CRC_TABLE = (() => {
	const table = /* @__PURE__ */ new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();
function crc32(data) {
	let c = 0xffffffff;
	for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 255] ^ c >>> 8;
	return (c ^ 0xffffffff) >>> 0;
}
function zip(entries) {
	const enc = new TextEncoder();
	const files = entries.map((e) => {
		const name = enc.encode(e.name);
		const data = typeof e.data === "string" ? enc.encode(e.data) : e.data;
		return {
			name,
			data,
			crc: crc32(data),
			offset: 0
		};
	});
	let size = 22;
	for (const f of files) size += 30 + f.name.length + f.data.length + 46 + f.name.length;
	const out = new Uint8Array(new ArrayBuffer(size));
	const view = new DataView(out.buffer);
	let p = 0;
	const u16 = (v) => {
		view.setUint16(p, v, true);
		p += 2;
	};
	const u32 = (v) => {
		view.setUint32(p, v >>> 0, true);
		p += 4;
	};
	const bytes = (b) => {
		out.set(b, p);
		p += b.length;
	};
	const TIME = 0;
	const DATE = 33;
	for (const f of files) {
		f.offset = p;
		u32(67324752);
		u16(20);
		u16(2048);
		u16(0);
		u16(TIME);
		u16(DATE);
		u32(f.crc);
		u32(f.data.length);
		u32(f.data.length);
		u16(f.name.length);
		u16(0);
		bytes(f.name);
		bytes(f.data);
	}
	const start = p;
	for (const f of files) {
		u32(33639248);
		u16(20);
		u16(20);
		u16(2048);
		u16(0);
		u16(TIME);
		u16(DATE);
		u32(f.crc);
		u32(f.data.length);
		u32(f.data.length);
		u16(f.name.length);
		u16(0);
		u16(0);
		u16(0);
		u16(0);
		u32(0);
		u32(f.offset);
		bytes(f.name);
	}
	const length = p - start;
	u32(0x6054b50);
	u16(0);
	u16(0);
	u16(files.length);
	u16(files.length);
	u32(length);
	u32(start);
	u16(0);
	return out;
}
// src/core/docx.ts
var x = (s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var run$1 = (text, props = "") => text.split(/\r?\n/).map((line, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${x(line)}</w:t></w:r>`).join("");
var para = (text, style, props = "") => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ""}${run$1(text, props)}</w:p>`;
function table(header, rows, widths) {
	const cell = (text, w, head) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${head ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"E2E8F0\"/>" : ""}</w:tcPr>${para(text, void 0, head ? "<w:b/>" : "")}</w:tc>`;
	const row = (cells, head) => `<w:tr>${head ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.map((c, i) => cell(c, widths[i] ?? 1500, head)).join("")}</w:tr>`;
	const border = (side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>`;
	return "<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:tblBorders>" + [
		"top",
		"left",
		"bottom",
		"right",
		"insideH",
		"insideV"
	].map(border).join("") + `</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` + row(header, true) + rows.map((r) => row(r, false)).join("") + "</w:tbl>" + para("");
}
var STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/><w:szCs w:val="48"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pageBreakBefore/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="0F766E"/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtle"><w:name w:val="Subtle"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="64748B"/></w:rPr></w:style>
</w:styles>`;
/** Builds the .docx bytes. `generatedAt` is printed on the cover (pass an ISO date string). */
function generateDocx(doc, generatedAt = "") {
	const body = [];
	body.push(para(doc.name, "Title"));
	body.push(para(`Data dictionary${generatedAt ? " · " + generatedAt : ""} · ${doc.models.length} model(s)`, "Subtle"));
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	for (const m of doc.models) {
		const fk = fkAttrIds(m);
		const tables = m.entities.filter((e) => e.kind === "table");
		const kind = m.kind === "physical" && m.platform ? `Physical · ${PLATFORM_LABEL[m.platform]}` : KIND_LABEL[m.kind];
		body.push(para(m.name, "Heading1"));
		body.push(para(`${kind} · ${tables.length} ${m.kind === "physical" ? "tables" : "entities"}, ${m.entities.length - tables.length} views, ${m.relationships.length} relationships${m.baselineOf ? " · baseline" : ""}`, "Subtle"));
		for (const e of m.entities) {
			body.push(para(`${e.schema ? e.schema + "." : ""}${e.name}${e.kind === "view" ? " (view)" : ""}`, "Heading2"));
			if (e.definition) body.push(para(e.definition));
			const facts = [
				e.role ? `Role: ${ENTITY_ROLES.find((r) => r.role === e.role)?.label ?? e.role}` : "",
				e.owner ? `Owner: ${e.owner}` : "",
				e.steward ? `Steward: ${e.steward}` : "",
				e.termId && term.has(e.termId) ? `Business term: ${term.get(e.termId)}` : "",
				e.tags?.length ? `Classification: ${e.tags.join(", ")}` : "",
				e.retention ? `Retention: ${e.retention}` : "",
				e.scd ? `SCD type ${e.scd}` : "",
				...Object.entries(e.props ?? {}).map(([k, v]) => `${k}: ${v}`)
			].filter(Boolean);
			if (facts.length) body.push(para(facts.join(" · "), "Subtle"));
			if (e.kind === "view") {
				body.push(para(e.viewSql ?? "", void 0, "<w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/>"));
				continue;
			}
			body.push(table([
				"Name",
				"Data type",
				"Null",
				"Key",
				"Default",
				"Classification",
				"Definition"
			], e.attributes.map((a) => [
				a.name,
				formatType(a),
				a.nullable ? "Yes" : "No",
				[a.isPK ? "PK" : "", fk.has(a.id) ? "FK" : ""].filter(Boolean).join(", "),
				a.defaultValue ?? "",
				[...a.tags ?? [], a.masking ? `mask: ${a.masking}` : ""].filter(Boolean).join(", "),
				[a.termId && term.has(a.termId) ? `[${term.get(a.termId)}]` : "", a.definition ?? ""].filter(Boolean).join(" ")
			]), [
				1900,
				1300,
				600,
				700,
				1e3,
				1300,
				2700
			]));
			if (e.checks?.length) body.push(table(["Check constraint", "Expression"], e.checks.map((c) => [c.name, c.expression]), [3e3, 6500]));
			if (e.indexes.length) body.push(table([
				"Index",
				"Unique",
				"Kind",
				"Columns",
				"Filter"
			], e.indexes.map((ix) => [
				ix.name,
				ix.unique ? "Yes" : "No",
				ix.kind ?? "",
				ix.attributeIds.map((id) => e.attributes.find((a) => a.id === id)?.name ?? "?").join(", "),
				ix.where ?? ""
			]), [
				2600,
				800,
				1100,
				3e3,
				2e3
			]));
		}
		if (m.relationships.length) {
			body.push(para("Relationships", "Heading2"));
			body.push(table([
				"Name",
				"Parent",
				"Child",
				"Type",
				"Columns"
			], m.relationships.map((r) => {
				const parent = m.entities.find((e) => e.id === r.parentId);
				const child = m.entities.find((e) => e.id === r.childId);
				const cols = r.pairs.map((p) => `${child?.attributes.find((a) => a.id === p.childAttrId)?.name ?? "?"} -> ${parent?.attributes.find((a) => a.id === p.parentAttrId)?.name ?? "?"}`).join(", ");
				return [
					r.name,
					parent?.name ?? "?",
					child?.name ?? "?",
					r.type === "non-identifying" ? `non-identifying, ${r.optional ? "optional" : "mandatory"}` : r.type,
					cols
				];
			}), [
				2400,
				1700,
				1700,
				1700,
				2e3
			]));
		}
	}
	if (doc.glossary.length) {
		body.push(para("Business Glossary", "Heading1"));
		body.push(table([
			"Term",
			"Definition",
			"Synonyms",
			"Steward"
		], doc.glossary.map((t) => [
			t.name,
			t.definition ?? "",
			t.synonyms ?? "",
			t.steward ?? ""
		]), [
			2e3,
			4500,
			1700,
			1300
		]));
	}
	const mappings = validMappings(doc);
	if (mappings.length) {
		body.push(para("Source-to-Target Mappings", "Heading1"));
		body.push(table([
			"Target",
			"Source",
			"Transformation",
			"Notes"
		], mappings.map((mp) => [
			nodeLabel(doc, {
				modelId: mp.targetModelId,
				entityId: mp.targetEntityId
			}, mp.targetAttrId),
			nodeLabel(doc, {
				modelId: mp.sourceModelId,
				entityId: mp.sourceEntityId
			}, mp.sourceAttrId),
			[
				mp.expression,
				mp.join ? `Join: ${mp.join}` : "",
				mp.filter ? `Filter: ${mp.filter}` : ""
			].filter(Boolean).join("\n"),
			[mp.notes, mp.assertion ? `Assertion: ${mp.assertion}` : ""].filter(Boolean).join("\n")
		]), [
			2500,
			2500,
			2700,
			1800
		]));
	}
	return zip([
		{
			name: "[Content_Types].xml",
			data: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/></Types>"
		},
		{
			name: "_rels/.rels",
			data: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>"
		},
		{
			name: "word/_rels/document.xml.rels",
			data: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>"
		},
		{
			name: "word/document.xml",
			data: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>" + body.join("") + "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>"
		},
		{
			name: "word/styles.xml",
			data: STYLES
		}
	]);
}
// src/core/interop.ts
var MAX_ENTITIES = 5e3;
var MAX_FIELDS = 2e3;
var MAX_DEPTH = 24;
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var text = (v, max = 1e5) => typeof v === "string" && v.trim() ? v.slice(0, max) : void 0;
var safeKeys = (v) => Object.keys(v).filter((k) => k !== "__proto__" && k !== "constructor" && k !== "prototype");
function parseJson(source, what) {
	try {
		return JSON.parse(source);
	} catch {
		throw new Error(`Not valid JSON: this does not look like ${what}.`);
	}
}
var titleCase = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ").trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());
var norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Marks the natural key of a shape when a field is named id, <entity>id or <entity>_id. */
function detectKey(shape) {
	if (shape.fields.some((f) => f.pk)) return;
	const want = /* @__PURE__ */ new Set(["id", norm(shape.name) + "id"]);
	const key = shape.fields.find((f) => want.has(norm(f.name)));
	if (key) {
		key.pk = true;
		key.nullable = false;
	}
}
/** Turns collected shapes and links into a model. */
function build(name, kind, platform, shapes, links, notes) {
	const model = createModel(kind, name, platform);
	const entityOf = /* @__PURE__ */ new Map();
	for (const shape of shapes.slice(0, MAX_ENTITIES)) {
		const names = [];
		const attributes = [];
		for (const f of shape.fields.slice(0, MAX_FIELDS)) {
			const attrName = uniqueName(f.name || "field", names, "_");
			names.push(attrName);
			attributes.push({
				id: uid(),
				name: attrName,
				dataType: f.type,
				length: f.length,
				scale: f.scale,
				nullable: f.pk ? false : f.nullable,
				isPK: !!f.pk,
				definition: f.definition
			});
		}
		const entity = {
			id: uid(),
			kind: "table",
			name: uniqueName(shape.name || "Entity", model.entities.map((e) => e.name), "_"),
			schema: shape.schema,
			definition: shape.definition,
			attributes,
			indexes: []
		};
		shape.fields.slice(0, MAX_FIELDS).forEach((f, i) => {
			if (f.unique && !f.pk) entity.indexes.push({
				id: uid(),
				name: `UQ_${entity.name}_${attributes[i].name}`,
				unique: true,
				attributeIds: [attributes[i].id]
			});
		});
		model.entities.push(entity);
		entityOf.set(shape.name, entity);
	}
	if (shapes.length > MAX_ENTITIES) notes.push(`Only the first ${MAX_ENTITIES} of ${shapes.length} objects were imported.`);
	const seen = /* @__PURE__ */ new Set();
	for (const link of links) {
		const parent = entityOf.get(link.parent);
		const child = entityOf.get(link.child);
		if (!parent || !child) continue;
		const key = `${parent.id}>${child.id}>${link.childField ?? ""}`;
		if (seen.has(key)) continue;
		seen.add(key);
		if (link.childField) {
			const ca = child.attributes.find((a) => a.name.toLowerCase() === link.childField.toLowerCase());
			const pa = parent.attributes.find((a) => a.name.toLowerCase() === (link.parentField ?? "").toLowerCase());
			if (!ca || !pa) {
				notes.push(`Relationship ${child.name}.${link.childField} -> ${parent.name}.${link.parentField ?? "?"} skipped: column not found.`);
				continue;
			}
			const pk = parent.attributes.filter((a) => a.isPK);
			if (!pk.length) {
				pa.isPK = true;
				pa.nullable = false;
				notes.push(`${parent.name}.${pa.name} is referenced by a relationship and was made the primary key.`);
			} else if (pk.length !== 1 || pk[0].id !== pa.id) {
				notes.push(`Relationship ${child.name}.${ca.name} -> ${parent.name}.${pa.name} skipped: it does not reference the primary key.`);
				continue;
			}
			ca.dataType = pa.dataType;
			ca.length = pa.length;
			ca.scale = pa.scale;
			const rel = {
				id: uid(),
				name: uniqueName(`FK_${child.name}_${parent.name}`, model.relationships.map((r) => r.name), "_"),
				parentId: parent.id,
				childId: child.id,
				type: "non-identifying",
				optional: ca.nullable,
				cardinality: "zero-or-more",
				onDelete: "NO ACTION",
				onUpdate: "NO ACTION",
				pairs: [{
					parentAttrId: pa.id,
					childAttrId: ca.id,
					migrated: false
				}]
			};
			model.relationships.push(rel);
			continue;
		}
		if (!parent.attributes.some((a) => a.isPK)) {
			const t = convertType({ dataType: "INTEGER" }, void 0, platform);
			parent.attributes.unshift({
				id: uid(),
				name: uniqueName(kind === "physical" ? `${parent.name}_id` : `${parent.name} ID`, parent.attributes.map((a) => a.name), "_"),
				dataType: t.dataType,
				nullable: false,
				isPK: true,
				definition: "Surrogate key added on import: the source declares no key."
			});
			notes.push(`${parent.name} has no key in the source; a surrogate key was added so that related objects can reference it.`);
		}
		const res = addRelationship(model, parent.id, child.id, "non-identifying", link.optional);
		if (!res.relationship && res.note) notes.push(`${parent.name} -> ${child.name}: ${res.note}`);
	}
	syncForeignKeys(model);
	mainSubmodel(model).positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
	return {
		model,
		notes,
		entities: model.entities.length,
		relationships: model.relationships.length,
		mappings: []
	};
}
function scalarField(name, s, nullable, notes, owner) {
	let type = s.type;
	if (Array.isArray(type)) {
		const rest = type.filter((t) => t !== "null");
		if (rest.length !== type.length) nullable = true;
		type = rest.length === 1 ? rest[0] : void 0;
	}
	const format = typeof s.format === "string" ? s.format : "";
	const field = {
		name,
		type: "JSON",
		nullable,
		definition: text(s.description)
	};
	const values = Array.isArray(s.enum) ? s.enum.filter((v) => typeof v === "string" || typeof v === "number").slice(0, 200) : [];
	if (type === "string" || type === void 0 && values.length && values.every((v) => typeof v === "string")) {
		if (format === "date") field.type = "DATE";
		else if (format === "date-time") field.type = "DATETIME";
		else if (format === "time") field.type = "TIME";
		else if (format === "uuid") field.type = "UNIQUEID";
		else if (format === "byte" || format === "binary") field.type = "BLOB";
		else {
			const longest = values.length ? Math.max(...values.map((v) => String(v).length)) : void 0;
			const max = typeof s.maxLength === "number" && s.maxLength > 0 && s.maxLength <= 65535 ? Math.trunc(s.maxLength) : longest;
			if (max) {
				field.type = "VARCHAR";
				field.length = max;
			} else field.type = "TEXT";
		}
	} else if (type === "integer") field.type = format === "int64" ? "BIGINT" : "INTEGER";
	else if (type === "number") field.type = format === "float" ? "REAL" : "DOUBLE";
	else if (type === "boolean") field.type = "BOOLEAN";
	else if (type !== "object" && type !== "array") notes.push(`${owner}.${name}: no single type in the schema; kept as JSON.`);
	if (values.length) field.definition = [field.definition, `Allowed values: ${values.join(", ")}.`].filter(Boolean).join(" ");
	return field;
}
function schemasToModel(defs, root, rootName, modelName, notes) {
	const shapes = /* @__PURE__ */ new Map();
	const links = [];
	const refName = (ref) => {
		if (!ref.startsWith("#/")) return void 0;
		const last = ref.split("/").pop() ?? "";
		let name = last;
		try {
			name = decodeURIComponent(last);
		} catch {}
		name = name.replace(/~1/g, "/").replace(/~0/g, "~");
		return safeKeys(defs).includes(name) ? name : void 0;
	};
	/** Follows $ref chains. Returns the final schema and the name of the last definition passed. */
	const deref = (schema) => {
		let s = schema;
		let name;
		for (let i = 0; i < 16; i++) {
			if (!isObj(s)) return null;
			if (typeof s.$ref !== "string") return {
				schema: s,
				name
			};
			const target = refName(s.$ref);
			if (!target) {
				notes.push(`Reference ${String(s.$ref).slice(0, 80)} points outside this document; kept as JSON.`);
				return null;
			}
			name = target;
			s = defs[target];
		}
		return null;
	};
	const isObjectSchema = (s) => isObj(s.properties) || s.type === "object" || Array.isArray(s.allOf);
	/** Properties and required names of a schema, including those pulled in with allOf. */
	const merged = (schema, depth) => {
		const properties = {};
		const required = /* @__PURE__ */ new Set();
		const visit = (s, d) => {
			if (d > MAX_DEPTH) return;
			for (const part of Array.isArray(s.allOf) ? s.allOf.slice(0, 50) : []) {
				const r = deref(part);
				if (r) visit(r.schema, d + 1);
			}
			if (isObj(s.properties)) for (const k of safeKeys(s.properties)) properties[k] = s.properties[k];
			if (Array.isArray(s.required)) {
				for (const k of s.required) if (typeof k === "string") required.add(k);
			}
		};
		visit(schema, depth);
		return {
			properties,
			required
		};
	};
	const objectShape = (name, schema, depth) => {
		if (shapes.has(name) || shapes.size >= MAX_ENTITIES || depth > MAX_DEPTH) return;
		const shape = {
			name,
			definition: text(schema.description) ?? text(schema.title),
			fields: []
		};
		shapes.set(name, shape);
		const { properties, required } = merged(schema, depth);
		for (const prop of safeKeys(properties).slice(0, MAX_FIELDS)) {
			const raw = properties[prop];
			if (!isObj(raw)) continue;
			let nullable = !required.has(prop) || raw.nullable === true;
			let spec = raw;
			const alts = Array.isArray(raw.anyOf) ? raw.anyOf : Array.isArray(raw.oneOf) ? raw.oneOf : null;
			if (alts) {
				const real = alts.filter((a) => isObj(a) && a.type !== "null");
				if (real.length !== alts.length) nullable = true;
				if (real.length === 1 && isObj(real[0])) spec = {
					...real[0],
					description: raw.description ?? real[0].description
				};
				else {
					notes.push(`${name}.${prop}: several alternative types; kept as JSON.`);
					shape.fields.push({
						name: prop,
						type: "JSON",
						nullable,
						definition: text(raw.description)
					});
					continue;
				}
			}
			const r = deref(spec);
			if (!r) {
				shape.fields.push({
					name: prop,
					type: "JSON",
					nullable,
					definition: text(raw.description)
				});
				continue;
			}
			const s = r.schema;
			if (Array.isArray(s.type) && s.type.includes("null")) nullable = true;
			const type = Array.isArray(s.type) ? s.type.find((t) => t !== "null") : s.type;
			if (type === "array" || type === void 0 && s.items !== void 0) {
				const item = deref(s.items);
				if (item && isObjectSchema(item.schema) && (isObj(item.schema.properties) || Array.isArray(item.schema.allOf))) {
					const childName = item.name ?? `${name} ${titleCase(prop)}`;
					objectShape(childName, item.schema, depth + 1);
					links.push({
						parent: name,
						child: childName,
						optional: false
					});
				} else if (item) {
					const childName = `${name} ${titleCase(prop)}`;
					if (!shapes.has(childName) && shapes.size < MAX_ENTITIES) shapes.set(childName, {
						name: childName,
						definition: text(s.description),
						fields: [{ ...scalarField("Value", item.schema, false, notes, childName) }]
					});
					links.push({
						parent: name,
						child: childName,
						optional: false
					});
				} else shape.fields.push({
					name: prop,
					type: "JSON",
					nullable,
					definition: text(s.description)
				});
				continue;
			}
			if (isObjectSchema(s) && (isObj(s.properties) || Array.isArray(s.allOf))) {
				if (r.name) {
					objectShape(r.name, s, depth + 1);
					links.push({
						parent: r.name,
						child: name,
						optional: nullable
					});
				} else {
					const childName = `${name} ${titleCase(prop)}`;
					objectShape(childName, s, depth + 1);
					links.push({
						parent: name,
						child: childName,
						optional: false
					});
				}
				continue;
			}
			shape.fields.push(scalarField(prop, {
				...s,
				description: raw.description ?? s.description
			}, nullable, notes, name));
		}
		detectKey(shape);
	};
	if (root && isObjectSchema(root) && (isObj(root.properties) || Array.isArray(root.allOf))) objectShape(rootName, root, 0);
	for (const key of safeKeys(defs)) {
		const def = defs[key];
		if (isObj(def) && isObjectSchema(def) && (isObj(def.properties) || Array.isArray(def.allOf))) objectShape(key, def, 0);
	}
	if (!shapes.size) throw new Error("No object definitions with properties were found.");
	return build(modelName, "logical", void 0, [...shapes.values()], links, notes);
}
/** JSON Schema (draft 4 to 2020-12): the root object and every entry of $defs / definitions. */
function importJsonSchema(source, name = "JSON Schema") {
	const root = parseJson(source, "a JSON Schema");
	if (!isObj(root)) throw new Error("A JSON Schema must be a JSON object.");
	const defs = {};
	for (const section of [root.definitions, root.$defs]) if (isObj(section)) for (const k of safeKeys(section)) defs[k] = section[k];
	return schemasToModel(defs, root, text(root.title, 200) ?? name, text(root.title, 200) ?? name, []);
}
/** OpenAPI 3.x or Swagger 2.0 document in JSON: every schema under components.schemas / definitions. */
function importOpenApi(source, name = "API") {
	const root = parseJson(source, "an OpenAPI document in JSON (convert YAML to JSON first)");
	if (!isObj(root) || typeof root.openapi !== "string" && typeof root.swagger !== "string") throw new Error("Not an OpenAPI document: the \"openapi\" (or \"swagger\") version field is missing.");
	const defs = {};
	const components = isObj(root.components) && isObj(root.components.schemas) ? root.components.schemas : void 0;
	for (const section of [root.definitions, components]) if (isObj(section)) for (const k of safeKeys(section)) defs[k] = section[k];
	const title = isObj(root.info) && text(root.info.title, 200) || name;
	return schemasToModel(defs, void 0, title, title, []);
}
/** Avro schema (.avsc): one record, or a list of them. Nested records and arrays become child entities. */
function importAvro(source, name = "Avro") {
	const root = parseJson(source, "an Avro schema");
	const notes = [];
	const shapes = /* @__PURE__ */ new Map();
	const links = [];
	const PRIMITIVE = {
		boolean: "BOOLEAN",
		int: "INTEGER",
		long: "BIGINT",
		float: "REAL",
		double: "DOUBLE",
		bytes: "BLOB",
		string: "TEXT"
	};
	const record = (schema, depth) => {
		const recName = text(schema.name, 255);
		if (!recName || depth > MAX_DEPTH) return void 0;
		const short = recName.split(".").pop();
		if (shapes.has(short) || shapes.size >= MAX_ENTITIES) return short;
		const shape = {
			name: short,
			definition: text(schema.doc),
			fields: []
		};
		shapes.set(short, shape);
		for (const f of Array.isArray(schema.fields) ? schema.fields.slice(0, MAX_FIELDS) : []) {
			if (!isObj(f) || typeof f.name !== "string") continue;
			let type = f.type;
			let nullable = false;
			if (Array.isArray(type)) {
				const real = type.filter((t) => t !== "null");
				nullable = real.length !== type.length;
				if (real.length !== 1) {
					notes.push(`${short}.${f.name}: union of ${real.length} types; kept as JSON.`);
					shape.fields.push({
						name: f.name,
						type: "JSON",
						nullable,
						definition: text(f.doc)
					});
					continue;
				}
				type = real[0];
			}
			const field = {
				name: f.name,
				type: "JSON",
				nullable,
				definition: text(f.doc)
			};
			if (typeof type === "string") {
				if (PRIMITIVE[type]) field.type = PRIMITIVE[type];
				else if (shapes.has(type.split(".").pop())) {
					links.push({
						parent: type.split(".").pop(),
						child: short,
						optional: nullable
					});
					continue;
				} else notes.push(`${short}.${f.name}: unknown type ${type.slice(0, 60)}; kept as JSON.`);
			} else if (isObj(type)) {
				const logical = typeof type.logicalType === "string" ? type.logicalType : "";
				if (type.type === "record") {
					const childName = record(type, depth + 1);
					if (childName) links.push({
						parent: short,
						child: childName,
						optional: false
					});
					continue;
				}
				if (type.type === "array") {
					const items = type.items;
					const childName = isObj(items) && items.type === "record" ? record(items, depth + 1) : typeof items === "string" && shapes.has(items.split(".").pop()) ? items.split(".").pop() : void 0;
					if (childName) links.push({
						parent: short,
						child: childName,
						optional: false
					});
					else {
						const listName = `${short} ${titleCase(f.name)}`;
						const itemType = typeof items === "string" ? PRIMITIVE[items] : isObj(items) && typeof items.type === "string" ? PRIMITIVE[items.type] : void 0;
						if (!shapes.has(listName) && shapes.size < MAX_ENTITIES) shapes.set(listName, {
							name: listName,
							definition: text(f.doc),
							fields: [{
								name: "Value",
								type: itemType ?? "JSON",
								nullable: false
							}]
						});
						links.push({
							parent: short,
							child: listName,
							optional: false
						});
					}
					continue;
				}
				if (logical === "decimal") {
					field.type = "DECIMAL";
					field.length = typeof type.precision === "number" ? Math.trunc(type.precision) : 38;
					field.scale = typeof type.scale === "number" ? Math.trunc(type.scale) : 0;
				} else if (logical === "date") field.type = "DATE";
				else if (logical === "uuid") field.type = "UNIQUEID";
				else if (logical.startsWith("time-")) field.type = "TIME";
				else if (logical.startsWith("local-timestamp")) field.type = "DATETIME";
				else if (logical.startsWith("timestamp")) field.type = "TIMESTAMPTZ";
				else if (type.type === "enum") {
					const symbols = Array.isArray(type.symbols) ? type.symbols.filter((v) => typeof v === "string").slice(0, 200) : [];
					field.type = "VARCHAR";
					field.length = Math.max(1, ...symbols.map((v) => v.length));
					field.definition = [field.definition, `Allowed values: ${symbols.join(", ")}.`].filter(Boolean).join(" ");
				} else if (type.type === "fixed") {
					field.type = "BINARY";
					field.length = typeof type.size === "number" ? Math.trunc(type.size) : void 0;
				} else if (typeof type.type === "string" && PRIMITIVE[type.type]) field.type = PRIMITIVE[type.type];
			}
			shape.fields.push(field);
		}
		detectKey(shape);
		return short;
	};
	for (const schema of Array.isArray(root) ? root.slice(0, MAX_ENTITIES) : [root]) if (isObj(schema) && schema.type === "record") record(schema, 0);
	if (!shapes.size) throw new Error("No Avro record was found.");
	const first = Array.isArray(root) ? root[0] : root;
	return build((isObj(first) ? text(first.namespace, 200) : void 0) ?? name, "logical", void 0, [...shapes.values()], links, notes);
}
/** Protocol Buffers (.proto, proto2 and proto3): every message, nested ones included. */
function importProtobuf(source, name = "Protobuf") {
	const notes = [];
	const tokens = source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ").match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_][\w.]*|\d[\w.]*|[{}=;<>,()[\]]|-/g) ?? [];
	if (tokens.length > 2e6) throw new Error("The .proto file is too large.");
	let i = 0;
	const messages = [];
	const enums = /* @__PURE__ */ new Map();
	let pkg = "";
	const skipStatement = () => {
		let depth = 0;
		while (i < tokens.length) {
			const t = tokens[i++];
			if (t === "{") depth++;
			else if (t === "}") {
				if (--depth <= 0) return;
			} else if (t === ";" && depth === 0) return;
		}
	};
	const parseEnum = (scope) => {
		const full = scope ? `${scope}.${tokens[i]}` : tokens[i];
		i++;
		const values = [];
		if (tokens[i] !== "{") return;
		i++;
		while (i < tokens.length && tokens[i] !== "}") if (tokens[i] === "option" || tokens[i] === "reserved") skipStatement();
		else {
			if (/^[A-Za-z_]/.test(tokens[i]) && tokens[i + 1] === "=") values.push(tokens[i]);
			while (i < tokens.length && tokens[i] !== ";" && tokens[i] !== "}") i++;
			if (tokens[i] === ";") i++;
		}
		i++;
		enums.set(full, values.slice(0, 200));
	};
	const parseMessage = (scope, depth) => {
		const full = scope ? `${scope}.${tokens[i]}` : tokens[i];
		i++;
		if (tokens[i] !== "{" || depth > MAX_DEPTH) {
			skipStatement();
			return;
		}
		i++;
		const msg = {
			full,
			fields: []
		};
		messages.push(msg);
		const field = (inOneof) => {
			let label = inOneof ? "optional" : "";
			if ([
				"repeated",
				"optional",
				"required"
			].includes(tokens[i])) label = tokens[i++];
			let type = tokens[i++];
			if (type === "map" && tokens[i] === "<") {
				while (i < tokens.length && tokens[i] !== ">") i++;
				i++;
				type = "map";
			}
			const fieldName = tokens[i++];
			if (tokens[i] === "=" && /^[A-Za-z_]/.test(fieldName ?? "") && type) msg.fields.push({
				label,
				type,
				name: fieldName
			});
			while (i < tokens.length && tokens[i] !== ";" && tokens[i] !== "}") {
				if (tokens[i] === "[") while (i < tokens.length && tokens[i] !== "]") i++;
				i++;
			}
			if (tokens[i] === ";") i++;
		};
		while (i < tokens.length && tokens[i] !== "}") {
			const t = tokens[i];
			if (t === "message") {
				i++;
				parseMessage(full, depth + 1);
			} else if (t === "enum") {
				i++;
				parseEnum(full);
			} else if (t === "oneof") {
				i += 2;
				if (tokens[i] === "{") {
					i++;
					while (i < tokens.length && tokens[i] !== "}") if (tokens[i] === "option") skipStatement();
					else field(true);
					i++;
				}
			} else if ([
				"option",
				"reserved",
				"extensions",
				"extend",
				"group"
			].includes(t)) {
				i++;
				skipStatement();
			} else if (t === ";") i++;
			else field(false);
		}
		i++;
	};
	while (i < tokens.length) {
		const t = tokens[i++];
		if (t === "package") {
			pkg = tokens[i] ?? "";
			skipStatement();
		} else if (t === "message") parseMessage("", 0);
		else if (t === "enum") parseEnum("");
		else if (t === ";") continue;
		else skipStatement();
	}
	if (!messages.length) throw new Error("No message definitions were found.");
	const SCALAR = {
		double: "DOUBLE",
		float: "REAL",
		int32: "INTEGER",
		sint32: "INTEGER",
		uint32: "INTEGER",
		fixed32: "INTEGER",
		sfixed32: "INTEGER",
		int64: "BIGINT",
		sint64: "BIGINT",
		uint64: "BIGINT",
		fixed64: "BIGINT",
		sfixed64: "BIGINT",
		bool: "BOOLEAN",
		string: "TEXT",
		bytes: "BLOB",
		"google.protobuf.Timestamp": "TIMESTAMPTZ",
		"google.protobuf.Duration": "VARCHAR",
		"google.protobuf.Struct": "JSON",
		"google.protobuf.Any": "JSON"
	};
	const display = (full) => full.split(".").join(" ");
	const byFull = new Map(messages.map((m) => [m.full, m]));
	/** Resolves a type name the way protoc does: innermost scope first. */
	const resolve = (type, scope, table) => {
		let t = type.startsWith(".") ? type.slice(1) : type;
		if (pkg && t.startsWith(pkg + ".")) t = t.slice(pkg.length + 1);
		const parts = scope.split(".");
		for (let n = parts.length; n >= 0; n--) {
			const candidate = [...parts.slice(0, n), t].join(".");
			if (table.has(candidate)) return candidate;
		}
	};
	const shapes = [];
	const links = [];
	for (const m of messages.slice(0, MAX_ENTITIES)) {
		const shape = {
			name: display(m.full),
			fields: []
		};
		for (const f of m.fields.slice(0, MAX_FIELDS)) {
			const repeated = f.label === "repeated";
			const nullable = f.label === "optional";
			const target = resolve(f.type, m.full, byFull);
			if (target) {
				if (repeated) links.push({
					parent: display(m.full),
					child: display(target),
					optional: false
				});
				else links.push({
					parent: display(target),
					child: display(m.full),
					optional: true
				});
				continue;
			}
			const en = resolve(f.type, m.full, enums);
			let field;
			if (en) {
				const values = enums.get(en);
				field = {
					name: f.name,
					type: "VARCHAR",
					length: Math.max(1, ...values.map((v) => v.length)),
					nullable,
					definition: `Enum ${en}: ${values.join(", ")}.`
				};
			} else if (SCALAR[f.type]) {
				field = {
					name: f.name,
					type: SCALAR[f.type],
					nullable
				};
				if (f.type === "google.protobuf.Duration") field.length = 40;
			} else {
				if (f.type !== "map") notes.push(`${m.full}.${f.name}: type ${f.type.slice(0, 60)} is not defined in this file; kept as JSON.`);
				field = {
					name: f.name,
					type: "JSON",
					nullable: true
				};
			}
			if (repeated) {
				const listName = `${display(m.full)} ${titleCase(f.name)}`;
				shapes.push({
					name: listName,
					fields: [{
						...field,
						name: "Value",
						nullable: false
					}]
				});
				links.push({
					parent: display(m.full),
					child: listName,
					optional: false
				});
			} else shape.fields.push(field);
		}
		detectKey(shape);
		shapes.push(shape);
	}
	return build(pkg || name, "logical", void 0, shapes, links, notes);
}
var DBT_ADAPTER = {
	postgres: "postgres",
	redshift: "redshift",
	snowflake: "snowflake",
	bigquery: "bigquery",
	databricks: "databricks",
	spark: "databricks",
	sqlserver: "sqlserver",
	synapse: "synapse",
	fabric: "fabric",
	teradata: "teradata",
	oracle: "oracle",
	mysql: "mysql",
	db2: "db2"
};
/**
* dbt manifest.json: models, seeds, snapshots and sources become tables; unique / not_null /
* relationships tests become keys and foreign keys; model dependencies become lineage.
*/
function importDbtManifest(source, name = "dbt project") {
	const root = parseJson(source, "a dbt manifest.json");
	if (!isObj(root) || !isObj(root.nodes)) throw new Error("Not a dbt manifest: the \"nodes\" section is missing.");
	const notes = [];
	const adapter = isObj(root.metadata) && typeof root.metadata.adapter_type === "string" ? root.metadata.adapter_type : "";
	const platform = DBT_ADAPTER[adapter] ?? "postgres";
	if (!DBT_ADAPTER[adapter]) notes.push(`Adapter "${adapter.slice(0, 40) || "unknown"}" is not a supported platform; the model was created as PostgreSQL.`);
	const fallback = toPlatformType({ dataType: "TEXT" }, platform);
	const shapes = [];
	const shapeOf = /* @__PURE__ */ new Map();
	const byRefName = /* @__PURE__ */ new Map();
	let untyped = 0;
	const addNode = (id, node, refKeys) => {
		if (shapes.length >= MAX_ENTITIES) return;
		const tableName = text(node.alias, 255) ?? text(node.identifier, 255) ?? text(node.name, 255);
		if (!tableName) return;
		const shape = {
			name: uniqueName(tableName, shapes.map((s) => s.name), "_"),
			schema: text(node.schema, 255),
			definition: text(node.description),
			fields: []
		};
		const columns = isObj(node.columns) ? node.columns : {};
		for (const key of safeKeys(columns).slice(0, MAX_FIELDS)) {
			const c = columns[key];
			if (!isObj(c)) continue;
			const declared = text(c.data_type, 128);
			if (!declared) untyped++;
			const t = declared ? parseType(declared) : fallback;
			shape.fields.push({
				name: text(c.name, 255) ?? key,
				type: t.dataType,
				length: t.length,
				scale: t.scale,
				nullable: true,
				definition: text(c.description)
			});
		}
		shapes.push(shape);
		shapeOf.set(id, shape);
		for (const k of refKeys) byRefName.set(k.toLowerCase(), shape);
	};
	for (const id of safeKeys(root.nodes)) {
		const node = root.nodes[id];
		if (isObj(node) && [
			"model",
			"seed",
			"snapshot"
		].includes(String(node.resource_type))) addNode(id, node, [String(node.name ?? "")]);
	}
	if (isObj(root.sources)) for (const id of safeKeys(root.sources)) {
		const node = root.sources[id];
		if (isObj(node)) addNode(id, node, [`${String(node.source_name ?? "")}.${String(node.name ?? "")}`]);
	}
	if (!shapes.length) throw new Error("The manifest has no models, seeds, snapshots or sources.");
	if (untyped) notes.push(`${untyped} column(s) have no data_type in the manifest and were typed ${fallback.dataType}.`);
	const links = [];
	const uniques = /* @__PURE__ */ new Map();
	const refTarget = (to) => {
		const m = /^\s*(ref|source)\s*\(\s*['"]([^'"]+)['"]\s*(?:,\s*['"]([^'"]+)['"]\s*)?\)\s*$/.exec(to);
		if (!m) return void 0;
		return byRefName.get((m[1] === "source" ? `${m[2]}.${m[3] ?? ""}` : m[3] ?? m[2]).toLowerCase());
	};
	for (const id of safeKeys(root.nodes)) {
		const node = root.nodes[id];
		if (!isObj(node) || node.resource_type !== "test" || !isObj(node.test_metadata)) continue;
		const meta = node.test_metadata;
		const kwargs = isObj(meta.kwargs) ? meta.kwargs : {};
		const column = text(kwargs.column_name, 255) ?? text(node.column_name, 255);
		const deps = isObj(node.depends_on) && Array.isArray(node.depends_on.nodes) ? node.depends_on.nodes.filter((x) => typeof x === "string") : [];
		const attached = text(node.attached_node, 500);
		const owner = attached && shapeOf.get(attached) || (meta.name === "relationships" ? shapeOf.get(deps[deps.length - 1] ?? "") : shapeOf.get(deps[0] ?? ""));
		const field = owner?.fields.find((f) => f.name.toLowerCase() === (column ?? "").toLowerCase());
		if (!owner || !field) continue;
		if (meta.name === "not_null") field.nullable = false;
		else if (meta.name === "unique") uniques.set(field, true);
		else if (meta.name === "relationships") {
			const parent = typeof kwargs.to === "string" ? refTarget(kwargs.to) : void 0;
			const parentField = text(kwargs.field, 255);
			if (parent && parentField) links.push({
				parent: parent.name,
				child: owner.name,
				optional: true,
				childField: field.name,
				parentField
			});
			else notes.push(`relationships test on ${owner.name}.${field.name}: target ${String(kwargs.to).slice(0, 80)} is not in the manifest.`);
		}
	}
	for (const shape of shapes) {
		const keys = shape.fields.filter((f) => uniques.get(f) && !f.nullable);
		if (keys.length === 1) keys[0].pk = true;
		for (const f of shape.fields) if (uniques.get(f) && !f.pk) f.unique = true;
	}
	const result = build(text(isObj(root.metadata) ? root.metadata.project_name : void 0, 200) ?? name, "physical", platform, shapes, links, notes);
	const entityByShape = new Map(shapes.slice(0, MAX_ENTITIES).map((s, idx) => [s, result.model.entities[idx]]));
	for (const id of safeKeys(root.nodes)) {
		const node = root.nodes[id];
		const target = shapeOf.get(id);
		if (!isObj(node) || !target || !isObj(node.depends_on) || !Array.isArray(node.depends_on.nodes)) continue;
		for (const dep of node.depends_on.nodes.slice(0, 500)) {
			const src = typeof dep === "string" ? shapeOf.get(dep) : void 0;
			const se = src && entityByShape.get(src);
			const te = entityByShape.get(target);
			if (!se || !te || se === te) continue;
			result.mappings.push({
				id: uid(),
				sourceModelId: result.model.id,
				sourceEntityId: se.id,
				targetModelId: result.model.id,
				targetEntityId: te.id,
				notes: "dbt dependency"
			});
		}
	}
	return result;
}
var INTEROP_FORMATS = [
	{
		id: "jsonschema",
		label: "JSON Schema",
		extensions: ".json"
	},
	{
		id: "openapi",
		label: "OpenAPI / Swagger (JSON)",
		extensions: ".json"
	},
	{
		id: "avro",
		label: "Avro schema",
		extensions: ".avsc,.json"
	},
	{
		id: "protobuf",
		label: "Protocol Buffers",
		extensions: ".proto"
	},
	{
		id: "dbt",
		label: "dbt manifest",
		extensions: ".json"
	}
];
function importInterop(format, source, name) {
	if (source.length > 67108864) throw new Error("File is too large.");
	switch (format) {
		case "jsonschema": return importJsonSchema(source, name);
		case "openapi": return importOpenApi(source, name);
		case "avro": return importAvro(source, name);
		case "protobuf": return importProtobuf(source, name);
		case "dbt": return importDbtManifest(source, name);
	}
}
/** Guesses the format of a schema file from its content. */
function detectInterop(source, fileName = "") {
	if (/\.proto$/i.test(fileName) || /^\s*(syntax\s*=|package\s+[\w.]+\s*;|message\s+\w+\s*\{)/m.test(source.slice(0, 2e4))) return "protobuf";
	let root;
	try {
		root = JSON.parse(source);
	} catch {
		return null;
	}
	if (Array.isArray(root)) return root.some((r) => isObj(r) && r.type === "record") ? "avro" : null;
	if (!isObj(root)) return null;
	if (typeof root.openapi === "string" || typeof root.swagger === "string") return "openapi";
	if (isObj(root.nodes) && isObj(root.metadata)) return "dbt";
	if (root.type === "record" && Array.isArray(root.fields)) return "avro";
	if (isObj(root.properties) || isObj(root.$defs) || isObj(root.definitions) || typeof root.$schema === "string") return "jsonschema";
	return null;
}
var logicalOf = (model, a) => {
	const t = convertType(a, model.platform, void 0);
	return {
		base: t.dataType.toUpperCase(),
		length: t.length,
		scale: t.scale
	};
};
var avroName = (s) => {
	const n = s.replace(/[^A-Za-z0-9_]/g, "_");
	return /^[A-Za-z_]/.test(n) ? n : `_${n}`;
};
/** Avro schemas: a JSON array with one record per table. */
function avroSchema(model) {
	const namespace = avroName(model.name).toLowerCase();
	const records = model.entities.filter((e) => e.kind === "table").map((e) => {
		const used = [];
		const fields = e.attributes.map((a) => {
			const { base, length, scale } = logicalOf(model, a);
			let type = "string";
			if ([
				"INTEGER",
				"SMALLINT",
				"TINYINT"
			].includes(base)) type = "int";
			else if (base === "BIGINT") type = "long";
			else if ([
				"DECIMAL",
				"NUMERIC",
				"MONEY"
			].includes(base)) {
				const precision = length !== void 0 && length > 0 ? length : 38;
				type = {
					type: "bytes",
					logicalType: "decimal",
					precision,
					scale: Math.min(Math.max(scale ?? (base === "MONEY" ? 4 : 0), 0), precision)
				};
			} else if (base === "REAL") type = "float";
			else if (base === "FLOAT" || base === "DOUBLE") type = "double";
			else if (base === "BOOLEAN") type = "boolean";
			else if (base === "DATE") type = {
				type: "int",
				logicalType: "date"
			};
			else if (base === "TIME") type = {
				type: "long",
				logicalType: "time-micros"
			};
			else if (base === "DATETIME" || base === "TIMESTAMP") type = {
				type: "long",
				logicalType: "local-timestamp-micros"
			};
			else if (base === "TIMESTAMPTZ") type = {
				type: "long",
				logicalType: "timestamp-micros"
			};
			else if ([
				"BINARY",
				"VARBINARY",
				"BLOB"
			].includes(base)) type = "bytes";
			else if (base === "UNIQUEID") type = {
				type: "string",
				logicalType: "uuid"
			};
			const fieldName = uniqueName(avroName(a.name), used, "_");
			used.push(fieldName);
			const field = {
				name: fieldName,
				type: a.nullable ? ["null", type] : type
			};
			if (a.definition) field.doc = a.definition;
			if (a.nullable) field.default = null;
			return field;
		});
		const rec = {
			type: "record",
			name: avroName(e.name),
			namespace
		};
		if (e.definition) rec.doc = e.definition;
		rec.fields = fields;
		return rec;
	});
	return JSON.stringify(records, null, 2) + "\n";
}
/** mongosh script: one collection per table with a $jsonSchema validator, plus its indexes. */
function mongoValidators(model) {
	const out = [`// MongoDB collections for model "${model.name.replace(/[\r\n]/g, " ")}". Run with mongosh.`];
	for (const e of model.entities) {
		if (e.kind !== "table") continue;
		const properties = {};
		const required = [];
		for (const a of e.attributes) {
			const { base, length } = logicalOf(model, a);
			let bson = "string";
			if ([
				"INTEGER",
				"SMALLINT",
				"TINYINT"
			].includes(base)) bson = "int";
			else if (base === "BIGINT") bson = "long";
			else if ([
				"DECIMAL",
				"NUMERIC",
				"MONEY"
			].includes(base)) bson = "decimal";
			else if ([
				"FLOAT",
				"REAL",
				"DOUBLE"
			].includes(base)) bson = "double";
			else if (base === "BOOLEAN") bson = "bool";
			else if ([
				"DATE",
				"DATETIME",
				"TIMESTAMP",
				"TIMESTAMPTZ"
			].includes(base)) bson = "date";
			else if ([
				"BINARY",
				"VARBINARY",
				"BLOB",
				"UNIQUEID"
			].includes(base)) bson = "binData";
			else if (base === "JSON") bson = "object";
			const p = { bsonType: a.nullable ? [bson, "null"] : bson };
			if (bson === "string" && /CHAR/.test(base) && length !== void 0 && length > 0) p.maxLength = length;
			if (a.definition) p.description = a.definition;
			properties[a.name] = p;
			if (!a.nullable) required.push(a.name);
		}
		const schema = {
			bsonType: "object",
			title: e.name
		};
		if (e.definition) schema.description = e.definition;
		if (required.length) schema.required = required;
		schema.properties = properties;
		out.push(`db.createCollection(${JSON.stringify(e.name)}, ${JSON.stringify({ validator: { $jsonSchema: schema } }, null, 2)});`);
		const keyDoc = (ids) => Object.fromEntries(ids.map((id) => e.attributes.find((a) => a.id === id)?.name).filter((n) => !!n).map((n) => [n, 1]));
		const pk = e.attributes.filter((a) => a.isPK).map((a) => a.id);
		if (pk.length) out.push(`db.getCollection(${JSON.stringify(e.name)}).createIndex(${JSON.stringify(keyDoc(pk))}, ${JSON.stringify({
			unique: true,
			name: e.pkName || `PK_${e.name}`
		})});`);
		for (const ix of e.indexes) out.push(`db.getCollection(${JSON.stringify(e.name)}).createIndex(${JSON.stringify(keyDoc(ix.attributeIds))}, ${JSON.stringify({
			unique: ix.unique,
			name: ix.name
		})});`);
	}
	return out.join("\n\n") + "\n";
}
// src/core/pgcatalog.ts
var q = (name) => `"${name.replace(/"/g, "\"\"")}"`;
var lit = (text) => `'${text.replace(/'/g, "''")}'`;
var s = (v) => v === null || v === void 0 ? "" : String(v);
async function pgSchemaDdl(query, schema = "public") {
	const out = [`-- Schema ${schema}, read from the PostgreSQL catalog`];
	const tables = await query(`select c.oid::int as oid, c.relname as name, obj_description(c.oid) as comment
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and c.relkind in ('r', 'p') order by c.relname`, [schema]);
	const columns = await query(`select c.relname as tbl, a.attname as name, format_type(a.atttypid, a.atttypmod) as type, a.attnotnull as notnull,
            pg_get_expr(d.adbin, d.adrelid) as def, a.attidentity as identity, col_description(c.oid, a.attnum) as comment
       from pg_attribute a
       join pg_class c on c.oid = a.attrelid
       join pg_namespace n on n.oid = c.relnamespace
       left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where n.nspname = $1 and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      order by c.relname, a.attnum`, [schema]);
	const constraints = await query(`select c.relname as tbl, con.conname as name, con.contype as type, pg_get_constraintdef(con.oid) as def
       from pg_constraint con
       join pg_class c on c.oid = con.conrelid
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and con.contype in ('p', 'u', 'f', 'c')
      order by case con.contype when 'p' then 0 when 'u' then 1 when 'c' then 2 else 3 end, c.relname, con.conname`, [schema]);
	const indexes = await query(`select pg_get_indexdef(ix.indexrelid) as def
       from pg_index ix
       join pg_class t on t.oid = ix.indrelid
       join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = $1 and not ix.indisprimary
        and not exists (select 1 from pg_constraint con where con.conindid = ix.indexrelid)
      order by 1`, [schema]);
	const views = await query(`select c.relname as name, pg_get_viewdef(c.oid) as def, obj_description(c.oid) as comment, c.relkind as kind
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and c.relkind in ('v', 'm') order by c.relname`, [schema]);
	const sequences = await query(`select c.relname as name
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and c.relkind = 'S'
        and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype in ('a', 'i'))
      order by c.relname`, [schema]);
	const qualified = (name) => `${q(schema)}.${q(s(name))}`;
	for (const seq of sequences) out.push(`CREATE SEQUENCE ${qualified(seq.name)};`);
	for (const t of tables) {
		const cols = columns.filter((c) => c.tbl === t.name).map((c) => {
			const identity = s(c.identity) !== "";
			const serial = !identity && /^nextval\(/i.test(s(c.def));
			const parts = [q(s(c.name)), s(c.type)];
			if (identity || serial) parts.push("GENERATED BY DEFAULT AS IDENTITY");
			else if (c.def !== null && c.def !== void 0) parts.push(`DEFAULT ${s(c.def)}`);
			if (c.notnull) parts.push("NOT NULL");
			return "    " + parts.join(" ");
		});
		out.push(`CREATE TABLE ${qualified(t.name)} (\n${cols.join(",\n")}\n);`);
		if (t.comment) out.push(`COMMENT ON TABLE ${qualified(t.name)} IS ${lit(s(t.comment))};`);
		for (const c of columns) if (c.tbl === t.name && c.comment) out.push(`COMMENT ON COLUMN ${qualified(t.name)}.${q(s(c.name))} IS ${lit(s(c.comment))};`);
	}
	for (const c of constraints) out.push(`ALTER TABLE ${qualified(c.tbl)} ADD CONSTRAINT ${q(s(c.name))} ${s(c.def)};`);
	for (const ix of indexes) out.push(`${s(ix.def)};`);
	for (const v of views) {
		const body = s(v.def).trim().replace(/;+\s*$/, "");
		out.push(`CREATE ${v.kind === "m" ? "MATERIALIZED " : ""}VIEW ${qualified(v.name)} AS\n${body};`);
		if (v.comment && v.kind === "v") out.push(`COMMENT ON VIEW ${qualified(v.name)} IS ${lit(s(v.comment))};`);
	}
	return out.join("\n\n") + "\n";
}
// src/core/process.ts
var cellOps = (process, modelId, entityId) => process.usage.find((u) => u.modelId === modelId && u.entityId === entityId)?.ops ?? "";
/** The matrix as CSV: one row per process, one column per entity. */
function crudCsv(doc, model) {
	const entities = model.entities.filter((e) => e.kind === "table");
	const rows = [[
		"Process",
		"Description",
		...entities.map((e) => e.name)
	]];
	for (const p of doc.processes ?? []) rows.push([
		p.name,
		p.description ?? "",
		...entities.map((e) => cellOps(p, model.id, e.id))
	]);
	return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
// cli/db.ts
/**
* Live PostgreSQL access for the command line. Uses the `pg` driver, which is loaded only when
* a db-* command runs: every other command keeps working without it.
*/
var DbError = class extends Error {};
async function connect(url) {
	const target = url ?? process.env.MODELER_DB_URL;
	if (!target && !process.env.PGHOST && !process.env.PGDATABASE) throw new DbError("No database given. Set MODELER_DB_URL (or the PG* variables), or pass --url postgres://user@host:5432/dbname.");
	let pg;
	try {
		const mod = await import("pg");
		pg = mod.default ?? mod;
	} catch {
		throw new DbError("The PostgreSQL driver is not installed. Run \"npm install pg\" in the folder that holds modeler.mjs.");
	}
	const client = new pg.Client(target ? { connectionString: target } : {});
	try {
		await client.connect();
	} catch (err) {
		throw new DbError(`Cannot connect to PostgreSQL: ${err.message}`);
	}
	return {
		query: async (sql, params) => (await client.query(sql, params)).rows,
		async runScript(sql, searchPath) {
			await client.query("BEGIN");
			try {
				if (searchPath) await client.query(`SET LOCAL search_path TO "${searchPath.replace(/"/g, "\"\"")}"`);
				await client.query(sql);
				await client.query("COMMIT");
			} catch (err) {
				await client.query("ROLLBACK").catch(() => void 0);
				throw new DbError(`The script failed and was rolled back: ${err.message}`);
			}
		},
		close: () => client.end()
	};
}
// cli/modeler.ts
/**
* Modeler command line: the same engine as the desktop app, for CI/CD pipelines.
* Reads .dmj model files, SQL scripts and schema files from disk. The only commands that open a
* network connection are db-import, db-drift and db-apply, and only to the database you name.
*
* Exit codes: 0 ok, 1 usage or input error, 2 a check failed (validation problems, drift, differences).
*/
var HELP = `modeler <command> [options]

  validate <file.dmj> [--model NAME] [--fail-on error|warning|info]   lint models; exit 2 when problems reach the level (default error)
  ddl      <file.dmj> --model NAME [--drop] [--quote] [--out FILE]    generate the DDL script of a physical model
  diff     <a.dmj> <b.dmj> --model NAME [--target NAME] [--sql]       changes that turn model NAME of b into model NAME of a; exit 2 when any
  drift    <file.dmj> --model NAME --ddl schema.sql [--sql]           compare a physical model with a database DDL dump; exit 2 on drift
  import   <file> [--format F] [--platform P] [--infer] [--out FILE.dmj]
                                                                      reverse engineer a DDL script (F = sql) or a schema file
                                                                      (F = ${INTEROP_FORMATS.map((f) => f.id).join(", ")}); F is guessed when omitted
  export   <file.dmj> --format csv|stm|jsonschema|dbt|html|avro|mongodb|crud|docx [--model NAME] [--out FILE]
  models   <file.dmj>                                                 list the models in a file
  run      <script.mjs> <file.dmj> [--out FILE.dmj]                   run your own automation script against a model file

Live PostgreSQL (needs "npm install pg" next to modeler.mjs; connection from --url or MODELER_DB_URL):
  db-import [--schema public] [--infer] [--out FILE.dmj]              reverse engineer a live schema into a model file
  db-drift  <file.dmj> --model NAME [--schema public] [--sql]         compare a physical model with the live schema; exit 2 on drift
  db-apply  <file.dmj> --model NAME [--schema public] [--yes] [--allow-drop]
                                                                      make the live schema match the model, in one transaction.
                                                                      Without --yes it only prints the script. Statements that
                                                                      drop tables or columns are refused without --allow-drop.

Platforms: ${PLATFORMS.join(", ")}. Output goes to stdout unless --out is given.
Prefer MODELER_DB_URL to --url: command lines are visible to other users and stay in shell history.`;
var UsageError = class extends Error {};
function parseArgs(argv) {
	const pos = [];
	const opt = {};
	const flags = /* @__PURE__ */ new Set([
		"drop",
		"quote",
		"sql",
		"infer",
		"help",
		"yes",
		"allow-drop"
	]);
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith("--")) {
			pos.push(a);
			continue;
		}
		const name = a.slice(2);
		if (flags.has(name)) opt[name] = true;
		else if (i + 1 < argv.length) opt[name] = argv[++i];
		else throw new UsageError(`Option --${name} needs a value.`);
	}
	return {
		pos,
		opt
	};
}
function load(path) {
	if (!path) throw new UsageError("Missing model file.");
	let text;
	try {
		text = readFileSync(path, "utf8");
	} catch (err) {
		throw new UsageError(`Cannot read ${path}: ${err.message}`);
	}
	try {
		return parseDocument(text);
	} catch (err) {
		throw new UsageError(`${path}: ${err.message}`);
	}
}
function pick(doc, name, physical = false) {
	if (typeof name !== "string") throw new UsageError(`--model is required. Models: ${doc.models.map((m) => m.name).join(", ")}`);
	const model = doc.models.find((m) => m.name === name) ?? doc.models.find((m) => m.name.toLowerCase() === name.toLowerCase());
	if (!model) throw new UsageError(`No model named "${name}". Models: ${doc.models.map((m) => m.name).join(", ")}`);
	if (physical && model.kind !== "physical") throw new UsageError(`Model "${model.name}" is ${model.kind}; this command needs a physical model.`);
	return model;
}
function emit(text, out) {
	if (typeof out === "string") {
		writeFileSync(out, text);
		process.stderr.write(`wrote ${out}\n`);
	} else if (typeof text !== "string") throw new UsageError("This format is binary: pass --out FILE.");
	else process.stdout.write(text.endsWith("\n") ? text : text + "\n");
}
/** Functions handed to automation scripts (modeler run). */
var scriptApi = {
	...model_exports,
	addSubtype,
	deriveModel,
	validateModel,
	generateDDL,
	compareModels,
	describeOp,
	opsToSql,
	importSql,
	applyNaming,
	uid,
	importInterop,
	avroSchema,
	mongoValidators,
	applyScd,
	addAuditColumns,
	applyDomainChecks
};
/** Reads the live schema and reverse engineers it. */
async function liveModel(url, schema, infer = false) {
	const db = await connect(typeof url === "string" ? url : void 0);
	try {
		const res = importSql(await pgSchemaDdl(db.query, schema), "postgres", schema, { inferRelationships: infer });
		for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
		return res;
	} finally {
		await db.close();
	}
}
async function run(argv) {
	const { pos, opt } = parseArgs(argv);
	const [command, ...files] = pos;
	if (!command || opt.help || command === "help") {
		process.stdout.write(HELP + "\n");
		return command || opt.help ? 0 : 1;
	}
	switch (command) {
		case "run": {
			if (!files[0]) throw new UsageError("Missing script file.");
			const doc = load(files[1]);
			const mod = await import(pathToFileURL(resolve(files[0])).href);
			if (typeof mod.default !== "function") throw new UsageError(`${files[0]} must export a default function (doc, api) => ...`);
			await mod.default(doc, scriptApi);
			const checked = parseDocument(serializeDocument(doc));
			if (typeof opt.out === "string") emit(serializeDocument(checked), opt.out);
			return 0;
		}
		case "models": {
			const doc = load(files[0]);
			for (const m of doc.models) emit(`${m.name}\t${m.kind}${m.platform ? "	" + m.platform : ""}\t${m.entities.length} entities\t${m.relationships.length} relationships${m.baselineOf ? "	baseline" : ""}`, void 0);
			return 0;
		}
		case "validate": {
			const doc = load(files[0]);
			const level = {
				error: 0,
				warning: 1,
				info: 2
			}[String(opt["fail-on"] ?? "error")];
			if (level === void 0) throw new UsageError("--fail-on must be error, warning or info.");
			const models = opt.model ? [pick(doc, opt.model)] : doc.models.filter((m) => !m.baselineOf);
			let failing = 0;
			for (const m of models) for (const issue of validateModel(m, doc.rules, doc.naming)) {
				if ({
					error: 0,
					warning: 1,
					info: 2
				}[issue.severity] > level) continue;
				failing++;
				emit(`${issue.severity.toUpperCase()}\t${m.name}\t${issue.message}`, void 0);
			}
			process.stderr.write(`${failing} problem(s) in ${models.length} model(s)\n`);
			return failing ? 2 : 0;
		}
		case "ddl":
			emit(generateDDL(pick(load(files[0]), opt.model, true), {
				dropFirst: !!opt.drop,
				quoteAll: !!opt.quote
			}), opt.out);
			return 0;
		case "diff":
		case "drift": {
			const a = load(files[0]);
			const source = pick(a, opt.model, command === "drift");
			let target;
			if (command === "drift") {
				if (typeof opt.ddl !== "string") throw new UsageError("--ddl <schema.sql> is required.");
				const res = importSql(readFileSync(opt.ddl, "utf8"), source.platform, "database");
				for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
				target = res.model;
			} else target = pick(load(files[1]), opt.target ?? opt.model);
			const rename = source.kind !== "physical" && target.kind === "physical" ? (n) => applyNaming(n, a.naming) : void 0;
			const ops = compareModels(source, target, rename);
			if (opt.sql) {
				if (target.kind !== "physical" || !target.platform) throw new UsageError("--sql needs a physical target model.");
				emit(opsToSql(ops, target.platform), opt.out);
			} else emit(ops.map(describeOp).join("\n") || "No differences.", opt.out);
			process.stderr.write(`${ops.length} difference(s)\n`);
			return ops.length ? 2 : 0;
		}
		case "db-import": {
			const schema = typeof opt.schema === "string" ? opt.schema : "public";
			const res = await liveModel(opt.url, schema, !!opt.infer);
			const doc = createDocument(schema);
			doc.models = [res.model];
			emit(serializeDocument(doc), opt.out);
			process.stderr.write(`${res.tables} tables, ${res.views} views, ${res.relationships} relationships (schema ${schema})\n`);
			return 0;
		}
		case "db-drift":
		case "db-apply": {
			const source = pick(load(files[0]), opt.model, true);
			if (source.platform !== "postgres") throw new UsageError(`Model "${source.name}" targets ${source.platform}; live connections exist for PostgreSQL only.`);
			const schema = typeof opt.schema === "string" ? opt.schema : "public";
			const ops = compareModels(source, (await liveModel(opt.url, schema)).model);
			if (command === "db-drift") {
				emit(opt.sql ? opsToSql(ops, "postgres") : ops.map(describeOp).join("\n") || "No differences.", opt.out);
				process.stderr.write(`${ops.length} difference(s)\n`);
				return ops.length ? 2 : 0;
			}
			if (!ops.length) {
				emit("No differences: nothing to apply.", void 0);
				return 0;
			}
			const destructive = ops.filter((op) => op.kind === "dropTable" || op.kind === "dropColumn");
			if (destructive.length && !opt["allow-drop"]) {
				for (const op of destructive) process.stderr.write(`refused: ${describeOp(op)}\n`);
				throw new UsageError(`${destructive.length} change(s) would delete data. Review them, then repeat with --allow-drop.`);
			}
			const script = opsToSql(ops, "postgres");
			emit(script, opt.out);
			if (!opt.yes) {
				process.stderr.write(`${ops.length} change(s) not applied: this was a dry run. Repeat with --yes to execute.\n`);
				return 2;
			}
			const db = await connect(typeof opt.url === "string" ? opt.url : void 0);
			try {
				await db.runScript(script, schema === "public" ? void 0 : schema);
			} finally {
				await db.close();
			}
			const left = compareModels(source, (await liveModel(opt.url, schema)).model);
			for (const op of left) process.stderr.write(`still different: ${describeOp(op)}\n`);
			process.stderr.write(`${ops.length} change(s) applied, ${left.length} difference(s) left\n`);
			return left.length ? 2 : 0;
		}
		case "import": {
			if (!files[0]) throw new UsageError("Missing input file.");
			const sql = readFileSync(files[0], "utf8");
			const stem = files[0].replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
			const format = (typeof opt.format === "string" ? opt.format : void 0) ?? (/\.(sql|ddl)$/i.test(files[0]) ? "sql" : detectInterop(sql, files[0]) ?? "sql");
			if (format !== "sql") {
				if (!INTEROP_FORMATS.some((f) => f.id === format)) throw new UsageError(`Unknown format "${format}". Use sql, ${INTEROP_FORMATS.map((f) => f.id).join(", ")}.`);
				let res;
				try {
					res = importInterop(format, sql, stem);
				} catch (err) {
					throw new UsageError(`${files[0]}: ${err.message}`);
				}
				for (const n of res.notes) process.stderr.write(`note: ${n}\n`);
				const doc = createDocument(stem);
				doc.models = [res.model];
				doc.mappings = res.mappings;
				emit(serializeDocument(doc), opt.out);
				process.stderr.write(`${res.entities} entities, ${res.relationships} relationships, ${res.mappings.length} lineage links (${format})\n`);
				return 0;
			}
			const platform = typeof opt.platform === "string" ? opt.platform : detectPlatform(sql);
			if (typeof opt.platform !== "string") process.stderr.write(`warning: platform guessed as ${platform} from the script; pass --platform to be sure\n`);
			if (!PLATFORMS.includes(platform)) throw new UsageError(`Unknown platform "${platform}". Use one of: ${PLATFORMS.join(", ")}`);
			const res = importSql(sql, platform, "Imported", { inferRelationships: !!opt.infer });
			for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
			const doc = createDocument(files[0].replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, ""));
			doc.models = [res.model];
			emit(serializeDocument(doc), opt.out);
			process.stderr.write(`${res.tables} tables, ${res.views} views, ${res.relationships} relationships (${platform})\n`);
			return 0;
		}
		case "export": {
			const doc = load(files[0]);
			const format = String(opt.format ?? "");
			const model = () => pick(doc, opt.model);
			const text = format === "csv" ? dictionaryCsv(doc) : format === "stm" ? stmCsv(doc) : format === "html" ? generateReport(doc) : format === "jsonschema" ? jsonSchema(model()) : format === "dbt" ? dbtSchemaYaml(model()) : format === "avro" ? avroSchema(model()) : format === "mongodb" ? mongoValidators(model()) : format === "crud" ? crudCsv(doc, model()) : format === "docx" ? generateDocx(doc, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) : null;
			if (text === null) throw new UsageError("--format must be csv, stm, jsonschema, dbt, html, avro, mongodb, crud or docx.");
			emit(text, opt.out);
			return 0;
		}
		default: throw new UsageError(`Unknown command "${command}".\n\n${HELP}`);
	}
}
process.stdout.on("error", (err) => {
	if (err.code === "EPIPE") process.exit(0);
	throw err;
});
run(process.argv.slice(2)).then((code) => {
	process.exitCode = code;
}, (err) => {
	process.stderr.write(`${err instanceof UsageError || err instanceof DbError ? err.message : `Unexpected error: ${err.stack}`}\n`);
	process.exitCode = 1;
});
