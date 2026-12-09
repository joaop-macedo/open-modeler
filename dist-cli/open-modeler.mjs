import { closeSync, fstatSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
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
	"hana",
	"hive"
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
	hana: "SAP HANA",
	hive: "Apache Hive"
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
var BPMN_NODE_KINDS = [
	"startEvent",
	"intermediateEvent",
	"endEvent",
	"task",
	"userTask",
	"serviceTask",
	"scriptTask",
	"manualTask",
	"businessRuleTask",
	"sendTask",
	"receiveTask",
	"subProcess",
	"exclusiveGateway",
	"parallelGateway",
	"inclusiveGateway",
	"eventBasedGateway",
	"dataObject",
	"dataStore",
	"annotation"
];
var BPMN_EVENT_DEFS = [
	"message",
	"timer",
	"error",
	"signal",
	"escalation",
	"conditional",
	"terminate",
	"compensation"
];
var BPMN_FLOW_KINDS = [
	"sequence",
	"message",
	"association",
	"data"
];
/** Size limits of process diagrams, shared by the editor, the BPMN import and the file loader. */
var BPMN_LIMITS = {
	diagrams: 200,
	pools: 100,
	lanes: 50,
	nodes: 5e3,
	flows: 1e4,
	depth: 20
};
var PROPERTY_TYPES = [
	"text",
	"number",
	"date",
	"boolean",
	"list"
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
	},
	hive: {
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
		DATETIME: "TIMESTAMP",
		TIMESTAMP: "TIMESTAMP",
		TIMESTAMPTZ: "TIMESTAMP",
		BINARY: "BINARY",
		VARBINARY: "BINARY",
		BLOB: "BINARY",
		UNIQUEID: "STRING",
		XML: "STRING",
		JSON: "STRING"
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
	hive: {
		FLOAT: "REAL",
		BINARY: "BLOB"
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
	},
	hive: {
		...BASE,
		quote: "backtick",
		identity: null,
		nullKeyword: false,
		pk: (_n, cols) => `PRIMARY KEY (${cols}) DISABLE NOVALIDATE`,
		fk: "declared",
		fkSuffix: " DISABLE NOVALIDATE",
		fkActions: false,
		indexes: "none",
		uniqueConstraint: " DISABLE NOVALIDATE",
		checks: "none",
		comments: "databricks",
		defaults: false,
		nameLimit: 128
	}
};
/** Maximum identifier length per platform. */
var NAME_LIMIT = Object.fromEntries(Object.entries(DIALECT).map(([p, d]) => [p, d.nameLimit]));
/** Platforms whose string literals use backslash escapes. */
var BACKSLASH_STRINGS = /* @__PURE__ */ new Set([
	"mysql",
	"bigquery",
	"databricks",
	"hive"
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
function columnDef(sql, a, comments = true, typeName) {
	const d = sql.d;
	const identity = !!a.identity && d.identity !== null;
	const parts = [sql.q(a.name), typeName ?? formatType(a)];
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
function createTable(sql, e, comments = true, typeName) {
	const d = sql.d;
	const lines = e.attributes.map((a) => "    " + columnDef(sql, a, comments, typeName?.(a)));
	const pk = e.attributes.filter((a) => a.isPK);
	if (pk.length && !d.pkByAlter) {
		let text = d.pk(sql.q(pkName(e)), sql.cols(pk.map((a) => a.name)));
		if (sql.platform === "sqlserver" && e.indexes.some((ix) => ix.kind === "clustered")) text = text.replace("PRIMARY KEY (", "PRIMARY KEY NONCLUSTERED (");
		lines.push("    " + text);
	}
	if (d.checks === "inline") for (const c of e.checks ?? []) lines.push(`    CONSTRAINT ${sql.q(c.name)} CHECK (${c.expression})`);
	let stmt = `CREATE TABLE ${sql.qn(e)} (\n${lines.join(",\n")}\n)`;
	if (sql.platform === "hive" && comments && e.definition) stmt += `\nCOMMENT ${sql.str(e.definition)}`;
	if (e.storage?.trim()) stmt += `\n${e.storage.trim()}`;
	if (comments && e.definition && sql.platform !== "hive") {
		if (sql.platform === "mysql") stmt += ` COMMENT=${sql.str(e.definition)}`;
		else if (d.comments === "databricks") stmt += `\nCOMMENT ${sql.str(e.definition)}`;
		else if (d.comments === "options") stmt += `\nOPTIONS(description=${sql.str(e.definition)})`;
	}
	if (sql.platform === "databricks" && e.attributes.some((a) => a.defaultValue && !a.identity)) stmt += `\nTBLPROPERTIES ('delta.feature.allowColumnDefaults' = 'supported')`;
	return stmt;
}
function fkInfo(model, r, byId) {
	if (r.type === "many-to-many" || !r.pairs.length) return null;
	const parent = byId ? byId.get(r.parentId) : model.entities.find((e) => e.id === r.parentId);
	const child = byId ? byId.get(r.childId) : model.entities.find((e) => e.id === r.childId);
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
	const desc = (ix.descIds ?? []).map(nameOf).filter((n) => !!n && cols.includes(n));
	return {
		name: ix.name,
		unique: ix.unique,
		cols,
		kind: ix.kind,
		where: ix.where?.trim() || void 0,
		include: include.length ? include : void 0,
		desc: desc.length ? desc : void 0
	};
}
/** Platforms whose CREATE INDEX takes ASC / DESC per column. */
var INDEX_DESC = /* @__PURE__ */ new Set([
	"sqlserver",
	"postgres",
	"mysql",
	"oracle",
	"db2"
]);
/** Index kinds whose columns have no sort order. */
var UNORDERED = /* @__PURE__ */ new Set([
	"hash",
	"gin",
	"gist",
	"brin",
	"fulltext",
	"columnstore",
	"bitmap"
]);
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
	const desc = INDEX_DESC.has(platform) && !(kind && UNORDERED.has(kind)) && ix.desc?.length ? ix.desc : void 0;
	return {
		name: ix.name,
		cols: ix.cols,
		kind,
		unique: ix.unique && !(kind && NEVER_UNIQUE.has(kind)),
		where: feat?.where && kind !== "clustered" ? ix.where : void 0,
		include,
		desc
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
		const keyCols = ix.cols.map((c) => sql.q(c) + (ix.desc?.includes(c) ? " DESC" : "")).join(", ");
		return `CREATE ${unique}${word}INDEX ${sql.q(ix.name)} ON ${sql.qn(table)}${using} (${keyCols})` + (ix.include ? ` INCLUDE (${sql.cols(ix.include)})` : "") + (ix.where ? ` WHERE ${ix.where}` : "");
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
		if (DOMAIN_TYPE_SUPPORT[platform]) {
			const usedIds = new Set(tables.flatMap((t) => t.attributes.map((a) => a.domainId)).filter(Boolean));
			for (const dm of (opts.domains ?? []).filter((x) => x.dbType && usedIds.has(x.id))) script.add(`DROP ${DOMAIN_TYPE_SUPPORT[platform] === "domain" ? "DOMAIN" : "TYPE"} IF EXISTS ${sql.q(domainTypeName(dm))}`);
		}
	}
	for (const o of objects) if (EARLY.includes(o.kind)) emitObject(o);
	const used = new Set(tables.flatMap((t) => t.attributes.map((a) => a.domainId)).filter(Boolean));
	const typed = DOMAIN_TYPE_SUPPORT[platform] ? (opts.domains ?? []).filter((dm) => dm.dbType && used.has(dm.id)) : [];
	for (const dm of typed) script.add(domainTypeSql(sql, dm));
	const typeName = domainTyper(sql, typed);
	for (const t of tables) {
		if (!t.attributes.length) {
			script.comment(`Table ${t.name} has no columns and was skipped.`);
			continue;
		}
		script.add(createTable(sql, t, opts.comments, typeName));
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
		const byId = new Map(model.entities.map((e) => [e.id, e]));
		let skipped = 0;
		for (const r of model.relationships) {
			if (!tableIds.has(r.childId)) continue;
			const fk = fkInfo(model, r, byId);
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
	const security = roleStatements(sql, model.roles ?? [], (id) => {
		const e = model.entities.find((x) => x.id === id);
		return e && inScope(e) ? e : void 0;
	});
	if (security.length) {
		script.comment("Security: roles and privileges");
		for (const s of security) if (s.startsWith("-- ")) script.comment(s.slice(3));
		else script.add(s);
	}
	if (model.postSql?.trim()) {
		script.comment("Post-deployment script");
		script.raw(model.postSql);
	}
	return script.toString();
}
/** CREATE TABLE (+ indexes) for one table; used for the editor preview. */
function tableDDL(platform, e, domains = []) {
	const sql = new Sql(platform);
	if (e.kind === "view") return `${createViewSql(sql, e)};\n`;
	if (!e.attributes.length) return "-- no columns yet\n";
	const out = [createTable(sql, e, true, domainTyper(sql, domains)) + ";"];
	if (sql.d.pkByAlter && e.attributes.some((a) => a.isPK)) out.push(addPkSql(sql, e) + ";");
	if (sql.d.checks === "alter") for (const c of e.checks ?? []) out.push(addCheckSql(sql, e, c.name, c.expression) + ";");
	for (const ix of e.indexes) {
		const stmt = createIndexSql(sql, e, indexInfo(e, ix));
		if (stmt) out.push(stmt + ";");
	}
	return out.join("\n\n") + "\n";
}
/** How a platform declares a domain as a type: a PostgreSQL domain (with its checks) or a SQL Server alias type. */
var DOMAIN_TYPE_SUPPORT = {
	postgres: "domain",
	sqlserver: "alias"
};
/** Database name of a domain declared as a type: its name with every run of other characters turned into _. */
function domainTypeName(d) {
	const n = d.name.trim().replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
	return /^[A-Za-z_]/.test(n) ? n : `D_${n || "domain"}`;
}
var NUMERIC_TYPES = /* @__PURE__ */ new Set([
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
/** CHECK expression limiting `column` to a domain's reference values, or null when it has none. */
function valuesCheck(domain, column) {
	const values = domain.values ?? [];
	if (!values.length) return null;
	const numeric = NUMERIC_TYPES.has(domain.dataType.toUpperCase()) && values.every((v) => /^-?\d+(\.\d+)?$/.test(v.trim()));
	return `${column} IN (${values.map((v) => numeric ? v.trim() : `'${v.replace(/'/g, "''")}'`).join(", ")})`;
}
/** A domain rule with the word VALUE replaced by `column` (outside string literals and quoted names). */
function ruleCheck(domain, column) {
	const rule = domain.rule?.trim();
	if (!rule) return null;
	let out = "";
	let i = 0;
	while (i < rule.length) {
		const ch = rule[i];
		if (ch === "'" || ch === "\"" || ch === "`" || ch === "[") {
			const close = ch === "[" ? "]" : ch;
			let j = i + 1;
			while (j < rule.length && rule[j] !== close) j++;
			out += rule.slice(i, j + 1);
			i = j + 1;
			continue;
		}
		const m = /^VALUE(?![A-Za-z0-9_$#])/i.exec(rule.slice(i));
		const before = i > 0 ? rule[i - 1] : " ";
		if (m && !/[A-Za-z0-9_$#.]/.test(before)) {
			out += column;
			i += 5;
			continue;
		}
		out += ch;
		i++;
	}
	return out;
}
function domainTypeSql(sql, d) {
	const base = formatType(convertType(d, void 0, sql.platform));
	const name = sql.q(domainTypeName(d));
	if (DOMAIN_TYPE_SUPPORT[sql.platform] === "alias") return `CREATE TYPE ${name} FROM ${base}`;
	const parts = [`CREATE DOMAIN ${name} AS ${base}`];
	const values = valuesCheck(d, "VALUE");
	if (values) parts.push(`CHECK (${values})`);
	if (d.rule?.trim()) parts.push(`CHECK (${d.rule.trim()})`);
	return parts.join(" ");
}
/** Column type override for columns bound to a domain declared as a database type. */
function domainTyper(sql, domains) {
	if (!DOMAIN_TYPE_SUPPORT[sql.platform]) return void 0;
	const typed = new Map(domains.filter((d) => d.dbType).map((d) => [d.id, d]));
	if (!typed.size) return void 0;
	return (a) => {
		const d = a.domainId ? typed.get(a.domainId) : void 0;
		return d ? sql.q(domainTypeName(d)) : void 0;
	};
}
var PRIVILEGE = {
	S: "SELECT",
	I: "INSERT",
	U: "UPDATE",
	D: "DELETE"
};
/**
* CREATE ROLE and GRANT statements. Lines starting with "-- " are comments for what the
* platform does not express in SQL. `entity` returns the object a privilege names, or
* undefined when it is out of scope.
*/
function roleStatements(sql, roles, entity) {
	const p = sql.platform;
	const out = [];
	for (const r of roles) {
		const grants = r.privileges.map((g) => ({
			e: entity(g.entityId),
			ops: g.ops
		})).filter((g) => g.e);
		if (p === "bigquery") {
			out.push(`-- Role ${r.name}: BigQuery grants access through IAM roles, not SQL roles; ${grants.length} privilege(s) not generated.`);
			continue;
		}
		const grantee = p === "snowflake" || p === "redshift" || p === "db2" || p === "hive" ? `ROLE ${sql.q(r.name)}` : sql.q(r.name);
		if (p === "databricks") out.push(`-- Role ${r.name}: create the group in the Databricks account; grants follow.`);
		else out.push(p === "snowflake" ? `CREATE ROLE IF NOT EXISTS ${sql.q(r.name)}` : `CREATE ROLE ${sql.q(r.name)}`);
		for (const g of grants) {
			let privs = [...g.ops].map((l) => PRIVILEGE[l]).filter(Boolean);
			if (p === "databricks") privs = [...new Set(privs.map((x) => x === "SELECT" ? "SELECT" : "MODIFY"))];
			if (!privs.length) continue;
			const kw = p === "snowflake" || p === "databricks" ? g.e.kind === "view" ? "VIEW " : "TABLE " : p === "db2" || p === "hive" ? "TABLE " : "";
			out.push(`GRANT ${privs.join(", ")} ON ${kw}${sql.qn(g.e)} TO ${grantee}`);
		}
	}
	return out;
}
// src/core/util.ts
var B36 = Array.from({ length: 256 }, (_, b) => b.toString(36).padStart(2, "0"));
var pool = /* @__PURE__ */ new Uint8Array(0);
var poolAt$1 = 0;
/** Random 16-character id. Random bytes are drawn from the system generator 4 KB at a time. */
function uid() {
	if (poolAt$1 + 8 > pool.length) {
		pool = /* @__PURE__ */ new Uint8Array(4096);
		globalThis.crypto.getRandomValues(pool);
		poolAt$1 = 0;
	}
	let s = "";
	for (let k = 0; k < 8; k++) s += B36[pool[poolAt$1 + k]];
	poolAt$1 += 8;
	return s;
}
/** Names in use (case-insensitive), for handing out unique names in a loop in constant time. */
var NameSet = class {
	taken = /* @__PURE__ */ new Set();
	constructor(names = []) {
		for (const n of names) this.taken.add(n.toLowerCase());
	}
	has(name) {
		return this.taken.has(name.toLowerCase());
	}
	add(name) {
		this.taken.add(name.toLowerCase());
	}
	/** Same result as uniqueName(base, names, sep); the name returned is then in use. */
	take(base, sep = "") {
		let name = base;
		for (let i = 2; this.taken.has(name.toLowerCase()); i++) name = `${base}${sep}${i}`;
		this.taken.add(name.toLowerCase());
		return name;
	}
};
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
	copyEntities: () => copyEntities,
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
	pasteEntities: () => pasteEntities,
	remapChecks: () => remapChecks,
	remapIndexes: () => remapIndexes,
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
		if (ix.descIds) ix.descIds = ix.descIds.filter((x) => x !== attrId);
	}
	if (entity.checks?.some((c) => c.generated?.attrId === attrId)) entity.checks = entity.checks.filter((c) => c.generated?.attrId !== attrId);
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
	if (!r.embedded || r.type === "many-to-many" || r.parentId === r.childId) delete r.embedded;
	syncForeignKeys(model);
	return note;
}
function deleteEntities(model, ids) {
	const kill = new Set(ids);
	for (const r of model.relationships.filter((x) => kill.has(x.parentId) || kill.has(x.childId))) deleteRelationship(model, r.id);
	model.entities = model.entities.filter((e) => !kill.has(e.id));
	for (const r of model.roles ?? []) r.privileges = r.privileges.filter((p) => !kill.has(p.entityId));
	for (const g of model.groups ?? []) g.entityIds = g.entityIds.filter((id) => !kill.has(id));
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
			indexes: remapIndexes(src.indexes, attrMap),
			checks: remapChecks(src.checks, attrMap)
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
/** Copies of indexes with new ids and attribute ids translated through `attrMap`. */
function remapIndexes(indexes, attrMap) {
	const map = (ids) => ids?.map((x) => attrMap.get(x)).filter((x) => !!x);
	return indexes.map((ix) => {
		const out = {
			...ix,
			id: uid(),
			attributeIds: map(ix.attributeIds)
		};
		if (ix.includeIds) out.includeIds = map(ix.includeIds);
		if (ix.descIds) out.descIds = map(ix.descIds);
		return out;
	}).filter((ix) => ix.attributeIds.length > 0);
}
/** Copies of check constraints with new ids; a generated check follows its column. */
function remapChecks(checks, attrMap) {
	if (!checks?.length) return void 0;
	const out = checks.map((c) => {
		if (!c.generated) return {
			...c,
			id: uid()
		};
		const attrId = attrMap.get(c.generated.attrId);
		return attrId ? {
			...c,
			id: uid(),
			generated: {
				...c.generated,
				attrId
			}
		} : null;
	}).filter((c) => !!c);
	return out.length ? out : void 0;
}
/** Plain-data copy of the selected entities and of the relationships among them. */
function copyEntities(model, sub, ids) {
	const set = new Set(ids);
	const entities = model.entities.filter((e) => set.has(e.id));
	if (!entities.length) return null;
	const main = mainSubmodel(model);
	const positions = {};
	for (const e of entities) positions[e.id] = { ...sub.positions[e.id] ?? main.positions[e.id] ?? {
		x: 0,
		y: 0
	} };
	return clone({
		kind: model.kind,
		platform: model.platform,
		entities,
		relationships: model.relationships.filter((r) => set.has(r.parentId) && set.has(r.childId) && !r.clusterId),
		positions
	});
}
/**
* Pastes copied entities into `model` with new ids and free names. Data types are converted when
* the model is of another kind or platform. Many-to-many relationships are dropped when pasting
* into a physical model (it has none). The copies' top-left corner lands at `at`. Returns the new ids.
*/
function pasteEntities(model, submodelId, data, at) {
	const notes = [];
	const from = data.kind === "physical" ? data.platform : void 0;
	const to = model.kind === "physical" ? model.platform : void 0;
	const convert = from !== to || data.kind !== model.kind;
	const sep = model.kind === "physical" ? "_" : " ";
	const entityMap = /* @__PURE__ */ new Map();
	const attrMap = /* @__PURE__ */ new Map();
	const created = [];
	for (const src of clone(data.entities)) {
		const ne = {
			...src,
			id: uid(),
			name: uniqueName(src.name, [...model.entities.map((e) => e.name), ...created.map((e) => e.name)], sep),
			sourceId: void 0,
			attributes: src.attributes.map((a) => {
				const na = {
					...a,
					id: uid(),
					sourceId: void 0
				};
				if (convert) {
					const t = convertType(a, from, to);
					na.dataType = t.dataType;
					na.length = t.length;
					na.scale = t.scale;
				}
				if (model.kind !== "physical") delete na.identity;
				attrMap.set(a.id, na.id);
				return na;
			}),
			indexes: []
		};
		ne.indexes = remapIndexes(src.indexes, attrMap);
		ne.checks = remapChecks(src.checks, attrMap);
		if (model.kind !== "physical") delete ne.storage;
		entityMap.set(src.id, ne.id);
		created.push(ne);
	}
	model.entities.push(...created);
	for (const r of clone(data.relationships)) {
		if (r.type === "many-to-many" && model.kind === "physical") {
			notes.push(`Many-to-many relationship ${r.name} was not pasted: physical models resolve it with an associative table.`);
			continue;
		}
		model.relationships.push({
			...r,
			id: uid(),
			name: uniqueName(r.name, model.relationships.map((x) => x.name), "_"),
			parentId: entityMap.get(r.parentId),
			childId: entityMap.get(r.childId),
			sourceId: void 0,
			clusterId: void 0,
			pairs: r.pairs.map((p) => ({
				...p,
				parentAttrId: attrMap.get(p.parentAttrId),
				childAttrId: attrMap.get(p.childAttrId)
			}))
		});
	}
	const pts = Object.values(data.positions);
	const minX = pts.length ? Math.min(...pts.map((p) => p.x)) : 0;
	const minY = pts.length ? Math.min(...pts.map((p) => p.y)) : 0;
	const main = mainSubmodel(model);
	const sub = model.submodels.find((s) => s.id === submodelId) ?? main;
	for (const [oldId, newId] of entityMap) {
		const p = data.positions[oldId] ?? {
			x: minX,
			y: minY
		};
		const np = {
			x: Math.round(p.x - minX + at.x),
			y: Math.round(p.y - minY + at.y)
		};
		main.positions[newId] = np;
		if (!sub.isMain) {
			sub.entityIds.push(newId);
			sub.positions[newId] = { ...np };
		}
	}
	syncForeignKeys(model);
	return {
		ids: [...entityMap.values()],
		notes
	};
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
		case "addIndex": return `${op.table.name}: add ${op.index.unique ? "unique " : ""}${op.index.kind ? op.index.kind + " " : ""}index ${op.index.name} (${op.index.cols.map((c) => op.index.desc?.includes(c) ? c + " DESC" : c).join(", ")})${op.index.where ? " where " + op.index.where : ""}`;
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
	const cols = ix.cols.map((c) => ix.desc?.includes(c) ? `${c} desc` : c);
	return lc(`${ix.unique ? "u" : "i"}${ix.kind ?? ""}(${cols.join(",")})[${[...ix.include ?? []].sort().join(",")}]`) + squash(ix.where ?? "");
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
					newName: sa.name,
					type: formatType(sa)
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
		const names = (ids, map) => (ids ?? []).map((id) => map.get(id)).filter((n) => !!n);
		const listed = (xs) => xs.length ? xs : void 0;
		const srcIx = s.indexes.map((ix) => ({
			...indexInfo(s, ix),
			cols: names(ix.attributeIds, aName),
			include: listed(names(ix.includeIds, aName)),
			desc: listed(names(ix.descIds, aName))
		}));
		const tgtIx = t.indexes.map((ix) => ({
			...indexInfo(t, ix),
			cols: names(ix.attributeIds, tgtColNow),
			include: listed(names(ix.includeIds, tgtColNow)),
			desc: listed(names(ix.descIds, tgtColNow))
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
	const sourceById = new Map(source.entities.map((e) => [e.id, e]));
	const projectFk = (r) => {
		const fk = fkInfo(source, r, sourceById);
		if (!fk) return null;
		const parent = sourceById.get(r.parentId);
		const child = sourceById.get(r.childId);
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
	const targetById = new Map(target.entities.map((e) => [e.id, e]));
	const tgtFks = target.relationships.map((r) => fkInfo(target, r, targetById)).filter((f) => !!f);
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
		case "hive":
			if (has("type")) script.add(`ALTER TABLE ${t} CHANGE COLUMN ${c} ${c} ${type}`);
			if (has("null")) script.comment(`${where}: Hive changes nullability with ALTER TABLE ... CHANGE COLUMN ... CONSTRAINT <name> NOT NULL ENABLE (Hive 3); review before running.`);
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
			else if (p === "hive") {
				if (op.type) script.add(`ALTER TABLE ${sql.qn(op.table)} CHANGE COLUMN ${sql.q(op.column)} ${sql.q(op.newName)} ${op.type}`);
				else script.comment(`${op.table.name}.${op.column}: rename with ALTER TABLE ... CHANGE COLUMN ${op.column} ${op.newName} <type>.`);
			} else script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME COLUMN ${sql.q(op.column)} TO ${sql.q(op.newName)}`);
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
			else if (p === "hive") script.add(`ALTER TABLE ${sql.qn(op.table)} ADD COLUMNS (${def})`);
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
				else if (p === "hive") script.comment(`${op.table.name}: Hive names a primary key declared in CREATE TABLE itself; find it with DESCRIBE FORMATTED and drop it with ALTER TABLE ... DROP CONSTRAINT <name>.`);
				else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP CONSTRAINT ${sql.q(op.pkName)}`);
			}
			if (op.to.length && p === "hive") script.add(`ALTER TABLE ${sql.qn(op.table)} ADD CONSTRAINT ${sql.q(`PK_${op.table.name}`)} PRIMARY KEY (${sql.cols(op.to)}) DISABLE NOVALIDATE`);
			else if (op.to.length) script.add(`ALTER TABLE ${sql.qn(op.table)} ADD ${d.pk(sql.q(`PK_${op.table.name}`), sql.cols(op.to))}`);
			break;
		case "dropColumn":
			if (p === "hive") script.comment(`${op.table.name}.${op.column}: Hive has no DROP COLUMN; rewrite the column list with ALTER TABLE ${op.table.name} REPLACE COLUMNS (...).`);
			else if (p === "teradata") script.add(`ALTER TABLE ${sql.qn(op.table)} DROP ${sql.q(op.column)}`);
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
/**
* The differences a database of `platform` can actually hold. A platform without indexes, check
* constraints, foreign keys, identity columns or defaults never shows them, so a model compared
* with such a database would otherwise always "drift". Use it for model-to-database comparisons.
*/
function deployableOps(ops, platform) {
	const d = DIALECT[platform];
	const out = [];
	for (const op of ops) {
		if ((op.kind === "addIndex" || op.kind === "dropIndex") && d.indexes === "none" && (!op.index.unique || d.uniqueConstraint === null)) continue;
		if ((op.kind === "addFK" || op.kind === "dropFK") && d.fk === "none") continue;
		if ((op.kind === "addCheck" || op.kind === "dropCheck") && d.checks === "none") continue;
		if (op.kind === "alterColumn") {
			const changes = op.changes.filter((ch) => !(ch === "identity" && d.identity === null || ch === "default" && d.defaults === false));
			if (!changes.length) continue;
			out.push(changes.length === op.changes.length ? op : {
				...op,
				changes
			});
			continue;
		}
		out.push(op);
	}
	return out;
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
/**
* Keeps the CHECK constraints generated from domains in step with them, for every column of a
* physical model bound to a domain: value lists become CHECK ... IN (...), rules become CHECKs on
* the column. Checks of a domain declared as a PostgreSQL domain live in the domain instead.
* Checks that no longer match a domain are updated, and those whose domain binding, list or rule
* is gone are removed. Returns the number of checks added, changed or removed.
*/
function applyDomainChecks(model, domains) {
	if (model.kind !== "physical" || !model.platform) return 0;
	const sql = new Sql(model.platform);
	const byId = new Map(domains.map((d) => [d.id, d]));
	const squash = (s) => s.replace(/\s+/g, "").toLowerCase();
	const inDomain = (d) => d.dbType && DOMAIN_TYPE_SUPPORT[model.platform] === "domain";
	let changed = 0;
	for (const e of model.entities) {
		if (e.kind !== "table") continue;
		const before = e.checks ?? [];
		let checks = [...before];
		for (const a of e.attributes) {
			const d = a.domainId ? byId.get(a.domainId) : void 0;
			if (!d) continue;
			const prefix = squash(`${sql.q(a.name)} IN (`);
			checks = checks.map((c) => !c.generated && squash(c.expression).startsWith(prefix) ? {
				...c,
				generated: {
					domainId: d.id,
					attrId: a.id,
					kind: "values"
				}
			} : c);
		}
		const wanted = [];
		if (sql.d.checks !== "none") for (const a of e.attributes) {
			const d = a.domainId ? byId.get(a.domainId) : void 0;
			if (!d || inDomain(d)) continue;
			const v = valuesCheck(d, sql.q(a.name));
			if (v) wanted.push({
				attrId: a.id,
				domainId: d.id,
				kind: "values",
				expression: v
			});
			const r = ruleCheck(d, sql.q(a.name));
			if (r) wanted.push({
				attrId: a.id,
				domainId: d.id,
				kind: "rule",
				expression: r
			});
		}
		const next = checks.filter((c) => {
			if (!c.generated) return true;
			const g = c.generated;
			return wanted.some((w) => w.attrId === g.attrId && w.kind === g.kind && w.domainId === g.domainId);
		});
		changed += checks.length - next.length;
		for (const w of wanted) {
			const existing = next.find((c) => c.generated?.attrId === w.attrId && c.generated.kind === w.kind && c.generated.domainId === w.domainId);
			if (existing) {
				if (squash(existing.expression) !== squash(w.expression)) {
					existing.expression = w.expression;
					changed++;
				}
				continue;
			}
			const col = e.attributes.find((a) => a.id === w.attrId);
			next.push({
				id: uid(),
				name: uniqueName(`CK_${e.name}_${col.name}${w.kind === "rule" ? "_RULE" : ""}`, next.map((c) => c.name), "_"),
				expression: w.expression,
				generated: {
					domainId: w.domainId,
					attrId: w.attrId,
					kind: w.kind
				}
			});
			changed++;
		}
		if (!(next.length === before.length && next.every((c, i) => c === before[i])) || changed) e.checks = next.length ? next : void 0;
	}
	return changed;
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
// src/core/bulk.ts
var DICTIONARY_COLUMNS = [
	"Model",
	"Model type",
	"Platform",
	"Entity",
	"Attribute",
	"Role",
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
	"Definition",
	"Masking",
	"Retention",
	"Properties"
];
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
/**
* Data dictionary as CSV (opens in Excel): one row per entity (Attribute empty) with the entity's
* own values, then one row per attribute with the attribute's. Edit it and import it back
* (importDictionaryCsv in bulk.ts): every value sits on the row of the object it belongs to.
*/
function dictionaryCsv(doc) {
	const rows = [[...DICTIONARY_COLUMNS]];
	const domain = new Map(doc.domains.map((d) => [d.id, d.name]));
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	const props = (m) => Object.entries(m ?? {}).map(([k, v]) => `${k}=${v}`).join("; ");
	for (const m of doc.models) {
		if (m.baselineOf) continue;
		const fk = fkAttrIds(m);
		for (const e of m.entities) {
			const head = [
				m.name,
				KIND_LABEL[m.kind],
				m.platform ?? "",
				e.schema ? `${e.schema}.${e.name}` : e.name
			];
			rows.push([
				...head,
				"",
				ENTITY_ROLES.find((r) => r.role === e.role)?.label ?? "",
				"",
				"",
				"",
				"",
				"",
				"",
				(e.tags ?? []).join("; "),
				term.get(e.termId ?? "") ?? "",
				e.owner ?? "",
				e.steward ?? "",
				e.definition ?? "",
				"",
				e.retention ?? "",
				props(e.props)
			]);
			for (const a of e.attributes) rows.push([
				...head,
				a.name,
				"",
				formatType(a),
				a.nullable ? "Y" : "N",
				a.isPK ? "Y" : "",
				fk.has(a.id) ? "Y" : "",
				a.defaultValue ?? "",
				domain.get(a.domainId ?? "") ?? "",
				(a.tags ?? []).join("; "),
				term.get(a.termId ?? "") ?? "",
				"",
				"",
				a.definition ?? "",
				a.masking ?? "",
				"",
				props(a.props)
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
var str$1 = (v, max, fallback = "") => typeof v === "string" ? v.slice(0, max) : fallback;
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
		name: str$1(v.name, 255),
		dataType: str$1(v.dataType, 128),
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
	if (attrIds.size !== attributes.length) throw new Error(`Entity "${str$1(v.name, 80)}" has duplicate attribute ids.`);
	const indexes = [];
	for (const raw of arr(v.indexes, 1e3)) {
		if (!isObj$1(raw)) continue;
		const attributeIds = arr(raw.attributeIds, 64).filter((x) => typeof x === "string" && attrIds.has(x));
		if (!attributeIds.length) continue;
		const includeIds = arr(raw.includeIds, 64).filter((x) => typeof x === "string" && attrIds.has(x) && !attributeIds.includes(x));
		const descIds = [...new Set(arr(raw.descIds, 64).filter((x) => typeof x === "string" && attributeIds.includes(x)))];
		indexes.push({
			id: id(raw.id),
			name: str$1(raw.name, 255, "IX"),
			unique: bool(raw.unique),
			attributeIds,
			kind: INDEX_KINDS.some((k) => k.id === raw.kind) ? raw.kind : void 0,
			where: optStr(raw.where, 4e3),
			includeIds: includeIds.length ? includeIds : void 0,
			descIds: descIds.length ? descIds : void 0
		});
	}
	const checks = [];
	for (const raw of arr(v.checks, 500)) if (isObj$1(raw) && typeof raw.expression === "string" && raw.expression.trim()) {
		const g = raw.generated;
		const generated = isObj$1(g) && (g.kind === "values" || g.kind === "rule") && typeof g.attrId === "string" && attrIds.has(g.attrId) && optId(g.domainId) ? {
			domainId: optId(g.domainId),
			attrId: g.attrId,
			kind: g.kind
		} : void 0;
		checks.push({
			id: id(raw.id),
			name: str$1(raw.name, 255, "CK"),
			expression: raw.expression.slice(0, 8e3),
			...generated ? { generated } : {}
		});
	}
	return {
		id: id(v.id),
		kind: v.kind === "view" ? "view" : "table",
		name: str$1(v.name, 255),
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
	if (byId.size !== entities.length) throw new Error(`Model "${str$1(v.name, 80)}" has duplicate entity ids.`);
	const entityIds = new Set(byId.keys());
	const relationships = [];
	for (const raw of arr(v.relationships, 2e5)) {
		if (!isObj$1(raw)) continue;
		const parent = byId.get(str$1(raw.parentId, 64));
		const child = byId.get(str$1(raw.childId, 64));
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
			name: str$1(raw.name, 255, "Relationship"),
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
			clusterId: optId(raw.clusterId),
			embedded: raw.embedded === true && type !== "many-to-many" && parent.id !== child.id ? true : void 0
		});
	}
	const clusters = [];
	for (const raw of arr(v.clusters, 2e4)) {
		if (!isObj$1(raw) || !byId.has(str$1(raw.supertypeId, 64))) continue;
		clusters.push({
			id: id(raw.id),
			supertypeId: str$1(raw.supertypeId, 64),
			complete: bool(raw.complete),
			exclusive: raw.exclusive !== false,
			discriminatorAttrId: optId(raw.discriminatorAttrId)
		});
	}
	const roles = [];
	for (const raw of arr(v.roles, 2e3)) {
		if (!isObj$1(raw) || typeof raw.name !== "string" || !raw.name.trim()) continue;
		const privileges = [];
		for (const p of arr(raw.privileges, 5e4)) {
			if (!isObj$1(p)) continue;
			const entityId = str$1(p.entityId, 64);
			const ops = [..."SIUD"].filter((l) => typeof p.ops === "string" && p.ops.toUpperCase().includes(l)).join("");
			if (ops && byId.has(entityId) && !privileges.some((x) => x.entityId === entityId)) privileges.push({
				entityId,
				ops
			});
		}
		roles.push({
			id: id(raw.id),
			name: raw.name.trim().slice(0, 128),
			description: optStr(raw.description, 2e3),
			privileges
		});
	}
	const groups = [];
	for (const raw of arr(v.groups, 2e3)) {
		if (!isObj$1(raw)) continue;
		groups.push({
			id: id(raw.id),
			name: str$1(raw.name, 255, "Group") || "Group",
			entityIds: [...new Set(arr(raw.entityIds, 5e4).filter((x) => typeof x === "string" && byId.has(x)))],
			color: typeof raw.color === "string" && COLOR.test(raw.color) ? raw.color : void 0,
			description: optStr(raw.description, 8e3)
		});
	}
	const objects = [];
	for (const raw of arr(v.objects, 2e4)) {
		if (!isObj$1(raw) || typeof raw.sql !== "string") continue;
		objects.push({
			id: id(raw.id),
			kind: oneOf(raw.kind, SCHEMA_OBJECT_KINDS, "other"),
			name: str$1(raw.name, 255, "object"),
			sql: raw.sql.slice(0, 1e6)
		});
	}
	const submodels = [];
	const relIds = new Set(relationships.map((r) => r.id));
	for (const raw of arr(v.submodels, 2e3)) {
		if (!isObj$1(raw)) continue;
		submodels.push({
			id: id(raw.id),
			name: str$1(raw.name, 255, "Submodel"),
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
		name: str$1(v.name, 255, "Model"),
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
		objects: objects.length && kind === "physical" ? objects : void 0,
		roles: roles.length && kind === "physical" ? roles : void 0,
		groups: groups.length ? groups : void 0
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
	const separator = str$1(v.separator, 4, "_");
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
function parseDocument$1(text) {
	if (text.length > 67108864) throw new Error("File is too large.");
	let raw;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error("Not a valid model file (invalid JSON).");
	}
	if (!isObj$1(raw) || raw.format !== "modeler-dm") throw new Error("Not an Open Modeler file (missing format marker).");
	if (raw.version !== 1) throw new Error(`Unsupported file version: ${String(raw.version).slice(0, 20)}.`);
	const models = arr(raw.models, 500).map(parseModel).filter((m) => !!m);
	if (!models.length) throw new Error("The file contains no models.");
	if (new Set(models.map((m) => m.id)).size !== models.length) throw new Error("The file has duplicate model ids.");
	const domains = [];
	for (const d of arr(raw.domains, 2e4)) {
		if (!isObj$1(d)) continue;
		domains.push({
			id: id(d.id),
			name: str$1(d.name, 255, "Domain"),
			dataType: str$1(d.dataType, 128, "VARCHAR"),
			length: optNum(d.length, -1, 0x7fffffff),
			scale: optNum(d.scale, -127, 127),
			nullable: d.nullable !== false,
			defaultValue: optStr(d.defaultValue, 4e3),
			definition: optStr(d.definition, 1e5),
			values: valueList(d.values),
			rule: optStr(d.rule, 4e3),
			dbType: bool(d.dbType) || void 0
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
			sourceModelId: str$1(m.sourceModelId, 64),
			sourceEntityId: str$1(m.sourceEntityId, 64),
			sourceAttrId: optId(m.sourceAttrId),
			targetModelId: str$1(m.targetModelId, 64),
			targetEntityId: str$1(m.targetEntityId, 64),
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
			const modelId = str$1(u.modelId, 64);
			const entityId = str$1(u.entityId, 64);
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
	const propertyDefs = [];
	for (const p of arr(raw.propertyDefs, 500)) {
		if (!isObj$1(p) || typeof p.name !== "string" || !p.name.trim()) continue;
		const name = p.name.trim().slice(0, 64);
		if (FORBIDDEN_KEYS.has(name) || propertyDefs.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
		const type = oneOf(p.type, PROPERTY_TYPES, "text");
		propertyDefs.push({
			id: id(p.id),
			name,
			type,
			options: type === "list" ? valueList(p.options) : void 0,
			appliesTo: oneOf(p.appliesTo, [
				"entity",
				"attribute",
				"both"
			], "both"),
			required: bool(p.required) || void 0,
			description: optStr(p.description, 2e3)
		});
	}
	return {
		format: "modeler-dm",
		version: 1,
		name: str$1(raw.name, 255, "Untitled"),
		models,
		domains,
		naming: parseNaming(raw.naming),
		glossary,
		tags,
		mappings,
		rules,
		processes: processes.length ? processes : void 0,
		propertyDefs: propertyDefs.length ? propertyDefs : void 0,
		processDiagrams: parseProcessDiagrams(raw.processDiagrams, processes, hasAttr)
	};
}
/** BPMN diagrams: every element checked, links to entities and business processes verified. */
function parseProcessDiagrams(v, processes, hasEntity) {
	const out = [];
	const procIds = new Set(processes.map((p) => p.id));
	const diagramIds = /* @__PURE__ */ new Set();
	const C = 1e6;
	for (const raw of arr(v, BPMN_LIMITS.diagrams)) {
		if (!isObj$1(raw) || typeof raw.name !== "string") continue;
		let diagramId = id(raw.id);
		while (diagramIds.has(diagramId)) diagramId = uid();
		diagramIds.add(diagramId);
		const seen = /* @__PURE__ */ new Set([diagramId]);
		const fresh = (x) => {
			let k = id(x);
			while (seen.has(k)) k = uid();
			seen.add(k);
			return k;
		};
		const pools = [];
		for (const p of arr(raw.pools, BPMN_LIMITS.pools)) {
			if (!isObj$1(p)) continue;
			const pool = {
				id: fresh(p.id),
				name: str$1(p.name, 255),
				x: coord(p.x, -1e6, C, 0),
				y: coord(p.y, -1e6, C, 0),
				w: coord(p.w, 200, C, 900),
				h: coord(p.h, 60, C, 240),
				lanes: []
			};
			const lanes = arr(p.lanes, BPMN_LIMITS.lanes).filter(isObj$1).map((l) => ({
				id: fresh(l.id),
				name: str$1(l.name, 255),
				h: coord(l.h, 20, C, 100)
			}));
			if (lanes.length) {
				const total = lanes.reduce((s2, l) => s2 + l.h, 0);
				let used = 0;
				pool.lanes = lanes.map((l, i) => {
					const h = i === lanes.length - 1 ? pool.h - used : Math.max(20, Math.round(l.h / total * pool.h));
					used += h;
					return {
						...l,
						h
					};
				});
			}
			pools.push(pool);
		}
		const nodes = [];
		for (const n of arr(raw.nodes, BPMN_LIMITS.nodes)) {
			if (!isObj$1(n)) continue;
			const kind = BPMN_NODE_KINDS.includes(n.kind) ? n.kind : null;
			if (!kind) continue;
			const node = {
				id: fresh(n.id),
				kind,
				name: str$1(n.name, 2e3),
				x: coord(n.x, -1e6, C, 0),
				y: coord(n.y, -1e6, C, 0),
				w: coord(n.w, 10, 1e4, 100),
				h: coord(n.h, 10, 1e4, 80)
			};
			if (BPMN_EVENT_DEFS.includes(n.eventDef) && [
				"startEvent",
				"intermediateEvent",
				"endEvent"
			].includes(kind)) node.eventDef = n.eventDef;
			if (n.throwing === true && kind === "intermediateEvent") node.throwing = true;
			const pid = optId(n.processId);
			if (pid && procIds.has(pid)) node.processId = pid;
			const refs = arr(n.entities, 200).filter(isObj$1).map((r) => ({
				modelId: str$1(r.modelId, 64),
				entityId: str$1(r.entityId, 64)
			})).filter((r, i, all) => hasEntity(r.modelId, r.entityId) && all.findIndex((x) => x.modelId === r.modelId && x.entityId === r.entityId) === i);
			if (refs.length && (kind === "dataObject" || kind === "dataStore")) node.entities = refs;
			const documentation = optStr(n.documentation, 2e4);
			if (documentation) node.documentation = documentation;
			const childId = optId(n.childId);
			if (childId && kind === "subProcess") node.childId = childId;
			nodes.push(node);
		}
		const ends = /* @__PURE__ */ new Set([...nodes.map((n) => n.id), ...pools.map((p) => p.id)]);
		const flows = [];
		for (const f of arr(raw.flows, BPMN_LIMITS.flows)) {
			if (!isObj$1(f)) continue;
			const kind = BPMN_FLOW_KINDS.includes(f.kind) ? f.kind : null;
			const sourceId = str$1(f.sourceId, 64);
			const targetId = str$1(f.targetId, 64);
			if (!kind || !ends.has(sourceId) || !ends.has(targetId) || sourceId === targetId) continue;
			const flow = {
				id: fresh(f.id),
				kind,
				sourceId,
				targetId
			};
			const name = optStr(f.name, 1e3);
			if (name) flow.name = name;
			if (kind === "sequence") {
				const cond = optStr(f.condition, 4e3);
				if (cond) flow.condition = cond;
				if (f.isDefault === true && !flows.some((g) => g.kind === "sequence" && g.sourceId === sourceId && g.isDefault)) {
					flow.isDefault = true;
					delete flow.condition;
				}
			}
			if (kind === "data") {
				const crud = typeof f.crud === "string" ? [..."CRUD"].filter((l) => f.crud.toUpperCase().includes(l)).join("") : "";
				if (crud) flow.crud = crud;
			}
			flows.push(flow);
		}
		const diagram = {
			id: diagramId,
			name: str$1(raw.name, 255) || "Process",
			pools,
			nodes,
			flows
		};
		const documentation = optStr(raw.documentation, 2e4);
		if (documentation) diagram.documentation = documentation;
		out.push(diagram);
	}
	const ids = new Set(out.map((d) => d.id));
	const owner = /* @__PURE__ */ new Map();
	const parentOf = /* @__PURE__ */ new Map();
	for (const d of out) for (const n of d.nodes) {
		if (!n.childId) continue;
		if (!ids.has(n.childId) || n.childId === d.id || owner.has(n.childId)) delete n.childId;
		else {
			owner.set(n.childId, n);
			parentOf.set(n.childId, d.id);
		}
	}
	for (const d of out) {
		const seen = /* @__PURE__ */ new Set([d.id]);
		for (let cur = parentOf.get(d.id); cur; cur = parentOf.get(cur)) {
			if (cur === d.id) {
				delete owner.get(d.id).childId;
				parentOf.delete(d.id);
				break;
			}
			if (seen.has(cur)) break;
			seen.add(cur);
		}
	}
	return out.length ? out : void 0;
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
					...ix.includeIds ? { includeIds: ix.includeIds.map((x) => toParent.get(x) ?? x) } : {},
					...ix.descIds ? { descIds: ix.descIds.map((x) => toParent.get(x) ?? x) } : {}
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
	const tableNames = new NameSet();
	for (const e of src.entities) {
		const colNames = [];
		const ne = {
			id: uid(),
			kind: e.kind,
			name: tableNames.take(tableName(e.name), "_"),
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
			checks: e.checks?.some((c) => !c.generated) ? e.checks.filter((c) => !c.generated).map((c) => ({
				...c,
				id: uid()
			})) : void 0,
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
			...ix.includeIds?.length ? { includeIds: ix.includeIds.map((x) => aMap.get(x)).filter(Boolean) } : {},
			...ix.descIds?.length ? { descIds: ix.descIds.map((x) => aMap.get(x)).filter(Boolean) } : {}
		}));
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
	const relNames = new NameSet();
	const pushRel = (r) => {
		r.name = relNames.take(r.name, "_");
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
				name: tableNames.take(tableName(`${parent.name} ${child.name}`), "_"),
				attributes: [],
				indexes: [],
				definition: `Associative table resolving the many-to-many relationship "${r.name}".`
			};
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
// src/core/process.ts
var CRUD_LETTERS = [
	"C",
	"R",
	"U",
	"D"
];
var normalizeOps = (ops) => CRUD_LETTERS.filter((l) => ops.toUpperCase().includes(l)).join("");
function addProcess(doc, name = "Process") {
	const process = {
		id: uid(),
		name: uniqueName(name, (doc.processes ?? []).map((p) => p.name), " "),
		usage: []
	};
	(doc.processes ??= []).push(process);
	return process;
}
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
// src/core/bpmn.ts
var BPMN_META = {
	startEvent: {
		label: "Start event",
		group: "event",
		w: 36,
		h: 36
	},
	intermediateEvent: {
		label: "Intermediate event",
		group: "event",
		w: 36,
		h: 36
	},
	endEvent: {
		label: "End event",
		group: "event",
		w: 36,
		h: 36
	},
	task: {
		label: "Task",
		group: "activity",
		w: 110,
		h: 80
	},
	userTask: {
		label: "User task",
		group: "activity",
		w: 110,
		h: 80
	},
	serviceTask: {
		label: "Service task",
		group: "activity",
		w: 110,
		h: 80
	},
	scriptTask: {
		label: "Script task",
		group: "activity",
		w: 110,
		h: 80
	},
	manualTask: {
		label: "Manual task",
		group: "activity",
		w: 110,
		h: 80
	},
	businessRuleTask: {
		label: "Business rule task",
		group: "activity",
		w: 110,
		h: 80
	},
	sendTask: {
		label: "Send task",
		group: "activity",
		w: 110,
		h: 80
	},
	receiveTask: {
		label: "Receive task",
		group: "activity",
		w: 110,
		h: 80
	},
	subProcess: {
		label: "Sub-process",
		group: "activity",
		w: 120,
		h: 90
	},
	exclusiveGateway: {
		label: "Exclusive gateway",
		group: "gateway",
		w: 50,
		h: 50
	},
	parallelGateway: {
		label: "Parallel gateway",
		group: "gateway",
		w: 50,
		h: 50
	},
	inclusiveGateway: {
		label: "Inclusive gateway",
		group: "gateway",
		w: 50,
		h: 50
	},
	eventBasedGateway: {
		label: "Event-based gateway",
		group: "gateway",
		w: 50,
		h: 50
	},
	dataObject: {
		label: "Data object",
		group: "data",
		w: 36,
		h: 50
	},
	dataStore: {
		label: "Data store",
		group: "data",
		w: 50,
		h: 50
	},
	annotation: {
		label: "Text annotation",
		group: "artifact",
		w: 120,
		h: 50
	}
};
var FLOW_LABEL = {
	sequence: "Sequence flow",
	message: "Message flow",
	association: "Association",
	data: "Data association"
};
var MAX_NODES = BPMN_LIMITS.nodes;
var MAX_FLOWS = BPMN_LIMITS.flows;
var MAX_POOLS = BPMN_LIMITS.pools;
var groupOf = (k) => BPMN_META[k].group;
var isActivity = (k) => groupOf(k) === "activity";
var isEvent = (k) => groupOf(k) === "event";
var isGateway = (k) => groupOf(k) === "gateway";
var isData = (k) => groupOf(k) === "data";
/** Events, activities and gateways: the elements sequence flows connect. */
var isFlowNode = (k) => isEvent(k) || isActivity(k) || isGateway(k);
var isThrowing = (n) => n.kind === "endEvent" || n.kind === "intermediateEvent" && !!n.throwing;
var isCatching = (n) => n.kind === "startEvent" || n.kind === "intermediateEvent" && !n.throwing;
/**
* Why BPMN does not allow a flow between these ends (undefined when it does). Used by the checks
* and by the XML export, which leaves such flows out. `s`/`t` are undefined for pools.
*/
function flowProblem(kind, s, t) {
	switch (kind) {
		case "sequence":
			if (!s || !t || !isFlowNode(s.kind) || !isFlowNode(t.kind)) return "a sequence flow connects events, activities and gateways";
			return;
		case "message":
			for (const n of [s, t]) if (n && !isActivity(n.kind) && !isEvent(n.kind)) return "a message flow connects pools, events and activities";
			return;
		case "association":
			if (!s || !t) return "an association links two elements, not pools";
			return;
		case "data": {
			if (!s || !t) return "a data association connects data to an activity or an event";
			const input = isData(s.kind);
			const other = input ? t : s;
			if (isData(other.kind) || !(isActivity(other.kind) || isEvent(other.kind)) || !(input || isData(t.kind))) return "a data association connects data to an activity or an event";
			if (isEvent(other.kind) && input && !isThrowing(other)) return "only throwing events take data in";
			if (isEvent(other.kind) && !input && !isCatching(other)) return "only catching events give data out";
			return;
		}
	}
}
var center = (r) => ({
	x: r.x + r.w / 2,
	y: r.y + r.h / 2
});
var inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
/** Lane rectangles of a pool, top to bottom. */
function laneRects(pool) {
	let y = pool.y;
	return pool.lanes.map((lane) => {
		const r = {
			x: pool.x + 30,
			y,
			w: pool.w - 30,
			h: lane.h,
			lane
		};
		y += lane.h;
		return r;
	});
}
function poolAt(d, p) {
	return d.pools.find((pool) => inside(p, pool));
}
var poolOfNode = (d, n) => poolAt(d, center(n));
function laneOfNode(d, n) {
	const pool = poolOfNode(d, n);
	if (!pool) return void 0;
	const c = center(n);
	const hit = laneRects(pool).find((r) => c.y >= r.y && c.y <= r.y + r.h);
	return hit ? {
		pool,
		lane: hit.lane
	} : void 0;
}
function elementRect(d, id) {
	return d.nodes.find((n) => n.id === id) ?? d.pools.find((p) => p.id === id);
}
/** Point where the line from the centre of `r` towards `toward` leaves the rectangle. */
function clip(r, toward) {
	const c = center(r);
	const dx = toward.x - c.x;
	const dy = toward.y - c.y;
	if (!dx && !dy) return c;
	const sx = dx ? r.w / 2 / Math.abs(dx) : 1e400;
	const sy = dy ? r.h / 2 / Math.abs(dy) : 1e400;
	const s = Math.min(sx, sy);
	return {
		x: c.x + dx * s,
		y: c.y + dy * s
	};
}
function routeIndex(d) {
	const rect = /* @__PURE__ */ new Map();
	for (const p of d.pools) rect.set(p.id, p);
	for (const n of d.nodes) rect.set(n.id, n);
	return {
		rect,
		pools: new Set(d.pools.map((p) => p.id))
	};
}
/** The drawn path of a flow: orthogonal for sequence and message flows, straight for associations. */
function flowRoute(d, f, idx) {
	const a = idx ? idx.rect.get(f.sourceId) : elementRect(d, f.sourceId);
	const b = idx ? idx.rect.get(f.targetId) : elementRect(d, f.targetId);
	if (!a || !b) return [];
	const aPool = idx ? idx.pools.has(f.sourceId) : d.pools.some((p) => p.id === f.sourceId);
	const bPool = idx ? idx.pools.has(f.targetId) : d.pools.some((p) => p.id === f.targetId);
	const gw = (r, pool) => !pool && "kind" in r && isGateway(r.kind);
	return routeBetween(f.kind, a, b, aPool, bPool, gw(a, aPool), gw(b, bPool));
}
/**
* The path between two shapes; `aPool`/`bPool` say whether an end is a whole pool. A branch out of
* a gateway to a shape on another row leaves by the gateway's top or bottom corner and turns once;
* a branch into a gateway arrives at its top or bottom corner the same way.
*/
function routeBetween(kind, a, b, aPool, bPool, aGateway = false, bGateway = false) {
	if (kind === "association" || kind === "data") return [clip(a, center(b)), clip(b, center(a))];
	if (aPool !== bPool) {
		const node = aPool ? b : a;
		const pool = aPool ? a : b;
		const x = Math.min(Math.max(center(node).x, pool.x + 30 + 5), pool.x + pool.w - 5);
		const down = pool.y >= node.y + node.h / 2;
		const nodePt = {
			x,
			y: down ? node.y + node.h : node.y
		};
		const poolPt = {
			x,
			y: down ? pool.y : pool.y + pool.h
		};
		return aPool ? [poolPt, nodePt] : [nodePt, poolPt];
	}
	const ac = center(a);
	const bc = center(b);
	const hGap = b.x > a.x + a.w || b.x + b.w < a.x;
	const vGap = b.y > a.y + a.h || b.y + b.h < a.y;
	if (kind === "sequence" && hGap && vGap && (aGateway || bGateway)) {
		const right = bc.x >= ac.x;
		const down = bc.y >= ac.y;
		if (aGateway) return [
			{
				x: ac.x,
				y: down ? a.y + a.h : a.y
			},
			{
				x: ac.x,
				y: bc.y
			},
			{
				x: right ? b.x : b.x + b.w,
				y: bc.y
			}
		];
		return [
			{
				x: right ? a.x + a.w : a.x,
				y: ac.y
			},
			{
				x: bc.x,
				y: ac.y
			},
			{
				x: bc.x,
				y: down ? b.y : b.y + b.h
			}
		];
	}
	if (kind === "message" ? hGap && !vGap : hGap || !vGap) {
		const right = bc.x >= ac.x;
		const s = {
			x: right ? a.x + a.w : a.x,
			y: ac.y
		};
		const e = {
			x: right ? b.x : b.x + b.w,
			y: bc.y
		};
		if (Math.abs(s.y - e.y) < .5) return [s, e];
		const mx = (s.x + e.x) / 2;
		return [
			s,
			{
				x: mx,
				y: s.y
			},
			{
				x: mx,
				y: e.y
			},
			e
		];
	}
	const down = bc.y >= ac.y;
	const s = {
		x: ac.x,
		y: down ? a.y + a.h : a.y
	};
	const e = {
		x: bc.x,
		y: down ? b.y : b.y + b.h
	};
	if (Math.abs(s.x - e.x) < .5) return [s, e];
	const my = (s.y + e.y) / 2;
	return [
		s,
		{
			x: s.x,
			y: my
		},
		{
			x: e.x,
			y: my
		},
		e
	];
}
/** For each diagram that holds the content of a sub-process: that sub-process and its diagram. */
function diagramParents(doc) {
	const out = /* @__PURE__ */ new Map();
	const ids = new Set((doc.processDiagrams ?? []).map((d) => d.id));
	for (const d of doc.processDiagrams ?? []) for (const n of d.nodes) if (n.childId && n.childId !== d.id && ids.has(n.childId) && !out.has(n.childId)) out.set(n.childId, {
		diagramId: d.id,
		nodeId: n.id
	});
	return out;
}
/** A diagram followed by every diagram below it (sub-process contents, depth first), each once. */
function diagramTree(doc, rootId) {
	const byId = new Map((doc.processDiagrams ?? []).map((d) => [d.id, d]));
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	const visit = (id, depth) => {
		const d = byId.get(id);
		if (!d || seen.has(id) || depth > BPMN_LIMITS.depth) return;
		seen.add(id);
		out.push(d);
		for (const n of d.nodes) if (n.childId) visit(n.childId, depth + 1);
	};
	visit(rootId, 0);
	return out;
}
/** Sets the lanes of a pool; their heights are scaled to fill the pool exactly. */
function setLanes(pool, lanes) {
	const clean = lanes.filter((l) => l.name.trim() || l.h > 0).slice(0, BPMN_LIMITS.lanes);
	if (!clean.length) {
		pool.lanes = [];
		return;
	}
	const total = clean.reduce((s, l) => s + Math.max(l.h, 20), 0);
	let used = 0;
	pool.lanes = clean.map((l, i) => {
		const h = i === clean.length - 1 ? pool.h - used : Math.max(20, Math.round(Math.max(l.h, 20) / total * pool.h));
		used += h;
		return {
			id: l.id ?? uid(),
			name: l.name.trim().slice(0, 255),
			h
		};
	});
}
/** Checks of a diagram and of the contents of its sub-processes, the latter marked with their diagram. */
function bpmnIssuesDeep(doc, d) {
	const out = [];
	for (const x of diagramTree(doc, d.id)) for (const i of bpmnIssues(doc, x)) out.push(x.id === d.id ? i : {
		...i,
		diagramId: x.id,
		message: `${x.name}: ${i.message}`
	});
	return out;
}
/** Process diagrams in reading order: each top diagram followed by its sub-process contents. */
function processDiagramsInOrder(doc) {
	const parents = diagramParents(doc);
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	for (const d of doc.processDiagrams ?? []) {
		if (parents.has(d.id)) continue;
		for (const x of diagramTree(doc, d.id)) if (!seen.has(x.id)) {
			seen.add(x.id);
			out.push(x);
		}
	}
	for (const d of doc.processDiagrams ?? []) if (!seen.has(d.id)) out.push(d);
	return out;
}
var label = (n) => `${BPMN_META[n.kind].label}${n.name.trim() ? ` "${n.name.trim()}"` : ""}`;
/** BPMN modeling rules: well-formed flows, start and end events, gateway paths, links to data and processes. */
function bpmnIssues(doc, d) {
	const out = [];
	const add = (severity, message, elementId) => out.push({
		severity,
		message,
		elementId
	});
	const byId = new Map(d.nodes.map((n) => [n.id, n]));
	const pools = new Map(d.pools.map((p) => [p.id, p]));
	const poolOf = new Map(d.nodes.map((n) => [n.id, poolOfNode(d, n)]));
	const procIds = new Set((doc.processes ?? []).map((p) => p.id));
	const entityKeys = new Set(doc.models.flatMap((m) => m.entities.map((e) => `${m.id}|${e.id}`)));
	const seq = d.flows.filter((f) => f.kind === "sequence");
	const incMap = /* @__PURE__ */ new Map();
	const outMap = /* @__PURE__ */ new Map();
	for (const f of seq) {
		(incMap.get(f.targetId) ?? incMap.set(f.targetId, []).get(f.targetId)).push(f);
		(outMap.get(f.sourceId) ?? outMap.set(f.sourceId, []).get(f.sourceId)).push(f);
	}
	const usesData = /* @__PURE__ */ new Set();
	for (const f of d.flows) if (f.kind === "data") usesData.add(f.sourceId).add(f.targetId);
	const inc = (id) => incMap.get(id) ?? [];
	const outg = (id) => outMap.get(id) ?? [];
	for (const f of d.flows) {
		if (!byId.has(f.sourceId) && !pools.has(f.sourceId) || !byId.has(f.targetId) && !pools.has(f.targetId)) {
			add("error", `${FLOW_LABEL[f.kind]} "${f.name ?? f.id}" has a missing end.`, f.id);
			continue;
		}
		const problem = flowProblem(f.kind, byId.get(f.sourceId), byId.get(f.targetId));
		if (problem) add("error", `${FLOW_LABEL[f.kind]} ${f.name?.trim() ? `"${f.name.trim()}" ` : ""}is not allowed here: ${problem}. It is left out of BPMN exports.`, f.id);
	}
	const groups = /* @__PURE__ */ new Map();
	for (const n of d.nodes) {
		if (!isFlowNode(n.kind)) continue;
		const p = poolOf.get(n.id);
		if (d.pools.length && !p) add("error", `${label(n)} lies outside every pool: move it into a pool.`, n.id);
		const key = p?.id ?? "";
		groups.set(key, [...groups.get(key) ?? [], n]);
	}
	for (const [key, nodes] of groups) {
		const where = key ? `Pool "${pools.get(key).name}"` : `Process "${d.name}"`;
		if (!nodes.some((n) => n.kind === "startEvent")) add("warning", `${where} has no start event.`, key || void 0);
		if (!nodes.some((n) => n.kind === "endEvent")) add("warning", `${where} has no end event.`, key || void 0);
	}
	for (const n of d.nodes) {
		if (!isFlowNode(n.kind)) continue;
		const i = inc(n.id);
		const o = outg(n.id);
		if (n.kind === "startEvent" && i.length) add("error", `${label(n)} has an incoming sequence flow.`, n.id);
		if (n.kind === "endEvent" && o.length) add("error", `${label(n)} has an outgoing sequence flow.`, n.id);
		if (n.kind !== "startEvent" && !i.length) add("warning", `${label(n)} has no incoming sequence flow.`, n.id);
		if (n.kind !== "endEvent" && !o.length) add("warning", `${label(n)} has no outgoing sequence flow.`, n.id);
		if (isActivity(n.kind) && !n.name.trim()) add("info", "An activity has no name.", n.id);
		const defaults = o.filter((f) => f.isDefault);
		if (defaults.length > 1) add("error", `${label(n)} has ${defaults.length} default flows; one at most.`, n.id);
		if (defaults.length && !(isActivity(n.kind) || n.kind === "exclusiveGateway" || n.kind === "inclusiveGateway")) add("warning", `${label(n)}: only activities and exclusive or inclusive gateways have a default flow.`, n.id);
		if ((n.kind === "exclusiveGateway" || n.kind === "inclusiveGateway") && o.length > 1) {
			for (const f of o) if (!f.condition?.trim() && !f.isDefault) {
				const target = byId.get(f.targetId);
				add("warning", `${label(n)}: the flow to ${target ? label(target) : "its target"} has no condition and is not the default.`, f.id);
			}
		}
		if (n.kind === "parallelGateway" && o.some((f) => f.condition?.trim())) add("warning", `${label(n)}: conditions on the flows out of a parallel gateway are ignored.`, n.id);
		if (n.kind === "eventBasedGateway") for (const f of o) {
			const t = byId.get(f.targetId);
			if (t && !(t.kind === "receiveTask" || t.kind === "intermediateEvent" && !t.throwing)) add("error", `${label(n)} must lead to catching intermediate events or receive tasks, not to ${label(t)}.`, f.id);
		}
		if (isActivity(n.kind)) {
			if (n.processId && !procIds.has(n.processId)) add("warning", `${label(n)} is linked to a business process that no longer exists.`, n.id);
			else if (usesData.has(n.id) && !n.processId) add("info", `${label(n)} uses data but is not linked to a business process, so its data use does not reach the CRUD matrix.`, n.id);
		}
	}
	for (const f of seq) {
		const sp = byId.has(f.sourceId) ? poolOf.get(f.sourceId) : void 0;
		const tp = byId.has(f.targetId) ? poolOf.get(f.targetId) : void 0;
		if (sp && tp && sp.id !== tp.id) add("error", `A sequence flow crosses from pool "${sp.name}" to pool "${tp.name}"; use a message flow.`, f.id);
	}
	for (const f of d.flows) {
		if (f.kind !== "message") continue;
		const sp = pools.get(f.sourceId) ?? (byId.has(f.sourceId) ? poolOf.get(f.sourceId) : void 0);
		const tp = pools.get(f.targetId) ?? (byId.has(f.targetId) ? poolOf.get(f.targetId) : void 0);
		if (!sp || !tp) add("error", "A message flow must connect two pools (or elements in two pools).", f.id);
		else if (sp.id === tp.id) add("error", `A message flow stays inside pool "${sp.name}"; use a sequence flow.`, f.id);
	}
	if (d.pools.length && diagramParents(doc).has(d.id)) add("warning", "This diagram is the content of a sub-process: its pools and message flows are not written to BPMN files.");
	for (const n of d.nodes) {
		if (!isData(n.kind)) continue;
		const refs = n.entities ?? [];
		const missing = refs.filter((r) => !entityKeys.has(`${r.modelId}|${r.entityId}`));
		if (missing.length) add("warning", `${label(n)} refers to ${missing.length} entit${missing.length === 1 ? "y" : "ies"} that no longer exist.`, n.id);
		else if (!refs.length) add("info", `${label(n)} is not linked to an entity of a data model.`, n.id);
	}
	return out;
}
/** One row per activity, for reports. */
function processActivities(doc, d) {
	const byId = new Map(d.nodes.map((n) => [n.id, n]));
	const entityName = (modelId, entityId) => doc.models.find((m) => m.id === modelId)?.entities.find((e) => e.id === entityId)?.name;
	return d.nodes.filter((n) => isActivity(n.kind)).sort((a, b) => a.y - b.y || a.x - b.x).map((n) => {
		const where = laneOfNode(d, n);
		const pool = poolOfNode(d, n);
		const data = d.flows.filter((f) => f.kind === "data" && (f.sourceId === n.id || f.targetId === n.id)).flatMap((f) => {
			const other = byId.get(f.sourceId === n.id ? f.targetId : f.sourceId);
			const names = (other?.entities ?? []).map((r) => entityName(r.modelId, r.entityId)).filter((x) => !!x);
			return (names.length ? names : other?.name.trim() ? [other.name.trim()] : []).map((w) => `${w} (${f.crud ?? ""})`);
		});
		return {
			name: n.name.trim() || BPMN_META[n.kind].label,
			type: BPMN_META[n.kind].label,
			lane: where ? `${where.pool.name} / ${where.lane.name}` : pool?.name ?? "",
			process: (doc.processes ?? []).find((p) => p.id === n.processId)?.name ?? "",
			data: data.join(", ")
		};
	});
}
var BPMN_NS = "http://www.omg.org/spec/BPMN/20100524/MODEL";
var BPMNDI_NS = "http://www.omg.org/spec/BPMN/20100524/DI";
var DC_NS = "http://www.omg.org/spec/DD/20100524/DC";
var DI_NS = "http://www.omg.org/spec/DD/20100524/DI";
var XSI_NS = "http://www.w3.org/2001/XMLSchema-instance";
var MODELER_NS = "urn:modeler:bpmn:1";
/** Written to exporterVersion; the app's version. */
var BPMN_EXPORTER_VERSION = "1.1.0";
var BAD_XML$1 = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
var esc = (s) => s.replace(BAD_XML$1, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var num = (v) => String(Math.round(v * 100) / 100);
var EVENT_DEF_TAG = {
	message: "messageEventDefinition",
	timer: "timerEventDefinition",
	error: "errorEventDefinition",
	signal: "signalEventDefinition",
	escalation: "escalationEventDefinition",
	conditional: "conditionalEventDefinition",
	terminate: "terminateEventDefinition",
	compensation: "compensateEventDefinition"
};
function nodeTag(n) {
	if (n.kind === "intermediateEvent") return n.throwing ? "intermediateThrowEvent" : "intermediateCatchEvent";
	if (n.kind === "dataObject") return "dataObjectReference";
	if (n.kind === "dataStore") return "dataStoreReference";
	if (n.kind === "annotation") return "textAnnotation";
	return n.kind;
}
var NODE_PREFIX = {
	event: "Event",
	activity: "Activity",
	gateway: "Gateway",
	artifact: "TextAnnotation"
};
var nodePrefix = (n) => n.kind === "dataObject" ? "DataObjectReference" : n.kind === "dataStore" ? "DataStoreReference" : NODE_PREFIX[groupOf(n.kind)];
/** Internal ids may hold any character: XML ids keep letters, digits, '_', '-' and '.'. */
var ncName$1 = (s) => s.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 80) || "x";
/**
* BPMN 2.0 XML of one diagram, with diagram interchange (positions) and Open Modeler's links as
* extensions. Sub-processes that have a content diagram carry it inside them, with its own
* BPMNDiagram, as BPMN editors that drill down into collapsed sub-processes expect.
*/
function bpmnXml(doc, root) {
	const all = new Map((doc.processDiagrams ?? []).map((x) => [x.id, x]));
	const used = /* @__PURE__ */ new Set();
	const claim = (base) => {
		const b = ncName$1(base);
		let id = b;
		for (let i = 2; used.has(id); i++) id = `${b}_${i}`;
		used.add(id);
		return id;
	};
	const ext = (items) => items.length ? `<bpmn:extensionElements>${items.join("")}</bpmn:extensionElements>` : "";
	const docEl = (text) => text?.trim() ? `<bpmn:documentation>${esc(text.trim())}</bpmn:documentation>` : "";
	const sfx = (x) => x.slice(x.indexOf("_") + 1);
	const scopes = [];
	const emitted = /* @__PURE__ */ new Set();
	const visited = /* @__PURE__ */ new Set([root.id]);
	const dataStores = [];
	const scopeOf = (d, nested) => {
		const byId = new Map(d.nodes.map((n) => [n.id, n]));
		const poolIds = new Set(nested ? [] : d.pools.map((p) => p.id));
		const flows = d.flows.filter((f) => {
			if (![f.sourceId, f.targetId].every((e) => byId.has(e) || poolIds.has(e)) || flowProblem(f.kind, byId.get(f.sourceId), byId.get(f.targetId))) return false;
			if (f.kind === "message") return !nested && d.pools.length > 0;
			return byId.has(f.sourceId) && byId.has(f.targetId);
		});
		const xid = /* @__PURE__ */ new Map();
		for (const n of d.nodes) xid.set(n.id, claim(`${nodePrefix(n)}_${n.id}`));
		if (!nested) for (const p of d.pools) xid.set(p.id, claim(`Participant_${p.id}`));
		for (const f of flows) {
			const base = f.kind === "sequence" ? "Flow" : f.kind === "message" ? "MessageFlow" : f.kind === "association" ? "Association" : isData(byId.get(f.sourceId).kind) ? "DataInputAssociation" : "DataOutputAssociation";
			xid.set(f.id, claim(`${base}_${f.id}`));
		}
		const from = /* @__PURE__ */ new Map();
		const to = /* @__PURE__ */ new Map();
		for (const f of flows) {
			(from.get(f.sourceId) ?? from.set(f.sourceId, []).get(f.sourceId)).push(f);
			(to.get(f.targetId) ?? to.set(f.targetId, []).get(f.targetId)).push(f);
		}
		const sc = {
			d,
			nested,
			plane: "",
			byId,
			xid,
			flows,
			from,
			to
		};
		scopes.push(sc);
		return sc;
	};
	const assocLine = (s, f) => {
		emitted.add(s.xid.get(f.id));
		return `<bpmn:association id="${s.xid.get(f.id)}" sourceRef="${s.xid.get(f.sourceId)}" targetRef="${s.xid.get(f.targetId)}" />`;
	};
	const annotationLine = (s, n) => `<bpmn:textAnnotation id="${s.xid.get(n.id)}"><bpmn:text>${esc(n.name)}</bpmn:text></bpmn:textAnnotation>`;
	/** Flow elements, then artifacts, of `nodes` (all in scope `s`), at indentation `ind`. */
	const container = (s, nodes, ind, depth) => {
		const out = [];
		const ids = new Set(nodes.map((n) => n.id));
		for (const n of nodes) {
			if (n.kind === "annotation") continue;
			const x = s.xid.get(n.id);
			const tag = nodeTag(n);
			const attrs = [`id="${x}"`];
			if (n.name.trim()) attrs.push(`name="${esc(n.name)}"`);
			const fromN = s.from.get(n.id) ?? [];
			const toN = s.to.get(n.id) ?? [];
			const outgoing = fromN.filter((f) => f.kind === "sequence");
			const incoming = toN.filter((f) => f.kind === "sequence");
			const def = outgoing.find((f) => f.isDefault);
			if (def && (isActivity(n.kind) || n.kind === "exclusiveGateway" || n.kind === "inclusiveGateway")) attrs.push(`default="${s.xid.get(def.id)}"`);
			if (n.kind === "dataObject") attrs.push(`dataObjectRef="DataObject_${sfx(x)}"`);
			if (n.kind === "dataStore") {
				attrs.push(`dataStoreRef="DataStore_${sfx(x)}"`);
				dataStores.push(`  <bpmn:dataStore id="DataStore_${sfx(x)}"${n.name.trim() ? ` name="${esc(n.name)}"` : ""} />`);
			}
			const extItems = [];
			if (isActivity(n.kind) && n.processId) {
				const p = (doc.processes ?? []).find((q) => q.id === n.processId);
				if (p) extItems.push(`<modeler:process ref="${esc(p.id)}" name="${esc(p.name)}" />`);
			}
			for (const r of n.entities ?? []) {
				const m = doc.models.find((q) => q.id === r.modelId);
				const e = m?.entities.find((q) => q.id === r.entityId);
				if (m && e) extItems.push(`<modeler:entity model="${esc(m.id)}" entity="${esc(e.id)}" label="${esc(`${m.name} / ${e.name}`)}" />`);
			}
			const body = [docEl(n.documentation), ext(extItems)];
			if (isFlowNode(n.kind)) {
				for (const f of incoming) body.push(`<bpmn:incoming>${s.xid.get(f.id)}</bpmn:incoming>`);
				for (const f of outgoing) body.push(`<bpmn:outgoing>${s.xid.get(f.id)}</bpmn:outgoing>`);
			}
			const dataIn = toN.filter((f) => f.kind === "data");
			const dataOut = fromN.filter((f) => f.kind === "data");
			const assoc = (f, inner) => {
				emitted.add(s.xid.get(f.id));
				const t = f.sourceId === n.id ? "dataOutputAssociation" : "dataInputAssociation";
				return `<bpmn:${t} id="${s.xid.get(f.id)}">${ext(f.crud ? [`<modeler:crud ops="${esc(f.crud)}" />`] : [])}${inner}</bpmn:${t}>`;
			};
			if (isActivity(n.kind)) {
				if (dataIn.length) body.push(`<bpmn:property id="Property_${sfx(x)}" name="__targetRef_placeholder" />`);
				for (const f of dataIn) body.push(assoc(f, `<bpmn:sourceRef>${s.xid.get(f.sourceId)}</bpmn:sourceRef><bpmn:targetRef>Property_${sfx(x)}</bpmn:targetRef>`));
				for (const f of dataOut) body.push(assoc(f, `<bpmn:targetRef>${s.xid.get(f.targetId)}</bpmn:targetRef>`));
			} else if (isEvent(n.kind)) {
				if (isCatching(n)) for (const f of dataOut) body.push(assoc(f, `<bpmn:targetRef>${s.xid.get(f.targetId)}</bpmn:targetRef>`));
				else {
					if (dataIn.length) body.push(`<bpmn:dataInput id="DataInput_${sfx(x)}" />`);
					for (const f of dataIn) body.push(assoc(f, `<bpmn:sourceRef>${s.xid.get(f.sourceId)}</bpmn:sourceRef><bpmn:targetRef>DataInput_${sfx(x)}</bpmn:targetRef>`));
				}
				if (n.eventDef && !(n.eventDef === "terminate" && n.kind !== "endEvent")) {
					const t = EVENT_DEF_TAG[n.eventDef];
					body.push(n.eventDef === "conditional" ? `<bpmn:${t} id="EventDefinition_${sfx(x)}"><bpmn:condition xsi:type="bpmn:tFormalExpression" /></bpmn:${t}>` : `<bpmn:${t} id="EventDefinition_${sfx(x)}" />`);
				}
			}
			let content = [];
			const child = n.kind === "subProcess" && n.childId ? all.get(n.childId) : void 0;
			if (child && !visited.has(child.id) && depth < BPMN_LIMITS.depth) {
				visited.add(child.id);
				const cs = scopeOf(child, true);
				cs.plane = x;
				content = container(cs, child.nodes, ind + "  ", depth + 1);
			}
			const inner = body.join("");
			if (content.length) out.push(`${ind}<bpmn:${tag} ${attrs.join(" ")}>${inner}`, ...content, `${ind}</bpmn:${tag}>`);
			else out.push(inner ? `${ind}<bpmn:${tag} ${attrs.join(" ")}>${inner}</bpmn:${tag}>` : `${ind}<bpmn:${tag} ${attrs.join(" ")} />`);
			if (n.kind === "dataObject") out.push(`${ind}<bpmn:dataObject id="DataObject_${sfx(x)}" />`);
		}
		for (const f of s.flows) {
			if (f.kind !== "sequence" || !ids.has(f.sourceId)) continue;
			const fx = s.xid.get(f.id);
			emitted.add(fx);
			const attrs = [
				`id="${fx}"`,
				f.name?.trim() ? `name="${esc(f.name)}"` : "",
				`sourceRef="${s.xid.get(f.sourceId)}"`,
				`targetRef="${s.xid.get(f.targetId)}"`
			].filter(Boolean).join(" ");
			out.push(f.condition?.trim() && !f.isDefault ? `${ind}<bpmn:sequenceFlow ${attrs}><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${esc(f.condition.trim())}</bpmn:conditionExpression></bpmn:sequenceFlow>` : `${ind}<bpmn:sequenceFlow ${attrs} />`);
		}
		for (const n of nodes) if (n.kind === "annotation") out.push(ind + annotationLine(s, n));
		for (const f of s.flows) {
			if (f.kind !== "association" || emitted.has(s.xid.get(f.id))) continue;
			const a = s.byId.get(f.sourceId);
			const b = s.byId.get(f.targetId);
			const anchor = a.kind === "annotation" ? a : b.kind === "annotation" ? b : a;
			if (ids.has(anchor.id)) out.push(ind + assocLine(s, f));
		}
		return out;
	};
	const top = scopeOf(root, false);
	const d = root;
	const out = ["<?xml version=\"1.0\" encoding=\"UTF-8\"?>", `<bpmn:definitions xmlns:bpmn="${BPMN_NS}" xmlns:bpmndi="${BPMNDI_NS}" xmlns:dc="${DC_NS}" xmlns:di="${DI_NS}" xmlns:xsi="${XSI_NS}" xmlns:modeler="${MODELER_NS}" id="${claim(`Definitions_${d.id}`)}" name="${esc(d.name)}" targetNamespace="urn:modeler:process" exporter="Open Modeler" exporterVersion="${BPMN_EXPORTER_VERSION}">`];
	const procOf = /* @__PURE__ */ new Map();
	const processes = [];
	const poolProc = new Map(d.pools.map((p) => [p.id, claim(`Process_${p.id}`)]));
	for (const p of d.pools) processes.push({
		id: poolProc.get(p.id),
		name: p.name,
		pool: p
	});
	let freeProcess = "";
	const free = () => freeProcess ||= claim(`Process_${d.id}`);
	const collabArtifacts = [];
	for (const n of d.nodes) {
		const pool = d.pools.length ? poolOfNode(d, n) : void 0;
		if (pool) procOf.set(n.id, poolProc.get(pool.id));
		else if (!d.pools.length) procOf.set(n.id, free());
		else if (n.kind === "annotation") collabArtifacts.push(n);
		else if (n.kind === "dataStore") procOf.set(n.id, poolProc.get(d.pools[0].id));
		else procOf.set(n.id, free());
	}
	if (!d.pools.length) free();
	if (freeProcess) processes.push({
		id: freeProcess,
		name: d.name
	});
	const collaboration = d.pools.length ? claim(`Collaboration_${d.id}`) : "";
	top.plane = collaboration || freeProcess;
	if (collaboration) {
		out.push(`  <bpmn:collaboration id="${collaboration}">${docEl(d.documentation)}`);
		for (const p of d.pools) out.push(`    <bpmn:participant id="${top.xid.get(p.id)}" name="${esc(p.name)}" processRef="${poolProc.get(p.id)}" />`);
		for (const f of top.flows) {
			if (f.kind !== "message") continue;
			const fx = top.xid.get(f.id);
			emitted.add(fx);
			out.push(`    <bpmn:messageFlow id="${fx}"${f.name?.trim() ? ` name="${esc(f.name)}"` : ""} sourceRef="${top.xid.get(f.sourceId)}" targetRef="${top.xid.get(f.targetId)}" />`);
		}
		for (const n of collabArtifacts) out.push("    " + annotationLine(top, n));
		const inCollab = new Set(collabArtifacts.map((n) => n.id));
		for (const f of top.flows) if (f.kind === "association" && (inCollab.has(f.sourceId) || inCollab.has(f.targetId))) out.push("    " + assocLine(top, f));
		out.push("  </bpmn:collaboration>");
	}
	const laneXid = /* @__PURE__ */ new Map();
	for (const proc of processes) {
		const nodes = d.nodes.filter((n) => procOf.get(n.id) === proc.id);
		out.push(`  <bpmn:process id="${proc.id}" name="${esc(proc.name)}" isExecutable="false">${!collaboration ? docEl(d.documentation) : ""}`);
		if (proc.pool?.lanes.length) {
			out.push(`    <bpmn:laneSet id="${claim(`LaneSet_${proc.pool.id}`)}">`);
			for (const r of laneRects(proc.pool)) {
				const lx = claim(`Lane_${r.lane.id}`);
				laneXid.set(r.lane.id, lx);
				const members = nodes.filter((n) => isFlowNode(n.kind) && laneOfNode(d, n)?.lane.id === r.lane.id);
				out.push(`      <bpmn:lane id="${lx}" name="${esc(r.lane.name)}">${members.map((n) => `<bpmn:flowNodeRef>${top.xid.get(n.id)}</bpmn:flowNodeRef>`).join("")}</bpmn:lane>`);
			}
			out.push("    </bpmn:laneSet>");
		}
		out.push(...container(top, nodes, "    ", 0));
		out.push("  </bpmn:process>");
	}
	out.push(...dataStores);
	const bounds = (r) => `<dc:Bounds x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}" />`;
	for (const sc of scopes) {
		const idx = routeIndex(sc.d);
		out.push(`  <bpmndi:BPMNDiagram id="${claim(`BPMNDiagram_${sc.d.id}`)}" name="${esc(sc.d.name)}">`, `    <bpmndi:BPMNPlane id="${claim(`BPMNPlane_${sc.d.id}`)}" bpmnElement="${sc.plane}">`);
		if (!sc.nested) for (const p of sc.d.pools) {
			out.push(`      <bpmndi:BPMNShape id="${claim(`${sc.xid.get(p.id)}_di`)}" bpmnElement="${sc.xid.get(p.id)}" isHorizontal="true">${bounds(p)}</bpmndi:BPMNShape>`);
			for (const r of laneRects(p)) {
				const lx = laneXid.get(r.lane.id);
				if (lx) out.push(`      <bpmndi:BPMNShape id="${claim(`${lx}_di`)}" bpmnElement="${lx}" isHorizontal="true">${bounds(r)}</bpmndi:BPMNShape>`);
			}
		}
		for (const n of sc.d.nodes) {
			const extra = n.kind === "subProcess" ? " isExpanded=\"false\"" : n.kind === "exclusiveGateway" ? " isMarkerVisible=\"true\"" : "";
			out.push(`      <bpmndi:BPMNShape id="${claim(`${sc.xid.get(n.id)}_di`)}" bpmnElement="${sc.xid.get(n.id)}"${extra}>${bounds(n)}</bpmndi:BPMNShape>`);
		}
		for (const f of sc.flows) {
			const fx = sc.xid.get(f.id);
			if (!emitted.has(fx)) continue;
			const pts = flowRoute(sc.d, f, idx);
			if (pts.length < 2) continue;
			out.push(`      <bpmndi:BPMNEdge id="${claim(`${fx}_di`)}" bpmnElement="${fx}">${pts.map((p) => `<di:waypoint x="${num(p.x)}" y="${num(p.y)}" />`).join("")}</bpmndi:BPMNEdge>`);
		}
		out.push("    </bpmndi:BPMNPlane>", "  </bpmndi:BPMNDiagram>");
	}
	out.push("</bpmn:definitions>");
	return out.join("\n") + "\n";
}
/** Text of an XML file: a byte order mark or the encoding in the XML declaration decides; UTF-8 otherwise. */
function decodeXml(bytes) {
	if (bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191) return new TextDecoder("utf-8").decode(bytes.subarray(3));
	if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
	if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
	let head = "";
	for (let i = 0; i < Math.min(bytes.length, 256); i++) head += String.fromCharCode(bytes[i]);
	const label = /^<\?xml[^>]*?encoding\s*=\s*["']([A-Za-z0-9._-]{1,40})["']/.exec(head)?.[1].toLowerCase();
	if (label && label !== "utf-8" && label !== "utf8") try {
		return new TextDecoder(label).decode(bytes);
	} catch {}
	return new TextDecoder("utf-8").decode(bytes);
}
var ENTITIES = {
	lt: "<",
	gt: ">",
	amp: "&",
	quot: "\"",
	apos: "'"
};
/** Minimal namespace-aware XML parser. No DTD, no external entities, no processing of PIs. */
function parseXml(src) {
	if (src.length > 67108864) throw new Error("The file is too large.");
	let i = src.charCodeAt(0) === 65279 ? 1 : 0;
	let elements = 0;
	const lineAt = (at) => src.slice(0, at).split("\n").length;
	const fail = (msg, at = i) => {
		throw new Error(`Not well-formed XML (line ${lineAt(at)}): ${msg}`);
	};
	const decode = (s, at) => s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[A-Za-z]+);/g, (_, e) => {
		if (e[0] !== "#") {
			if (!(e in ENTITIES)) fail(`unknown entity &${e};`, at);
			return ENTITIES[e];
		}
		const code = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
		if (!(code === 9 || code === 10 || code === 13 || code >= 32 && code <= 55295 || code >= 57344 && code <= 65533 || code >= 65536 && code <= 1114111)) fail("character reference to a character XML does not allow", at);
		return String.fromCodePoint(code);
	});
	const stack = [];
	let root = null;
	const NAME = /^[A-Za-z_:À-￯][\w.\-:·À-￯]*/;
	while (i < src.length) {
		const lt = src.indexOf("<", i);
		const textEnd = lt < 0 ? src.length : lt;
		if (textEnd > i) {
			const raw = src.slice(i, textEnd);
			if (stack.length) stack[stack.length - 1].el.text += decode(raw, i);
			else if (raw.trim()) fail("text outside the root element");
		}
		if (lt < 0) break;
		i = lt;
		if (src.startsWith("<?", i)) {
			const end = src.indexOf("?>", i + 2);
			if (end < 0) fail("a processing instruction is not closed");
			i = end + 2;
		} else if (src.startsWith("<!--", i)) {
			const end = src.indexOf("-->", i + 4);
			if (end < 0) fail("a comment is not closed");
			i = end + 3;
		} else if (src.startsWith("<![CDATA[", i)) {
			const end = src.indexOf("]]>", i + 9);
			if (end < 0) fail("a CDATA section is not closed");
			if (!stack.length) fail("CDATA outside the root element");
			stack[stack.length - 1].el.text += src.slice(i + 9, end);
			i = end + 3;
		} else if (src.startsWith("<!", i)) fail("DOCTYPE and entity declarations are not allowed");
		else if (src.startsWith("</", i)) {
			const m = NAME.exec(src.slice(i + 2, i + 2 + 512));
			if (!m) fail("bad closing tag");
			const top = stack.pop();
			if (!top || top.el.name !== m[0]) fail(`closing tag </${m[0]}> does not match`);
			i += 2 + m[0].length;
			while (/\s/.test(src[i] ?? "")) i++;
			if (src[i] !== ">") fail("bad closing tag");
			i++;
		} else {
			const m = NAME.exec(src.slice(i + 1, i + 1 + 512));
			if (!m) fail("bad tag");
			if (root && !stack.length) fail("more than one root element");
			if (++elements > 5e5) fail("too many elements");
			if (stack.length >= 256) fail("nested too deeply");
			const name = m[0];
			i += 1 + name.length;
			const rawAttrs = [];
			let selfClose = false;
			for (;;) {
				const ws = /^\s*/.exec(src.slice(i, i + 4096))[0].length;
				i += ws;
				if (src[i] === ">") {
					i++;
					break;
				}
				if (src.startsWith("/>", i)) {
					i += 2;
					selfClose = true;
					break;
				}
				if (!ws) fail("attributes must be separated by spaces");
				const an = NAME.exec(src.slice(i, i + 512));
				if (!an) fail("bad attribute");
				i += an[0].length;
				while (/\s/.test(src[i] ?? "")) i++;
				if (src[i] !== "=") fail(`attribute ${an[0]} has no value`);
				i++;
				while (/\s/.test(src[i] ?? "")) i++;
				const q = src[i];
				if (q !== "\"" && q !== "'") fail("attribute values must be quoted");
				const end = src.indexOf(q, i + 1);
				if (end < 0) fail("an attribute value is not closed");
				const rawVal = src.slice(i + 1, end);
				if (rawVal.includes("<")) fail("\"<\" in an attribute value");
				if (rawAttrs.some(([k]) => k === an[0])) fail(`attribute ${an[0]} appears twice`);
				if (rawAttrs.length > 256) fail("too many attributes");
				rawAttrs.push([an[0], decode(rawVal.replace(/[\t\n\r]/g, " "), i)]);
				i = end + 1;
			}
			const parentScope = stack.length ? stack[stack.length - 1].scope : /* @__PURE__ */ new Map([["xml", "http://www.w3.org/XML/1998/namespace"]]);
			let scope = parentScope;
			for (const [k, v] of rawAttrs) if (k === "xmlns" || k.startsWith("xmlns:")) {
				if (scope === parentScope) scope = new Map(parentScope);
				scope.set(k === "xmlns" ? "" : k.slice(6), v);
			}
			const colon = name.indexOf(":");
			const prefix = colon < 0 ? "" : name.slice(0, colon);
			const ns = scope.get(prefix) ?? "";
			if (prefix && !scope.has(prefix)) fail(`undeclared namespace prefix ${prefix}`);
			const el = {
				name,
				local: colon < 0 ? name : name.slice(colon + 1),
				ns,
				attrs: new Map(rawAttrs),
				children: [],
				text: ""
			};
			if (stack.length) stack[stack.length - 1].el.children.push(el);
			else root = el;
			if (!selfClose) stack.push({
				el,
				scope
			});
		}
	}
	if (stack.length) fail(`element <${stack[stack.length - 1].el.name}> is not closed`, src.length);
	if (!root) fail("no root element");
	return root;
}
var TAG_KIND = {
	startEvent: "startEvent",
	endEvent: "endEvent",
	intermediateCatchEvent: "intermediateEvent",
	intermediateThrowEvent: "intermediateEvent",
	boundaryEvent: "intermediateEvent",
	task: "task",
	userTask: "userTask",
	serviceTask: "serviceTask",
	scriptTask: "scriptTask",
	manualTask: "manualTask",
	businessRuleTask: "businessRuleTask",
	sendTask: "sendTask",
	receiveTask: "receiveTask",
	subProcess: "subProcess",
	adHocSubProcess: "subProcess",
	transaction: "subProcess",
	callActivity: "subProcess",
	exclusiveGateway: "exclusiveGateway",
	parallelGateway: "parallelGateway",
	inclusiveGateway: "inclusiveGateway",
	eventBasedGateway: "eventBasedGateway",
	complexGateway: "inclusiveGateway",
	dataObjectReference: "dataObject",
	dataStoreReference: "dataStore",
	textAnnotation: "annotation"
};
var DEF_KIND = {
	messageEventDefinition: "message",
	timerEventDefinition: "timer",
	errorEventDefinition: "error",
	signalEventDefinition: "signal",
	escalationEventDefinition: "escalation",
	conditionalEventDefinition: "conditional",
	terminateEventDefinition: "terminate",
	compensateEventDefinition: "compensation"
};
/** Elements that carry no drawing of their own, or that Open Modeler keeps elsewhere: not reported as skipped. */
var QUIET = /* @__PURE__ */ new Set([
	"laneSet",
	"participant",
	"messageFlow",
	"dataObject",
	"documentation",
	"extensionElements",
	"property",
	"ioSpecification",
	"incoming",
	"outgoing",
	"dataInputAssociation",
	"dataOutputAssociation",
	"multiInstanceLoopCharacteristics",
	"standardLoopCharacteristics",
	"auditing",
	"monitoring",
	"conversation",
	"conversationLink",
	"group",
	"category"
]);
/**
* Reads a BPMN 2.0 file into new process diagrams of `doc` (pushed to doc.processDiagrams): one
* for the file, one more for the content of each sub-process. Links written by Open Modeler (business
* processes, entities, CRUD letters) are restored by id, then by name; a business process that
* cannot be found is created.
*/
function importBpmn(doc, text, fallbackName = "Imported process") {
	const root = parseXml(text);
	if (root.local !== "definitions" || root.ns !== "http://www.omg.org/spec/BPMN/20100524/MODEL") throw new Error("Not a BPMN 2.0 file: the root element is not definitions in the BPMN 2.0 namespace.");
	const room = BPMN_LIMITS.diagrams - (doc.processDiagrams ?? []).length;
	if (room <= 0) throw new Error(`A document holds at most ${BPMN_LIMITS.diagrams} process diagrams.`);
	const notes = [];
	const bpmn = (el) => el.ns === BPMN_NS;
	const kids = (el, local) => el.children.filter((c) => c.local === local && bpmn(c));
	const kid = (el, local) => el.children.find((c) => c.local === local && bpmn(c));
	const attr = (el, n) => el.attrs.get(n);
	const all = [];
	const walk = (el) => {
		all.push(el);
		el.children.forEach(walk);
	};
	walk(root);
	const refName = (v) => (v ?? "").trim().replace(/^.*:/, "");
	const bounds = /* @__PURE__ */ new Map();
	for (const el of all) {
		if (el.local !== "BPMNShape" || el.ns !== BPMNDI_NS) continue;
		const b = el.children.find((c) => c.local === "Bounds" && c.ns === DC_NS);
		const target = refName(el.attrs.get("bpmnElement"));
		if (!b || !target || bounds.has(target)) continue;
		const r = {
			x: Number(b.attrs.get("x")),
			y: Number(b.attrs.get("y")),
			w: Number(b.attrs.get("width")),
			h: Number(b.attrs.get("height"))
		};
		if ([
			r.x,
			r.y,
			r.w,
			r.h
		].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && r.w > 0 && r.h > 0) bounds.set(target, r);
	}
	const collab = kid(root, "collaboration");
	const processEls = kids(root, "process");
	const names = new Set((doc.processDiagrams ?? []).map((d) => d.name.toLowerCase()));
	const created = [];
	const oneLine = (v) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, 255);
	const newDiagram = (name) => {
		const d = {
			id: uid(),
			name: uniqueName(oneLine(name) || fallbackName, [...names], " "),
			pools: [],
			nodes: [],
			flows: []
		};
		names.add(d.name.toLowerCase());
		created.push(d);
		return d;
	};
	const top = newDiagram(attr(root, "name") || attr(collab ?? root, "name") || attr(processEls[0] ?? root, "name") || fallbackName);
	const topDoc = (collab ? kid(collab, "documentation") : processEls.length === 1 ? kid(processEls[0], "documentation") : void 0)?.text.trim();
	if (topDoc) top.documentation = topDoc.slice(0, 2e4);
	const idOf = /* @__PURE__ */ new Map();
	const home = /* @__PURE__ */ new Map();
	const poolOfProcess = /* @__PURE__ */ new Map();
	for (const part of collab ? kids(collab, "participant") : []) {
		if (top.pools.length >= MAX_POOLS) break;
		const xid = attr(part, "id") ?? "";
		const b = bounds.get(xid) ?? {
			x: 0,
			y: top.pools.reduce((m, p) => Math.max(m, p.y + p.h + 40), 0),
			w: 900,
			h: 240
		};
		const pool = {
			id: uid(),
			name: oneLine(attr(part, "name")),
			x: b.x,
			y: b.y,
			w: Math.max(b.w, 200),
			h: Math.max(b.h, 60),
			lanes: []
		};
		top.pools.push(pool);
		if (xid) idOf.set(xid, pool.id);
		home.set(pool.id, top);
		const pref = refName(attr(part, "processRef"));
		if (pref) poolOfProcess.set(pref, pool);
	}
	const processByName = (name) => (doc.processes ?? []).find((p) => p.name.toLowerCase() === name.toLowerCase());
	const pending = [];
	const pendingData = [];
	const pendingDefaults = /* @__PURE__ */ new Map();
	let unknown = 0;
	let overLimit = 0;
	let autoPlaced = 0;
	let total = 0;
	let crossDropped = 0;
	const extOf = (el) => el.children.find((c) => c.local === "extensionElements" && bpmn(c))?.children.filter((c) => c.ns === "urn:modeler:bpmn:1") ?? [];
	const slots = /* @__PURE__ */ new Map();
	const place = (d, kind, xid) => {
		const b = bounds.get(xid);
		if (b) return b;
		autoPlaced++;
		const slot = slots.get(d) ?? {
			x: 80,
			y: 80
		};
		const m = BPMN_META[kind];
		const r = {
			x: slot.x,
			y: slot.y,
			w: m.w,
			h: m.h
		};
		slot.x += 160;
		if (slot.x > 1500) {
			slot.x = 80;
			slot.y += 140;
		}
		slots.set(d, slot);
		return r;
	};
	const readNode = (el, kind, d, depth) => {
		const xid = attr(el, "id") ?? "";
		if (!xid) return;
		if (d.nodes.length >= MAX_NODES || total >= MAX_NODES * 10) {
			overLimit++;
			return;
		}
		const r = place(d, kind, xid);
		const node = {
			id: uid(),
			kind,
			name: (kind === "annotation" ? kid(el, "text")?.text ?? "" : attr(el, "name") ?? "").slice(0, 2e3),
			x: r.x,
			y: r.y,
			w: r.w,
			h: r.h
		};
		total++;
		const label2 = node.name || xid;
		if (el.local === "intermediateThrowEvent") node.throwing = true;
		if (el.local === "boundaryEvent") notes.push(`Boundary event "${label2}" was imported as a free intermediate event.`);
		if (el.local === "callActivity") notes.push(`Call activity "${label2}" was imported as a collapsed sub-process.`);
		if (el.local === "complexGateway") notes.push(`Complex gateway "${label2}" was imported as an inclusive gateway.`);
		if (isEvent(kind)) {
			const defs = el.children.filter((c) => bpmn(c) && DEF_KIND[c.local]);
			const def = defs.find((c) => !(DEF_KIND[c.local] === "terminate" && kind !== "endEvent"));
			if (def) node.eventDef = DEF_KIND[def.local];
			if (defs.length > 1) notes.push(`Event "${label2}" has several event definitions; only the first was kept.`);
		}
		const docText = kid(el, "documentation")?.text.trim();
		if (docText) node.documentation = docText.slice(0, 2e4);
		for (const x of extOf(el)) {
			if (x.local === "process" && isActivity(kind)) {
				const ref = x.attrs.get("ref") ?? "";
				const name = (x.attrs.get("name") ?? "").trim().slice(0, 255);
				let p = (doc.processes ?? []).find((q) => q.id === ref) ?? (name ? processByName(name) : void 0);
				if (!p && name) {
					p = addProcess(doc, name);
					notes.push(`Business process "${p.name}" was created for activity "${node.name}".`);
				}
				if (p) node.processId = p.id;
			}
			if (x.local === "entity" && isData(kind)) {
				const m = doc.models.find((q) => q.id === x.attrs.get("model"));
				let e = m?.entities.find((q) => q.id === x.attrs.get("entity"));
				let mid = m?.id;
				if (!e) {
					const [mn, en] = (x.attrs.get("label") ?? "").split(" / ");
					const m2 = doc.models.find((q) => q.name === mn);
					e = m2?.entities.find((q) => q.name === en);
					mid = m2?.id;
				}
				if (e && mid && !node.entities?.some((q) => q.modelId === mid && q.entityId === e.id)) (node.entities ??= []).push({
					modelId: mid,
					entityId: e.id
				});
				else if (!e || !mid) notes.push(`Data "${node.name}": ${x.attrs.get("label") ?? "an entity"} is not in this document; the link was dropped.`);
			}
		}
		d.nodes.push(node);
		idOf.set(xid, node.id);
		home.set(node.id, d);
		for (const c of el.children) {
			if (!bpmn(c) || c.local !== "dataInputAssociation" && c.local !== "dataOutputAssociation") continue;
			const crud = extOf(c).find((x) => x.local === "crud")?.attrs.get("ops");
			if (c.local === "dataInputAssociation") for (const sr of kids(c, "sourceRef")) pendingData.push({
				owner: xid,
				dataRef: sr.text.trim(),
				input: true,
				crud
			});
			else {
				const t = kid(c, "targetRef");
				if (t) pendingData.push({
					owner: xid,
					dataRef: t.text.trim(),
					input: false,
					crud
				});
			}
		}
		const def = attr(el, "default");
		if (def) pendingDefaults.set(def, xid);
		if (kind === "subProcess" && el.children.some((c) => bpmn(c) && (TAG_KIND[c.local] || c.local === "sequenceFlow"))) {
			if (depth >= BPMN_LIMITS.depth || created.length >= room) notes.push(`The content of sub-process "${label2}" was not imported: ${depth >= BPMN_LIMITS.depth ? `more than ${BPMN_LIMITS.depth} levels deep` : `the document would pass ${BPMN_LIMITS.diagrams} diagrams`}.`);
			else {
				const child = newDiagram(node.name || "Sub-process");
				const cdoc = kid(el, "documentation")?.text.trim();
				if (cdoc) child.documentation = cdoc.slice(0, 2e4);
				node.childId = child.id;
				if (kid(el, "laneSet")) notes.push(`Lanes inside sub-process "${label2}" were not imported.`);
				readContainer(el, child, depth + 1);
			}
		}
	};
	const readContainer = (c, d, depth) => {
		for (const el of c.children) {
			if (!bpmn(el)) continue;
			const kind = TAG_KIND[el.local];
			if (kind) readNode(el, kind, d, depth);
			else if (el.local === "sequenceFlow") pending.push({
				el,
				d,
				kind: "sequence"
			});
			else if (el.local === "association") pending.push({
				el,
				d,
				kind: "association"
			});
			else if (!QUIET.has(el.local) && !DEF_KIND[el.local]) unknown++;
		}
	};
	for (const proc of processEls) {
		const pool = poolOfProcess.get(attr(proc, "id") ?? "");
		const laneSet = kid(proc, "laneSet");
		const laneEls = laneSet ? kids(laneSet, "lane") : [];
		if (pool && laneEls.length) {
			const lanes = laneEls.map((l) => ({
				name: oneLine(attr(l, "name")),
				b: bounds.get(attr(l, "id") ?? "")
			}));
			const withBounds = lanes.every((l) => l.b);
			setLanes(pool, (withBounds ? [...lanes].sort((a, b) => a.b.y - b.b.y) : lanes).map((l) => ({
				name: l.name || "Lane",
				h: withBounds ? l.b.h : pool.h / lanes.length
			})));
			if (laneEls.some((l) => kid(l, "childLaneSet"))) notes.push(`Pool "${pool.name}": nested lanes were flattened to one level.`);
		}
		if (!pool && top.pools.length) notes.push(`Process "${attr(proc, "name") ?? attr(proc, "id")}" has no pool in the collaboration; its elements were placed as drawn.`);
		readContainer(proc, top, 0);
	}
	if (collab) readContainer(collab, top, 0);
	const node = (xid) => idOf.get(refName(xid));
	const sameDiagram = (a, b, d) => home.get(a) === d && home.get(b) === d;
	const ownerOf = /* @__PURE__ */ new Map();
	for (const d of created) for (const n of d.nodes) if (n.childId) ownerOf.set(n.childId, n.id);
	let lifted = 0;
	const lift = (id, d) => {
		let cur = id;
		for (let i = 0; cur && home.get(cur) !== d && i <= BPMN_LIMITS.depth + 1; i++) cur = ownerOf.get(home.get(cur)?.id ?? "");
		return cur && home.get(cur) === d ? cur : void 0;
	};
	const xidOfFlow = /* @__PURE__ */ new Map();
	for (const p of pending) {
		const s2 = node(attr(p.el, "sourceRef") ?? "");
		const t2 = node(attr(p.el, "targetRef") ?? "");
		if (!s2 || !t2 || s2 === t2 || p.d.flows.length >= MAX_FLOWS) {
			if (p.kind === "sequence") notes.push(`Sequence flow ${attr(p.el, "id") ?? ""} was skipped: an end is missing.`);
			continue;
		}
		if (!sameDiagram(s2, t2, p.d)) {
			crossDropped++;
			continue;
		}
		const f = {
			id: uid(),
			kind: p.kind,
			sourceId: s2,
			targetId: t2
		};
		if (p.kind === "sequence") {
			const name = attr(p.el, "name");
			if (name?.trim()) f.name = name.slice(0, 1e3);
			const cond = kid(p.el, "conditionExpression")?.text.trim();
			if (cond) f.condition = cond.slice(0, 4e3);
			xidOfFlow.set(attr(p.el, "id") ?? "", f.id);
		}
		p.d.flows.push(f);
	}
	for (const [flowXid, srcXid] of pendingDefaults) {
		const id = xidOfFlow.get(flowXid);
		const f = (id ? home.get(node(srcXid) ?? "") : void 0)?.flows.find((x) => x.id === id);
		if (f && f.sourceId === node(srcXid)) {
			f.isDefault = true;
			delete f.condition;
		}
	}
	for (const el of collab ? kids(collab, "messageFlow") : []) {
		const s0 = node(attr(el, "sourceRef") ?? "");
		const t0 = node(attr(el, "targetRef") ?? "");
		const s2 = s0 && lift(s0, top);
		const t2 = t0 && lift(t0, top);
		if (!s2 || !t2 || s2 === t2 || top.flows.length >= MAX_FLOWS) {
			notes.push(`Message flow ${attr(el, "id") ?? ""} was skipped: an end is missing.`);
			continue;
		}
		if (s2 !== s0 || t2 !== t0) lifted++;
		if (top.flows.some((f) => f.kind === "message" && f.sourceId === s2 && f.targetId === t2)) continue;
		const f = {
			id: uid(),
			kind: "message",
			sourceId: s2,
			targetId: t2
		};
		const name = attr(el, "name");
		if (name?.trim()) f.name = name.slice(0, 1e3);
		top.flows.push(f);
	}
	const refOfObject = /* @__PURE__ */ new Map();
	for (const el of all) {
		if (el.local !== "dataObjectReference" || !bpmn(el)) continue;
		const obj = refName(el.attrs.get("dataObjectRef"));
		if (obj && !refOfObject.has(obj)) refOfObject.set(obj, el.attrs.get("id") ?? "");
	}
	const dataNode = (xid) => node(xid) ?? node(refOfObject.get(refName(xid)) ?? "");
	for (const p of pendingData) {
		const data = dataNode(p.dataRef);
		const d = data ? home.get(data) : void 0;
		const o0 = node(p.owner);
		const owner = o0 && d ? lift(o0, d) : void 0;
		if (!o0 || !data || !d || d.flows.length >= MAX_FLOWS) continue;
		if (!owner || !sameDiagram(owner, data, d)) {
			crossDropped++;
			continue;
		}
		if (owner !== o0) lifted++;
		const crud = normalizeOps(p.crud ?? (p.input ? "R" : "U")) || (p.input ? "R" : "U");
		const [from, to] = p.input ? [data, owner] : [owner, data];
		const same = d.flows.find((f) => f.kind === "data" && f.sourceId === from && f.targetId === to);
		if (same) same.crud = normalizeOps((same.crud ?? "") + crud);
		else d.flows.push({
			id: uid(),
			kind: "data",
			sourceId: from,
			targetId: to,
			crud
		});
	}
	if (lifted) notes.push(`${lifted} flow(s) to elements inside sub-processes were drawn to the sub-process itself.`);
	if (crossDropped) notes.push(`${crossDropped} flow(s) between a sub-process's content and the outside were not imported.`);
	if (unknown) notes.push(`${unknown} element(s) of kinds Open Modeler does not draw were skipped.`);
	if (overLimit) notes.push(`${overLimit} element(s) beyond the limit of ${MAX_NODES} per diagram were skipped.`);
	if (autoPlaced) notes.push(`${autoPlaced} element(s) had no position in the file and were laid out in rows.`);
	if (!top.nodes.length && !top.pools.length) throw new Error("The BPMN file has no process elements.");
	(doc.processDiagrams ??= []).push(...created);
	return {
		diagram: top,
		diagrams: created,
		notes
	};
}
// src/core/report.ts
var REPORT_SECTIONS = [
	{
		id: "diagrams",
		label: "Diagram of each model",
		htmlOnly: true
	},
	{
		id: "columns",
		label: "Columns / attributes"
	},
	{
		id: "keys",
		label: "Indexes and check constraints"
	},
	{
		id: "relationships",
		label: "Relationships"
	},
	{
		id: "governance",
		label: "Ownership, classification and properties"
	},
	{
		id: "ddl",
		label: "DDL of each table (physical models)",
		off: true
	},
	{
		id: "domains",
		label: "Domains"
	},
	{
		id: "glossary",
		label: "Business glossary"
	},
	{
		id: "mappings",
		label: "Source-to-target mappings"
	},
	{
		id: "processes",
		label: "Process diagrams (BPMN) and their activities"
	}
];
function reportWants(o, s) {
	return o?.sections?.[s] ?? !REPORT_SECTIONS.find((x) => x.id === s)?.off;
}
/** The models a report covers, in document order. */
var reportModels = (doc, o) => o?.modelIds ? doc.models.filter((m) => o.modelIds.includes(m.id)) : doc.models;
/**
* Self-contained HTML data dictionary report. Every model value is HTML-escaped.
* `diagrams` optionally maps model id -> SVG markup produced by this application, and
* `process:<diagram id>` -> SVG of a process diagram.
*/
function generateReport(doc, diagrams = {}, options = {}) {
	const out = [];
	const want = (sec) => reportWants(options, sec);
	const models = reportModels(doc, options);
	const title = options.title?.trim() || doc.name;
	out.push("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">", `<title>${escapeHtml(title)} - Data Dictionary</title>`, "<style>", "body{font:14px/1.45 \"Segoe UI\",system-ui,sans-serif;color:#1e293b;margin:32px;max-width:1100px}", "h1{font-size:24px;margin:0 0 4px}h2{font-size:19px;margin:36px 0 8px;border-bottom:2px solid #334155;padding-bottom:4px}", "h3{font-size:15px;margin:24px 0 6px}table{border-collapse:collapse;width:100%;margin:6px 0 12px}", "th,td{border:1px solid #cbd5e1;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9}", ".muted{color:#64748b}.diagram{overflow:auto;border:1px solid #cbd5e1;margin:8px 0;padding:8px}", "code{font-family:Consolas,monospace;font-size:13px}nav a{margin-right:12px}", ".tag{border:1px solid;border-left-width:5px;border-radius:3px;padding:0 4px;font-size:12px;white-space:nowrap}", "@page{size:A4;margin:14mm}", "@media print{body{margin:0;max-width:none;font-size:11px}nav{display:none}h2{break-before:page}h2:first-of-type{break-before:auto}", "h3{break-after:avoid}thead{display:table-header-group}tr{break-inside:avoid}.diagram{overflow:visible;border:0;padding:0}", ".diagram svg{max-width:100%;height:auto}th{background:#f1f5f9 !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}", "</style></head><body>", `<h1>${escapeHtml(title)}</h1><p class="muted">Data dictionary report &middot; ${models.length} model(s)</p>`, "<nav>");
	models.forEach((m, i) => out.push(`<a href="#m${i}">${escapeHtml(m.name)}</a>`));
	const processDiagrams = want("processes") ? processDiagramsInOrder(doc) : [];
	if (processDiagrams.length) out.push("<a href=\"#processes\">Process diagrams</a>");
	out.push("</nav>");
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	const tagHtml = (tags) => (tags ?? []).map((t) => `<span class="tag" style="border-color:${doc.tags.find((d) => d.name === t)?.color ?? "#64748b"}">${escapeHtml(t)}</span>`).join(" ");
	models.forEach((m, i) => {
		const fk = fkAttrIds(m);
		const kind = m.kind === "physical" && m.platform ? `Physical &middot; ${escapeHtml(PLATFORM_LABEL[m.platform])}` : KIND_LABEL[m.kind];
		const tables = m.entities.filter((e) => e.kind === "table");
		const views = m.entities.filter((e) => e.kind === "view");
		out.push(`<h2 id="m${i}">${escapeHtml(m.name)}</h2>`);
		out.push(`<p class="muted">${kind} &middot; ${tables.length} ${m.kind === "physical" ? "tables" : "entities"}, ${views.length} views, ${m.relationships.length} relationships</p>`);
		if (want("diagrams") && diagrams[m.id]) out.push(`<div class="diagram">${diagrams[m.id]}</div>`);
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
			if (facts.length && want("governance")) out.push(`<p class="muted">${facts.join(" &middot; ")}</p>`);
			if (e.note) out.push(`<p class="muted">${escapeHtml(e.note)}</p>`);
			if (e.kind === "view") {
				out.push(`<pre><code>${escapeHtml(e.viewSql ?? "")}</code></pre>`);
				continue;
			}
			if (want("columns")) out.push("<table><thead><tr><th>Name</th><th>Data type</th><th>Null</th><th>Key</th><th>Default</th><th>Classification</th><th>Definition</th></tr></thead>");
			for (const a of want("columns") ? e.attributes : []) {
				const key = [a.isPK ? "PK" : "", fk.has(a.id) ? "FK" : ""].filter(Boolean).join(", ");
				out.push(`<tr><td>${escapeHtml(a.name)}</td><td><code>${escapeHtml(formatType(a))}</code></td><td>${a.nullable ? "Yes" : "No"}</td><td>${key}</td><td>${escapeHtml(a.defaultValue ?? "")}</td><td>${tagHtml(a.tags)}${a.masking ? ` <span class="muted">mask: ${escapeHtml(a.masking)}</span>` : ""}</td><td>${a.termId && term.has(a.termId) ? `<i>${escapeHtml(term.get(a.termId))}</i>. ` : ""}${escapeHtml(a.definition ?? "")}</td></tr>`);
			}
			if (want("columns")) out.push("</table>");
			if (e.checks?.length && want("keys")) {
				out.push("<table><tr><th>Check constraint</th><th>Expression</th></tr>");
				for (const c of e.checks) out.push(`<tr><td>${escapeHtml(c.name)}</td><td><code>${escapeHtml(c.expression)}</code></td></tr>`);
				out.push("</table>");
			}
			if (e.indexes.length && want("keys")) {
				out.push("<table><tr><th>Index</th><th>Unique</th><th>Kind</th><th>Columns</th><th>Filter</th></tr>");
				for (const ix of e.indexes) {
					const cols = ix.attributeIds.map((id) => e.attributes.find((a) => a.id === id)?.name ?? "?").join(", ");
					out.push(`<tr><td>${escapeHtml(ix.name)}</td><td>${ix.unique ? "Yes" : "No"}</td><td>${escapeHtml(ix.kind ?? "")}</td><td>${escapeHtml(cols)}</td><td><code>${escapeHtml(ix.where ?? "")}</code></td></tr>`);
				}
				out.push("</table>");
			}
			if (want("ddl") && m.kind === "physical" && m.platform) out.push(`<pre><code>${escapeHtml(tableDDL(m.platform, e, doc.domains))}</code></pre>`);
		}
		if (m.relationships.length && want("relationships")) {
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
	if (doc.domains.length && want("domains")) {
		out.push("<h2>Domains</h2><table><tr><th>Name</th><th>Data type</th><th>Null</th><th>Default</th><th>Definition</th></tr>");
		for (const d of doc.domains) out.push(`<tr><td>${escapeHtml(d.name)}</td><td><code>${escapeHtml(formatType(d))}</code></td><td>${d.nullable ? "Yes" : "No"}</td><td>${escapeHtml(d.defaultValue ?? "")}</td><td>${escapeHtml(d.definition ?? "")}</td></tr>`);
		out.push("</table>");
	}
	if (doc.glossary.length && want("glossary")) {
		out.push("<h2>Business Glossary</h2><table><tr><th>Term</th><th>Definition</th><th>Synonyms</th><th>Steward</th></tr>");
		for (const t of doc.glossary) out.push(`<tr><td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.definition ?? "")}</td><td>${escapeHtml(t.synonyms ?? "")}</td><td>${escapeHtml(t.steward ?? "")}</td></tr>`);
		out.push("</table>");
	}
	const ids = new Set(models.map((m) => m.id));
	const mappings = want("mappings") ? validMappings(doc).filter((mp) => ids.has(mp.sourceModelId) || ids.has(mp.targetModelId)) : [];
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
	if (processDiagrams.length) {
		out.push("<h2 id=\"processes\">Process Diagrams</h2>");
		for (const d of processDiagrams) {
			out.push(`<h3>${escapeHtml(d.name)}</h3>`);
			if (d.documentation) out.push(`<p>${escapeHtml(d.documentation)}</p>`);
			out.push(`<p class="muted">BPMN 2.0 &middot; ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools</p>`);
			const svg = diagrams[`process:${d.id}`];
			if (svg) out.push(`<div class="diagram">${svg}</div>`);
			const rows = processActivities(doc, d);
			if (rows.length) {
				out.push("<table><thead><tr><th>Activity</th><th>Type</th><th>Pool / lane</th><th>Business process</th><th>Data (CRUD)</th></tr></thead>");
				for (const r of rows) out.push(`<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.type)}</td><td>${escapeHtml(r.lane)}</td><td>${escapeHtml(r.process)}</td><td>${escapeHtml(r.data)}</td></tr>`);
				out.push("</table>");
			}
		}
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
function tokenize$1(src, backslashEscapes = false) {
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
	/** At '(': column names, and those marked DESC. */
	colListOrdered() {
		const cols = [];
		const desc = [];
		if (!this.eatP("(")) return {
			cols,
			desc
		};
		while (!this.done() && !this.p(")")) {
			const id = this.ident();
			if (id !== void 0) cols.push(id);
			while (!this.done() && !this.p(",") && !this.p(")")) if (this.p("(")) this.skipParens();
			else {
				if (id !== void 0 && this.kw() === "DESC") desc.push(id);
				this.i++;
			}
			this.eatP(",");
		}
		this.eatP(")");
		return {
			cols,
			desc
		};
	}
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
			const ordered = c.colListOrdered();
			if (k === "INDEX" || k === "KEY") table.indexes.push({
				name,
				cols: ordered.cols,
				unique: false,
				desc: ordered.desc.length ? ordered.desc : void 0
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
function tableIndex(parsed) {
	if (!parsed.byName) {
		parsed.byName = /* @__PURE__ */ new Map();
		for (const t of parsed.tables) {
			const list = parsed.byName.get(keyOf(t));
			if (list) list.push(t);
			else parsed.byName.set(keyOf(t), [t]);
		}
	}
	return parsed.byName;
}
function findTable(parsed, ref) {
	const candidates = tableIndex(parsed).get(keyOf(ref)) ?? [];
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
			if (u === "DOMAIN" || u === "TYPE") {
				c.i = j + 1;
				c.eat("IF", "NOT", "EXISTS");
				const nm = c.name();
				if (!nm) return;
				if (u === "DOMAIN") c.eat("AS");
				else if (!c.eat("FROM")) return;
				const fake = {
					k: "w",
					v: "_type_",
					a: 0,
					b: 0
				};
				const tmp = {
					name: "",
					columns: [],
					indexes: [],
					fks: [],
					checks: []
				};
				parseColumn(new Cursor([fake, ...t.slice(c.i)], src), tmp);
				const col = tmp.columns[0];
				if (col?.dataType) (parsed.aliases ??= /* @__PURE__ */ new Map()).set(nm.name.toLowerCase(), {
					dataType: col.dataType,
					length: col.length,
					scale: col.scale
				});
				return;
			}
			if ([
				"DATABASE",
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
			const index = tableIndex(parsed);
			const same = (x) => (x.schema ?? "").toLowerCase() === (table.schema ?? "").toLowerCase();
			const namesakes = index.get(keyOf(table)) ?? [];
			if (namesakes.some(same)) {
				parsed.warnings.push(`Table ${table.name} is defined more than once; the last definition wins.`);
				parsed.tables = parsed.tables.filter((x) => !(keyOf(x) === keyOf(table) && same(x)));
				index.set(keyOf(table), namesakes.filter((x) => !same(x)));
			}
			parsed.tables.push(table);
			index.set(keyOf(table), [...index.get(keyOf(table)) ?? [], table]);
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
			const early = c.p("(") ? c.colListOrdered() : null;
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
			const ordered = early ?? (c.p("(") ? c.colListOrdered() : null);
			if (!ordered) return;
			const cols = ordered.cols;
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
				include,
				desc: ordered.desc.length ? ordered.desc : void 0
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
				if (c.p("(")) {
					const ordered = c.colListOrdered();
					table.indexes.push({
						name: ixName,
						cols: ordered.cols,
						unique: false,
						desc: ordered.desc.length ? ordered.desc : void 0
					});
				}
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
	const tokens = tokenize$1(src, backslashEscapes);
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
		hana: 0,
		hive: 0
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
	score.hive = 4 * count(/\b(DISABLE\s+NOVALIDATE|STORED\s+AS|ROW\s+FORMAT|ADD\s+COLUMNS)\b/gi) + count(/\bSTRING\b/gi);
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
	const entityNames = new NameSet();
	const relNames = new NameSet();
	const objectNames = new NameSet();
	if (parsed.objects.length) {
		model.objects = [];
		for (const o of parsed.objects) model.objects.push({
			id: uid(),
			kind: o.kind,
			name: objectNames.take(o.name, "_"),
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
			const alias = c.length === void 0 && c.dataType ? parsed.aliases?.get(c.dataType.toLowerCase()) : void 0;
			attributes.push({
				id: uid(),
				name: c.name,
				dataType: alias?.dataType ?? (c.dataType || "VARCHAR"),
				length: alias ? alias.length : c.length,
				scale: alias ? alias.scale : c.scale,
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
			name: entityNames.take(t.name, "_"),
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
				includeIds: ix.include?.map(attrId).filter((x) => !!x && !ids.includes(x)),
				descIds: ix.desc?.map(attrId).filter((x) => !!x)
			});
			const last = entity.indexes[entity.indexes.length - 1];
			if (!last.includeIds?.length) delete last.includeIds;
			if (!last.descIds?.length) delete last.descIds;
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
		name: entityNames.take(v.name, "_"),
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
				name: relNames.take(fk.name ?? `FK_${child.name}_${parent.name}`, "_"),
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
function fkColumns(model, r, byId) {
	const parent = byId ? byId.get(r.parentId) : model.entities.find((e) => e.id === r.parentId);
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
function validateModel(model, overrides = {}, ctx = {}) {
	const issues = [];
	const byId = new Map(model.entities.map((e) => [e.id, e]));
	const parentRels = /* @__PURE__ */ new Map();
	for (const r of model.relationships) {
		if (r.parentId === r.childId) continue;
		const list = parentRels.get(r.childId);
		if (list) list.push(r);
		else parentRels.set(r.childId, [r]);
	}
	const add = (severity, message, entityId, relId) => issues.push({
		severity,
		message,
		entityId,
		relId,
		rule: ""
	});
	const naming = ctx.naming;
	const defs = ctx.propertyDefs ?? [];
	const checkProps = (owner, props, applies, entityId) => {
		for (const def of defs) {
			if (def.appliesTo !== "both" && def.appliesTo !== applies) continue;
			const v = props?.[def.name];
			if (v === void 0 || v.trim() === "") {
				if (def.required) add("warning", `${owner} has no value for required property "${def.name}".`, entityId);
				continue;
			}
			const t = v.trim();
			if (def.type === "number" && !/^-?\d+(\.\d+)?$/.test(t)) add("warning", `${owner}: property "${def.name}" must be a number, not "${v}".`, entityId);
			if (def.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t)))) add("warning", `${owner}: property "${def.name}" must be a date (YYYY-MM-DD), not "${v}".`, entityId);
			if (def.type === "boolean" && t !== "true" && t !== "false") add("warning", `${owner}: property "${def.name}" must be true or false, not "${v}".`, entityId);
			if (def.type === "list" && def.options?.length && !def.options.includes(t)) add("warning", `${owner}: "${v}" is not an allowed value of property "${def.name}".`, entityId);
		}
	};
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
		const parentRoles = (parentRels.get(e.id) ?? []).map((r) => byId.get(r.parentId)?.role);
		if (e.role === "fact" && !parentRoles.includes("dimension")) add("warning", `Fact "${e.name}" references no dimension.`, e.id);
		if (e.role === "hub" && parentRoles.length) add("warning", `Hub "${e.name}" must not depend on other tables.`, e.id);
		if (e.role === "link" && parentRoles.filter((r) => r === "hub").length < 2) add("warning", `Link "${e.name}" should reference at least two hubs.`, e.id);
		if (e.role === "satellite" && !parentRoles.some((r) => r === "hub" || r === "link")) add("warning", `Satellite "${e.name}" must hang off a hub or a link.`, e.id);
		for (const c of e.checks ?? []) {
			if (!c.expression.trim()) add("error", `Check constraint "${c.name}" on "${e.name}" has no expression.`, e.id);
			if (platform && DIALECT[platform].checks === "none") add("warning", `Check constraint "${c.name}" on "${e.name}" is not supported on ${platform} and is left out of the DDL.`, e.id);
		}
		if (!e.definition?.trim()) add("info", `${noun} "${e.name}" has no definition.`, e.id);
		if (defs.length) {
			checkProps(`${noun} "${e.name}"`, e.props, "entity", e.id);
			for (const a of e.attributes) checkProps(`"${e.name}.${a.name}"`, a.props, "attribute", e.id);
		}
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
		const parent = byId.get(r.parentId);
		const child = byId.get(r.childId);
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
			const child = byId.get(r.childId);
			const cols = fkColumns(model, r, byId);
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
						const names = cycle.map((id) => byId.get(id)?.name ?? "?");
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
	const roleNames = /* @__PURE__ */ new Set();
	for (const r of model.roles ?? []) {
		if (roleNames.has(r.name.toLowerCase())) add("error", `Duplicate role name "${r.name}".`);
		roleNames.add(r.name.toLowerCase());
		if (!r.privileges.length) add("info", `Role "${r.name}" has no privileges.`);
	}
	for (const g of model.groups ?? []) if (!g.entityIds.length) add("info", `Business data object "${g.name}" has no members.`);
	for (const c of model.clusters ?? []) {
		const sup = byId.get(c.supertypeId);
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
function generateDocx(doc, generatedAt = "", options = {}) {
	const body = [];
	const want = (sec) => reportWants(options, sec);
	const models = reportModels(doc, options);
	const mono = "<w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/>";
	body.push(para(options.title?.trim() || doc.name, "Title"));
	body.push(para(`Data dictionary${generatedAt ? " · " + generatedAt : ""} · ${models.length} model(s)`, "Subtle"));
	const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
	for (const m of models) {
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
			if (facts.length && want("governance")) body.push(para(facts.join(" · "), "Subtle"));
			if (e.kind === "view") {
				body.push(para(e.viewSql ?? "", void 0, mono));
				continue;
			}
			if (want("columns")) body.push(table([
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
			if (e.checks?.length && want("keys")) body.push(table(["Check constraint", "Expression"], e.checks.map((c) => [c.name, c.expression]), [3e3, 6500]));
			if (e.indexes.length && want("keys")) body.push(table([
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
			if (want("ddl") && m.kind === "physical" && m.platform) for (const line of tableDDL(m.platform, e, doc.domains).trimEnd().split("\n")) body.push(para(line, void 0, mono));
		}
		if (m.relationships.length && want("relationships")) {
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
	if (doc.domains.length && want("domains")) {
		body.push(para("Domains", "Heading1"));
		body.push(table([
			"Name",
			"Data type",
			"Null",
			"Default",
			"Allowed values / rule",
			"Definition"
		], doc.domains.map((dm) => [
			dm.name,
			formatType(dm),
			dm.nullable ? "Yes" : "No",
			dm.defaultValue ?? "",
			[dm.values?.join(", "), dm.rule].filter(Boolean).join("; "),
			dm.definition ?? ""
		]), [
			1700,
			1400,
			600,
			1100,
			2e3,
			2700
		]));
	}
	if (doc.glossary.length && want("glossary")) {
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
	const ids = new Set(models.map((m) => m.id));
	const mappings = want("mappings") ? validMappings(doc).filter((mp) => ids.has(mp.sourceModelId) || ids.has(mp.targetModelId)) : [];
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
	const processDiagrams = want("processes") ? processDiagramsInOrder(doc) : [];
	if (processDiagrams.length) {
		body.push(para("Process Diagrams", "Heading1"));
		for (const d of processDiagrams) {
			body.push(para(d.name, "Heading2"));
			if (d.documentation) body.push(para(d.documentation));
			body.push(para(`BPMN 2.0 · ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools`, "Subtle"));
			const rows = processActivities(doc, d);
			if (rows.length) body.push(table([
				"Activity",
				"Type",
				"Pool / lane",
				"Business process",
				"Data (CRUD)"
			], rows.map((r) => [
				r.name,
				r.type,
				r.lane,
				r.process,
				r.data
			]), [
				2200,
				1400,
				1900,
				1800,
				2300
			]));
		}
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
// src/core/parquet.ts
var TRUNCATED = "The Parquet footer is damaged or cut short.";
var MAX_NESTING = 64;
var MAX_ELEMENTS = 2e5;
var T_STOP = 0;
var T_TRUE = 1;
var T_FALSE = 2;
var T_I8 = 3;
var T_I16 = 4;
var T_I32 = 5;
var T_I64 = 6;
var T_DOUBLE = 7;
var T_BINARY = 8;
var T_LIST = 9;
var T_SET = 10;
var T_MAP = 11;
var T_STRUCT = 12;
var CompactReader = class {
	buf;
	pos = 0;
	constructor(buf) {
		this.buf = buf;
	}
	get left() {
		return this.buf.length - this.pos;
	}
	byte() {
		if (this.pos >= this.buf.length) throw new Error(TRUNCATED);
		return this.buf[this.pos++];
	}
	/** Unsigned LEB128 varint up to 2^53. */
	uvarint() {
		let result = 0;
		let mul = 1;
		for (let i = 0; i < 8; i++) {
			const b = this.byte();
			result += (b & 127) * mul;
			if (!(b & 128)) return result;
			mul *= 128;
		}
		throw new Error("The Parquet footer holds a number that is too large.");
	}
	uvarint64() {
		let result = 0n;
		let shift = 0n;
		for (let i = 0; i < 10; i++) {
			const b = this.byte();
			result |= BigInt(b & 127) << shift;
			if (!(b & 128)) return result;
			shift += 7n;
		}
		throw new Error("The Parquet footer holds a number that is too large.");
	}
	/** Zigzag i16/i32. */
	int() {
		const n = this.uvarint();
		if (n > 0xffffffff) throw new Error("The Parquet footer holds a number that is too large.");
		return n % 2 === 0 ? n / 2 : -(n + 1) / 2;
	}
	long() {
		const n = this.uvarint64();
		return n >> 1n ^ -(n & 1n);
	}
	binary() {
		const len = this.uvarint();
		if (len > this.left) throw new Error(TRUNCATED);
		const out = this.buf.subarray(this.pos, this.pos + len);
		this.pos += len;
		return out;
	}
	string(max = 4096) {
		const bytes = this.binary();
		return new TextDecoder("utf-8").decode(bytes.length > max * 4 ? bytes.subarray(0, max * 4) : bytes).slice(0, max);
	}
	/** List or set header. Every element takes at least one byte, so the size is bounded by the bytes left. */
	listHeader() {
		const b = this.byte();
		let size = b >> 4;
		const type = b & 15;
		if (size === 15) size = this.uvarint();
		if (size > this.left) throw new Error(TRUNCATED);
		return {
			size,
			type
		};
	}
	/** Field header inside a struct; null at the end of the struct. */
	field(last) {
		const b = this.byte();
		if (b === T_STOP) return null;
		const type = b & 15;
		const delta = b >> 4;
		return {
			id: delta ? last + delta : this.int(),
			type
		};
	}
	bool(type) {
		if (type === T_TRUE) return true;
		if (type === T_FALSE) return false;
		throw new Error("The Parquet footer is not valid: a flag has the wrong type.");
	}
	skip(type, depth, inContainer = false) {
		if (depth > MAX_NESTING) throw new Error("The Parquet footer is nested too deeply.");
		switch (type) {
			case T_TRUE:
			case T_FALSE:
				if (inContainer) this.byte();
				return;
			case T_I8:
				this.byte();
				return;
			case T_I16:
			case T_I32:
			case T_I64:
				this.uvarint64();
				return;
			case T_DOUBLE:
				if (this.left < 8) throw new Error(TRUNCATED);
				this.pos += 8;
				return;
			case T_BINARY:
				this.binary();
				return;
			case T_LIST:
			case T_SET: {
				const { size, type: el } = this.listHeader();
				for (let i = 0; i < size; i++) this.skip(el, depth + 1, true);
				return;
			}
			case T_MAP: {
				const size = this.uvarint();
				if (size === 0) return;
				if (size * 2 > this.left) throw new Error(TRUNCATED);
				const kv = this.byte();
				for (let i = 0; i < size; i++) {
					this.skip(kv >> 4, depth + 1, true);
					this.skip(kv & 15, depth + 1, true);
				}
				return;
			}
			case T_STRUCT: {
				let last = 0;
				for (let f = this.field(last); f; f = this.field(last)) {
					this.skip(f.type, depth + 1);
					last = f.id;
				}
				return;
			}
			default: throw new Error("The Parquet footer is not valid: unknown value type.");
		}
	}
	/** Reads a struct, handing every field to `on`; fields `on` does not consume must be skipped by it returning false. */
	struct(depth, on) {
		if (depth > MAX_NESTING) throw new Error("The Parquet footer is nested too deeply.");
		let last = 0;
		for (let f = this.field(last); f; f = this.field(last)) {
			if (!on(f.id, f.type)) this.skip(f.type, depth + 1);
			last = f.id;
		}
	}
};
var TIME_UNITS = {
	1: "MILLIS",
	2: "MICROS",
	3: "NANOS"
};
var LOGICAL_KINDS = {
	1: "STRING",
	2: "MAP",
	3: "LIST",
	4: "ENUM",
	5: "DECIMAL",
	6: "DATE",
	7: "TIME",
	8: "TIMESTAMP",
	10: "INTEGER",
	11: "UNKNOWN",
	12: "JSON",
	13: "BSON",
	14: "UUID",
	15: "FLOAT16"
};
function readTimeUnit(r, depth) {
	let unit;
	r.struct(depth, (id, type) => {
		if (type !== T_STRUCT) return false;
		unit = TIME_UNITS[id];
		r.skip(T_STRUCT, depth + 1);
		return true;
	});
	return unit;
}
function readLogical(r, depth) {
	let out = { kind: "OTHER" };
	r.struct(depth, (id, type) => {
		if (type !== T_STRUCT) return false;
		const kind = LOGICAL_KINDS[id] ?? "OTHER";
		const lt = { kind };
		r.struct(depth + 1, (fid, ftype) => {
			if (kind === "DECIMAL" && ftype === T_I32 && (fid === 1 || fid === 2)) {
				const v = r.int();
				if (fid === 1) lt.scale = v;
				else lt.precision = v;
				return true;
			}
			if ((kind === "TIME" || kind === "TIMESTAMP") && fid === 1 && (ftype === T_TRUE || ftype === T_FALSE)) {
				lt.utc = r.bool(ftype);
				return true;
			}
			if ((kind === "TIME" || kind === "TIMESTAMP") && fid === 2 && ftype === T_STRUCT) {
				lt.unit = readTimeUnit(r, depth + 2);
				return true;
			}
			if (kind === "INTEGER" && fid === 1 && ftype === T_I8) {
				const b = r.byte();
				lt.bitWidth = b > 127 ? b - 256 : b;
				return true;
			}
			if (kind === "INTEGER" && fid === 2 && (ftype === T_TRUE || ftype === T_FALSE)) {
				lt.signed = r.bool(ftype);
				return true;
			}
			return false;
		});
		out = lt;
		return true;
	});
	return out;
}
function readElement(r, depth) {
	const el = { name: "" };
	r.struct(depth, (id, type) => {
		const isInt = type === T_I32;
		switch (id) {
			case 1:
				if (!isInt) return false;
				el.type = r.int();
				return true;
			case 2:
				if (!isInt) return false;
				el.typeLength = r.int();
				return true;
			case 3:
				if (!isInt) return false;
				el.repetition = r.int();
				return true;
			case 4:
				if (type !== T_BINARY) return false;
				el.name = r.string(1024);
				return true;
			case 5:
				if (!isInt) return false;
				el.numChildren = r.int();
				return true;
			case 6:
				if (!isInt) return false;
				el.convertedType = r.int();
				return true;
			case 7:
				if (!isInt) return false;
				el.scale = r.int();
				return true;
			case 8:
				if (!isInt) return false;
				el.precision = r.int();
				return true;
			case 10:
				if (type !== T_STRUCT) return false;
				el.logical = readLogical(r, depth + 1);
				return true;
			default: return false;
		}
	});
	return el;
}
/** Decodes FileMetaData. Row groups and column statistics are skipped without being kept. */
function decodeFileMetaData(bytes) {
	const r = new CompactReader(bytes);
	let version = 0;
	let numRows = 0n;
	let createdBy;
	const elements = [];
	const keyValues = [];
	let sawSchema = false;
	r.struct(0, (id, type) => {
		if (id === 1 && type === T_I32) {
			version = r.int();
			return true;
		}
		if (id === 2 && type === T_LIST) {
			sawSchema = true;
			const { size, type: el } = r.listHeader();
			if (el !== T_STRUCT) throw new Error("The Parquet footer is not valid: the schema is not a list of elements.");
			if (size > MAX_ELEMENTS) throw new Error(`The Parquet schema has ${size} elements; the limit is ${MAX_ELEMENTS}.`);
			for (let i = 0; i < size; i++) elements.push(readElement(r, 1));
			return true;
		}
		if (id === 3 && type === T_I64) {
			numRows = r.long();
			return true;
		}
		if (id === 5 && type === T_LIST) {
			const { size, type: el } = r.listHeader();
			for (let i = 0; i < size; i++) {
				if (el !== T_STRUCT) {
					r.skip(el, 1, true);
					continue;
				}
				const kv = { key: "" };
				r.struct(1, (fid, ftype) => {
					if (ftype !== T_BINARY || fid !== 1 && fid !== 2) return false;
					if (fid === 1) kv.key = r.string(1024);
					else kv.value = r.string(1 << 20);
					return true;
				});
				if (keyValues.length < 1e3) keyValues.push(kv);
			}
			return true;
		}
		if (id === 6 && type === T_BINARY) {
			createdBy = r.string(512);
			return true;
		}
		return false;
	});
	if (!sawSchema || !elements.length) throw new Error("The Parquet footer has no schema.");
	return {
		version,
		numRows,
		createdBy,
		root: buildTree(elements),
		keyValues
	};
}
function buildTree(elements) {
	let i = 0;
	const take = (depth) => {
		if (depth > MAX_NESTING) throw new Error("The Parquet schema is nested too deeply.");
		if (i >= elements.length) throw new Error("The Parquet schema is not valid: a group has fewer children than it declares.");
		const el = elements[i++];
		const node = {
			el,
			children: []
		};
		const n = el.numChildren ?? 0;
		if (n < 0 || n > elements.length - i) throw new Error("The Parquet schema is not valid: a group declares more children than the file holds.");
		for (let c = 0; c < n; c++) node.children.push(take(depth + 1));
		return node;
	};
	const root = take(0);
	if (i !== elements.length) throw new Error("The Parquet schema is not valid: elements are left over after the root group.");
	return root;
}
var MAGIC = [
	80,
	65,
	82,
	49
];
var MAGIC_ENCRYPTED = [
	80,
	65,
	82,
	69
];
var endsWith = (bytes, magic) => bytes.length >= 4 && magic.every((b, k) => bytes[bytes.length - 4 + k] === b);
/** Footer length from the last 8 bytes of a Parquet file (4-byte length, then "PAR1"). */
function parquetFooterLength(tail) {
	if (tail.length < 8) throw new Error("This is not a Parquet file: it is too short.");
	if (endsWith(tail, MAGIC_ENCRYPTED)) throw new Error("This Parquet file has an encrypted footer; its schema cannot be read without the key.");
	if (!endsWith(tail, MAGIC)) throw new Error("This is not a Parquet file: the \"PAR1\" marker is missing at its end.");
	const at = tail.length - 8;
	const len = tail[at] | tail[at + 1] << 8 | tail[at + 2] << 16 | tail[at + 3] << 24;
	if (len <= 0) throw new Error("This is not a Parquet file: the footer length is not valid.");
	return len >>> 0;
}
/**
* Reads the schema of a Parquet file. `bytes` is the whole file, or at least its last
* footer length + 8 bytes.
*/
function readParquetMeta(bytes) {
	const len = parquetFooterLength(bytes);
	if (len + 8 > bytes.length) throw new Error("The Parquet footer is cut short: the file is incomplete.");
	return decodeFileMetaData(bytes.subarray(bytes.length - 8 - len, bytes.length - 8));
}
// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = Symbol.for("yaml.alias");
var DOC = Symbol.for("yaml.document");
var MAP = Symbol.for("yaml.map");
var PAIR = Symbol.for("yaml.pair");
var SCALAR$1 = Symbol.for("yaml.scalar");
var SEQ = Symbol.for("yaml.seq");
var NODE_TYPE = Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap$1 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR$1;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
	if (node && typeof node === "object") switch (node[NODE_TYPE]) {
		case MAP:
		case SEQ: return true;
	}
	return false;
}
function isNode(node) {
	if (node && typeof node === "object") switch (node[NODE_TYPE]) {
		case ALIAS:
		case MAP:
		case SCALAR$1:
		case SEQ: return true;
	}
	return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
// node_modules/yaml/browser/dist/visit.js
var BREAK$1 = Symbol("break visit");
var SKIP$1 = Symbol("skip children");
var REMOVE$1 = Symbol("remove node");
/**
* Apply a visitor to an AST node or document.
*
* Walks through the tree (depth-first) starting from `node`, calling a
* `visitor` function with three arguments:
*   - `key`: For sequence values and map `Pair`, the node's index in the
*     collection. Within a `Pair`, `'key'` or `'value'`, correspondingly.
*     `null` for the root node.
*   - `node`: The current node.
*   - `path`: The ancestry of the current node.
*
* The return value of the visitor may be used to control the traversal:
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this node, continue with next
*     sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current node, then continue with the next one
*   - `Node`: Replace the current node, then continue by visiting it
*   - `number`: While iterating the items of a sequence or map, set the index
*     of the next step. This is useful especially if the index of the current
*     node has changed.
*
* If `visitor` is a single function, it will be called with all values
* encountered in the tree, including e.g. `null` values. Alternatively,
* separate visitor functions may be defined for each `Map`, `Pair`, `Seq`,
* `Alias` and `Scalar` node. To define the same visitor function for more than
* one node type, use the `Collection` (map and seq), `Value` (map, seq & scalar)
* and `Node` (alias, map, seq & scalar) targets. Of all these, only the most
* specific defined one will be used for each node.
*/
function visit$1(node, visitor) {
	const visitor_ = initVisitor(visitor);
	if (isDocument(node)) {
		if (visit_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE$1) node.contents = null;
	} else visit_(null, node, visitor_, Object.freeze([]));
}
/** Terminate visit traversal completely */
visit$1.BREAK = BREAK$1;
/** Do not visit the children of the current node */
visit$1.SKIP = SKIP$1;
/** Remove the current node */
visit$1.REMOVE = REMOVE$1;
function visit_(key, node, visitor, path) {
	const ctrl = callVisitor(key, node, visitor, path);
	if (isNode(ctrl) || isPair(ctrl)) {
		replaceNode(key, path, ctrl);
		return visit_(key, ctrl, visitor, path);
	}
	if (typeof ctrl !== "symbol") {
		if (isCollection(node)) {
			path = Object.freeze(path.concat(node));
			for (let i = 0; i < node.items.length; ++i) {
				const ci = visit_(i, node.items[i], visitor, path);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK$1) return BREAK$1;
				else if (ci === REMOVE$1) {
					node.items.splice(i, 1);
					i -= 1;
				}
			}
		} else if (isPair(node)) {
			path = Object.freeze(path.concat(node));
			const ck = visit_("key", node.key, visitor, path);
			if (ck === BREAK$1) return BREAK$1;
			else if (ck === REMOVE$1) node.key = null;
			const cv = visit_("value", node.value, visitor, path);
			if (cv === BREAK$1) return BREAK$1;
			else if (cv === REMOVE$1) node.value = null;
		}
	}
	return ctrl;
}
/**
* Apply an async visitor to an AST node or document.
*
* Walks through the tree (depth-first) starting from `node`, calling a
* `visitor` function with three arguments:
*   - `key`: For sequence values and map `Pair`, the node's index in the
*     collection. Within a `Pair`, `'key'` or `'value'`, correspondingly.
*     `null` for the root node.
*   - `node`: The current node.
*   - `path`: The ancestry of the current node.
*
* The return value of the visitor may be used to control the traversal:
*   - `Promise`: Must resolve to one of the following values
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this node, continue with next
*     sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current node, then continue with the next one
*   - `Node`: Replace the current node, then continue by visiting it
*   - `number`: While iterating the items of a sequence or map, set the index
*     of the next step. This is useful especially if the index of the current
*     node has changed.
*
* If `visitor` is a single function, it will be called with all values
* encountered in the tree, including e.g. `null` values. Alternatively,
* separate visitor functions may be defined for each `Map`, `Pair`, `Seq`,
* `Alias` and `Scalar` node. To define the same visitor function for more than
* one node type, use the `Collection` (map and seq), `Value` (map, seq & scalar)
* and `Node` (alias, map, seq & scalar) targets. Of all these, only the most
* specific defined one will be used for each node.
*/
async function visitAsync(node, visitor) {
	const visitor_ = initVisitor(visitor);
	if (isDocument(node)) {
		if (await visitAsync_(null, node.contents, visitor_, Object.freeze([node])) === REMOVE$1) node.contents = null;
	} else await visitAsync_(null, node, visitor_, Object.freeze([]));
}
/** Terminate visit traversal completely */
visitAsync.BREAK = BREAK$1;
/** Do not visit the children of the current node */
visitAsync.SKIP = SKIP$1;
/** Remove the current node */
visitAsync.REMOVE = REMOVE$1;
async function visitAsync_(key, node, visitor, path) {
	const ctrl = await callVisitor(key, node, visitor, path);
	if (isNode(ctrl) || isPair(ctrl)) {
		replaceNode(key, path, ctrl);
		return visitAsync_(key, ctrl, visitor, path);
	}
	if (typeof ctrl !== "symbol") {
		if (isCollection(node)) {
			path = Object.freeze(path.concat(node));
			for (let i = 0; i < node.items.length; ++i) {
				const ci = await visitAsync_(i, node.items[i], visitor, path);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK$1) return BREAK$1;
				else if (ci === REMOVE$1) {
					node.items.splice(i, 1);
					i -= 1;
				}
			}
		} else if (isPair(node)) {
			path = Object.freeze(path.concat(node));
			const ck = await visitAsync_("key", node.key, visitor, path);
			if (ck === BREAK$1) return BREAK$1;
			else if (ck === REMOVE$1) node.key = null;
			const cv = await visitAsync_("value", node.value, visitor, path);
			if (cv === BREAK$1) return BREAK$1;
			else if (cv === REMOVE$1) node.value = null;
		}
	}
	return ctrl;
}
function initVisitor(visitor) {
	if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) return Object.assign({
		Alias: visitor.Node,
		Map: visitor.Node,
		Scalar: visitor.Node,
		Seq: visitor.Node
	}, visitor.Value && {
		Map: visitor.Value,
		Scalar: visitor.Value,
		Seq: visitor.Value
	}, visitor.Collection && {
		Map: visitor.Collection,
		Seq: visitor.Collection
	}, visitor);
	return visitor;
}
function callVisitor(key, node, visitor, path) {
	if (typeof visitor === "function") return visitor(key, node, path);
	if (isMap$1(node)) return visitor.Map?.(key, node, path);
	if (isSeq(node)) return visitor.Seq?.(key, node, path);
	if (isPair(node)) return visitor.Pair?.(key, node, path);
	if (isScalar(node)) return visitor.Scalar?.(key, node, path);
	if (isAlias(node)) return visitor.Alias?.(key, node, path);
}
function replaceNode(key, path, node) {
	const parent = path[path.length - 1];
	if (isCollection(parent)) parent.items[key] = node;
	else if (isPair(parent)) {
		if (key === "key") parent.key = node;
		else parent.value = node;
	} else if (isDocument(parent)) parent.contents = node;
	else {
		const pt = isAlias(parent) ? "alias" : "scalar";
		throw new Error(`Cannot replace node with ${pt} parent`);
	}
}
// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
};
var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class Directives {
	constructor(yaml, tags) {
		/**
		* The directives-end/doc-start marker `---`. If `null`, a marker may still be
		* included in the document's stringified representation.
		*/
		this.docStart = null;
		/** The doc-end marker `...`.  */
		this.docEnd = false;
		this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
		this.tags = Object.assign({}, Directives.defaultTags, tags);
	}
	clone() {
		const copy = new Directives(this.yaml, this.tags);
		copy.docStart = this.docStart;
		return copy;
	}
	/**
	* During parsing, get a Directives instance for the current document and
	* update the stream state according to the current version's spec.
	*/
	atDocument() {
		const res = new Directives(this.yaml, this.tags);
		switch (this.yaml.version) {
			case "1.1":
				this.atNextDocument = true;
				break;
			case "1.2":
				this.atNextDocument = false;
				this.yaml = {
					explicit: Directives.defaultYaml.explicit,
					version: "1.2"
				};
				this.tags = Object.assign({}, Directives.defaultTags);
		}
		return res;
	}
	/**
	* @param onError - May be called even if the action was successful
	* @returns `true` on success
	*/
	add(line, onError) {
		if (this.atNextDocument) {
			this.yaml = {
				explicit: Directives.defaultYaml.explicit,
				version: "1.1"
			};
			this.tags = Object.assign({}, Directives.defaultTags);
			this.atNextDocument = false;
		}
		const parts = line.trim().split(/[ \t]+/);
		const name = parts.shift();
		switch (name) {
			case "%TAG": {
				if (parts.length !== 2) {
					onError(0, "%TAG directive should contain exactly two parts");
					if (parts.length < 2) return false;
				}
				const [handle, prefix] = parts;
				this.tags[handle] = prefix;
				return true;
			}
			case "%YAML": {
				this.yaml.explicit = true;
				if (parts.length !== 1) {
					onError(0, "%YAML directive should contain exactly one part");
					return false;
				}
				const [version] = parts;
				if (version === "1.1" || version === "1.2") {
					this.yaml.version = version;
					return true;
				} else {
					const isValid = /^\d+\.\d+$/.test(version);
					onError(6, `Unsupported YAML version ${version}`, isValid);
					return false;
				}
			}
			default:
				onError(0, `Unknown directive ${name}`, true);
				return false;
		}
	}
	/**
	* Resolves a tag, matching handles to those defined in %TAG directives.
	*
	* @returns Resolved tag, which may also be the non-specific tag `'!'` or a
	*   `'!local'` tag, or `null` if unresolvable.
	*/
	tagName(source, onError) {
		if (source === "!") return "!";
		if (source[0] !== "!") {
			onError(`Not a valid tag: ${source}`);
			return null;
		}
		if (source[1] === "<") {
			const verbatim = source.slice(2, -1);
			if (verbatim === "!" || verbatim === "!!") {
				onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
				return null;
			}
			if (source[source.length - 1] !== ">") onError("Verbatim tags must end with a >");
			return verbatim;
		}
		const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
		if (!suffix) onError(`The ${source} tag has no suffix`);
		const prefix = this.tags[handle];
		if (prefix) try {
			return prefix + decodeURIComponent(suffix);
		} catch (error) {
			onError(String(error));
			return null;
		}
		if (handle === "!") return source;
		onError(`Could not resolve tag: ${source}`);
		return null;
	}
	/**
	* Given a fully resolved tag, returns its printable string form,
	* taking into account current tag prefixes and defaults.
	*/
	tagString(tag) {
		for (const [handle, prefix] of Object.entries(this.tags)) if (tag.startsWith(prefix)) return handle + escapeTagName(tag.substring(prefix.length));
		return tag[0] === "!" ? tag : `!<${tag}>`;
	}
	toString(doc) {
		const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
		const tagEntries = Object.entries(this.tags);
		let tagNames;
		if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
			const tags = {};
			visit$1(doc.contents, (_key, node) => {
				if (isNode(node) && node.tag) tags[node.tag] = true;
			});
			tagNames = Object.keys(tags);
		} else tagNames = [];
		for (const [handle, prefix] of tagEntries) {
			if (handle === "!!" && prefix === "tag:yaml.org,2002:") continue;
			if (!doc || tagNames.some((tn) => tn.startsWith(prefix))) lines.push(`%TAG ${handle} ${prefix}`);
		}
		return lines.join("\n");
	}
};
Directives.defaultYaml = {
	explicit: false,
	version: "1.2"
};
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
// node_modules/yaml/browser/dist/doc/anchors.js
/**
* Verify that the input string is a valid anchor.
*
* Will throw on errors.
*/
function anchorIsValid(anchor) {
	if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
		const msg = `Anchor must not contain whitespace or control characters: ${JSON.stringify(anchor)}`;
		throw new Error(msg);
	}
	return true;
}
function anchorNames(root) {
	const anchors = /* @__PURE__ */ new Set();
	visit$1(root, { Value(_key, node) {
		if (node.anchor) anchors.add(node.anchor);
	} });
	return anchors;
}
/** Find a new anchor name with the given `prefix` and a one-indexed suffix. */
function findNewAnchor(prefix, exclude) {
	for (let i = 1;; ++i) {
		const name = `${prefix}${i}`;
		if (!exclude.has(name)) return name;
	}
}
function createNodeAnchors(doc, prefix) {
	const aliasObjects = [];
	const sourceObjects = /* @__PURE__ */ new Map();
	let prevAnchors = null;
	return {
		onAnchor: (source) => {
			aliasObjects.push(source);
			prevAnchors ?? (prevAnchors = anchorNames(doc));
			const anchor = findNewAnchor(prefix, prevAnchors);
			prevAnchors.add(anchor);
			return anchor;
		},
		/**
		* With circular references, the source node is only resolved after all
		* of its child nodes are. This is why anchors are set only after all of
		* the nodes have been created.
		*/
		setAnchors: () => {
			for (const source of aliasObjects) {
				const ref = sourceObjects.get(source);
				if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) ref.node.anchor = ref.anchor;
				else {
					const error = /* @__PURE__ */ new Error("Failed to resolve repeated object (this should not happen)");
					error.source = source;
					throw error;
				}
			}
		},
		sourceObjects
	};
}
// node_modules/yaml/browser/dist/doc/applyReviver.js
/**
* Applies the JSON.parse reviver algorithm as defined in the ECMA-262 spec,
* in section 24.5.1.1 "Runtime Semantics: InternalizeJSONProperty" of the
* 2021 edition: https://tc39.es/ecma262/#sec-json.parse
*
* Includes extensions for handling Map and Set objects.
*/
function applyReviver(reviver, obj, key, val) {
	if (val && typeof val === "object") {
		if (Array.isArray(val)) for (let i = 0, len = val.length; i < len; ++i) {
			const v0 = val[i];
			const v1 = applyReviver(reviver, val, String(i), v0);
			if (v1 === void 0) delete val[i];
			else if (v1 !== v0) val[i] = v1;
		}
		else if (val instanceof Map) for (const k of Array.from(val.keys())) {
			const v0 = val.get(k);
			const v1 = applyReviver(reviver, val, k, v0);
			if (v1 === void 0) val.delete(k);
			else if (v1 !== v0) val.set(k, v1);
		}
		else if (val instanceof Set) for (const v0 of Array.from(val)) {
			const v1 = applyReviver(reviver, val, v0, v0);
			if (v1 === void 0) val.delete(v0);
			else if (v1 !== v0) {
				val.delete(v0);
				val.add(v1);
			}
		}
		else for (const [k, v0] of Object.entries(val)) {
			const v1 = applyReviver(reviver, val, k, v0);
			if (v1 === void 0) delete val[k];
			else if (v1 !== v0) val[k] = v1;
		}
	}
	return reviver.call(obj, key, val);
}
// node_modules/yaml/browser/dist/nodes/toJS.js
/**
* Recursively convert any node or its contents to native JavaScript
*
* @param value - The input value
* @param arg - If `value` defines a `toJSON()` method, use this
*   as its first argument
* @param ctx - Conversion context, originally set in Document#toJS(). If
*   `{ keep: true }` is not set, output should be suitable for JSON
*   stringification.
*/
function toJS(value, arg, ctx) {
	if (Array.isArray(value)) return value.map((v, i) => toJS(v, String(i), ctx));
	if (value && typeof value.toJSON === "function") {
		if (!ctx || !hasAnchor(value)) return value.toJSON(arg, ctx);
		const data = {
			aliasCount: 0,
			count: 1,
			res: void 0
		};
		ctx.anchors.set(value, data);
		ctx.onCreate = (res) => {
			data.res = res;
			delete ctx.onCreate;
		};
		const res = value.toJSON(arg, ctx);
		if (ctx.onCreate) ctx.onCreate(res);
		return res;
	}
	if (typeof value === "bigint" && !ctx?.keep) return Number(value);
	return value;
}
// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
	constructor(type) {
		Object.defineProperty(this, NODE_TYPE, { value: type });
	}
	/** Create a copy of this node.  */
	clone() {
		const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/** A plain JavaScript representation of this node. */
	toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
		if (!isDocument(doc)) throw new TypeError("A document argument is required");
		const ctx = {
			anchors: /* @__PURE__ */ new Map(),
			doc,
			keep: true,
			mapAsMap: mapAsMap === true,
			mapKeyWarned: false,
			maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
		};
		const res = toJS(this, "", ctx);
		if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
		return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
	}
};
// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
	constructor(source) {
		super(ALIAS);
		this.source = source;
		Object.defineProperty(this, "tag", { set() {
			throw new Error("Alias nodes cannot have tags");
		} });
	}
	/**
	* Resolve the value of this alias within `doc`, finding the last
	* instance of the `source` anchor before this node.
	*/
	resolve(doc, ctx) {
		if (ctx?.maxAliasCount === 0) throw new ReferenceError("Alias resolution is disabled");
		let nodes;
		if (ctx?.aliasResolveCache) nodes = ctx.aliasResolveCache;
		else {
			nodes = [];
			visit$1(doc, { Node: (_key, node) => {
				if (isAlias(node) || hasAnchor(node)) nodes.push(node);
			} });
			if (ctx) ctx.aliasResolveCache = nodes;
		}
		let found = void 0;
		for (const node of nodes) {
			if (node === this) break;
			if (node.anchor === this.source) found = node;
		}
		if (found && ctx) {
			const { anchors, doc, maxAliasCount } = ctx;
			let data = anchors.get(found);
			if (!data) {
				toJS(found, null, ctx);
				data = anchors.get(found);
			}
			/* istanbul ignore if */
			if (data?.res === void 0) throw new ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (maxAliasCount >= 0) {
				data.count += 1;
				if (data.aliasCount === 0) data.aliasCount = getAliasCount(doc, found, anchors);
				if (data.count * data.aliasCount > maxAliasCount) throw new ReferenceError("Excessive alias count indicates a resource exhaustion attack");
			}
		}
		return found;
	}
	toJSON(_arg, ctx) {
		if (!ctx) return { source: this.source };
		const source = this.resolve(ctx.doc, ctx);
		if (!source) {
			const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
			throw new ReferenceError(msg);
		}
		return ctx.anchors.get(source).res;
	}
	toString(ctx, _onComment, _onChompKeep) {
		const src = `*${this.source}`;
		if (ctx) {
			anchorIsValid(this.source);
			if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
				const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw new Error(msg);
			}
			if (ctx.implicitKey) return `${src} `;
		}
		return src;
	}
};
function getAliasCount(doc, node, anchors) {
	if (isAlias(node)) {
		const source = node.resolve(doc);
		const anchor = anchors && source && anchors.get(source);
		return anchor ? anchor.count * anchor.aliasCount : 0;
	} else if (isCollection(node)) {
		let count = 0;
		for (const item of node.items) {
			const c = getAliasCount(doc, item, anchors);
			if (c > count) count = c;
		}
		return count;
	} else if (isPair(node)) {
		const kc = getAliasCount(doc, node.key, anchors);
		const vc = getAliasCount(doc, node.value, anchors);
		return Math.max(kc, vc);
	}
	return 1;
}
// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
	constructor(value) {
		super(SCALAR$1);
		this.value = value;
	}
	toJSON(arg, ctx) {
		return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
	}
	toString() {
		return String(this.value);
	}
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
	if (tagName) {
		const match = tags.filter((t) => t.tag === tagName);
		const tagObj = match.find((t) => !t.format) ?? match[0];
		if (!tagObj) throw new Error(`Tag ${tagName} not found`);
		return tagObj;
	}
	return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
	if (isDocument(value)) value = value.contents;
	if (isNode(value)) return value;
	if (isPair(value)) {
		const map = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
		map.items.push(value);
		return map;
	}
	if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) value = value.valueOf();
	const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
	let ref = void 0;
	if (aliasDuplicateObjects && value && typeof value === "object") {
		ref = sourceObjects.get(value);
		if (ref) {
			ref.anchor ?? (ref.anchor = onAnchor(value));
			return new Alias(ref.anchor);
		} else {
			ref = {
				anchor: null,
				node: null
			};
			sourceObjects.set(value, ref);
		}
	}
	if (tagName?.startsWith("!!")) tagName = defaultTagPrefix + tagName.slice(2);
	let tagObj = findTagObject(value, tagName, schema.tags);
	if (!tagObj) {
		if (value && typeof value.toJSON === "function") value = value.toJSON();
		if (!value || typeof value !== "object") {
			const node = new Scalar(value);
			if (ref) ref.node = node;
			return node;
		}
		tagObj = value instanceof Map ? schema[MAP] : Symbol.iterator in Object(value) ? schema[SEQ] : schema[MAP];
	}
	if (onTagObj) {
		onTagObj(tagObj);
		delete ctx.onTagObj;
	}
	const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
	if (tagName) node.tag = tagName;
	else if (!tagObj.default) node.tag = tagObj.tag;
	if (ref) ref.node = node;
	return node;
}
// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema, path, value) {
	let v = value;
	for (let i = path.length - 1; i >= 0; --i) {
		const k = path[i];
		if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
			const a = [];
			a[k] = v;
			v = a;
		} else v = /* @__PURE__ */ new Map([[k, v]]);
	}
	return createNode(v, void 0, {
		aliasDuplicateObjects: false,
		keepUndefined: false,
		onAnchor: () => {
			throw new Error("This should not happen, please report a bug.");
		},
		schema,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
	constructor(type, schema) {
		super(type);
		Object.defineProperty(this, "schema", {
			value: schema,
			configurable: true,
			enumerable: false,
			writable: true
		});
	}
	/**
	* Create a copy of this collection.
	*
	* @param schema - If defined, overwrites the original's schema
	*/
	clone(schema) {
		const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		if (schema) copy.schema = schema;
		copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema) : it);
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/**
	* Adds a value to the collection. For `!!map` and `!!omap` the value must
	* be a Pair instance or a `{ key, value }` object, which may not have a key
	* that already exists in the map.
	*/
	addIn(path, value) {
		if (isEmptyPath(path)) this.add(value);
		else {
			const [key, ...rest] = path;
			const node = this.get(key, true);
			if (isCollection(node)) node.addIn(rest, value);
			else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
			else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
		}
	}
	/**
	* Removes a value from the collection.
	* @returns `true` if the item was found and removed.
	*/
	deleteIn(path) {
		const [key, ...rest] = path;
		if (rest.length === 0) return this.delete(key);
		const node = this.get(key, true);
		if (isCollection(node)) return node.deleteIn(rest);
		else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
	}
	/**
	* Returns item at `key`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	getIn(path, keepScalar) {
		const [key, ...rest] = path;
		const node = this.get(key, true);
		if (rest.length === 0) return !keepScalar && isScalar(node) ? node.value : node;
		else return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
	}
	hasAllNullValues(allowScalar) {
		return this.items.every((node) => {
			if (!isPair(node)) return false;
			const n = node.value;
			return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
		});
	}
	/**
	* Checks if the collection includes a value with the key `key`.
	*/
	hasIn(path) {
		const [key, ...rest] = path;
		if (rest.length === 0) return this.has(key);
		const node = this.get(key, true);
		return isCollection(node) ? node.hasIn(rest) : false;
	}
	/**
	* Sets a value in this collection. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	setIn(path, value) {
		const [key, ...rest] = path;
		if (rest.length === 0) this.set(key, value);
		else {
			const node = this.get(key, true);
			if (isCollection(node)) node.setIn(rest, value);
			else if (node === void 0 && this.schema) this.set(key, collectionFromPath(this.schema, rest, value));
			else throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
		}
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyComment.js
/**
* Stringifies a comment.
*
* Empty comment lines are left empty,
* lines consisting of a single space are replaced by `#`,
* and all other lines are prefixed with a `#`.
*/
var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
	if (/^\n+$/.test(comment)) return comment.substring(1);
	return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
/**
* Tries to keep input at up to `lineWidth` characters, splitting only on spaces
* not followed by newlines or spaces unless `mode` is `'quoted'`. Lines are
* terminated with `\n` and started with `indent`.
*/
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
	if (!lineWidth || lineWidth < 0) return text;
	if (lineWidth < minContentWidth) minContentWidth = 0;
	const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
	if (text.length <= endStep) return text;
	const folds = [];
	const escapedFolds = {};
	let end = lineWidth - indent.length;
	if (typeof indentAtStart === "number") {
		if (indentAtStart > lineWidth - Math.max(2, minContentWidth)) folds.push(0);
		else end = lineWidth - indentAtStart;
	}
	let split = void 0;
	let prev = void 0;
	let overflow = false;
	let i = -1;
	let escStart = -1;
	let escEnd = -1;
	if (mode === "block") {
		i = consumeMoreIndentedLines(text, i, indent.length);
		if (i !== -1) end = i + endStep;
	}
	for (let ch; ch = text[i += 1];) {
		if (mode === "quoted" && ch === "\\") {
			escStart = i;
			switch (text[i + 1]) {
				case "x":
					i += 3;
					break;
				case "u":
					i += 5;
					break;
				case "U":
					i += 9;
					break;
				default: i += 1;
			}
			escEnd = i;
		}
		if (ch === "\n") {
			if (mode === "block") i = consumeMoreIndentedLines(text, i, indent.length);
			end = i + indent.length + endStep;
			split = void 0;
		} else {
			if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
				const next = text[i + 1];
				if (next && next !== " " && next !== "\n" && next !== "	") split = i;
			}
			if (i >= end) {
				if (split) {
					folds.push(split);
					end = split + endStep;
					split = void 0;
				} else if (mode === "quoted") {
					while (prev === " " || prev === "	") {
						prev = ch;
						ch = text[i += 1];
						overflow = true;
					}
					const j = i > escEnd + 1 ? i - 2 : escStart - 1;
					if (escapedFolds[j]) return text;
					folds.push(j);
					escapedFolds[j] = true;
					end = j + endStep;
					split = void 0;
				} else overflow = true;
			}
		}
		prev = ch;
	}
	if (overflow && onOverflow) onOverflow();
	if (folds.length === 0) return text;
	if (onFold) onFold();
	let res = text.slice(0, folds[0]);
	for (let i = 0; i < folds.length; ++i) {
		const fold = folds[i];
		const end = folds[i + 1] || text.length;
		if (fold === 0) res = `\n${indent}${text.slice(0, end)}`;
		else {
			if (mode === "quoted" && escapedFolds[fold]) res += `${text[fold]}\\`;
			res += `\n${indent}${text.slice(fold + 1, end)}`;
		}
	}
	return res;
}
/**
* Presumes `i + 1` is at the start of a line
* @returns index of last newline in more-indented block
*/
function consumeMoreIndentedLines(text, i, indent) {
	let end = i;
	let start = i + 1;
	let ch = text[start];
	while (ch === " " || ch === "	") if (i < start + indent) ch = text[++i];
	else {
		do
			ch = text[++i];
		while (ch && ch !== "\n");
		end = i;
		start = i + 1;
		ch = text[start];
	}
	return end;
}
// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock) => ({
	indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
	lineWidth: ctx.options.lineWidth,
	minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
	if (!lineWidth || lineWidth < 0) return false;
	const limit = lineWidth - indentLength;
	const strLen = str.length;
	if (strLen <= limit) return false;
	for (let i = 0, start = 0; i < strLen; ++i) if (str[i] === "\n") {
		if (i - start > limit) return true;
		start = i + 1;
		if (strLen - start <= limit) return false;
	}
	return true;
}
function doubleQuotedString(value, ctx) {
	const json = JSON.stringify(value);
	if (ctx.options.doubleQuotedAsJSON) return json;
	const { implicitKey } = ctx;
	const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
	const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
	let str = "";
	let start = 0;
	for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
		if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
			str += json.slice(start, i) + "\\ ";
			i += 1;
			start = i;
			ch = "\\";
		}
		if (ch === "\\") switch (json[i + 1]) {
			case "u":
				{
					str += json.slice(start, i);
					const code = json.substr(i + 2, 4);
					switch (code) {
						case "0000":
							str += "\\0";
							break;
						case "0007":
							str += "\\a";
							break;
						case "000b":
							str += "\\v";
							break;
						case "001b":
							str += "\\e";
							break;
						case "0085":
							str += "\\N";
							break;
						case "00a0":
							str += "\\_";
							break;
						case "2028":
							str += "\\L";
							break;
						case "2029":
							str += "\\P";
							break;
						default: if (code.substr(0, 2) === "00") str += "\\x" + code.substr(2);
						else str += json.substr(i, 6);
					}
					i += 5;
					start = i + 1;
				}
				break;
			case "n":
				if (implicitKey || json[i + 2] === "\"" || json.length < minMultiLineLength) i += 1;
				else {
					str += json.slice(start, i) + "\n\n";
					while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== "\"") {
						str += "\n";
						i += 2;
					}
					str += indent;
					if (json[i + 2] === " ") str += "\\";
					i += 1;
					start = i + 1;
				}
				break;
			default: i += 1;
		}
	}
	str = start ? str + json.slice(start) : json;
	return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
	if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value)) return doubleQuotedString(value, ctx);
	const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
	const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&\n${indent}`) + "'";
	return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
	const { singleQuote } = ctx.options;
	let qs;
	if (singleQuote === false) qs = doubleQuotedString;
	else {
		const hasDouble = value.includes("\"");
		const hasSingle = value.includes("'");
		if (hasDouble && !hasSingle) qs = singleQuotedString;
		else if (hasSingle && !hasDouble) qs = doubleQuotedString;
		else qs = singleQuote ? singleQuotedString : doubleQuotedString;
	}
	return qs(value, ctx);
}
var blockEndNewlines;
try {
	blockEndNewlines = /* @__PURE__ */ new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
	const { blockQuote, commentString, lineWidth } = ctx.options;
	if (!blockQuote || /\n[\t ]+$/.test(value)) return quotedString(value, ctx);
	const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
	const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
	if (!value) return literal ? "|\n" : ">\n";
	let chomp;
	let endStart;
	for (endStart = value.length; endStart > 0; --endStart) {
		const ch = value[endStart - 1];
		if (ch !== "\n" && ch !== "	" && ch !== " ") break;
	}
	let end = value.substring(endStart);
	const endNlPos = end.indexOf("\n");
	if (endNlPos === -1) chomp = "-";
	else if (value === end || endNlPos !== end.length - 1) {
		chomp = "+";
		if (onChompKeep) onChompKeep();
	} else chomp = "";
	if (end) {
		value = value.slice(0, -end.length);
		if (end[end.length - 1] === "\n") end = end.slice(0, -1);
		end = end.replace(blockEndNewlines, `$&${indent}`);
	}
	let startWithSpace = false;
	let startEnd;
	let startNlPos = -1;
	for (startEnd = 0; startEnd < value.length; ++startEnd) {
		const ch = value[startEnd];
		if (ch === " ") startWithSpace = true;
		else if (ch === "\n") startNlPos = startEnd;
		else break;
	}
	let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
	if (start) {
		value = value.substring(start.length);
		start = start.replace(/\n+/g, `$&${indent}`);
	}
	let header = (startWithSpace ? indent ? "2" : "1" : "") + chomp;
	if (comment) {
		header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
		if (onComment) onComment();
	}
	if (!literal) {
		const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
		let literalFallback = false;
		const foldOptions = getFoldOptions(ctx, true);
		if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) foldOptions.onOverflow = () => {
			literalFallback = true;
		};
		const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
		if (!literalFallback) return `>${header}\n${indent}${body}`;
	}
	value = value.replace(/\n+/g, `$&${indent}`);
	return `|${header}\n${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
	const { type, value } = item;
	const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
	if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) return quotedString(value, ctx);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
	if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) return blockString(item, ctx, onComment, onChompKeep);
	if (containsDocumentMarker(value)) {
		if (indent === "") {
			ctx.forceBlockIndent = true;
			return blockString(item, ctx, onComment, onChompKeep);
		} else if (implicitKey && indent === indentStep) return quotedString(value, ctx);
	}
	const str = value.replace(/\n+/g, `$&\n${indent}`);
	if (actualString) {
		const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
		const { compat, tags } = ctx.doc.schema;
		if (tags.some(test) || compat?.some(test)) return quotedString(value, ctx);
	}
	return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
	const { implicitKey, inFlow } = ctx;
	const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
	let { type } = item;
	if (type !== Scalar.QUOTE_DOUBLE) {
		if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value)) type = Scalar.QUOTE_DOUBLE;
	}
	const _stringify = (_type) => {
		switch (_type) {
			case Scalar.BLOCK_FOLDED:
			case Scalar.BLOCK_LITERAL: return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
			case Scalar.QUOTE_DOUBLE: return doubleQuotedString(ss.value, ctx);
			case Scalar.QUOTE_SINGLE: return singleQuotedString(ss.value, ctx);
			case Scalar.PLAIN: return plainString(ss, ctx, onComment, onChompKeep);
			default: return null;
		}
	};
	let res = _stringify(type);
	if (res === null) {
		const { defaultKeyType, defaultStringType } = ctx.options;
		const t = implicitKey && defaultKeyType || defaultStringType;
		res = _stringify(t);
		if (res === null) throw new Error(`Unsupported default string type ${t}`);
	}
	return res;
}
// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
	const opt = Object.assign({
		blockQuote: true,
		commentString: stringifyComment,
		defaultKeyType: null,
		defaultStringType: "PLAIN",
		directives: null,
		doubleQuotedAsJSON: false,
		doubleQuotedMinMultiLineLength: 40,
		falseStr: "false",
		flowCollectionPadding: true,
		indentSeq: true,
		lineWidth: 80,
		minContentWidth: 20,
		nullStr: "null",
		simpleKeys: false,
		singleQuote: null,
		trailingComma: false,
		trueStr: "true",
		verifyAliasOrder: true
	}, doc.schema.toStringOptions, options);
	let inFlow;
	switch (opt.collectionStyle) {
		case "block":
			inFlow = false;
			break;
		case "flow":
			inFlow = true;
			break;
		default: inFlow = null;
	}
	return {
		anchors: /* @__PURE__ */ new Set(),
		doc,
		flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
		indent: "",
		indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
		inFlow,
		options: opt
	};
}
function getTagObject(tags, item) {
	if (item.tag) {
		const match = tags.filter((t) => t.tag === item.tag);
		if (match.length > 0) return match.find((t) => t.format === item.format) ?? match[0];
	}
	let tagObj = void 0;
	let obj;
	if (isScalar(item)) {
		obj = item.value;
		let match = tags.filter((t) => t.identify?.(obj));
		if (match.length > 1) {
			const testMatch = match.filter((t) => t.test);
			if (testMatch.length > 0) match = testMatch;
		}
		tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
	} else {
		obj = item;
		tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
	}
	if (!tagObj) {
		const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
		throw new Error(`Tag not resolved for ${name} value`);
	}
	return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
	if (!doc.directives) return "";
	const props = [];
	const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
	if (anchor && anchorIsValid(anchor)) {
		anchors.add(anchor);
		props.push(`&${anchor}`);
	}
	const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
	if (tag) props.push(doc.directives.tagString(tag));
	return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
	if (isPair(item)) return item.toString(ctx, onComment, onChompKeep);
	if (isAlias(item)) {
		if (ctx.doc.directives) return item.toString(ctx);
		if (ctx.resolvedAliases?.has(item)) throw new TypeError(`Cannot stringify circular structure without alias nodes`);
		else {
			if (ctx.resolvedAliases) ctx.resolvedAliases.add(item);
			else ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
			item = item.resolve(ctx.doc);
		}
	}
	let tagObj = void 0;
	const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
	tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
	const props = stringifyProps(node, tagObj, ctx);
	if (props.length > 0) ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
	const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
	if (!props) return str;
	return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}\n${ctx.indent}${str}`;
}
// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
	const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
	let keyComment = isNode(key) && key.comment || null;
	if (simpleKeys) {
		if (keyComment) throw new Error("With simple keys, key nodes cannot have comments");
		if (isCollection(key) || !isNode(key) && typeof key === "object") throw new Error("With simple keys, collection cannot be used as a key value");
	}
	let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
	ctx = Object.assign({}, ctx, {
		allNullValues: false,
		implicitKey: !explicitKey && (simpleKeys || !allNullValues),
		indent: indent + indentStep
	});
	let keyCommentDone = false;
	let chompKeep = false;
	let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
	if (!explicitKey && !ctx.inFlow && str.length > 1024) {
		if (simpleKeys) throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
		explicitKey = true;
	}
	if (ctx.inFlow) {
		if (allNullValues || value == null) {
			if (keyCommentDone && onComment) onComment();
			return str === "" ? "?" : explicitKey ? `? ${str}` : str;
		}
	} else if (allNullValues && !simpleKeys || value == null && explicitKey) {
		str = `? ${str}`;
		if (keyComment && !keyCommentDone) str += lineComment(str, ctx.indent, commentString(keyComment));
		else if (chompKeep && onChompKeep) onChompKeep();
		return str;
	}
	if (keyCommentDone) keyComment = null;
	if (explicitKey) {
		if (keyComment) str += lineComment(str, ctx.indent, commentString(keyComment));
		str = `? ${str}\n${indent}:`;
	} else {
		str = `${str}:`;
		if (keyComment) str += lineComment(str, ctx.indent, commentString(keyComment));
	}
	let vsb, vcb, valueComment;
	if (isNode(value)) {
		vsb = !!value.spaceBefore;
		vcb = value.commentBefore;
		valueComment = value.comment;
	} else {
		vsb = false;
		vcb = null;
		valueComment = null;
		if (value && typeof value === "object") value = doc.createNode(value);
	}
	ctx.implicitKey = false;
	if (!explicitKey && !keyComment && isScalar(value)) ctx.indentAtStart = str.length + 1;
	chompKeep = false;
	if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) ctx.indent = ctx.indent.substring(2);
	let valueCommentDone = false;
	const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
	let ws = " ";
	if (keyComment || vsb || vcb) {
		ws = vsb ? "\n" : "";
		if (vcb) {
			const cs = commentString(vcb);
			ws += `\n${indentComment(cs, ctx.indent)}`;
		}
		if (valueStr === "" && !ctx.inFlow) {
			if (ws === "\n" && valueComment) ws = "\n\n";
		} else ws += `\n${ctx.indent}`;
	} else if (!explicitKey && isCollection(value)) {
		const vs0 = valueStr[0];
		const nl0 = valueStr.indexOf("\n");
		const hasNewline = nl0 !== -1;
		const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
		if (hasNewline || !flow) {
			let hasPropsLine = false;
			if (hasNewline && (vs0 === "&" || vs0 === "!")) {
				let sp0 = valueStr.indexOf(" ");
				if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") sp0 = valueStr.indexOf(" ", sp0 + 1);
				if (sp0 === -1 || nl0 < sp0) hasPropsLine = true;
			}
			if (!hasPropsLine) ws = `\n${ctx.indent}`;
		}
	} else if (valueStr === "" || valueStr[0] === "\n") ws = "";
	str += ws + valueStr;
	if (ctx.inFlow) {
		if (valueCommentDone && onComment) onComment();
	} else if (valueComment && !valueCommentDone) str += lineComment(str, ctx.indent, commentString(valueComment));
	else if (chompKeep && onChompKeep) onChompKeep();
	return str;
}
// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
	if (logLevel === "debug" || logLevel === "warn") console.warn(warning);
}
// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
	identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), { addToJSMap: addMergeToJSMap }),
	stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map, value) {
	const source = resolveAliasValue(ctx, value);
	if (isSeq(source)) for (const it of source.items) mergeValue(ctx, map, it);
	else if (Array.isArray(source)) for (const it of source) mergeValue(ctx, map, it);
	else mergeValue(ctx, map, source);
}
function mergeValue(ctx, map, value) {
	const source = resolveAliasValue(ctx, value);
	if (!isMap$1(source)) throw new Error("Merge sources must be maps or map aliases");
	const srcMap = source.toJSON(null, ctx, Map);
	for (const [key, value] of srcMap) if (map instanceof Map) {
		if (!map.has(key)) map.set(key, value);
	} else if (map instanceof Set) map.add(key);
	else if (!Object.prototype.hasOwnProperty.call(map, key)) Object.defineProperty(map, key, {
		value,
		writable: true,
		enumerable: true,
		configurable: true
	});
	return map;
}
function resolveAliasValue(ctx, value) {
	return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}
// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map, { key, value }) {
	if (isNode(key) && key.addToJSMap) key.addToJSMap(ctx, map, value);
	else if (isMergeKey(ctx, key)) addMergeToJSMap(ctx, map, value);
	else {
		const jsKey = toJS(key, "", ctx);
		if (map instanceof Map) map.set(jsKey, toJS(value, jsKey, ctx));
		else if (map instanceof Set) map.add(jsKey);
		else {
			const stringKey = stringifyKey(key, jsKey, ctx);
			const jsValue = toJS(value, stringKey, ctx);
			if (stringKey in map) Object.defineProperty(map, stringKey, {
				value: jsValue,
				writable: true,
				enumerable: true,
				configurable: true
			});
			else map[stringKey] = jsValue;
		}
	}
	return map;
}
function stringifyKey(key, jsKey, ctx) {
	if (jsKey === null) return "";
	if (typeof jsKey !== "object") return String(jsKey);
	if (isNode(key) && ctx?.doc) {
		const strCtx = createStringifyContext(ctx.doc, {});
		strCtx.anchors = /* @__PURE__ */ new Set();
		for (const node of ctx.anchors.keys()) strCtx.anchors.add(node.anchor);
		strCtx.inFlow = true;
		strCtx.inStringifyKey = true;
		const strKey = key.toString(strCtx);
		if (!ctx.mapKeyWarned) {
			let jsonStr = JSON.stringify(strKey);
			if (jsonStr.length > 40) jsonStr = jsonStr.substring(0, 36) + "...\"";
			warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
			ctx.mapKeyWarned = true;
		}
		return strKey;
	}
	return JSON.stringify(jsKey);
}
// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
	return new Pair(createNode(key, void 0, ctx), createNode(value, void 0, ctx));
}
var Pair = class Pair {
	constructor(key, value = null) {
		Object.defineProperty(this, NODE_TYPE, { value: PAIR });
		this.key = key;
		this.value = value;
	}
	clone(schema) {
		let { key, value } = this;
		if (isNode(key)) key = key.clone(schema);
		if (isNode(value)) value = value.clone(schema);
		return new Pair(key, value);
	}
	toJSON(_, ctx) {
		return addPairToJSMap(ctx, ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(ctx, onComment, onChompKeep) {
		return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
	return (ctx.inFlow ?? collection.flow ? stringifyFlowCollection : stringifyBlockCollection)(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
	const { indent, options: { commentString } } = ctx;
	const itemCtx = Object.assign({}, ctx, {
		indent: itemIndent,
		type: null
	});
	let chompKeep = false;
	const lines = [];
	for (let i = 0; i < items.length; ++i) {
		const item = items[i];
		let comment = null;
		if (isNode(item)) {
			if (!chompKeep && item.spaceBefore) lines.push("");
			addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
			if (item.comment) comment = item.comment;
		} else if (isPair(item)) {
			const ik = isNode(item.key) ? item.key : null;
			if (ik) {
				if (!chompKeep && ik.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
			}
		}
		chompKeep = false;
		let str = stringify(item, itemCtx, () => comment = null, () => chompKeep = true);
		if (comment) str += lineComment(str, itemIndent, commentString(comment));
		if (chompKeep && comment) chompKeep = false;
		lines.push(blockItemPrefix + str);
	}
	let str;
	if (lines.length === 0) str = flowChars.start + flowChars.end;
	else {
		str = lines[0];
		for (let i = 1; i < lines.length; ++i) {
			const line = lines[i];
			str += line ? `\n${indent}${line}` : "\n";
		}
	}
	if (comment) {
		str += "\n" + indentComment(commentString(comment), indent);
		if (onComment) onComment();
	} else if (chompKeep && onChompKeep) onChompKeep();
	return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
	const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
	itemIndent += indentStep;
	const itemCtx = Object.assign({}, ctx, {
		indent: itemIndent,
		inFlow: true,
		type: null
	});
	let reqNewline = false;
	let linesAtValue = 0;
	const lines = [];
	for (let i = 0; i < items.length; ++i) {
		const item = items[i];
		let comment = null;
		if (isNode(item)) {
			if (item.spaceBefore) lines.push("");
			addCommentBefore(ctx, lines, item.commentBefore, false);
			if (item.comment) comment = item.comment;
		} else if (isPair(item)) {
			const ik = isNode(item.key) ? item.key : null;
			if (ik) {
				if (ik.spaceBefore) lines.push("");
				addCommentBefore(ctx, lines, ik.commentBefore, false);
				if (ik.comment) reqNewline = true;
			}
			const iv = isNode(item.value) ? item.value : null;
			if (iv) {
				if (iv.comment) comment = iv.comment;
				if (iv.commentBefore) reqNewline = true;
			} else if (item.value == null && ik?.comment) comment = ik.comment;
		}
		if (comment) reqNewline = true;
		let str = stringify(item, itemCtx, () => comment = null);
		reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
		if (i < items.length - 1) str += ",";
		else if (ctx.options.trailingComma) {
			if (ctx.options.lineWidth > 0) reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
			if (reqNewline) str += ",";
		}
		if (comment) str += lineComment(str, itemIndent, commentString(comment));
		lines.push(str);
		linesAtValue = lines.length;
	}
	const { start, end } = flowChars;
	if (lines.length === 0) return start + end;
	else {
		if (!reqNewline) {
			const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
			reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
		}
		if (reqNewline) {
			let str = start;
			for (const line of lines) str += line ? `\n${indentStep}${indent}${line}` : "\n";
			return `${str}\n${indent}${end}`;
		} else return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
	}
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
	if (comment && chompKeep) comment = comment.replace(/^\n+/, "");
	if (comment) {
		const ic = indentComment(commentString(comment), indent);
		lines.push(ic.trimStart());
	}
}
// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
	const k = isScalar(key) ? key.value : key;
	for (const it of items) if (isPair(it)) {
		if (it.key === key || it.key === k) return it;
		if (isScalar(it.key) && it.key.value === k) return it;
	}
}
var YAMLMap = class extends Collection {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(schema) {
		super(MAP, schema);
		this.items = [];
	}
	/**
	* A generic collection parsing method that can be extended
	* to other node classes that inherit from YAMLMap
	*/
	static from(schema, obj, ctx) {
		const { keepUndefined, replacer } = ctx;
		const map = new this(schema);
		const add = (key, value) => {
			if (typeof replacer === "function") value = replacer.call(obj, key, value);
			else if (Array.isArray(replacer) && !replacer.includes(key)) return;
			if (value !== void 0 || keepUndefined) map.items.push(createPair(key, value, ctx));
		};
		if (obj instanceof Map) for (const [key, value] of obj) add(key, value);
		else if (obj && typeof obj === "object") for (const key of Object.keys(obj)) add(key, obj[key]);
		if (typeof schema.sortMapEntries === "function") map.items.sort(schema.sortMapEntries);
		return map;
	}
	/**
	* Adds a value to the collection.
	*
	* @param overwrite - If not set `true`, using a key that is already in the
	*   collection will throw. Otherwise, overwrites the previous value.
	*/
	add(pair, overwrite) {
		let _pair;
		if (isPair(pair)) _pair = pair;
		else if (!pair || typeof pair !== "object" || !("key" in pair)) _pair = new Pair(pair, pair?.value);
		else _pair = new Pair(pair.key, pair.value);
		const prev = findPair(this.items, _pair.key);
		const sortEntries = this.schema?.sortMapEntries;
		if (prev) {
			if (!overwrite) throw new Error(`Key ${_pair.key} already set`);
			if (isScalar(prev.value) && isScalarValue(_pair.value)) prev.value.value = _pair.value;
			else prev.value = _pair.value;
		} else if (sortEntries) {
			const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
			if (i === -1) this.items.push(_pair);
			else this.items.splice(i, 0, _pair);
		} else this.items.push(_pair);
	}
	delete(key) {
		const it = findPair(this.items, key);
		if (!it) return false;
		return this.items.splice(this.items.indexOf(it), 1).length > 0;
	}
	get(key, keepScalar) {
		const node = findPair(this.items, key)?.value;
		return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
	}
	has(key) {
		return !!findPair(this.items, key);
	}
	set(key, value) {
		this.add(new Pair(key, value), true);
	}
	/**
	* @param ctx - Conversion context, originally set in Document#toJS()
	* @param {Class} Type - If set, forces the returned collection type
	* @returns Instance of Type, Map, or Object
	*/
	toJSON(_, ctx, Type) {
		const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		if (ctx?.onCreate) ctx.onCreate(map);
		for (const item of this.items) addPairToJSMap(ctx, map, item);
		return map;
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		for (const item of this.items) if (!isPair(item)) throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
		if (!ctx.allNullValues && this.hasAllNullValues(false)) ctx = Object.assign({}, ctx, { allNullValues: true });
		return stringifyCollection(this, ctx, {
			blockItemPrefix: "",
			flowChars: {
				start: "{",
				end: "}"
			},
			itemIndent: ctx.indent || "",
			onChompKeep,
			onComment
		});
	}
};
// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
	collection: "map",
	default: true,
	nodeClass: YAMLMap,
	tag: "tag:yaml.org,2002:map",
	resolve(map, onError) {
		if (!isMap$1(map)) onError("Expected a mapping for this tag");
		return map;
	},
	createNode: (schema, obj, ctx) => YAMLMap.from(schema, obj, ctx)
};
// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(schema) {
		super(SEQ, schema);
		this.items = [];
	}
	add(value) {
		this.items.push(value);
	}
	/**
	* Removes a value from the collection.
	*
	* `key` must contain a representation of an integer for this to succeed.
	* It may be wrapped in a `Scalar`.
	*
	* @returns `true` if the item was found and removed.
	*/
	delete(key) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") return false;
		return this.items.splice(idx, 1).length > 0;
	}
	get(key, keepScalar) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") return void 0;
		const it = this.items[idx];
		return !keepScalar && isScalar(it) ? it.value : it;
	}
	/**
	* Checks if the collection includes a value with the key `key`.
	*
	* `key` must contain a representation of an integer for this to succeed.
	* It may be wrapped in a `Scalar`.
	*/
	has(key) {
		const idx = asItemIndex(key);
		return typeof idx === "number" && idx < this.items.length;
	}
	/**
	* Sets a value in this collection. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*
	* If `key` does not contain a representation of an integer, this will throw.
	* It may be wrapped in a `Scalar`.
	*/
	set(key, value) {
		const idx = asItemIndex(key);
		if (typeof idx !== "number") throw new Error(`Expected a valid index, not ${key}.`);
		const prev = this.items[idx];
		if (isScalar(prev) && isScalarValue(value)) prev.value = value;
		else this.items[idx] = value;
	}
	toJSON(_, ctx) {
		const seq = [];
		if (ctx?.onCreate) ctx.onCreate(seq);
		let i = 0;
		for (const item of this.items) seq.push(toJS(item, String(i++), ctx));
		return seq;
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		return stringifyCollection(this, ctx, {
			blockItemPrefix: "- ",
			flowChars: {
				start: "[",
				end: "]"
			},
			itemIndent: (ctx.indent || "") + "  ",
			onChompKeep,
			onComment
		});
	}
	static from(schema, obj, ctx) {
		const { replacer } = ctx;
		const seq = new this(schema);
		if (obj && Symbol.iterator in Object(obj)) {
			let i = 0;
			for (let it of obj) {
				if (typeof replacer === "function") {
					const key = obj instanceof Set ? it : String(i++);
					it = replacer.call(obj, key, it);
				}
				seq.items.push(createNode(it, void 0, ctx));
			}
		}
		return seq;
	}
};
function asItemIndex(key) {
	let idx = isScalar(key) ? key.value : key;
	if (idx && typeof idx === "string") idx = Number(idx);
	return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}
// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
	collection: "seq",
	default: true,
	nodeClass: YAMLSeq,
	tag: "tag:yaml.org,2002:seq",
	resolve(seq, onError) {
		if (!isSeq(seq)) onError("Expected a sequence for this tag");
		return seq;
	},
	createNode: (schema, obj, ctx) => YAMLSeq.from(schema, obj, ctx)
};
// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
	identify: (value) => typeof value === "string",
	default: true,
	tag: "tag:yaml.org,2002:str",
	resolve: (str) => str,
	stringify(item, ctx, onComment, onChompKeep) {
		ctx = Object.assign({ actualString: true }, ctx);
		return stringifyString(item, ctx, onComment, onChompKeep);
	}
};
// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
	identify: (value) => value == null,
	createNode: () => new Scalar(null),
	default: true,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new Scalar(null),
	stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};
// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
	identify: (value) => typeof value === "boolean",
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
	stringify({ source, value }, ctx) {
		if (source && boolTag.test.test(source)) {
			if (value === (source[0] === "t" || source[0] === "T")) return source;
		}
		return value ? ctx.options.trueStr : ctx.options.falseStr;
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
	if (typeof value === "bigint") return String(value);
	const num = typeof value === "number" ? value : Number(value);
	if (!isFinite(num)) return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
	let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
	if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
		let i = n.indexOf(".");
		if (i < 0) {
			i = n.length;
			n += ".";
		}
		let d = minFractionDigits - (n.length - i - 1);
		while (d-- > 0) n += "0";
	}
	return n;
}
// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
	stringify: stringifyNumber
};
var floatExp$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (str) => parseFloat(str),
	stringify(node) {
		const num = Number(node.value);
		return isFinite(num) ? num.toExponential() : stringifyNumber(node);
	}
};
var float$1 = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(str) {
		const node = new Scalar(parseFloat(str));
		const dot = str.indexOf(".");
		if (dot !== -1 && str[str.length - 1] === "0") node.minFractionDigits = str.length - dot - 1;
		return node;
	},
	stringify: stringifyNumber
};
// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify$2 = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve$1 = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify$1(node, radix, prefix) {
	const { value } = node;
	if (intIdentify$2(value) && value >= 0) return prefix + value.toString(radix);
	return stringifyNumber(node);
}
var intOct$1 = {
	identify: (value) => intIdentify$2(value) && value >= 0,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 2, 8, opt),
	stringify: (node) => intStringify$1(node, 8, "0o")
};
var int$1 = {
	identify: intIdentify$2,
	default: true,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 0, 10, opt),
	stringify: stringifyNumber
};
var intHex$1 = {
	identify: (value) => intIdentify$2(value) && value >= 0,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (str, _onError, opt) => intResolve$1(str, 2, 16, opt),
	stringify: (node) => intStringify$1(node, 16, "0x")
};
// node_modules/yaml/browser/dist/schema/core/schema.js
var schema$2 = [
	map,
	seq,
	string,
	nullTag,
	boolTag,
	intOct$1,
	int$1,
	intHex$1,
	floatNaN$1,
	floatExp$1,
	float$1
];
// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify$1(value) {
	return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
	{
		identify: (value) => typeof value === "string",
		default: true,
		tag: "tag:yaml.org,2002:str",
		resolve: (str) => str,
		stringify: stringifyJSON
	},
	{
		identify: (value) => value == null,
		createNode: () => new Scalar(null),
		default: true,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: stringifyJSON
	},
	{
		identify: (value) => typeof value === "boolean",
		default: true,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (str) => str === "true",
		stringify: stringifyJSON
	},
	{
		identify: intIdentify$1,
		default: true,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
		stringify: ({ value }) => intIdentify$1(value) ? value.toString() : JSON.stringify(value)
	},
	{
		identify: (value) => typeof value === "number",
		default: true,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (str) => parseFloat(str),
		stringify: stringifyJSON
	}
];
var schema$1 = [map, seq].concat(jsonScalars, {
	default: true,
	tag: "",
	test: /^/,
	resolve(str, onError) {
		onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
		return str;
	}
});
// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
	identify: (value) => value instanceof Uint8Array,
	default: false,
	tag: "tag:yaml.org,2002:binary",
	/**
	* Returns a Buffer in node and an Uint8Array in browsers
	*
	* To use the resulting buffer as an image, you'll want to do something like:
	*
	*   const blob = new Blob([buffer], { type: 'image/jpeg' })
	*   document.querySelector('#photo').src = URL.createObjectURL(blob)
	*/
	resolve(src, onError) {
		if (typeof atob === "function") {
			const str = atob(src.replace(/[\n\r]/g, ""));
			const buffer = new Uint8Array(str.length);
			for (let i = 0; i < str.length; ++i) buffer[i] = str.charCodeAt(i);
			return buffer;
		} else {
			onError("This environment does not support reading binary tags; either Buffer or atob is required");
			return src;
		}
	},
	stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
		if (!value) return "";
		const buf = value;
		let str;
		if (typeof btoa === "function") {
			let s = "";
			for (let i = 0; i < buf.length; ++i) s += String.fromCharCode(buf[i]);
			str = btoa(s);
		} else throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
		type ?? (type = Scalar.BLOCK_LITERAL);
		if (type !== Scalar.QUOTE_DOUBLE) {
			const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
			const n = Math.ceil(str.length / lineWidth);
			const lines = new Array(n);
			for (let i = 0, o = 0; i < n; ++i, o += lineWidth) lines[i] = str.substr(o, lineWidth);
			str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
		}
		return stringifyString({
			comment,
			type,
			value: str
		}, ctx, onComment, onChompKeep);
	}
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq, onError) {
	if (isSeq(seq)) for (let i = 0; i < seq.items.length; ++i) {
		let item = seq.items[i];
		if (isPair(item)) continue;
		else if (isMap$1(item)) {
			if (item.items.length > 1) onError("Each pair must have its own sequence indicator");
			const pair = item.items[0] || new Pair(new Scalar(null));
			if (item.commentBefore) pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}\n${pair.key.commentBefore}` : item.commentBefore;
			if (item.comment) {
				const cn = pair.value ?? pair.key;
				cn.comment = cn.comment ? `${item.comment}\n${cn.comment}` : item.comment;
			}
			item = pair;
		}
		seq.items[i] = isPair(item) ? item : new Pair(item);
	}
	else onError("Expected a sequence for this tag");
	return seq;
}
function createPairs(schema, iterable, ctx) {
	const { replacer } = ctx;
	const pairs = new YAMLSeq(schema);
	pairs.tag = "tag:yaml.org,2002:pairs";
	let i = 0;
	if (iterable && Symbol.iterator in Object(iterable)) for (let it of iterable) {
		if (typeof replacer === "function") it = replacer.call(iterable, String(i++), it);
		let key, value;
		if (Array.isArray(it)) {
			if (it.length === 2) {
				key = it[0];
				value = it[1];
			} else throw new TypeError(`Expected [key, value] tuple: ${it}`);
		} else if (it && it instanceof Object) {
			const keys = Object.keys(it);
			if (keys.length === 1) {
				key = keys[0];
				value = it[key];
			} else throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
		} else key = it;
		pairs.items.push(createPair(key, value, ctx));
	}
	return pairs;
}
var pairs = {
	collection: "seq",
	default: false,
	tag: "tag:yaml.org,2002:pairs",
	resolve: resolvePairs,
	createNode: createPairs
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class YAMLOMap extends YAMLSeq {
	constructor() {
		super();
		this.add = YAMLMap.prototype.add.bind(this);
		this.delete = YAMLMap.prototype.delete.bind(this);
		this.get = YAMLMap.prototype.get.bind(this);
		this.has = YAMLMap.prototype.has.bind(this);
		this.set = YAMLMap.prototype.set.bind(this);
		this.tag = YAMLOMap.tag;
	}
	/**
	* If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
	* but TypeScript won't allow widening the signature of a child method.
	*/
	toJSON(_, ctx) {
		if (!ctx) return super.toJSON(_);
		const map = /* @__PURE__ */ new Map();
		if (ctx?.onCreate) ctx.onCreate(map);
		for (const pair of this.items) {
			let key, value;
			if (isPair(pair)) {
				key = toJS(pair.key, "", ctx);
				value = toJS(pair.value, key, ctx);
			} else key = toJS(pair, "", ctx);
			if (map.has(key)) throw new Error("Ordered maps must not include duplicate keys");
			map.set(key, value);
		}
		return map;
	}
	static from(schema, iterable, ctx) {
		const pairs = createPairs(schema, iterable, ctx);
		const omap = new this();
		omap.items = pairs.items;
		return omap;
	}
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
	collection: "seq",
	identify: (value) => value instanceof Map,
	nodeClass: YAMLOMap,
	default: false,
	tag: "tag:yaml.org,2002:omap",
	resolve(seq, onError) {
		const pairs = resolvePairs(seq, onError);
		const seenKeys = [];
		for (const { key } of pairs.items) if (isScalar(key)) {
			if (seenKeys.includes(key.value)) onError(`Ordered maps must not include duplicate keys: ${key.value}`);
			else seenKeys.push(key.value);
		}
		return Object.assign(new YAMLOMap(), pairs);
	},
	createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
	if (source && (value ? trueTag : falseTag).test.test(source)) return source;
	return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
	identify: (value) => value === true,
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new Scalar(true),
	stringify: boolStringify
};
var falseTag = {
	identify: (value) => value === false,
	default: true,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new Scalar(false),
	stringify: boolStringify
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
	stringify: stringifyNumber
};
var floatExp = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (str) => parseFloat(str.replace(/_/g, "")),
	stringify(node) {
		const num = Number(node.value);
		return isFinite(num) ? num.toExponential() : stringifyNumber(node);
	}
};
var float = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
	resolve(str) {
		const node = new Scalar(parseFloat(str.replace(/_/g, "")));
		const dot = str.indexOf(".");
		if (dot !== -1) {
			const f = str.substring(dot + 1).replace(/_/g, "");
			if (f[f.length - 1] === "0") node.minFractionDigits = f.length;
		}
		return node;
	},
	stringify: stringifyNumber
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve(str, offset, radix, { intAsBigInt }) {
	const sign = str[0];
	if (sign === "-" || sign === "+") offset += 1;
	str = str.substring(offset).replace(/_/g, "");
	if (intAsBigInt) {
		switch (radix) {
			case 2:
				str = `0b${str}`;
				break;
			case 8:
				str = `0o${str}`;
				break;
			case 16: str = `0x${str}`;
		}
		const n = BigInt(str);
		return sign === "-" ? BigInt(-1) * n : n;
	}
	const n = parseInt(str, radix);
	return sign === "-" ? -1 * n : n;
}
function intStringify(node, radix, prefix) {
	const { value } = node;
	if (intIdentify(value)) {
		const str = value.toString(radix);
		return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
	}
	return stringifyNumber(node);
}
var intBin = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
	stringify: (node) => intStringify(node, 2, "0b")
};
var intOct = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
	stringify: (node) => intStringify(node, 8, "0")
};
var int = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
	stringify: stringifyNumber
};
var intHex = {
	identify: intIdentify,
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
	stringify: (node) => intStringify(node, 16, "0x")
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class YAMLSet extends YAMLMap {
	constructor(schema) {
		super(schema);
		this.tag = YAMLSet.tag;
	}
	add(key) {
		let pair;
		if (isPair(key)) pair = key;
		else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null) pair = new Pair(key.key, null);
		else pair = new Pair(key, null);
		if (!findPair(this.items, pair.key)) this.items.push(pair);
	}
	/**
	* If `keepPair` is `true`, returns the Pair matching `key`.
	* Otherwise, returns the value of that Pair's key.
	*/
	get(key, keepPair) {
		const pair = findPair(this.items, key);
		return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
	}
	set(key, value) {
		if (typeof value !== "boolean") throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
		const prev = findPair(this.items, key);
		if (prev && !value) this.items.splice(this.items.indexOf(prev), 1);
		else if (!prev && value) this.items.push(new Pair(key));
	}
	toJSON(_, ctx) {
		return super.toJSON(_, ctx, Set);
	}
	toString(ctx, onComment, onChompKeep) {
		if (!ctx) return JSON.stringify(this);
		if (this.hasAllNullValues(true)) return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
		else throw new Error("Set items must all have null values");
	}
	static from(schema, iterable, ctx) {
		const { replacer } = ctx;
		const set = new this(schema);
		if (iterable && Symbol.iterator in Object(iterable)) for (let value of iterable) {
			if (typeof replacer === "function") value = replacer.call(iterable, value, value);
			set.items.push(createPair(value, null, ctx));
		}
		return set;
	}
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
	collection: "map",
	identify: (value) => value instanceof Set,
	nodeClass: YAMLSet,
	default: false,
	tag: "tag:yaml.org,2002:set",
	createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
	resolve(map, onError) {
		if (isMap$1(map)) {
			if (map.hasAllNullValues(true)) return Object.assign(new YAMLSet(), map);
			else onError("Set items must all have null values");
		} else onError("Expected a mapping for this tag");
		return map;
	}
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
/** Internal types handle bigint as number, because TS can't figure it out. */
function parseSexagesimal(str, asBigInt) {
	const sign = str[0];
	const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
	const num = (n) => asBigInt ? BigInt(n) : Number(n);
	const res = parts.replace(/_/g, "").split(":").reduce((res, p) => res * num(60) + num(p), num(0));
	return sign === "-" ? num(-1) * res : res;
}
/**
* hhhh:mm:ss.sss
*
* Internal types handle bigint as number, because TS can't figure it out.
*/
function stringifySexagesimal(node) {
	let { value } = node;
	let num = (n) => n;
	if (typeof value === "bigint") num = (n) => BigInt(n);
	else if (isNaN(value) || !isFinite(value)) return stringifyNumber(node);
	let sign = "";
	if (value < 0) {
		sign = "-";
		value *= num(-1);
	}
	const _60 = num(60);
	const parts = [value % _60];
	if (value < 60) parts.unshift(0);
	else {
		value = (value - parts[0]) / _60;
		parts.unshift(value % _60);
		if (value >= 60) {
			value = (value - parts[0]) / _60;
			parts.unshift(value);
		}
	}
	return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
	identify: (value) => typeof value === "bigint" || Number.isInteger(value),
	default: true,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
	stringify: stringifySexagesimal
};
var floatTime = {
	identify: (value) => typeof value === "number",
	default: true,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (str) => parseSexagesimal(str, false),
	stringify: stringifySexagesimal
};
var timestamp = {
	identify: (value) => value instanceof Date,
	default: true,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(str) {
		const match = str.match(timestamp.test);
		if (!match) throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		const [, year, month, day, hour, minute, second] = match.map(Number);
		const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
		let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
		const tz = match[8];
		if (tz && tz !== "Z") {
			let d = parseSexagesimal(tz, false);
			if (Math.abs(d) < 30) d *= 60;
			date -= 6e4 * d;
		}
		return new Date(date);
	},
	stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};
// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema = [
	map,
	seq,
	string,
	nullTag,
	trueTag,
	falseTag,
	intBin,
	intOct,
	int,
	intHex,
	floatNaN,
	floatExp,
	float,
	binary,
	merge,
	omap,
	pairs,
	set,
	intTime,
	floatTime,
	timestamp
];
// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
	["core", schema$2],
	["failsafe", [
		map,
		seq,
		string
	]],
	["json", schema$1],
	["yaml11", schema],
	["yaml-1.1", schema]
]);
var tagsByName = {
	binary,
	bool: boolTag,
	float: float$1,
	floatExp: floatExp$1,
	floatNaN: floatNaN$1,
	floatTime,
	int: int$1,
	intHex: intHex$1,
	intOct: intOct$1,
	intTime,
	map,
	merge,
	null: nullTag,
	omap,
	pairs,
	seq,
	set,
	timestamp
};
var coreKnownTags = {
	"tag:yaml.org,2002:binary": binary,
	"tag:yaml.org,2002:merge": merge,
	"tag:yaml.org,2002:omap": omap,
	"tag:yaml.org,2002:pairs": pairs,
	"tag:yaml.org,2002:set": set,
	"tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
	const schemaTags = schemas.get(schemaName);
	if (schemaTags && !customTags) return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
	let tags = schemaTags;
	if (!tags) {
		if (Array.isArray(customTags)) tags = [];
		else {
			const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
			throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
		}
	}
	if (Array.isArray(customTags)) for (const tag of customTags) tags = tags.concat(tag);
	else if (typeof customTags === "function") tags = customTags(tags.slice());
	if (addMergeTag) tags = tags.concat(merge);
	return tags.reduce((tags, tag) => {
		const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
		if (!tagObj) {
			const tagName = JSON.stringify(tag);
			const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
			throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
		}
		if (!tags.includes(tagObj)) tags.push(tagObj);
		return tags;
	}, []);
}
// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class Schema {
	constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
		this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
		this.name = typeof schema === "string" && schema || "core";
		this.knownTags = resolveKnownTags ? coreKnownTags : {};
		this.tags = getTags(customTags, this.name, merge);
		this.toStringOptions = toStringDefaults ?? null;
		Object.defineProperty(this, MAP, { value: map });
		Object.defineProperty(this, SCALAR$1, { value: string });
		Object.defineProperty(this, SEQ, { value: seq });
		this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
	}
	clone() {
		const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
		copy.tags = this.tags.slice();
		return copy;
	}
};
// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
	const lines = [];
	let hasDirectives = options.directives === true;
	if (options.directives !== false && doc.directives) {
		const dir = doc.directives.toString(doc);
		if (dir) {
			lines.push(dir);
			hasDirectives = true;
		} else if (doc.directives.docStart) hasDirectives = true;
	}
	if (hasDirectives) lines.push("---");
	const ctx = createStringifyContext(doc, options);
	const { commentString } = ctx.options;
	if (doc.commentBefore) {
		if (lines.length !== 1) lines.unshift("");
		const cs = commentString(doc.commentBefore);
		lines.unshift(indentComment(cs, ""));
	}
	let chompKeep = false;
	let contentComment = null;
	if (doc.contents) {
		if (isNode(doc.contents)) {
			if (doc.contents.spaceBefore && hasDirectives) lines.push("");
			if (doc.contents.commentBefore) {
				const cs = commentString(doc.contents.commentBefore);
				lines.push(indentComment(cs, ""));
			}
			ctx.forceBlockIndent = !!doc.comment;
			contentComment = doc.contents.comment;
		}
		const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
		let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
		if (contentComment) body += lineComment(body, "", commentString(contentComment));
		if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") lines[lines.length - 1] = `--- ${body}`;
		else lines.push(body);
	} else lines.push(stringify(doc.contents, ctx));
	if (doc.directives?.docEnd) {
		if (doc.comment) {
			const cs = commentString(doc.comment);
			if (cs.includes("\n")) {
				lines.push("...");
				lines.push(indentComment(cs, ""));
			} else lines.push(`... ${cs}`);
		} else lines.push("...");
	} else {
		let dc = doc.comment;
		if (dc && chompKeep) dc = dc.replace(/^\n+/, "");
		if (dc) {
			if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "") lines.push("");
			lines.push(indentComment(commentString(dc), ""));
		}
	}
	return lines.join("\n") + "\n";
}
// node_modules/yaml/browser/dist/doc/Document.js
var Document = class Document {
	constructor(value, replacer, options) {
		/** A comment before this Document */
		this.commentBefore = null;
		/** A comment immediately after this Document */
		this.comment = null;
		/** Errors encountered during parsing. */
		this.errors = [];
		/** Warnings encountered during parsing. */
		this.warnings = [];
		Object.defineProperty(this, NODE_TYPE, { value: DOC });
		let _replacer = null;
		if (typeof replacer === "function" || Array.isArray(replacer)) _replacer = replacer;
		else if (options === void 0 && replacer) {
			options = replacer;
			replacer = void 0;
		}
		const opt = Object.assign({
			intAsBigInt: false,
			keepSourceTokens: false,
			logLevel: "warn",
			prettyErrors: true,
			strict: true,
			stringKeys: false,
			uniqueKeys: true,
			version: "1.2"
		}, options);
		this.options = opt;
		let { version } = opt;
		if (options?._directives) {
			this.directives = options._directives.atDocument();
			if (this.directives.yaml.explicit) version = this.directives.yaml.version;
		} else this.directives = new Directives({ version });
		this.setSchema(version, options);
		this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
	}
	/**
	* Create a deep copy of this Document and its contents.
	*
	* Custom Node values that inherit from `Object` still refer to their original instances.
	*/
	clone() {
		const copy = Object.create(Document.prototype, { [NODE_TYPE]: { value: DOC } });
		copy.commentBefore = this.commentBefore;
		copy.comment = this.comment;
		copy.errors = this.errors.slice();
		copy.warnings = this.warnings.slice();
		copy.options = Object.assign({}, this.options);
		if (this.directives) copy.directives = this.directives.clone();
		copy.schema = this.schema.clone();
		copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
		if (this.range) copy.range = this.range.slice();
		return copy;
	}
	/** Adds a value to the document. */
	add(value) {
		if (assertCollection(this.contents)) this.contents.add(value);
	}
	/** Adds a value to the document. */
	addIn(path, value) {
		if (assertCollection(this.contents)) this.contents.addIn(path, value);
	}
	/**
	* Create a new `Alias` node, ensuring that the target `node` has the required anchor.
	*
	* If `node` already has an anchor, `name` is ignored.
	* Otherwise, the `node.anchor` value will be set to `name`,
	* or if an anchor with that name is already present in the document,
	* `name` will be used as a prefix for a new unique anchor.
	* If `name` is undefined, the generated anchor will use 'a' as a prefix.
	*/
	createAlias(node, name) {
		if (!node.anchor) {
			const prev = anchorNames(this);
			node.anchor = !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
		}
		return new Alias(node.anchor);
	}
	createNode(value, replacer, options) {
		let _replacer = void 0;
		if (typeof replacer === "function") {
			value = replacer.call({ "": value }, "", value);
			_replacer = replacer;
		} else if (Array.isArray(replacer)) {
			const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
			const asStr = replacer.filter(keyToStr).map(String);
			if (asStr.length > 0) replacer = replacer.concat(asStr);
			_replacer = replacer;
		} else if (options === void 0 && replacer) {
			options = replacer;
			replacer = void 0;
		}
		const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
		const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(this, anchorPrefix || "a");
		const ctx = {
			aliasDuplicateObjects: aliasDuplicateObjects ?? true,
			keepUndefined: keepUndefined ?? false,
			onAnchor,
			onTagObj,
			replacer: _replacer,
			schema: this.schema,
			sourceObjects
		};
		const node = createNode(value, tag, ctx);
		if (flow && isCollection(node)) node.flow = true;
		setAnchors();
		return node;
	}
	/**
	* Convert a key and a value into a `Pair` using the current schema,
	* recursively wrapping all values as `Scalar` or `Collection` nodes.
	*/
	createPair(key, value, options = {}) {
		return new Pair(this.createNode(key, null, options), this.createNode(value, null, options));
	}
	/**
	* Removes a value from the document.
	* @returns `true` if the item was found and removed.
	*/
	delete(key) {
		return assertCollection(this.contents) ? this.contents.delete(key) : false;
	}
	/**
	* Removes a value from the document.
	* @returns `true` if the item was found and removed.
	*/
	deleteIn(path) {
		if (isEmptyPath(path)) {
			if (this.contents == null) return false;
			this.contents = null;
			return true;
		}
		return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
	}
	/**
	* Returns item at `key`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	get(key, keepScalar) {
		return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
	}
	/**
	* Returns item at `path`, or `undefined` if not found. By default unwraps
	* scalar values from their surrounding node; to disable set `keepScalar` to
	* `true` (collections are always returned intact).
	*/
	getIn(path, keepScalar) {
		if (isEmptyPath(path)) return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
		return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
	}
	/**
	* Checks if the document includes a value with the key `key`.
	*/
	has(key) {
		return isCollection(this.contents) ? this.contents.has(key) : false;
	}
	/**
	* Checks if the document includes a value at `path`.
	*/
	hasIn(path) {
		if (isEmptyPath(path)) return this.contents !== void 0;
		return isCollection(this.contents) ? this.contents.hasIn(path) : false;
	}
	/**
	* Sets a value in this document. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	set(key, value) {
		if (this.contents == null) this.contents = collectionFromPath(this.schema, [key], value);
		else if (assertCollection(this.contents)) this.contents.set(key, value);
	}
	/**
	* Sets a value in this document. For `!!set`, `value` needs to be a
	* boolean to add/remove the item from the set.
	*/
	setIn(path, value) {
		if (isEmptyPath(path)) this.contents = value;
		else if (this.contents == null) this.contents = collectionFromPath(this.schema, Array.from(path), value);
		else if (assertCollection(this.contents)) this.contents.setIn(path, value);
	}
	/**
	* Change the YAML version and schema used by the document.
	* A `null` version disables support for directives, explicit tags, anchors, and aliases.
	* It also requires the `schema` option to be given as a `Schema` instance value.
	*
	* Overrides all previously set schema options.
	*/
	setSchema(version, options = {}) {
		if (typeof version === "number") version = String(version);
		let opt;
		switch (version) {
			case "1.1":
				if (this.directives) this.directives.yaml.version = "1.1";
				else this.directives = new Directives({ version: "1.1" });
				opt = {
					resolveKnownTags: false,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				if (this.directives) this.directives.yaml.version = version;
				else this.directives = new Directives({ version });
				opt = {
					resolveKnownTags: true,
					schema: "core"
				};
				break;
			case null:
				if (this.directives) delete this.directives;
				opt = null;
				break;
			default: {
				const sv = JSON.stringify(version);
				throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
			}
		}
		if (options.schema instanceof Object) this.schema = options.schema;
		else if (opt) this.schema = new Schema(Object.assign(opt, options));
		else throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
	}
	toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
		const ctx = {
			anchors: /* @__PURE__ */ new Map(),
			doc: this,
			keep: !json,
			mapAsMap: mapAsMap === true,
			mapKeyWarned: false,
			maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
		};
		const res = toJS(this.contents, jsonArg ?? "", ctx);
		if (typeof onAnchor === "function") for (const { count, res } of ctx.anchors.values()) onAnchor(res, count);
		return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
	}
	/**
	* A JSON representation of the document `contents`.
	*
	* @param jsonArg Used by `JSON.stringify` to indicate the array index or
	*   property name.
	*/
	toJSON(jsonArg, onAnchor) {
		return this.toJS({
			json: true,
			jsonArg,
			mapAsMap: false,
			onAnchor
		});
	}
	/** A YAML representation of the document. */
	toString(options = {}) {
		if (this.errors.length > 0) throw new Error("Document with errors cannot be stringified");
		if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
			const s = JSON.stringify(options.indent);
			throw new Error(`"indent" option must be a positive integer, not ${s}`);
		}
		return stringifyDocument(this, options);
	}
};
function assertCollection(contents) {
	if (isCollection(contents)) return true;
	throw new Error("Expected a YAML collection as document contents");
}
// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
	constructor(name, pos, code, message) {
		super();
		this.name = name;
		this.code = code;
		this.message = message;
		this.pos = pos;
	}
};
var YAMLParseError = class extends YAMLError {
	constructor(pos, code, message) {
		super("YAMLParseError", pos, code, message);
	}
};
var YAMLWarning = class extends YAMLError {
	constructor(pos, code, message) {
		super("YAMLWarning", pos, code, message);
	}
};
var prettifyError = (src, lc) => (error) => {
	if (error.pos[0] === -1) return;
	error.linePos = error.pos.map((pos) => lc.linePos(pos));
	const { line, col } = error.linePos[0];
	error.message += ` at line ${line}, column ${col}`;
	let ci = col - 1;
	let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
	if (ci >= 60 && lineStr.length > 80) {
		const trimStart = Math.min(ci - 39, lineStr.length - 79);
		lineStr = "…" + lineStr.substring(trimStart);
		ci -= trimStart - 1;
	}
	if (lineStr.length > 80) lineStr = lineStr.substring(0, 79) + "…";
	if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
		let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
		if (prev.length > 80) prev = prev.substring(0, 79) + "…\n";
		lineStr = prev + lineStr;
	}
	if (/[^ ]/.test(lineStr)) {
		let count = 1;
		const end = error.linePos[1];
		if (end?.line === line && end.col > col) count = Math.max(1, Math.min(end.col - col, 80 - ci));
		const pointer = " ".repeat(ci) + "^".repeat(count);
		error.message += `:\n\n${lineStr}\n${pointer}\n`;
	}
};
// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
	let spaceBefore = false;
	let atNewline = startOnNewline;
	let hasSpace = startOnNewline;
	let comment = "";
	let commentSep = "";
	let hasNewline = false;
	let reqSpace = false;
	let tab = null;
	let anchor = null;
	let tag = null;
	let newlineAfterProp = null;
	let comma = null;
	let found = null;
	let start = null;
	for (const token of tokens) {
		if (reqSpace) {
			if (token.type !== "space" && token.type !== "newline" && token.type !== "comma") onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
			reqSpace = false;
		}
		if (tab) {
			if (atNewline && token.type !== "comment" && token.type !== "newline") onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
			tab = null;
		}
		switch (token.type) {
			case "space":
				if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) tab = token;
				hasSpace = true;
				break;
			case "comment": {
				if (!hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
				const cb = token.source.substring(1) || " ";
				if (!comment) comment = cb;
				else comment += commentSep + cb;
				commentSep = "";
				atNewline = false;
				break;
			}
			case "newline":
				if (atNewline) {
					if (comment) comment += token.source;
					else if (!found || indicator !== "seq-item-ind") spaceBefore = true;
				} else commentSep += token.source;
				atNewline = true;
				hasNewline = true;
				if (anchor || tag) newlineAfterProp = token;
				hasSpace = true;
				break;
			case "anchor":
				if (anchor) onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
				if (token.source.endsWith(":")) onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
				anchor = token;
				start ?? (start = token.offset);
				atNewline = false;
				hasSpace = false;
				reqSpace = true;
				break;
			case "tag":
				if (tag) onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
				tag = token;
				start ?? (start = token.offset);
				atNewline = false;
				hasSpace = false;
				reqSpace = true;
				break;
			case indicator:
				if (anchor || tag) onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
				if (found) onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
				found = token;
				atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
				hasSpace = false;
				break;
			case "comma": if (flow) {
				if (comma) onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
				comma = token;
				atNewline = false;
				hasSpace = false;
				break;
			}
			default:
				onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
				atNewline = false;
				hasSpace = false;
		}
	}
	const last = tokens[tokens.length - 1];
	const end = last ? last.offset + last.source.length : offset;
	if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
	if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq")) onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
	return {
		comma,
		found,
		spaceBefore,
		comment,
		hasNewline,
		anchor,
		tag,
		newlineAfterProp,
		end,
		start: start ?? end
	};
}
// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
	if (!key) return null;
	switch (key.type) {
		case "alias":
		case "scalar":
		case "double-quoted-scalar":
		case "single-quoted-scalar":
			if (key.source.includes("\n")) return true;
			if (key.end) {
				for (const st of key.end) if (st.type === "newline") return true;
			}
			return false;
		case "flow-collection":
			for (const it of key.items) {
				for (const st of it.start) if (st.type === "newline") return true;
				if (it.sep) {
					for (const st of it.sep) if (st.type === "newline") return true;
				}
				if (containsNewline(it.key) || containsNewline(it.value)) return true;
			}
			return false;
		default: return true;
	}
}
// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
	if (fc?.type === "flow-collection") {
		const end = fc.end[0];
		if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) onError(end, "BAD_INDENT", "Flow end indicator should be more indented than parent", true);
	}
}
// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
	const { uniqueKeys } = ctx.options;
	if (uniqueKeys === false) return false;
	const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
	return items.some((pair) => isEqual(pair.key, search));
}
// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
	const map = new ((tag?.nodeClass) ?? YAMLMap)(ctx.schema);
	if (ctx.atRoot) ctx.atRoot = false;
	let offset = bm.offset;
	let commentEnd = null;
	for (const collItem of bm.items) {
		const { start, key, sep, value } = collItem;
		const keyProps = resolveProps(start, {
			indicator: "explicit-key-ind",
			next: key ?? sep?.[0],
			offset,
			onError,
			parentIndent: bm.indent,
			startOnNewline: true
		});
		const implicitKey = !keyProps.found;
		if (implicitKey) {
			if (key) {
				if (key.type === "block-seq") onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
				else if ("indent" in key && key.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
			}
			if (!keyProps.anchor && !keyProps.tag && !sep) {
				commentEnd = keyProps.end;
				if (keyProps.comment) {
					if (map.comment) map.comment += "\n" + keyProps.comment;
					else map.comment = keyProps.comment;
				}
				continue;
			}
			if (keyProps.newlineAfterProp || containsNewline(key)) onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else if (keyProps.found?.indent !== bm.indent) onError(offset, "BAD_INDENT", startColMsg);
		ctx.atKey = true;
		const keyStart = keyProps.end;
		const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
		if (ctx.schema.compat) flowIndentCheck(bm.indent, key, onError);
		ctx.atKey = false;
		if (mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
		const valueProps = resolveProps(sep ?? [], {
			indicator: "map-value-ind",
			next: value,
			offset: keyNode.range[2],
			onError,
			parentIndent: bm.indent,
			startOnNewline: !key || key.type === "block-scalar"
		});
		offset = valueProps.end;
		if (valueProps.found) {
			if (implicitKey) {
				if (value?.type === "block-map" && !valueProps.hasNewline) onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
				if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024) onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
			}
			const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
			if (ctx.schema.compat) flowIndentCheck(bm.indent, value, onError);
			offset = valueNode.range[2];
			const pair = new Pair(keyNode, valueNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			map.items.push(pair);
		} else {
			if (implicitKey) onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
			if (valueProps.comment) {
				if (keyNode.comment) keyNode.comment += "\n" + valueProps.comment;
				else keyNode.comment = valueProps.comment;
			}
			const pair = new Pair(keyNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			map.items.push(pair);
		}
	}
	if (commentEnd && commentEnd < offset) onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
	map.range = [
		bm.offset,
		offset,
		commentEnd ?? offset
	];
	return map;
}
// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
	const seq = new ((tag?.nodeClass) ?? YAMLSeq)(ctx.schema);
	if (ctx.atRoot) ctx.atRoot = false;
	if (ctx.atKey) ctx.atKey = false;
	let offset = bs.offset;
	let commentEnd = null;
	for (const { start, value } of bs.items) {
		const props = resolveProps(start, {
			indicator: "seq-item-ind",
			next: value,
			offset,
			onError,
			parentIndent: bs.indent,
			startOnNewline: true
		});
		if (!props.found) {
			if (props.anchor || props.tag || value) {
				if (value?.type === "block-seq") onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
				else onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
			} else {
				commentEnd = props.end;
				if (props.comment) seq.comment = props.comment;
				continue;
			}
		}
		const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
		if (ctx.schema.compat) flowIndentCheck(bs.indent, value, onError);
		offset = node.range[2];
		seq.items.push(node);
	}
	seq.range = [
		bs.offset,
		offset,
		commentEnd ?? offset
	];
	return seq;
}
// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
	let comment = "";
	if (end) {
		let hasSpace = false;
		let sep = "";
		for (const token of end) {
			const { source, type } = token;
			switch (type) {
				case "space":
					hasSpace = true;
					break;
				case "comment": {
					if (reqSpace && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					const cb = source.substring(1) || " ";
					if (!comment) comment = cb;
					else comment += sep + cb;
					sep = "";
					break;
				}
				case "newline":
					if (comment) sep += source;
					hasSpace = true;
					break;
				default: onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
			}
			offset += source.length;
		}
	}
	return {
		comment,
		offset
	};
}
// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
	const isMap = fc.start.source === "{";
	const fcName = isMap ? "flow map" : "flow sequence";
	const coll = new ((tag?.nodeClass) ?? (isMap ? YAMLMap : YAMLSeq))(ctx.schema);
	coll.flow = true;
	const atRoot = ctx.atRoot;
	if (atRoot) ctx.atRoot = false;
	if (ctx.atKey) ctx.atKey = false;
	let offset = fc.offset + fc.start.source.length;
	for (let i = 0; i < fc.items.length; ++i) {
		const collItem = fc.items[i];
		const { start, key, sep, value } = collItem;
		const props = resolveProps(start, {
			flow: fcName,
			indicator: "explicit-key-ind",
			next: key ?? sep?.[0],
			offset,
			onError,
			parentIndent: fc.indent,
			startOnNewline: false
		});
		if (!props.found) {
			if (!props.anchor && !props.tag && !sep && !value) {
				if (i === 0 && props.comma) onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
				else if (i < fc.items.length - 1) onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
				if (props.comment) {
					if (coll.comment) coll.comment += "\n" + props.comment;
					else coll.comment = props.comment;
				}
				offset = props.end;
				continue;
			}
			if (!isMap && ctx.options.strict && containsNewline(key)) onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
		}
		if (i === 0) {
			if (props.comma) onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
		} else {
			if (!props.comma) onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
			if (props.comment) {
				let prevItemComment = "";
				loop: for (const st of start) switch (st.type) {
					case "comma":
					case "space": break;
					case "comment":
						prevItemComment = st.source.substring(1);
						break loop;
					default: break loop;
				}
				if (prevItemComment) {
					let prev = coll.items[coll.items.length - 1];
					if (isPair(prev)) prev = prev.value ?? prev.key;
					if (prev.comment) prev.comment += "\n" + prevItemComment;
					else prev.comment = prevItemComment;
					props.comment = props.comment.substring(prevItemComment.length + 1);
				}
			}
		}
		if (!isMap && !sep && !props.found) {
			const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
			coll.items.push(valueNode);
			offset = valueNode.range[2];
			if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
		} else {
			ctx.atKey = true;
			const keyStart = props.end;
			const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
			if (isBlock(key)) onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
			ctx.atKey = false;
			const valueProps = resolveProps(sep ?? [], {
				flow: fcName,
				indicator: "map-value-ind",
				next: value,
				offset: keyNode.range[2],
				onError,
				parentIndent: fc.indent,
				startOnNewline: false
			});
			if (valueProps.found) {
				if (!isMap && !props.found && ctx.options.strict) {
					if (sep) for (const st of sep) {
						if (st === valueProps.found) break;
						if (st.type === "newline") {
							onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
							break;
						}
					}
					if (props.start < valueProps.found.offset - 1024) onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
				}
			} else if (value) {
				if ("source" in value && value.source?.[0] === ":") onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
				else onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
			}
			const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
			if (valueNode) {
				if (isBlock(value)) onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
			} else if (valueProps.comment) {
				if (keyNode.comment) keyNode.comment += "\n" + valueProps.comment;
				else keyNode.comment = valueProps.comment;
			}
			const pair = new Pair(keyNode, valueNode);
			if (ctx.options.keepSourceTokens) pair.srcToken = collItem;
			if (isMap) {
				const map = coll;
				if (mapIncludes(ctx, map.items, keyNode)) onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
				map.items.push(pair);
			} else {
				const map = new YAMLMap(ctx.schema);
				map.flow = true;
				map.items.push(pair);
				const endRange = (valueNode ?? keyNode).range;
				map.range = [
					keyNode.range[0],
					endRange[1],
					endRange[2]
				];
				coll.items.push(map);
			}
			offset = valueNode ? valueNode.range[2] : valueProps.end;
		}
	}
	const expectedEnd = isMap ? "}" : "]";
	const [ce, ...ee] = fc.end;
	let cePos = offset;
	if (ce?.source === expectedEnd) cePos = ce.offset + ce.source.length;
	else {
		const name = fcName[0].toUpperCase() + fcName.substring(1);
		const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
		onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
		if (ce && ce.source.length !== 1) ee.unshift(ce);
	}
	if (ee.length > 0) {
		const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
		if (end.comment) {
			if (coll.comment) coll.comment += "\n" + end.comment;
			else coll.comment = end.comment;
		}
		coll.range = [
			fc.offset,
			cePos,
			end.offset
		];
	} else coll.range = [
		fc.offset,
		cePos,
		cePos
	];
	return coll;
}
// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN, ctx, token, onError, tagName, tag) {
	const coll = token.type === "block-map" ? resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection(CN, ctx, token, onError, tag);
	const Coll = coll.constructor;
	if (tagName === "!" || tagName === Coll.tagName) {
		coll.tag = Coll.tagName;
		return coll;
	}
	if (tagName) coll.tag = tagName;
	return coll;
}
function composeCollection(CN, ctx, token, props, onError) {
	const tagToken = props.tag;
	const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
	if (token.type === "block-seq") {
		const { anchor, newlineAfterProp: nl } = props;
		const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
		if (lastProp && (!nl || nl.offset < lastProp.offset)) onError(lastProp, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
	if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") return resolveCollection(CN, ctx, token, onError, tagName);
	let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
	if (!tag) {
		const kt = ctx.schema.knownTags[tagName];
		if (kt?.collection === expType) {
			ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
			tag = kt;
		} else {
			if (kt) onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
			else onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
			return resolveCollection(CN, ctx, token, onError, tagName);
		}
	}
	const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
	const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
	const node = isNode(res) ? res : new Scalar(res);
	node.range = coll.range;
	node.tag = tagName;
	if (tag?.format) node.format = tag.format;
	return node;
}
// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
	const start = scalar.offset;
	const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
	if (!header) return {
		value: "",
		type: null,
		comment: "",
		range: [
			start,
			start,
			start
		]
	};
	const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
	const lines = scalar.source ? splitLines(scalar.source) : [];
	let chompStart = lines.length;
	for (let i = lines.length - 1; i >= 0; --i) {
		const content = lines[i][1];
		if (content === "" || content === "\r") chompStart = i;
		else break;
	}
	if (chompStart === 0) {
		const value = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
		let end = start + header.length;
		if (scalar.source) end += scalar.source.length;
		return {
			value,
			type,
			comment: header.comment,
			range: [
				start,
				end,
				end
			]
		};
	}
	let trimIndent = scalar.indent + header.indent;
	let offset = scalar.offset + header.length;
	let contentStart = 0;
	for (let i = 0; i < chompStart; ++i) {
		const [indent, content] = lines[i];
		if (content === "" || content === "\r") {
			if (header.indent === 0 && indent.length > trimIndent) trimIndent = indent.length;
		} else {
			if (indent.length < trimIndent) onError(offset + indent.length, "MISSING_CHAR", "Block scalars with more-indented leading empty lines must use an explicit indentation indicator");
			if (header.indent === 0) trimIndent = indent.length;
			contentStart = i;
			if (trimIndent === 0 && !ctx.atRoot) onError(offset, "BAD_INDENT", "Block scalar values in collections must be indented");
			break;
		}
		offset += indent.length + content.length + 1;
	}
	for (let i = lines.length - 1; i >= chompStart; --i) if (lines[i][0].length > trimIndent) chompStart = i + 1;
	let value = "";
	let sep = "";
	let prevMoreIndented = false;
	for (let i = 0; i < contentStart; ++i) value += lines[i][0].slice(trimIndent) + "\n";
	for (let i = contentStart; i < chompStart; ++i) {
		let [indent, content] = lines[i];
		offset += indent.length + content.length + 1;
		const crlf = content[content.length - 1] === "\r";
		if (crlf) content = content.slice(0, -1);
		/* istanbul ignore if already caught in lexer */
		if (content && indent.length < trimIndent) {
			const message = `Block scalar lines must not be less indented than their ${header.indent ? "explicit indentation indicator" : "first line"}`;
			onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
			indent = "";
		}
		if (type === Scalar.BLOCK_LITERAL) {
			value += sep + indent.slice(trimIndent) + content;
			sep = "\n";
		} else if (indent.length > trimIndent || content[0] === "	") {
			if (sep === " ") sep = "\n";
			else if (!prevMoreIndented && sep === "\n") sep = "\n\n";
			value += sep + indent.slice(trimIndent) + content;
			sep = "\n";
			prevMoreIndented = true;
		} else if (content === "") {
			if (sep === "\n") value += "\n";
			else sep = "\n";
		} else {
			value += sep + content;
			sep = " ";
			prevMoreIndented = false;
		}
	}
	switch (header.chomp) {
		case "-": break;
		case "+":
			for (let i = chompStart; i < lines.length; ++i) value += "\n" + lines[i][0].slice(trimIndent);
			if (value[value.length - 1] !== "\n") value += "\n";
			break;
		default: value += "\n";
	}
	const end = start + header.length + scalar.source.length;
	return {
		value,
		type,
		comment: header.comment,
		range: [
			start,
			end,
			end
		]
	};
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
	/* istanbul ignore if should not happen */
	if (props[0].type !== "block-scalar-header") {
		onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
		return null;
	}
	const { source } = props[0];
	const mode = source[0];
	let indent = 0;
	let chomp = "";
	let error = -1;
	for (let i = 1; i < source.length; ++i) {
		const ch = source[i];
		if (!chomp && (ch === "-" || ch === "+")) chomp = ch;
		else {
			const n = Number(ch);
			if (!indent && n) indent = n;
			else if (error === -1) error = offset + i;
		}
	}
	if (error !== -1) onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
	let hasSpace = false;
	let comment = "";
	let length = source.length;
	for (let i = 1; i < props.length; ++i) {
		const token = props[i];
		switch (token.type) {
			case "space": hasSpace = true;
			case "newline":
				length += token.source.length;
				break;
			case "comment":
				if (strict && !hasSpace) onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
				length += token.source.length;
				comment = token.source.substring(1);
				break;
			case "error":
				onError(token, "UNEXPECTED_TOKEN", token.message);
				length += token.source.length;
				break;
			/* istanbul ignore next should not happen */
			default: {
				onError(token, "UNEXPECTED_TOKEN", `Unexpected token in block scalar header: ${token.type}`);
				const ts = token.source;
				if (ts && typeof ts === "string") length += ts.length;
			}
		}
	}
	return {
		mode,
		indent,
		chomp,
		comment,
		length
	};
}
/** @returns Array of lines split up as `[indent, content]` */
function splitLines(source) {
	const split = source.split(/\n( *)/);
	const first = split[0];
	const m = first.match(/^( *)/);
	const lines = [m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first]];
	for (let i = 1; i < split.length; i += 2) lines.push([split[i], split[i + 1]]);
	return lines;
}
// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
	const { offset, type, source, end } = scalar;
	let _type;
	let value;
	const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
	switch (type) {
		case "scalar":
			_type = Scalar.PLAIN;
			value = plainValue(source, _onError);
			break;
		case "single-quoted-scalar":
			_type = Scalar.QUOTE_SINGLE;
			value = singleQuotedValue(source, _onError);
			break;
		case "double-quoted-scalar":
			_type = Scalar.QUOTE_DOUBLE;
			value = doubleQuotedValue(source, _onError);
			break;
		/* istanbul ignore next should not happen */
		default:
			onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
			return {
				value: "",
				type: null,
				comment: "",
				range: [
					offset,
					offset + source.length,
					offset + source.length
				]
			};
	}
	const valueEnd = offset + source.length;
	const re = resolveEnd(end, valueEnd, strict, onError);
	return {
		value,
		type: _type,
		comment: re.comment,
		range: [
			offset,
			valueEnd,
			re.offset
		]
	};
}
function plainValue(source, onError) {
	let badChar = "";
	switch (source[0]) {
		/* istanbul ignore next should not happen */
		case "	":
			badChar = "a tab character";
			break;
		case ",":
			badChar = "flow indicator character ,";
			break;
		case "%":
			badChar = "directive indicator character %";
			break;
		case "|":
		case ">":
			badChar = `block scalar indicator ${source[0]}`;
			break;
		case "@":
		case "`": badChar = `reserved character ${source[0]}`;
	}
	if (badChar) onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
	return unfoldLines(source);
}
function singleQuotedValue(source, onError) {
	if (source[source.length - 1] !== "'" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
	return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source) {
	const line = /(.*?)\r?\n/sy;
	let match = line.exec(source);
	if (!match) return source;
	/**
	* The negative lookbehinds in these RegExps are to
	* prevent causing a polynomial search time in certain cases.
	*
	* The try-catch is for Safari < 16.4 and other old browsers:
	* https://caniuse.com/js-regexp-lookbehind
	*/
	let trimEnd, trimBoth;
	try {
		trimEnd = /* @__PURE__ */ new RegExp("(?<![ 	])[ 	]+$");
		trimBoth = /* @__PURE__ */ new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
	} catch {
		trimEnd = /[ \t]+$/;
		trimBoth = /^[ \t]+|[ \t]+$/g;
	}
	let res = match[1].replace(trimEnd, "");
	let sep = " ";
	let pos = line.lastIndex;
	while (match = line.exec(source)) {
		const lm = match[1].replace(trimBoth, "");
		if (lm === "") {
			if (sep === "\n") res += sep;
			else sep = "\n";
		} else {
			res += sep + lm;
			sep = " ";
		}
		pos = line.lastIndex;
	}
	const last = /[ \t]*(.*)/sy;
	last.lastIndex = pos;
	match = last.exec(source);
	return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source, onError) {
	let res = "";
	for (let i = 1; i < source.length - 1; ++i) {
		const ch = source[i];
		if (ch === "\r" && source[i + 1] === "\n") continue;
		if (ch === "\n") {
			const { fold, offset } = foldNewline(source, i);
			res += fold;
			i = offset;
		} else if (ch === "\\") {
			let next = source[++i];
			const cc = escapeCodes[next];
			if (cc) res += cc;
			else if (next === "\n") {
				next = source[i + 1];
				while (next === " " || next === "	") next = source[++i + 1];
			} else if (next === "\r" && source[i + 1] === "\n") {
				next = source[++i + 1];
				while (next === " " || next === "	") next = source[++i + 1];
			} else if (next === "x" || next === "u" || next === "U") {
				const length = next === "x" ? 2 : next === "u" ? 4 : 8;
				res += parseCharCode(source, i + 1, length, onError);
				i += length;
			} else {
				const raw = source.substr(i - 1, 2);
				onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
				res += raw;
			}
		} else if (ch === " " || ch === "	") {
			const wsStart = i;
			let next = source[i + 1];
			while (next === " " || next === "	") next = source[++i + 1];
			if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n")) res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
		} else res += ch;
	}
	if (source[source.length - 1] !== "\"" || source.length === 1) onError(source.length, "MISSING_CHAR", "Missing closing \"quote");
	return res;
}
/**
* Fold a single newline into a space, multiple newlines to N - 1 newlines.
* Presumes `source[offset] === '\n'`
*/
function foldNewline(source, offset) {
	let fold = "";
	let ch = source[offset + 1];
	while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
		if (ch === "\r" && source[offset + 2] !== "\n") break;
		if (ch === "\n") fold += "\n";
		offset += 1;
		ch = source[offset + 1];
	}
	if (!fold) fold = " ";
	return {
		fold,
		offset
	};
}
var escapeCodes = {
	"0": "\0",
	a: "\x07",
	b: "\b",
	e: "\x1B",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "	",
	v: "\v",
	N: "",
	_: "\xA0",
	L: "\u2028",
	P: "\u2029",
	" ": " ",
	"\"": "\"",
	"/": "/",
	"\\": "\\",
	"	": "	"
};
function parseCharCode(source, offset, length, onError) {
	const cc = source.substr(offset, length);
	const code = cc.length === length && /^[0-9a-fA-F]+$/.test(cc) ? parseInt(cc, 16) : NaN;
	try {
		return String.fromCodePoint(code);
	} catch {
		const raw = source.substr(offset - 2, length + 2);
		onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
		return raw;
	}
}
// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
	const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
	const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
	let tag;
	if (ctx.options.stringKeys && ctx.atKey) tag = ctx.schema[SCALAR$1];
	else if (tagName) tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
	else if (token.type === "scalar") tag = findScalarTagByTest(ctx, value, token, onError);
	else tag = ctx.schema[SCALAR$1];
	let scalar;
	try {
		const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
		scalar = isScalar(res) ? res : new Scalar(res);
	} catch (error) {
		const msg = error instanceof Error ? error.message : String(error);
		onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
		scalar = new Scalar(value);
	}
	scalar.range = range;
	scalar.source = value;
	if (type) scalar.type = type;
	if (tagName) scalar.tag = tagName;
	if (tag.format) scalar.format = tag.format;
	if (comment) scalar.comment = comment;
	return scalar;
}
function findScalarTagByName(schema, value, tagName, tagToken, onError) {
	if (tagName === "!") return schema[SCALAR$1];
	const matchWithTest = [];
	for (const tag of schema.tags) if (!tag.collection && tag.tag === tagName) {
		if (tag.default && tag.test) matchWithTest.push(tag);
		else return tag;
	}
	for (const tag of matchWithTest) if (tag.test?.test(value)) return tag;
	const kt = schema.knownTags[tagName];
	if (kt && !kt.collection) {
		schema.tags.push(Object.assign({}, kt, {
			default: false,
			test: void 0
		}));
		return kt;
	}
	onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
	return schema[SCALAR$1];
}
function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
	const tag = schema.tags.find((tag) => (tag.default === true || atKey && tag.default === "key") && tag.test?.test(value)) || schema[SCALAR$1];
	if (schema.compat) {
		const compat = schema.compat.find((tag) => tag.default && tag.test?.test(value)) ?? schema[SCALAR$1];
		if (tag.tag !== compat.tag) onError(token, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${directives.tagString(tag.tag)} or ${directives.tagString(compat.tag)}`, true);
	}
	return tag;
}
// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
	if (before) {
		pos ?? (pos = before.length);
		for (let i = pos - 1; i >= 0; --i) {
			let st = before[i];
			switch (st.type) {
				case "space":
				case "comment":
				case "newline":
					offset -= st.source.length;
					continue;
			}
			st = before[++i];
			while (st?.type === "space") {
				offset += st.source.length;
				st = before[++i];
			}
			break;
		}
	}
	return offset;
}
// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = {
	composeNode,
	composeEmptyNode
};
function composeNode(ctx, token, props, onError) {
	const atKey = ctx.atKey;
	const { spaceBefore, comment, anchor, tag } = props;
	let node;
	let isSrcToken = true;
	switch (token.type) {
		case "alias":
			node = composeAlias(ctx, token, onError);
			if (anchor || tag) onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			node = composeScalar(ctx, token, tag, onError);
			if (anchor) node.anchor = anchor.source.substring(1);
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				node = composeCollection(CN, ctx, token, props, onError);
				if (anchor) node.anchor = anchor.source.substring(1);
			} catch (error) {
				onError(token, "RESOURCE_EXHAUSTION", error instanceof Error ? error.message : String(error));
			}
			break;
		default:
			onError(token, "UNEXPECTED_TOKEN", token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`);
			isSrcToken = false;
	}
	node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
	if (anchor && node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
	if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) onError(tag ?? token, "NON_STRING_KEY", "With stringKeys, all keys must be strings");
	if (spaceBefore) node.spaceBefore = true;
	if (comment) {
		if (token.type === "scalar" && token.source === "") node.comment = comment;
		else node.commentBefore = comment;
	}
	if (ctx.options.keepSourceTokens && isSrcToken) node.srcToken = token;
	return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
	const node = composeScalar(ctx, {
		type: "scalar",
		offset: emptyScalarPosition(offset, before, pos),
		indent: -1,
		source: ""
	}, tag, onError);
	if (anchor) {
		node.anchor = anchor.source.substring(1);
		if (node.anchor === "") onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
	}
	if (spaceBefore) node.spaceBefore = true;
	if (comment) {
		node.comment = comment;
		node.range[2] = end;
	}
	return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
	const alias = new Alias(source.substring(1));
	if (alias.source === "") onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
	if (alias.source.endsWith(":")) onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
	const valueEnd = offset + source.length;
	const re = resolveEnd(end, valueEnd, options.strict, onError);
	alias.range = [
		offset,
		valueEnd,
		re.offset
	];
	if (re.comment) alias.comment = re.comment;
	return alias;
}
// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start, value, end }, onError) {
	const doc = new Document(void 0, Object.assign({ _directives: directives }, options));
	const ctx = {
		atKey: false,
		atRoot: true,
		directives: doc.directives,
		options: doc.options,
		schema: doc.schema
	};
	const props = resolveProps(start, {
		indicator: "doc-start",
		next: value ?? end?.[0],
		offset,
		onError,
		parentIndent: 0,
		startOnNewline: true
	});
	if (props.found) {
		doc.directives.docStart = true;
		if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline) onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
	}
	doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
	const contentEnd = doc.contents.range[2];
	const re = resolveEnd(end, contentEnd, false, onError);
	if (re.comment) doc.comment = re.comment;
	doc.range = [
		offset,
		contentEnd,
		re.offset
	];
	return doc;
}
// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
	if (typeof src === "number") return [src, src + 1];
	if (Array.isArray(src)) return src.length === 2 ? src : [src[0], src[1]];
	const { offset, source } = src;
	return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
	let comment = "";
	let atComment = false;
	let afterEmptyLine = false;
	for (let i = 0; i < prelude.length; ++i) {
		const source = prelude[i];
		switch (source[0]) {
			case "#":
				comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
				atComment = true;
				afterEmptyLine = false;
				break;
			case "%":
				if (prelude[i + 1]?.[0] !== "#") i += 1;
				atComment = false;
				break;
			default:
				if (!atComment) afterEmptyLine = true;
				atComment = false;
		}
	}
	return {
		comment,
		afterEmptyLine
	};
}
/**
* Compose a stream of CST nodes into a stream of YAML Documents.
*
* ```ts
* import { Composer, Parser } from 'yaml'
*
* const src: string = ...
* const tokens = new Parser().parse(src)
* const docs = new Composer().compose(tokens)
* ```
*/
var Composer = class {
	constructor(options = {}) {
		this.doc = null;
		this.atDirectives = false;
		this.prelude = [];
		this.errors = [];
		this.warnings = [];
		this.onError = (source, code, message, warning) => {
			const pos = getErrorPos(source);
			if (warning) this.warnings.push(new YAMLWarning(pos, code, message));
			else this.errors.push(new YAMLParseError(pos, code, message));
		};
		this.directives = new Directives({ version: options.version || "1.2" });
		this.options = options;
	}
	decorate(doc, afterDoc) {
		const { comment, afterEmptyLine } = parsePrelude(this.prelude);
		if (comment) {
			const dc = doc.contents;
			if (afterDoc) doc.comment = doc.comment ? `${doc.comment}\n${comment}` : comment;
			else if (afterEmptyLine || doc.directives.docStart || !dc) doc.commentBefore = comment;
			else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
				let it = dc.items[0];
				if (isPair(it)) it = it.key;
				const cb = it.commentBefore;
				it.commentBefore = cb ? `${comment}\n${cb}` : comment;
			} else {
				const cb = dc.commentBefore;
				dc.commentBefore = cb ? `${comment}\n${cb}` : comment;
			}
		}
		if (afterDoc) {
			for (let i = 0; i < this.errors.length; ++i) doc.errors.push(this.errors[i]);
			for (let i = 0; i < this.warnings.length; ++i) doc.warnings.push(this.warnings[i]);
		} else {
			doc.errors = this.errors;
			doc.warnings = this.warnings;
		}
		this.prelude = [];
		this.errors = [];
		this.warnings = [];
	}
	/**
	* Current stream status information.
	*
	* Mostly useful at the end of input for an empty stream.
	*/
	streamInfo() {
		return {
			comment: parsePrelude(this.prelude).comment,
			directives: this.directives,
			errors: this.errors,
			warnings: this.warnings
		};
	}
	/**
	* Compose tokens into documents.
	*
	* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
	* @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
	*/
	*compose(tokens, forceDoc = false, endOffset = -1) {
		for (const token of tokens) yield* this.next(token);
		yield* this.end(forceDoc, endOffset);
	}
	/** Advance the composer by one CST token. */
	*next(token) {
		switch (token.type) {
			case "directive":
				this.directives.add(token.source, (offset, message, warning) => {
					const pos = getErrorPos(token);
					pos[0] += offset;
					this.onError(pos, "BAD_DIRECTIVE", message, warning);
				});
				this.prelude.push(token.source);
				this.atDirectives = true;
				break;
			case "document": {
				const doc = composeDoc(this.options, this.directives, token, this.onError);
				if (this.atDirectives && !doc.directives.docStart) this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
				this.decorate(doc, false);
				if (this.doc) yield this.doc;
				this.doc = doc;
				this.atDirectives = false;
				break;
			}
			case "byte-order-mark":
			case "space": break;
			case "comment":
			case "newline":
				this.prelude.push(token.source);
				break;
			case "error": {
				const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
				const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
				if (this.atDirectives || !this.doc) this.errors.push(error);
				else this.doc.errors.push(error);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = true;
				const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
				this.decorate(this.doc, true);
				if (end.comment) {
					const dc = this.doc.comment;
					this.doc.comment = dc ? `${dc}\n${end.comment}` : end.comment;
				}
				this.doc.range[2] = end.offset;
				break;
			}
			default: this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
		}
	}
	/**
	* Call at end of input to yield any remaining document.
	*
	* @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
	* @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
	*/
	*end(forceDoc = false, endOffset = -1) {
		if (this.doc) {
			this.decorate(this.doc, true);
			yield this.doc;
			this.doc = null;
		} else if (forceDoc) {
			const doc = new Document(void 0, Object.assign({ _directives: this.directives }, this.options));
			if (this.atDirectives) this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
			doc.range = [
				0,
				endOffset,
				endOffset
			];
			this.decorate(doc, false);
			yield doc;
		}
	}
};
// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK = Symbol("break visit");
var SKIP = Symbol("skip children");
var REMOVE = Symbol("remove item");
/**
* Apply a visitor to a CST document or item.
*
* Walks through the tree (depth-first) starting from the root, calling a
* `visitor` function with two arguments when entering each item:
*   - `item`: The current item, which included the following members:
*     - `start: SourceToken[]` – Source tokens before the key or value,
*       possibly including its anchor or tag.
*     - `key?: Token | null` – Set for pair values. May then be `null`, if
*       the key before the `:` separator is empty.
*     - `sep?: SourceToken[]` – Source tokens between the key and the value,
*       which should include the `:` map value indicator if `value` is set.
*     - `value?: Token` – The value of a sequence item, or of a map pair.
*   - `path`: The steps from the root to the current node, as an array of
*     `['key' | 'value', number]` tuples.
*
* The return value of the visitor may be used to control the traversal:
*   - `undefined` (default): Do nothing and continue
*   - `visit.SKIP`: Do not visit the children of this token, continue with
*      next sibling
*   - `visit.BREAK`: Terminate traversal completely
*   - `visit.REMOVE`: Remove the current item, then continue with the next one
*   - `number`: Set the index of the next step. This is useful especially if
*     the index of the current token has changed.
*   - `function`: Define the next visitor for this item. After the original
*     visitor is called on item entry, next visitors are called after handling
*     a non-empty `key` and when exiting the item.
*/
function visit(cst, visitor) {
	if ("type" in cst && cst.type === "document") cst = {
		start: cst.start,
		value: cst.value
	};
	_visit(Object.freeze([]), cst, visitor);
}
/** Terminate visit traversal completely */
visit.BREAK = BREAK;
/** Do not visit the children of the current item */
visit.SKIP = SKIP;
/** Remove the current item */
visit.REMOVE = REMOVE;
/** Find the item at `path` from `cst` as the root */
visit.itemAtPath = (cst, path) => {
	let item = cst;
	for (const [field, index] of path) {
		const tok = item?.[field];
		if (tok && "items" in tok) item = tok.items[index];
		else return void 0;
	}
	return item;
};
/**
* Get the immediate parent collection of the item at `path` from `cst` as the root.
*
* Throws an error if the collection is not found, which should never happen if the item itself exists.
*/
visit.parentCollection = (cst, path) => {
	const parent = visit.itemAtPath(cst, path.slice(0, -1));
	const field = path[path.length - 1][0];
	const coll = parent?.[field];
	if (coll && "items" in coll) return coll;
	throw new Error("Parent collection not found");
};
function _visit(path, item, visitor) {
	let ctrl = visitor(item, path);
	if (typeof ctrl === "symbol") return ctrl;
	for (const field of ["key", "value"]) {
		const token = item[field];
		if (token && "items" in token) {
			for (let i = 0; i < token.items.length; ++i) {
				const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
				if (typeof ci === "number") i = ci - 1;
				else if (ci === BREAK) return BREAK;
				else if (ci === REMOVE) {
					token.items.splice(i, 1);
					i -= 1;
				}
			}
			if (typeof ctrl === "function" && field === "key") ctrl = ctrl(item, path);
		}
	}
	return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
}
/** Identify the type of a lexer token. May return `null` for unknown tokens. */
function tokenType(source) {
	switch (source) {
		case "﻿": return "byte-order-mark";
		case "": return "doc-mode";
		case "": return "flow-error-end";
		case "": return "scalar";
		case "---": return "doc-start";
		case "...": return "doc-end";
		case "":
		case "\n":
		case "\r\n": return "newline";
		case "-": return "seq-item-ind";
		case "?": return "explicit-key-ind";
		case ":": return "map-value-ind";
		case "{": return "flow-map-start";
		case "}": return "flow-map-end";
		case "[": return "flow-seq-start";
		case "]": return "flow-seq-end";
		case ",": return "comma";
	}
	switch (source[0]) {
		case " ":
		case "	": return "space";
		case "#": return "comment";
		case "%": return "directive-line";
		case "*": return "alias";
		case "&": return "anchor";
		case "!": return "tag";
		case "'": return "single-quoted-scalar";
		case "\"": return "double-quoted-scalar";
		case "|":
		case ">": return "block-scalar-header";
	}
	return null;
}
// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
	switch (ch) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return true;
		default: return false;
	}
}
var hexDigits = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef");
var tagChars = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = /* @__PURE__ */ new Set(",[]{}");
var invalidAnchorChars = /* @__PURE__ */ new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
/**
* Splits an input string into lexical tokens, i.e. smaller strings that are
* easily identifiable by `tokens.tokenType()`.
*
* Lexing starts always in a "stream" context. Incomplete input may be buffered
* until a complete token can be emitted.
*
* In addition to slices of the original input, the following control characters
* may also be emitted:
*
* - `\x02` (Start of Text): A document starts with the next token
* - `\x18` (Cancel): Unexpected end of flow-mode (indicates an error)
* - `\x1f` (Unit Separator): Next token is a scalar value
* - `\u{FEFF}` (Byte order mark): Emitted separately outside documents
*/
var Lexer = class {
	constructor() {
		/**
		* Flag indicating whether the end of the current buffer marks the end of
		* all input
		*/
		this.atEnd = false;
		/**
		* Explicit indent set in block scalar header, as an offset from the current
		* minimum indent, so e.g. set to 1 from a header `|2+`. Set to -1 if not
		* explicitly set.
		*/
		this.blockScalarIndent = -1;
		/**
		* Block scalars that include a + (keep) chomping indicator in their header
		* include trailing empty lines, which are otherwise excluded from the
		* scalar's contents.
		*/
		this.blockScalarKeep = false;
		/** Current input */
		this.buffer = "";
		/**
		* Flag noting whether the map value indicator : can immediately follow this
		* node within a flow context.
		*/
		this.flowKey = false;
		/** Count of surrounding flow collection levels. */
		this.flowLevel = 0;
		/**
		* Minimum level of indentation required for next lines to be parsed as a
		* part of the current scalar value.
		*/
		this.indentNext = 0;
		/** Indentation level of the current line. */
		this.indentValue = 0;
		/** Position of the next \n character. */
		this.lineEndPos = null;
		/** Stores the state of the lexer if reaching the end of incpomplete input */
		this.next = null;
		/** A pointer to `buffer`; the current position of the lexer. */
		this.pos = 0;
	}
	/**
	* Generate YAML tokens from the `source` string. If `incomplete`,
	* a part of the last line may be left as a buffer for the next call.
	*
	* @returns A generator of lexical tokens
	*/
	*lex(source, incomplete = false) {
		if (source) {
			if (typeof source !== "string") throw TypeError("source is not a string");
			this.buffer = this.buffer ? this.buffer + source : source;
			this.lineEndPos = null;
		}
		this.atEnd = !incomplete;
		let next = this.next ?? "stream";
		while (next && (incomplete || this.hasChars(1))) next = yield* this.parseNext(next);
	}
	atLineEnd() {
		let i = this.pos;
		let ch = this.buffer[i];
		while (ch === " " || ch === "	") ch = this.buffer[++i];
		if (!ch || ch === "#" || ch === "\n") return true;
		if (ch === "\r") return this.buffer[i + 1] === "\n";
		return false;
	}
	charAt(n) {
		return this.buffer[this.pos + n];
	}
	continueScalar(offset) {
		let ch = this.buffer[offset];
		if (this.indentNext > 0) {
			let indent = 0;
			while (ch === " ") ch = this.buffer[++indent + offset];
			if (ch === "\r") {
				const next = this.buffer[indent + offset + 1];
				if (next === "\n" || !next && !this.atEnd) return offset + indent + 1;
			}
			return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
		}
		if (ch === "-" || ch === ".") {
			const dt = this.buffer.substr(offset, 3);
			if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3])) return -1;
		}
		return offset;
	}
	getLine() {
		let end = this.lineEndPos;
		if (typeof end !== "number" || end !== -1 && end < this.pos) {
			end = this.buffer.indexOf("\n", this.pos);
			this.lineEndPos = end;
		}
		if (end === -1) return this.atEnd ? this.buffer.substring(this.pos) : null;
		if (this.buffer[end - 1] === "\r") end -= 1;
		return this.buffer.substring(this.pos, end);
	}
	hasChars(n) {
		return this.pos + n <= this.buffer.length;
	}
	setNext(state) {
		this.buffer = this.buffer.substring(this.pos);
		this.pos = 0;
		this.lineEndPos = null;
		this.next = state;
		return null;
	}
	peek(n) {
		return this.buffer.substr(this.pos, n);
	}
	*parseNext(next) {
		switch (next) {
			case "stream": return yield* this.parseStream();
			case "line-start": return yield* this.parseLineStart();
			case "block-start": return yield* this.parseBlockStart();
			case "doc": return yield* this.parseDocument();
			case "flow": return yield* this.parseFlowCollection();
			case "quoted-scalar": return yield* this.parseQuotedScalar();
			case "block-scalar": return yield* this.parseBlockScalar();
			case "plain-scalar": return yield* this.parsePlainScalar();
		}
	}
	*parseStream() {
		let line = this.getLine();
		if (line === null) return this.setNext("stream");
		if (line[0] === "﻿") {
			yield* this.pushCount(1);
			line = line.substring(1);
		}
		if (line[0] === "%") {
			let dirEnd = line.length;
			let cs = line.indexOf("#");
			while (cs !== -1) {
				const ch = line[cs - 1];
				if (ch === " " || ch === "	") {
					dirEnd = cs - 1;
					break;
				} else cs = line.indexOf("#", cs + 1);
			}
			while (true) {
				const ch = line[dirEnd - 1];
				if (ch === " " || ch === "	") dirEnd -= 1;
				else break;
			}
			const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
			yield* this.pushCount(line.length - n);
			this.pushNewline();
			return "stream";
		}
		if (this.atLineEnd()) {
			const sp = yield* this.pushSpaces(true);
			yield* this.pushCount(line.length - sp);
			yield* this.pushNewline();
			return "stream";
		}
		yield "";
		return yield* this.parseLineStart();
	}
	*parseLineStart() {
		const ch = this.charAt(0);
		if (!ch && !this.atEnd) return this.setNext("line-start");
		if (ch === "-" || ch === ".") {
			if (!this.atEnd && !this.hasChars(4)) return this.setNext("line-start");
			const s = this.peek(3);
			if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
				yield* this.pushCount(3);
				this.indentValue = 0;
				this.indentNext = 0;
				return s === "---" ? "doc" : "stream";
			}
		}
		this.indentValue = yield* this.pushSpaces(false);
		if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1))) this.indentNext = this.indentValue;
		return yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		const [ch0, ch1] = this.peek(2);
		if (!ch1 && !this.atEnd) return this.setNext("block-start");
		if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
			const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
			this.indentNext = this.indentValue + 1;
			this.indentValue += n;
			return "block-start";
		}
		return "doc";
	}
	*parseDocument() {
		yield* this.pushSpaces(true);
		const line = this.getLine();
		if (line === null) return this.setNext("doc");
		let n = yield* this.pushIndicators();
		switch (line[n]) {
			case "#": yield* this.pushCount(line.length - n);
			case void 0:
				yield* this.pushNewline();
				return yield* this.parseLineStart();
			case "{":
			case "[":
				yield* this.pushCount(1);
				this.flowKey = false;
				this.flowLevel = 1;
				return "flow";
			case "}":
			case "]":
				yield* this.pushCount(1);
				return "doc";
			case "*":
				yield* this.pushUntil(isNotAnchorChar);
				return "doc";
			case "\"":
			case "'": return yield* this.parseQuotedScalar();
			case "|":
			case ">":
				n += yield* this.parseBlockScalarHeader();
				n += yield* this.pushSpaces(true);
				yield* this.pushCount(line.length - n);
				yield* this.pushNewline();
				return yield* this.parseBlockScalar();
			default: return yield* this.parsePlainScalar();
		}
	}
	*parseFlowCollection() {
		let nl, sp;
		let indent = -1;
		do {
			nl = yield* this.pushNewline();
			if (nl > 0) {
				sp = yield* this.pushSpaces(false);
				this.indentValue = indent = sp;
			} else sp = 0;
			sp += yield* this.pushSpaces(true);
		} while (nl + sp > 0);
		const line = this.getLine();
		if (line === null) return this.setNext("flow");
		if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
			if (!(indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}"))) {
				this.flowLevel = 0;
				yield "";
				return yield* this.parseLineStart();
			}
		}
		let n = 0;
		while (line[n] === ",") {
			n += yield* this.pushCount(1);
			n += yield* this.pushSpaces(true);
			this.flowKey = false;
		}
		n += yield* this.pushIndicators();
		switch (line[n]) {
			case void 0: return "flow";
			case "#":
				yield* this.pushCount(line.length - n);
				return "flow";
			case "{":
			case "[":
				yield* this.pushCount(1);
				this.flowKey = false;
				this.flowLevel += 1;
				return "flow";
			case "}":
			case "]":
				yield* this.pushCount(1);
				this.flowKey = true;
				this.flowLevel -= 1;
				return this.flowLevel ? "flow" : "doc";
			case "*":
				yield* this.pushUntil(isNotAnchorChar);
				return "flow";
			case "\"":
			case "'":
				this.flowKey = true;
				return yield* this.parseQuotedScalar();
			case ":": {
				const next = this.charAt(1);
				if (this.flowKey || isEmpty(next) || next === ",") {
					this.flowKey = false;
					yield* this.pushCount(1);
					yield* this.pushSpaces(true);
					return "flow";
				}
			}
			default:
				this.flowKey = false;
				return yield* this.parsePlainScalar();
		}
	}
	*parseQuotedScalar() {
		const quote = this.charAt(0);
		let end = this.buffer.indexOf(quote, this.pos + 1);
		if (quote === "'") while (end !== -1 && this.buffer[end + 1] === "'") end = this.buffer.indexOf("'", end + 2);
		else while (end !== -1) {
			let n = 0;
			while (this.buffer[end - 1 - n] === "\\") n += 1;
			if (n % 2 === 0) break;
			end = this.buffer.indexOf("\"", end + 1);
		}
		const qb = this.buffer.substring(0, end);
		let nl = qb.indexOf("\n", this.pos);
		if (nl !== -1) {
			while (nl !== -1) {
				const cs = this.continueScalar(nl + 1);
				if (cs === -1) break;
				nl = qb.indexOf("\n", cs);
			}
			if (nl !== -1) end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
		}
		if (end === -1) {
			if (!this.atEnd) return this.setNext("quoted-scalar");
			end = this.buffer.length;
		}
		yield* this.pushToIndex(end + 1, false);
		return this.flowLevel ? "flow" : "doc";
	}
	*parseBlockScalarHeader() {
		this.blockScalarIndent = -1;
		this.blockScalarKeep = false;
		let i = this.pos;
		while (true) {
			const ch = this.buffer[++i];
			if (ch === "+") this.blockScalarKeep = true;
			else if (ch > "0" && ch <= "9") this.blockScalarIndent = Number(ch) - 1;
			else if (ch !== "-") break;
		}
		return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
	}
	*parseBlockScalar() {
		let nl = this.pos - 1;
		let indent = 0;
		let ch;
		loop: for (let i = this.pos; ch = this.buffer[i]; ++i) switch (ch) {
			case " ":
				indent += 1;
				break;
			case "\n":
				nl = i;
				indent = 0;
				break;
			case "\r": {
				const next = this.buffer[i + 1];
				if (!next && !this.atEnd) return this.setNext("block-scalar");
				if (next === "\n") break;
			}
			default: break loop;
		}
		if (!ch && !this.atEnd) return this.setNext("block-scalar");
		if (indent >= this.indentNext) {
			if (this.blockScalarIndent === -1) this.indentNext = indent;
			else this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
			do {
				const cs = this.continueScalar(nl + 1);
				if (cs === -1) break;
				nl = this.buffer.indexOf("\n", cs);
			} while (nl !== -1);
			if (nl === -1) {
				if (!this.atEnd) return this.setNext("block-scalar");
				nl = this.buffer.length;
			}
		}
		let i = nl + 1;
		ch = this.buffer[i];
		while (ch === " ") ch = this.buffer[++i];
		if (ch === "	") {
			while (ch === "	" || ch === " " || ch === "\r" || ch === "\n") ch = this.buffer[++i];
			nl = i - 1;
		} else if (!this.blockScalarKeep) do {
			let i = nl - 1;
			let ch = this.buffer[i];
			if (ch === "\r") ch = this.buffer[--i];
			const lastChar = i;
			while (ch === " ") ch = this.buffer[--i];
			if (ch === "\n" && i >= this.pos && i + 1 + indent > lastChar) nl = i;
			else break;
		} while (true);
		yield "";
		yield* this.pushToIndex(nl + 1, true);
		return yield* this.parseLineStart();
	}
	*parsePlainScalar() {
		const inFlow = this.flowLevel > 0;
		let end = this.pos - 1;
		let i = this.pos - 1;
		let ch;
		while (ch = this.buffer[++i]) if (ch === ":") {
			const next = this.buffer[i + 1];
			if (isEmpty(next) || inFlow && flowIndicatorChars.has(next)) break;
			end = i;
		} else if (isEmpty(ch)) {
			let next = this.buffer[i + 1];
			if (ch === "\r") {
				if (next === "\n") {
					i += 1;
					ch = "\n";
					next = this.buffer[i + 1];
				} else end = i;
			}
			if (next === "#" || inFlow && flowIndicatorChars.has(next)) break;
			if (ch === "\n") {
				const cs = this.continueScalar(i + 1);
				if (cs === -1) break;
				i = Math.max(i, cs - 2);
			}
		} else {
			if (inFlow && flowIndicatorChars.has(ch)) break;
			end = i;
		}
		if (!ch && !this.atEnd) return this.setNext("plain-scalar");
		yield "";
		yield* this.pushToIndex(end + 1, true);
		return inFlow ? "flow" : "doc";
	}
	*pushCount(n) {
		if (n > 0) {
			yield this.buffer.substr(this.pos, n);
			this.pos += n;
			return n;
		}
		return 0;
	}
	*pushToIndex(i, allowEmpty) {
		const s = this.buffer.slice(this.pos, i);
		if (s) {
			yield s;
			this.pos += s.length;
			return s.length;
		} else if (allowEmpty) yield "";
		return 0;
	}
	*pushIndicators() {
		let n = 0;
		loop: while (true) {
			switch (this.charAt(0)) {
				case "!":
					n += yield* this.pushTag();
					n += yield* this.pushSpaces(true);
					continue loop;
				case "&":
					n += yield* this.pushUntil(isNotAnchorChar);
					n += yield* this.pushSpaces(true);
					continue loop;
				case "-":
				case "?":
				case ":": {
					const inFlow = this.flowLevel > 0;
					const ch1 = this.charAt(1);
					if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
						if (!inFlow) this.indentNext = this.indentValue + 1;
						else if (this.flowKey) this.flowKey = false;
						n += yield* this.pushCount(1);
						n += yield* this.pushSpaces(true);
						continue loop;
					}
				}
			}
			break loop;
		}
		return n;
	}
	*pushTag() {
		if (this.charAt(1) === "<") {
			let i = this.pos + 2;
			let ch = this.buffer[i];
			while (!isEmpty(ch) && ch !== ">") ch = this.buffer[++i];
			return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
		} else {
			let i = this.pos + 1;
			let ch = this.buffer[i];
			while (ch) if (tagChars.has(ch)) ch = this.buffer[++i];
			else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) ch = this.buffer[i += 3];
			else break;
			return yield* this.pushToIndex(i, false);
		}
	}
	*pushNewline() {
		const ch = this.buffer[this.pos];
		if (ch === "\n") return yield* this.pushCount(1);
		else if (ch === "\r" && this.charAt(1) === "\n") return yield* this.pushCount(2);
		else return 0;
	}
	*pushSpaces(allowTabs) {
		let i = this.pos - 1;
		let ch;
		do
			ch = this.buffer[++i];
		while (ch === " " || allowTabs && ch === "	");
		const n = i - this.pos;
		if (n > 0) {
			yield this.buffer.substr(this.pos, n);
			this.pos = i;
		}
		return n;
	}
	*pushUntil(test) {
		let i = this.pos;
		let ch = this.buffer[i];
		while (!test(ch)) ch = this.buffer[++i];
		return yield* this.pushToIndex(i, false);
	}
};
// node_modules/yaml/browser/dist/parse/line-counter.js
/**
* Tracks newlines during parsing in order to provide an efficient API for
* determining the one-indexed `{ line, col }` position for any offset
* within the input.
*/
var LineCounter = class {
	constructor() {
		this.lineStarts = [];
		/**
		* Should be called in ascending order. Otherwise, call
		* `lineCounter.lineStarts.sort()` before calling `linePos()`.
		*/
		this.addNewLine = (offset) => this.lineStarts.push(offset);
		/**
		* Performs a binary search and returns the 1-indexed { line, col }
		* position of `offset`. If `line === 0`, `addNewLine` has never been
		* called or `offset` is before the first known newline.
		*/
		this.linePos = (offset) => {
			let low = 0;
			let high = this.lineStarts.length;
			while (low < high) {
				const mid = low + high >> 1;
				if (this.lineStarts[mid] < offset) low = mid + 1;
				else high = mid;
			}
			if (this.lineStarts[low] === offset) return {
				line: low + 1,
				col: 1
			};
			if (low === 0) return {
				line: 0,
				col: offset
			};
			const start = this.lineStarts[low - 1];
			return {
				line: low,
				col: offset - start + 1
			};
		};
	}
};
// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
	for (let i = 0; i < list.length; ++i) if (list[i].type === type) return true;
	return false;
}
function findNonEmptyIndex(list) {
	for (let i = 0; i < list.length; ++i) switch (list[i].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return i;
	}
	return -1;
}
function isFlowToken(token) {
	switch (token?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return true;
		default: return false;
	}
}
function getPrevProps(parent) {
	switch (parent.type) {
		case "document": return parent.start;
		case "block-map": {
			const it = parent.items[parent.items.length - 1];
			return it.sep ?? it.start;
		}
		case "block-seq": return parent.items[parent.items.length - 1].start;
		/* istanbul ignore next should not happen */
		default: return [];
	}
}
/** Note: May modify input array */
function getFirstKeyStartProps(prev) {
	if (prev.length === 0) return [];
	let i = prev.length;
	loop: while (--i >= 0) switch (prev[i].type) {
		case "doc-start":
		case "explicit-key-ind":
		case "map-value-ind":
		case "seq-item-ind":
		case "newline": break loop;
	}
	while (prev[++i]?.type === "space");
	return prev.splice(i, prev.length);
}
function arrayPushArray(target, source) {
	if (source.length < 1e5) Array.prototype.push.apply(target, source);
	else for (let i = 0; i < source.length; ++i) target.push(source[i]);
}
function fixFlowSeqItems(fc) {
	if (fc.start.type === "flow-seq-start") {
		for (const it of fc.items) if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
			if (it.key) it.value = it.key;
			delete it.key;
			if (isFlowToken(it.value)) {
				if (it.value.end) arrayPushArray(it.value.end, it.sep);
				else it.value.end = it.sep;
			} else arrayPushArray(it.start, it.sep);
			delete it.sep;
		}
	}
}
/**
* A YAML concrete syntax tree (CST) parser
*
* ```ts
* const src: string = ...
* for (const token of new Parser().parse(src)) {
*   // token: Token
* }
* ```
*
* To use the parser with a user-provided lexer:
*
* ```ts
* function* parse(source: string, lexer: Lexer) {
*   const parser = new Parser()
*   for (const lexeme of lexer.lex(source))
*     yield* parser.next(lexeme)
*   yield* parser.end()
* }
*
* const src: string = ...
* const lexer = new Lexer()
* for (const token of parse(src, lexer)) {
*   // token: Token
* }
* ```
*/
var Parser$1 = class {
	/**
	* @param onNewLine - If defined, called separately with the start position of
	*   each new line (in `parse()`, including the start of input).
	*/
	constructor(onNewLine) {
		/** If true, space and sequence indicators count as indentation */
		this.atNewLine = true;
		/** If true, next token is a scalar value */
		this.atScalar = false;
		/** Current indentation level */
		this.indent = 0;
		/** Current offset since the start of parsing */
		this.offset = 0;
		/** On the same line with a block map key */
		this.onKeyLine = false;
		/** Top indicates the node that's currently being built */
		this.stack = [];
		/** The source of the current token, set in parse() */
		this.source = "";
		/** The type of the current token, set in parse() */
		this.type = "";
		this.lexer = new Lexer();
		this.onNewLine = onNewLine;
	}
	/**
	* Parse `source` as a YAML stream.
	* If `incomplete`, a part of the last line may be left as a buffer for the next call.
	*
	* Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
	*
	* @returns A generator of tokens representing each directive, document, and other structure.
	*/
	*parse(source, incomplete = false) {
		if (this.onNewLine && this.offset === 0) this.onNewLine(0);
		for (const lexeme of this.lexer.lex(source, incomplete)) yield* this.next(lexeme);
		if (!incomplete) yield* this.end();
	}
	/**
	* Advance the parser by the `source` of one lexical token.
	*/
	*next(source) {
		this.source = source;
		if (this.atScalar) {
			this.atScalar = false;
			yield* this.step();
			this.offset += source.length;
			return;
		}
		const type = tokenType(source);
		if (!type) {
			const message = `Not a YAML token: ${source}`;
			yield* this.pop({
				type: "error",
				offset: this.offset,
				message,
				source
			});
			this.offset += source.length;
		} else if (type === "scalar") {
			this.atNewLine = false;
			this.atScalar = true;
			this.type = "scalar";
		} else {
			this.type = type;
			yield* this.step();
			switch (type) {
				case "newline":
					this.atNewLine = true;
					this.indent = 0;
					if (this.onNewLine) this.onNewLine(this.offset + source.length);
					break;
				case "space":
					if (this.atNewLine && source[0] === " ") this.indent += source.length;
					break;
				case "explicit-key-ind":
				case "map-value-ind":
				case "seq-item-ind":
					if (this.atNewLine) this.indent += source.length;
					break;
				case "doc-mode":
				case "flow-error-end": return;
				default: this.atNewLine = false;
			}
			this.offset += source.length;
		}
	}
	/** Call at end of input to push out any remaining constructions */
	*end() {
		while (this.stack.length > 0) yield* this.pop();
	}
	get sourceToken() {
		return {
			type: this.type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	*step() {
		const top = this.peek(1);
		if (this.type === "doc-end" && top?.type !== "doc-end") {
			while (this.stack.length > 0) yield* this.pop();
			this.stack.push({
				type: "doc-end",
				offset: this.offset,
				source: this.source
			});
			return;
		}
		if (!top) return yield* this.stream();
		switch (top.type) {
			case "document": return yield* this.document(top);
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return yield* this.scalar(top);
			case "block-scalar": return yield* this.blockScalar(top);
			case "block-map": return yield* this.blockMap(top);
			case "block-seq": return yield* this.blockSequence(top);
			case "flow-collection": return yield* this.flowCollection(top);
			case "doc-end": return yield* this.documentEnd(top);
		}
		/* istanbul ignore next should not happen */
		yield* this.pop();
	}
	peek(n) {
		return this.stack[this.stack.length - n];
	}
	*pop(error) {
		const token = error ?? this.stack.pop();
		/* istanbul ignore if should not happen */
		if (!token) yield {
			type: "error",
			offset: this.offset,
			source: "",
			message: "Tried to pop an empty stack"
		};
		else if (this.stack.length === 0) yield token;
		else {
			const top = this.peek(1);
			if (token.type === "block-scalar") token.indent = "indent" in top ? top.indent : 0;
			else if (token.type === "flow-collection" && top.type === "document") token.indent = 0;
			if (token.type === "flow-collection") fixFlowSeqItems(token);
			switch (top.type) {
				case "document":
					top.value = token;
					break;
				case "block-scalar":
					top.props.push(token);
					break;
				case "block-map": {
					const it = top.items[top.items.length - 1];
					if (it.value) {
						top.items.push({
							start: [],
							key: token,
							sep: []
						});
						this.onKeyLine = true;
						return;
					} else if (it.sep) it.value = token;
					else {
						Object.assign(it, {
							key: token,
							sep: []
						});
						this.onKeyLine = !it.explicitKey;
						return;
					}
					break;
				}
				case "block-seq": {
					const it = top.items[top.items.length - 1];
					if (it.value) top.items.push({
						start: [],
						value: token
					});
					else it.value = token;
					break;
				}
				case "flow-collection": {
					const it = top.items[top.items.length - 1];
					if (!it || it.value) top.items.push({
						start: [],
						key: token,
						sep: []
					});
					else if (it.sep) it.value = token;
					else Object.assign(it, {
						key: token,
						sep: []
					});
					return;
				}
				/* istanbul ignore next should not happen */
				default:
					yield* this.pop();
					yield* this.pop(token);
			}
			if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
				const last = token.items[token.items.length - 1];
				if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
					if (top.type === "document") top.end = last.start;
					else top.items.push({ start: last.start });
					token.items.splice(-1, 1);
				}
			}
		}
	}
	*stream() {
		switch (this.type) {
			case "directive-line":
				yield {
					type: "directive",
					offset: this.offset,
					source: this.source
				};
				return;
			case "byte-order-mark":
			case "space":
			case "comment":
			case "newline":
				yield this.sourceToken;
				return;
			case "doc-mode":
			case "doc-start": {
				const doc = {
					type: "document",
					offset: this.offset,
					start: []
				};
				if (this.type === "doc-start") doc.start.push(this.sourceToken);
				this.stack.push(doc);
				return;
			}
		}
		yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML stream`,
			source: this.source
		};
	}
	*document(doc) {
		if (doc.value) return yield* this.lineEnd(doc);
		switch (this.type) {
			case "doc-start":
				if (findNonEmptyIndex(doc.start) !== -1) {
					yield* this.pop();
					yield* this.step();
				} else doc.start.push(this.sourceToken);
				return;
			case "anchor":
			case "tag":
			case "space":
			case "comment":
			case "newline":
				doc.start.push(this.sourceToken);
				return;
		}
		const bv = this.startBlockValue(doc);
		if (bv) this.stack.push(bv);
		else yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML document`,
			source: this.source
		};
	}
	*scalar(scalar) {
		if (this.type === "map-value-ind") {
			const start = getFirstKeyStartProps(getPrevProps(this.peek(2)));
			let sep;
			if (scalar.end) {
				sep = scalar.end;
				sep.push(this.sourceToken);
				delete scalar.end;
			} else sep = [this.sourceToken];
			const map = {
				type: "block-map",
				offset: scalar.offset,
				indent: scalar.indent,
				items: [{
					start,
					key: scalar,
					sep
				}]
			};
			this.onKeyLine = true;
			this.stack[this.stack.length - 1] = map;
		} else yield* this.lineEnd(scalar);
	}
	*blockScalar(scalar) {
		switch (this.type) {
			case "space":
			case "comment":
			case "newline":
				scalar.props.push(this.sourceToken);
				return;
			case "scalar":
				scalar.source = this.source;
				this.atNewLine = true;
				this.indent = 0;
				if (this.onNewLine) {
					let nl = this.source.indexOf("\n") + 1;
					while (nl !== 0) {
						this.onNewLine(this.offset + nl);
						nl = this.source.indexOf("\n", nl) + 1;
					}
				}
				yield* this.pop();
				break;
			/* istanbul ignore next should not happen */
			default:
				yield* this.pop();
				yield* this.step();
		}
	}
	*blockMap(map) {
		const it = map.items[map.items.length - 1];
		switch (this.type) {
			case "newline":
				this.onKeyLine = false;
				if (it.value) {
					const end = "end" in it.value ? it.value.end : void 0;
					if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
					else map.items.push({ start: [this.sourceToken] });
				} else if (it.sep) it.sep.push(this.sourceToken);
				else it.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (it.value) map.items.push({ start: [this.sourceToken] });
				else if (it.sep) it.sep.push(this.sourceToken);
				else {
					if (this.atIndentedComment(it.start, map.indent)) {
						const end = map.items[map.items.length - 2]?.value?.end;
						if (Array.isArray(end)) {
							arrayPushArray(end, it.start);
							end.push(this.sourceToken);
							map.items.pop();
							return;
						}
					}
					it.start.push(this.sourceToken);
				}
				return;
		}
		if (this.indent >= map.indent) {
			const atMapIndent = !this.onKeyLine && this.indent === map.indent;
			const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
			let start = [];
			if (atNextItem && it.sep && !it.value) {
				const nl = [];
				for (let i = 0; i < it.sep.length; ++i) {
					const st = it.sep[i];
					switch (st.type) {
						case "newline":
							nl.push(i);
							break;
						case "space": break;
						case "comment":
							if (st.indent > map.indent) nl.length = 0;
							break;
						default: nl.length = 0;
					}
				}
				if (nl.length >= 2) start = it.sep.splice(nl[1]);
			}
			switch (this.type) {
				case "anchor":
				case "tag":
					if (atNextItem || it.value) {
						start.push(this.sourceToken);
						map.items.push({ start });
						this.onKeyLine = true;
					} else if (it.sep) it.sep.push(this.sourceToken);
					else it.start.push(this.sourceToken);
					return;
				case "explicit-key-ind":
					if (!it.sep && !it.explicitKey) {
						it.start.push(this.sourceToken);
						it.explicitKey = true;
					} else if (atNextItem || it.value) {
						start.push(this.sourceToken);
						map.items.push({
							start,
							explicitKey: true
						});
					} else this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [this.sourceToken],
							explicitKey: true
						}]
					});
					this.onKeyLine = true;
					return;
				case "map-value-ind":
					if (it.explicitKey) {
						if (!it.sep) {
							if (includesToken(it.start, "newline")) Object.assign(it, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								const start = getFirstKeyStartProps(it.start);
								this.stack.push({
									type: "block-map",
									offset: this.offset,
									indent: this.indent,
									items: [{
										start,
										key: null,
										sep: [this.sourceToken]
									}]
								});
							}
						} else if (it.value) map.items.push({
							start: [],
							key: null,
							sep: [this.sourceToken]
						});
						else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
							const start = getFirstKeyStartProps(it.start);
							const key = it.key;
							const sep = it.sep;
							sep.push(this.sourceToken);
							delete it.key;
							delete it.sep;
							this.stack.push({
								type: "block-map",
								offset: this.offset,
								indent: this.indent,
								items: [{
									start,
									key,
									sep
								}]
							});
						} else if (start.length > 0) it.sep = it.sep.concat(start, this.sourceToken);
						else it.sep.push(this.sourceToken);
					} else if (!it.sep) Object.assign(it, {
						key: null,
						sep: [this.sourceToken]
					});
					else if (it.value || atNextItem) map.items.push({
						start,
						key: null,
						sep: [this.sourceToken]
					});
					else if (includesToken(it.sep, "map-value-ind")) this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [],
							key: null,
							sep: [this.sourceToken]
						}]
					});
					else it.sep.push(this.sourceToken);
					this.onKeyLine = true;
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					const fs = this.flowScalar(this.type);
					if (atNextItem || it.value) {
						map.items.push({
							start,
							key: fs,
							sep: []
						});
						this.onKeyLine = true;
					} else if (it.sep) this.stack.push(fs);
					else {
						Object.assign(it, {
							key: fs,
							sep: []
						});
						this.onKeyLine = true;
					}
					return;
				}
				default: {
					const bv = this.startBlockValue(map);
					if (bv) {
						if (bv.type === "block-seq") {
							if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
								yield* this.pop({
									type: "error",
									offset: this.offset,
									message: "Unexpected block-seq-ind on same line with key",
									source: this.source
								});
								return;
							}
						} else if (atMapIndent) map.items.push({ start });
						this.stack.push(bv);
						return;
					}
				}
			}
		}
		yield* this.pop();
		yield* this.step();
	}
	*blockSequence(seq) {
		const it = seq.items[seq.items.length - 1];
		switch (this.type) {
			case "newline":
				if (it.value) {
					const end = "end" in it.value ? it.value.end : void 0;
					if ((Array.isArray(end) ? end[end.length - 1] : void 0)?.type === "comment") end?.push(this.sourceToken);
					else seq.items.push({ start: [this.sourceToken] });
				} else it.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (it.value) seq.items.push({ start: [this.sourceToken] });
				else {
					if (this.atIndentedComment(it.start, seq.indent)) {
						const end = seq.items[seq.items.length - 2]?.value?.end;
						if (Array.isArray(end)) {
							arrayPushArray(end, it.start);
							end.push(this.sourceToken);
							seq.items.pop();
							return;
						}
					}
					it.start.push(this.sourceToken);
				}
				return;
			case "anchor":
			case "tag":
				if (it.value || this.indent <= seq.indent) break;
				it.start.push(this.sourceToken);
				return;
			case "seq-item-ind":
				if (this.indent !== seq.indent) break;
				if (it.value || includesToken(it.start, "seq-item-ind")) seq.items.push({ start: [this.sourceToken] });
				else it.start.push(this.sourceToken);
				return;
		}
		if (this.indent > seq.indent) {
			const bv = this.startBlockValue(seq);
			if (bv) {
				this.stack.push(bv);
				return;
			}
		}
		yield* this.pop();
		yield* this.step();
	}
	*flowCollection(fc) {
		const it = fc.items[fc.items.length - 1];
		if (this.type === "flow-error-end") {
			let top;
			do {
				yield* this.pop();
				top = this.peek(1);
			} while (top?.type === "flow-collection");
		} else if (fc.end.length === 0) {
			switch (this.type) {
				case "comma":
				case "explicit-key-ind":
					if (!it || it.sep) fc.items.push({ start: [this.sourceToken] });
					else it.start.push(this.sourceToken);
					return;
				case "map-value-ind":
					if (!it || it.value) fc.items.push({
						start: [],
						key: null,
						sep: [this.sourceToken]
					});
					else if (it.sep) it.sep.push(this.sourceToken);
					else Object.assign(it, {
						key: null,
						sep: [this.sourceToken]
					});
					return;
				case "space":
				case "comment":
				case "newline":
				case "anchor":
				case "tag":
					if (!it || it.value) fc.items.push({ start: [this.sourceToken] });
					else if (it.sep) it.sep.push(this.sourceToken);
					else it.start.push(this.sourceToken);
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					const fs = this.flowScalar(this.type);
					if (!it || it.value) fc.items.push({
						start: [],
						key: fs,
						sep: []
					});
					else if (it.sep) this.stack.push(fs);
					else Object.assign(it, {
						key: fs,
						sep: []
					});
					return;
				}
				case "flow-map-end":
				case "flow-seq-end":
					fc.end.push(this.sourceToken);
					return;
			}
			const bv = this.startBlockValue(fc);
			/* istanbul ignore else should not happen */
			if (bv) this.stack.push(bv);
			else {
				yield* this.pop();
				yield* this.step();
			}
		} else {
			const parent = this.peek(2);
			if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
				yield* this.pop();
				yield* this.step();
			} else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
				const start = getFirstKeyStartProps(getPrevProps(parent));
				fixFlowSeqItems(fc);
				const sep = fc.end.splice(1, fc.end.length);
				sep.push(this.sourceToken);
				const map = {
					type: "block-map",
					offset: fc.offset,
					indent: fc.indent,
					items: [{
						start,
						key: fc,
						sep
					}]
				};
				this.onKeyLine = true;
				this.stack[this.stack.length - 1] = map;
			} else yield* this.lineEnd(fc);
		}
	}
	flowScalar(type) {
		if (this.onNewLine) {
			let nl = this.source.indexOf("\n") + 1;
			while (nl !== 0) {
				this.onNewLine(this.offset + nl);
				nl = this.source.indexOf("\n", nl) + 1;
			}
		}
		return {
			type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	startBlockValue(parent) {
		switch (this.type) {
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return this.flowScalar(this.type);
			case "block-scalar-header": return {
				type: "block-scalar",
				offset: this.offset,
				indent: this.indent,
				props: [this.sourceToken],
				source: ""
			};
			case "flow-map-start":
			case "flow-seq-start": return {
				type: "flow-collection",
				offset: this.offset,
				indent: this.indent,
				start: this.sourceToken,
				items: [],
				end: []
			};
			case "seq-item-ind": return {
				type: "block-seq",
				offset: this.offset,
				indent: this.indent,
				items: [{ start: [this.sourceToken] }]
			};
			case "explicit-key-ind": {
				this.onKeyLine = true;
				const start = getFirstKeyStartProps(getPrevProps(parent));
				start.push(this.sourceToken);
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start,
						explicitKey: true
					}]
				};
			}
			case "map-value-ind": {
				this.onKeyLine = true;
				const start = getFirstKeyStartProps(getPrevProps(parent));
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start,
						key: null,
						sep: [this.sourceToken]
					}]
				};
			}
		}
		return null;
	}
	atIndentedComment(start, indent) {
		if (this.type !== "comment") return false;
		if (this.indent <= indent) return false;
		return start.every((st) => st.type === "newline" || st.type === "space");
	}
	*documentEnd(docEnd) {
		if (this.type !== "doc-mode") {
			if (docEnd.end) docEnd.end.push(this.sourceToken);
			else docEnd.end = [this.sourceToken];
			if (this.type === "newline") yield* this.pop();
		}
	}
	*lineEnd(token) {
		switch (this.type) {
			case "comma":
			case "doc-start":
			case "doc-end":
			case "flow-seq-end":
			case "flow-map-end":
			case "map-value-ind":
				yield* this.pop();
				yield* this.step();
				break;
			case "newline": this.onKeyLine = false;
			default:
				if (token.end) token.end.push(this.sourceToken);
				else token.end = [this.sourceToken];
				if (this.type === "newline") yield* this.pop();
		}
	}
};
// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
	const prettyErrors = options.prettyErrors !== false;
	return {
		lineCounter: options.lineCounter || prettyErrors && new LineCounter() || null,
		prettyErrors
	};
}
/** Parse an input string into a single YAML.Document */
function parseDocument(source, options = {}) {
	const { lineCounter, prettyErrors } = parseOptions(options);
	const parser = new Parser$1(lineCounter?.addNewLine);
	const composer = new Composer(options);
	let doc = null;
	for (const _doc of composer.compose(parser.parse(source), true, source.length)) if (!doc) doc = _doc;
	else if (doc.options.logLevel !== "silent") {
		doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	if (prettyErrors && lineCounter) {
		doc.errors.forEach(prettifyError(source, lineCounter));
		doc.warnings.forEach(prettifyError(source, lineCounter));
	}
	return doc;
}
function parse(src, reviver, options) {
	let _reviver = void 0;
	if (typeof reviver === "function") _reviver = reviver;
	else if (options === void 0 && reviver && typeof reviver === "object") options = reviver;
	const doc = parseDocument(src, options);
	if (!doc) return null;
	doc.warnings.forEach((warning) => warn(doc.options.logLevel, warning));
	if (doc.errors.length > 0) {
		if (doc.options.logLevel !== "silent") throw doc.errors[0];
		else doc.errors = [];
	}
	return doc.toJS(Object.assign({ reviver: _reviver }, options));
}
// src/core/dbml.ts
var DB_LABEL = {
	sqlserver: "SQL Server",
	postgres: "PostgreSQL",
	mysql: "MySQL",
	oracle: "Oracle",
	snowflake: "Snowflake",
	bigquery: "BigQuery",
	redshift: "Redshift",
	databricks: "Databricks",
	synapse: "Azure Synapse",
	fabric: "Microsoft Fabric",
	teradata: "Teradata",
	db2: "Db2",
	hana: "SAP HANA",
	hive: "Apache Hive"
};
var DB_ALIASES = {
	postgresql: "postgres",
	postgres: "postgres",
	pg: "postgres",
	sqlserver: "sqlserver",
	mssql: "sqlserver",
	microsoftsqlserver: "sqlserver",
	azuresql: "sqlserver",
	azuresqldatabase: "sqlserver",
	mysql: "mysql",
	mariadb: "mysql",
	oracle: "oracle",
	snowflake: "snowflake",
	bigquery: "bigquery",
	googlebigquery: "bigquery",
	redshift: "redshift",
	amazonredshift: "redshift",
	databricks: "databricks",
	azuresynapse: "synapse",
	synapse: "synapse",
	microsoftfabric: "fabric",
	fabric: "fabric",
	teradata: "teradata",
	db2: "db2",
	ibmdb2: "db2",
	saphana: "hana",
	hana: "hana",
	hive: "hive",
	apachehive: "hive"
};
var q$1 = (s) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
var str = (s) => `'${s.replace(/\r\n?/g, "\n").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n")}'`;
var ACTION = {
	"NO ACTION": "no action",
	CASCADE: "cascade",
	"SET NULL": "set null",
	"SET DEFAULT": "set default",
	RESTRICT: "restrict"
};
function dbmlType(a) {
	const name = /^[A-Za-z_]\w*$/.test(a.dataType) ? a.dataType : q$1(a.dataType);
	if (a.length === void 0) return name;
	if (a.length === -1) return `${name}(max)`;
	return `${name}(${a.scale !== void 0 ? `${a.length},${a.scale}` : a.length})`;
}
function dbmlDefault(v) {
	const t = v.trim();
	if (/^-?\d+(\.\d+)?$/.test(t)) return t;
	if (/^(true|false|null)$/i.test(t)) return t.toLowerCase();
	const lit = /^'((?:[^']|'')*)'$/s.exec(t);
	if (lit) return str(lit[1].replace(/''/g, "'"));
	return t.includes("`") ? null : "`" + t + "`";
}
/** The model as DBML: tables, keys, indexes, checks, references, table groups and diagram notes. */
function dbmlExport(model) {
	const out = [`// Model "${model.name.replace(/[\r\n]/g, " ")}" exported by Open Modeler.`, ""];
	out.push(`Project ${q$1(model.name)} {`);
	if (model.platform) out.push(`  database_type: ${str(DB_LABEL[model.platform] ?? model.platform)}`);
	out.push("}", "");
	const ref = (e) => (e.schema ? `${q$1(e.schema)}.` : "") + q$1(e.name);
	const name = (e, id) => e.attributes.find((a) => a.id === id)?.name;
	for (const e of model.entities) {
		if (e.kind === "view") {
			out.push(`// View ${q$1(e.name)} is not exported: DBML has no views.`, "");
			continue;
		}
		const pk = e.attributes.filter((a) => a.isPK);
		const pkInline = pk.length === 1 && !e.pkName;
		out.push(`Table ${ref(e)}${e.color ? ` [headercolor: ${e.color}]` : ""} {`);
		for (const a of e.attributes) {
			const s = [];
			if (a.isPK && pkInline) s.push("pk");
			if (a.identity) s.push("increment");
			if (!a.nullable && !(a.isPK && pkInline)) s.push("not null");
			const d = a.defaultValue !== void 0 ? dbmlDefault(a.defaultValue) : null;
			if (d !== null) s.push(`default: ${d}`);
			if (a.definition) s.push(`note: ${str(a.definition)}`);
			out.push(`  ${q$1(a.name)} ${dbmlType(a)}${s.length ? ` [${s.join(", ")}]` : ""}`);
		}
		const idx = [];
		const cols = (ids) => {
			const names = ids.map((id) => name(e, id)).filter((n) => !!n).map(q$1);
			return names.length === 1 ? names[0] : `(${names.join(", ")})`;
		};
		if (pk.length && !pkInline) idx.push(`    ${cols(pk.map((a) => a.id))} [pk${e.pkName ? `, name: ${str(e.pkName)}` : ""}]`);
		for (const ix of e.indexes) {
			if (!ix.attributeIds.length) continue;
			const s = [
				ix.unique ? "unique" : "",
				`name: ${str(ix.name)}`,
				ix.kind && ix.kind !== "clustered" ? `type: ${ix.kind}` : ""
			].filter(Boolean);
			idx.push(`    ${cols(ix.attributeIds)} [${s.join(", ")}]`);
		}
		if (idx.length) out.push("", "  Indexes {", ...idx, "  }");
		const checks = (e.checks ?? []).filter((c) => !c.expression.includes("`"));
		if (checks.length) out.push("", "  checks {", ...checks.map((c) => `    \`${c.expression}\` [name: ${str(c.name)}]`), "  }");
		if (e.definition) out.push("", `  Note: ${str(e.definition)}`);
		out.push("}", "");
	}
	const ents = new Map(model.entities.map((e) => [e.id, e]));
	for (const r of model.relationships) {
		const parent = ents.get(r.parentId);
		const child = ents.get(r.childId);
		if (!parent || !child || parent.kind === "view" || child.kind === "view") continue;
		const ep = (e, ids) => `${ref(e)}.${cols2(e, ids)}`;
		const cols2 = (e, ids) => {
			const names = ids.map((id) => name(e, id)).filter((n) => !!n).map(q$1);
			return names.length === 1 ? names[0] : `(${names.join(", ")})`;
		};
		const settings = [r.onDelete !== "NO ACTION" ? `delete: ${ACTION[r.onDelete]}` : "", r.onUpdate !== "NO ACTION" ? `update: ${ACTION[r.onUpdate]}` : ""].filter(Boolean);
		const tail = settings.length ? ` [${settings.join(", ")}]` : "";
		if (r.type === "many-to-many") {
			const pp = parent.attributes.filter((a) => a.isPK).map((a) => a.id);
			const cp = child.attributes.filter((a) => a.isPK).map((a) => a.id);
			if (pp.length && pp.length === cp.length) out.push(`Ref ${q$1(r.name)}: ${ep(parent, pp)} <> ${ep(child, cp)}`);
			else out.push(`// Many-to-many relationship ${q$1(r.name)} is not exported: both tables need keys of the same size.`);
			continue;
		}
		if (!r.pairs.length) continue;
		const pIds = r.pairs.map((p) => p.parentAttrId);
		const cIds = r.pairs.map((p) => p.childAttrId);
		const oneToOne = r.cardinality === "zero-or-one" || r.cardinality === "exactly-one";
		out.push(oneToOne ? `Ref ${q$1(r.name)}: ${ep(parent, pIds)} - ${ep(child, cIds)}${tail}` : `Ref ${q$1(r.name)}: ${ep(child, cIds)} > ${ep(parent, pIds)}${tail}`);
	}
	if (model.relationships.length) out.push("");
	for (const g of model.groups ?? []) {
		const members = g.entityIds.map((id) => ents.get(id)).filter((e) => !!e && e.kind === "table");
		if (!members.length) continue;
		out.push(`TableGroup ${q$1(g.name)}${g.color ? ` [color: ${g.color}]` : ""} {`, ...members.map((e) => `  ${ref(e)}`));
		if (g.description) out.push(`  Note: ${str(g.description)}`);
		out.push("}", "");
	}
	for (const [i, n] of (mainSubmodel(model).notes ?? []).entries()) if (n.text.trim()) out.push(`Note ${q$1(`note_${i + 1}`)} {`, `  ${str(n.text)}`, "}", "");
	return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
function dedent(s) {
	const lines = s.replace(/^[ \t]*\r?\n/, "").replace(/\r?\n[ \t]*$/, "").split(/\r?\n/);
	const indents = lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length);
	const cut = indents.length ? Math.min(...indents) : 0;
	return lines.map((l) => l.slice(Math.min(cut, /^[ \t]*/.exec(l)[0].length))).join("\n");
}
function unescape(s) {
	return s.replace(/\\(.)/gs, (_, c) => c === "n" ? "\n" : c === "t" ? "	" : c === "r" ? "\r" : c);
}
function tokenize(src) {
	const out = [];
	let i = 0;
	let line = 1;
	const fail = (msg) => {
		throw new Error(`DBML line ${line}: ${msg}`);
	};
	while (i < src.length) {
		if (out.length > 4e6) fail("the file is too large.");
		const c = src[i];
		if (c === "\n") {
			line++;
			i++;
			continue;
		}
		if (c === " " || c === "	" || c === "\r" || c === "\f" || c === "\v" || c === "﻿") {
			i++;
			continue;
		}
		if (c === "/" && src[i + 1] === "/") {
			while (i < src.length && src[i] !== "\n") i++;
			continue;
		}
		if (c === "/" && src[i + 1] === "*") {
			const end = src.indexOf("*/", i + 2);
			if (end < 0) fail("a comment is not closed.");
			for (let k = i; k < end; k++) if (src[k] === "\n") line++;
			i = end + 2;
			continue;
		}
		const start = line;
		if (src.startsWith("'''", i)) {
			let j = i + 3;
			while (j < src.length && !(src.startsWith("'''", j) && src[j - 1] !== "\\")) j++;
			if (j >= src.length) fail("a multi-line string is not closed.");
			const raw = src.slice(i + 3, j);
			for (const ch of raw) if (ch === "\n") line++;
			out.push({
				k: "str",
				v: dedent(raw.replace(/\\'''/g, "'''").replace(/\\\\/g, "\\")),
				line: start
			});
			i = j + 3;
			continue;
		}
		if (c === "'" || c === "\"" || c === "`") {
			let j = i + 1;
			while (j < src.length && src[j] !== c) {
				if (src[j] === "\\" && c !== "`") j++;
				if (src[j] === "\n") {
					if (c !== "`") fail("a string is not closed on its line.");
					line++;
				}
				j++;
			}
			if (j >= src.length) fail("a quoted value is not closed.");
			const raw = src.slice(i + 1, j);
			out.push(c === "`" ? {
				k: "expr",
				v: raw,
				line: start
			} : c === "\"" ? {
				k: "id",
				v: unescape(raw),
				line: start,
				quoted: true
			} : {
				k: "str",
				v: unescape(raw),
				line: start
			});
			i = j + 1;
			continue;
		}
		if (c === "#") {
			const m = /^#[0-9A-Fa-f]{3,8}\b/.exec(src.slice(i, i + 10));
			if (!m) fail("a colour must be written as #rgb or #rrggbb.");
			out.push({
				k: "color",
				v: m[0],
				line: start
			});
			i += m[0].length;
			continue;
		}
		const num = /^\d+(?:\.\d+)?/.exec(src.slice(i, i + 64));
		if (num) {
			out.push({
				k: "num",
				v: num[0],
				line: start
			});
			i += num[0].length;
			continue;
		}
		const word = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i, i + 512));
		if (word) {
			out.push({
				k: "id",
				v: word[0],
				line: start
			});
			i += word[0].length;
			continue;
		}
		if (c === "<" && src[i + 1] === ">") {
			out.push({
				k: "p",
				v: "<>",
				line: start
			});
			i += 2;
			continue;
		}
		if ("{}[]():,.<>-~".includes(c)) {
			out.push({
				k: "p",
				v: c,
				line: start
			});
			i++;
			continue;
		}
		fail(`unexpected character "${c}".`);
	}
	return out;
}
var Parser = class {
	t;
	i = 0;
	notes = [];
	constructor(t) {
		this.t = t;
	}
	get eof() {
		return this.i >= this.t.length;
	}
	peek(o = 0) {
		return this.t[this.i + o];
	}
	fail(msg) {
		const tok = this.peek() ?? this.t[this.t.length - 1];
		throw new Error(`DBML line ${tok ? tok.line : 1}: ${msg}`);
	}
	next() {
		const tok = this.t[this.i++];
		if (!tok) this.fail("the file ends too early.");
		return tok;
	}
	at(v, o = 0) {
		const tok = this.peek(o);
		return !!tok && tok.k === "p" && tok.v === v;
	}
	atWord(w, o = 0) {
		const tok = this.peek(o);
		return !!tok && tok.k === "id" && !tok.quoted && tok.v.toLowerCase() === w;
	}
	expect(v) {
		if (!this.at(v)) this.fail(`expected "${v}"${this.peek() ? ` but found "${this.peek().v}"` : ""}.`);
		this.i++;
	}
	name() {
		const tok = this.next();
		if (tok.k !== "id" && tok.k !== "str") this.fail(`expected a name but found "${tok.v}".`);
		return tok.v;
	}
	qualified() {
		const parts = [this.name()];
		while (this.at(".") && this.peek(1)?.k === "id") {
			this.i++;
			parts.push(this.name());
		}
		return parts;
	}
	skipBlock() {
		while (!this.eof && !this.at("{")) this.i++;
		let depth = 0;
		while (!this.eof) {
			const tok = this.next();
			if (tok.k === "p" && tok.v === "{") depth++;
			else if (tok.k === "p" && tok.v === "}" && --depth === 0) return;
		}
	}
	value(key) {
		const tok = this.peek();
		if (!tok) this.fail("a setting has no value.");
		if (key === "ref") {
			const op = this.next();
			if (op.k !== "p" || ![
				"<",
				">",
				"-",
				"<>"
			].includes(op.v)) this.fail("an inline ref must start with <, >, - or <>.");
			return {
				kind: "ref",
				text: op.v,
				op: op.v,
				ep: this.endpoint()
			};
		}
		if (tok.k === "p" && tok.v === "-" && this.peek(1)?.k === "num") {
			this.i += 2;
			return {
				kind: "num",
				text: "-" + this.t[this.i - 1].v
			};
		}
		if (tok.k === "id" && !tok.quoted) {
			const words = [];
			while (this.peek()?.k === "id" && !this.peek().quoted) words.push(this.next().v);
			return {
				kind: "word",
				text: words.join(" ")
			};
		}
		this.i++;
		if (tok.k === "str" || tok.k === "id") return {
			kind: "str",
			text: tok.v
		};
		if (tok.k === "expr" || tok.k === "num" || tok.k === "color") return {
			kind: tok.k,
			text: tok.v
		};
		this.fail(`unexpected "${tok.v}" in a setting.`);
	}
	settings() {
		if (!this.at("[")) return [];
		this.i++;
		const out = [];
		while (!this.at("]")) {
			const words = [];
			while (this.peek()?.k === "id") words.push(this.next().v.toLowerCase());
			if (!words.length) this.fail(`unexpected "${this.peek()?.v ?? ""}" in a settings list.`);
			const key = words.join(" ");
			if (this.at(":")) {
				this.i++;
				out.push({
					key,
					value: this.value(key)
				});
			} else out.push({ key });
			if (out.length > 200) this.fail("too many settings.");
			if (this.at(",")) this.i++;
			else if (!this.at("]")) this.fail("settings must be separated by commas.");
		}
		this.i++;
		return out;
	}
	endpoint() {
		const line = this.peek()?.line ?? 0;
		const parts = [this.name()];
		while (this.at(".")) {
			this.i++;
			if (this.at("(")) {
				this.i++;
				const cols = [];
				while (!this.at(")")) {
					cols.push(this.name());
					if (this.at(",")) this.i++;
					else if (!this.at(")")) this.fail("columns of a composite ref must be separated by commas.");
				}
				this.i++;
				return {
					table: parts,
					cols,
					line
				};
			}
			parts.push(this.name());
		}
		if (parts.length < 2) this.fail("a ref endpoint must be written table.column.");
		return {
			table: parts.slice(0, -1),
			cols: [parts[parts.length - 1]],
			line
		};
	}
	str() {
		const tok = this.next();
		if (tok.k !== "str") this.fail("expected a quoted text.");
		return tok.v;
	}
	/** "Note: 'x'" or "Note { 'x' }" after the Note keyword. */
	noteBody() {
		if (this.at(":")) {
			this.i++;
			return this.str();
		}
		this.expect("{");
		const text = this.str();
		this.expect("}");
		return text;
	}
};
function parseDbml(src) {
	const p = new Parser(tokenize(src));
	const tables = [];
	const refs = [];
	const enums = /* @__PURE__ */ new Map();
	const groups = [];
	const sticky = [];
	let dbType;
	let projectName;
	let projectNote;
	const ref = (name) => {
		const left = p.endpoint();
		const op = p.next();
		if (op.k !== "p" || ![
			"<",
			">",
			"-",
			"<>"
		].includes(op.v)) p.fail("a ref needs <, >, - or <> between its ends.");
		const right = p.endpoint();
		refs.push({
			name,
			left,
			op: op.v,
			right,
			settings: p.settings(),
			line: left.line
		});
	};
	while (!p.eof) {
		const tok = p.peek();
		const kw = tok.k === "id" && !tok.quoted ? tok.v.toLowerCase() : "";
		p.i++;
		if (kw === "project") {
			if (!p.at("{")) projectName = p.name();
			p.expect("{");
			while (!p.at("}")) {
				if (p.atWord("note")) {
					p.i++;
					projectNote = p.noteBody();
					continue;
				}
				const key = p.name().toLowerCase();
				p.expect(":");
				const v = p.value(key);
				if (key === "database_type") dbType = v.text;
			}
			p.i++;
		} else if (kw === "table") {
			const t = {
				parts: p.qualified(),
				settings: [],
				cols: [],
				indexes: [],
				checks: [],
				line: tok.line
			};
			if (p.atWord("as")) {
				p.i++;
				t.alias = p.name();
			}
			t.settings = p.settings();
			p.expect("{");
			while (!p.at("}")) if (p.atWord("note") && (p.at(":", 1) || p.at("{", 1))) {
				p.i++;
				t.note = p.noteBody();
			} else if (p.atWord("indexes") && p.at("{", 1)) {
				p.i += 2;
				while (!p.at("}")) {
					const line = p.peek()?.line ?? 0;
					const cols = [];
					let exprs = 0;
					if (p.at("(")) {
						p.i++;
						while (!p.at(")")) {
							if (p.peek()?.k === "expr") {
								p.i++;
								exprs++;
							} else cols.push(p.name());
							if (p.at(",")) p.i++;
						}
						p.i++;
					} else if (p.peek()?.k === "expr") {
						p.i++;
						exprs++;
					} else cols.push(p.name());
					t.indexes.push({
						cols,
						exprs,
						settings: p.settings(),
						line
					});
				}
				p.i++;
			} else if (p.atWord("checks") && p.at("{", 1)) {
				p.i += 2;
				while (!p.at("}")) {
					const e = p.next();
					if (e.k !== "expr") p.fail("a check must be an expression in backticks.");
					const s = p.settings();
					t.checks.push({
						expr: e.v,
						name: s.find((x) => x.key === "name")?.value?.text
					});
				}
				p.i++;
			} else if (p.at("~")) {
				p.i++;
				p.notes.push(`Table ${t.parts.join(".")}: TablePartial "${p.name()}" is not supported; its columns were not added.`);
			} else {
				const line = p.peek()?.line ?? 0;
				const name = p.name();
				let type = p.qualified().join(".");
				if (p.at("(")) {
					p.i++;
					const args = [];
					while (!p.at(")")) {
						const a = p.next();
						if (a.k === "p" && a.v === ",") args.push(",");
						else if (a.k === "p" && a.v === "-") args.push("-");
						else if (a.k === "num" || a.k === "id") args.push(a.v);
						else p.fail(`unexpected "${a.v}" in a type.`);
						if (args.length > 20) p.fail("a type has too many arguments.");
					}
					p.i++;
					type += `(${args.join("")})`;
				}
				if (p.at("[") && p.at("]", 1)) {
					p.i += 2;
					type += "[]";
				}
				t.cols.push({
					name,
					type,
					settings: p.settings(),
					line
				});
			}
			p.i++;
			tables.push(t);
		} else if (kw === "ref") {
			const name = p.at(":") || p.at("{") ? void 0 : p.name();
			if (p.at("{")) {
				p.i++;
				while (!p.at("}")) ref(name);
				p.i++;
			} else {
				p.expect(":");
				ref(name);
			}
		} else if (kw === "enum") {
			const name = p.qualified().join(".");
			p.expect("{");
			const values = [];
			while (!p.at("}")) {
				values.push(p.name());
				p.settings();
				if (values.length > 1e4) p.fail("an enum has too many values.");
			}
			p.i++;
			enums.set(name.toLowerCase(), values);
		} else if (kw === "tablegroup") {
			const g = {
				name: p.name(),
				tables: []
			};
			for (const s of p.settings()) {
				if (s.key === "color" && s.value?.kind === "color") g.color = s.value.text;
				if (s.key === "note" && s.value) g.note = s.value.text;
			}
			p.expect("{");
			while (!p.at("}")) if (p.atWord("note") && (p.at(":", 1) || p.at("{", 1))) {
				p.i++;
				g.note = p.noteBody();
			} else g.tables.push(p.qualified());
			p.i++;
			groups.push(g);
		} else if (kw === "note") {
			if (!p.at("{") && !p.at(":")) p.name();
			sticky.push(p.noteBody());
		} else if (kw === "records" || kw === "tablepartial") {
			p.notes.push(`${kw === "records" ? "Records (sample data)" : "TablePartial"} block at line ${tok.line} is not supported and was skipped.`);
			p.skipBlock();
		} else {
			p.i--;
			p.fail(`unexpected "${tok.v}": expected Project, Table, Ref, Enum, TableGroup or Note.`);
		}
	}
	return {
		tables,
		refs,
		enums,
		groups,
		sticky,
		dbType,
		projectName,
		projectNote,
		notes: p.notes
	};
}
var sqlStr = (s) => `'${s.replace(/'/g, "''")}'`;
var ACTIONS = {
	"no action": "NO ACTION",
	cascade: "CASCADE",
	"set null": "SET NULL",
	"set default": "SET DEFAULT",
	restrict: "RESTRICT"
};
var BRACKET = /* @__PURE__ */ new Set([
	"sqlserver",
	"synapse",
	"fabric"
]);
var BACKTICK = /* @__PURE__ */ new Set([
	"mysql",
	"databricks",
	"bigquery",
	"hive"
]);
function colRef(platform, name) {
	if (/^[A-Za-z_]\w*$/.test(name)) return name;
	if (BRACKET.has(platform)) return `[${name.replace(/]/g, "]]")}]`;
	if (BACKTICK.has(platform)) return "`" + name.replace(/`/g, "``") + "`";
	return `"${name.replace(/"/g, "\"\"")}"`;
}
var color6 = (c) => {
	if (!c) return void 0;
	const h = c.slice(1);
	if (/^[0-9a-f]{3}$/i.test(h)) return "#" + h.split("").map((x) => x + x).join("").toLowerCase();
	return /^[0-9a-f]{6}$/i.test(h) ? "#" + h.toLowerCase() : void 0;
};
/** DBML text -> physical model. Platform from the Project's database_type (PostgreSQL when absent). */
function importDbml(source, name = "DBML") {
	const parsed = parseDbml(source);
	const notes = [...parsed.notes];
	let platform = "postgres";
	if (parsed.dbType) {
		const hit = DB_ALIASES[parsed.dbType.toLowerCase().replace(/[^a-z0-9]/g, "")];
		if (hit && PLATFORMS.includes(hit)) platform = hit;
		else notes.push(`database_type "${parsed.dbType.slice(0, 60)}" is not a supported platform; PostgreSQL was used.`);
	} else notes.push("No database_type in a Project block; PostgreSQL was assumed (dbdiagram.io does the same).");
	const model = createModel("physical", parsed.projectName || name, platform);
	if (!parsed.tables.length) throw new Error("No Table was found: this does not look like DBML.");
	if (parsed.tables.length > 5e3) throw new Error("The DBML file has more than 5000 tables.");
	const byKey = /* @__PURE__ */ new Map();
	const key = (parts) => (parts.length > 1 ? parts.join(".") : `public.${parts[0]}`).toLowerCase();
	const tableOf = (parts) => byKey.get(key(parts)) ?? (parts.length === 1 ? byKey.get(`alias:${parts[0].toLowerCase()}`) : void 0);
	const inline = [];
	const takenNames = /* @__PURE__ */ new Map();
	const relNames = new NameSet();
	const refKeys = /* @__PURE__ */ new Set();
	for (const t of parsed.tables) {
		const tname = t.parts[t.parts.length - 1];
		const schema = t.parts.length > 1 ? t.parts.slice(0, -1).join(".") : void 0;
		if (byKey.has(key(t.parts))) {
			notes.push(`Table ${t.parts.join(".")} (line ${t.line}) is declared twice; the second one was skipped.`);
			continue;
		}
		const e = {
			id: uid(),
			kind: "table",
			name: tname,
			schema,
			attributes: [],
			indexes: [],
			checks: []
		};
		for (const s of t.settings) {
			if (s.key === "headercolor") e.color = color6(s.value?.text);
			if (s.key === "note" && s.value) e.definition = s.value.text;
		}
		if (t.note !== void 0) e.definition = t.note;
		const used = [];
		for (const c of t.cols.slice(0, 2e3)) {
			if (used.some((u) => u.toLowerCase() === c.name.toLowerCase())) {
				notes.push(`${tname}.${c.name} (line ${c.line}) is declared twice; the second one was skipped.`);
				continue;
			}
			used.push(c.name);
			const a = {
				id: uid(),
				name: c.name,
				dataType: "VARCHAR",
				nullable: true,
				isPK: false
			};
			const enumValues = parsed.enums.get(c.type.toLowerCase()) ?? parsed.enums.get(`public.${c.type.toLowerCase()}`);
			if (enumValues) {
				a.length = Math.max(1, ...enumValues.map((v) => v.length));
				a.definition = `Allowed values: ${enumValues.join(", ")}.`;
				e.checks.push({
					id: uid(),
					name: `CK_${tname}_${c.name}`.replace(/\W+/g, "_"),
					expression: `${colRef(platform, c.name)} IN (${enumValues.map(sqlStr).join(", ")})`
				});
			} else if (c.type.endsWith("[]")) a.dataType = c.type.toUpperCase();
			else {
				const tr = parseType(c.type);
				a.dataType = tr.dataType;
				if (tr.length !== void 0) a.length = tr.length;
				if (tr.scale !== void 0) a.scale = tr.scale;
			}
			for (const s of c.settings) {
				const v = s.value;
				if (s.key === "pk" || s.key === "primary key") a.isPK = true;
				else if (s.key === "not null") a.nullable = false;
				else if (s.key === "null") a.nullable = true;
				else if (s.key === "increment") a.identity = true;
				else if (s.key === "unique") e.indexes.push({
					id: uid(),
					name: `UQ_${tname}_${c.name}`.replace(/\W+/g, "_"),
					unique: true,
					attributeIds: [a.id]
				});
				else if (s.key === "note" && v) a.definition = v.text;
				else if (s.key === "default" && v) {
					if (v.kind === "str") a.defaultValue = sqlStr(v.text);
					else if (v.kind === "word" && /^(true|false)$/i.test(v.text)) a.defaultValue = BRACKET.has(platform) ? /^true$/i.test(v.text) ? "1" : "0" : v.text.toUpperCase();
					else if (v.kind === "word" && /^null$/i.test(v.text)) a.defaultValue = "NULL";
					else a.defaultValue = v.text;
				} else if (s.key === "ref" && v?.ep) inline.push({
					left: {
						table: t.parts,
						cols: [c.name],
						line: c.line
					},
					op: v.op,
					right: v.ep,
					settings: [],
					line: c.line
				});
				else if (s.key === "check" && v?.kind === "expr") e.checks.push({
					id: uid(),
					name: `CK_${tname}_${e.checks.length + 1}`.replace(/\W+/g, "_"),
					expression: v.text
				});
			}
			if (a.isPK) a.nullable = false;
			e.attributes.push(a);
		}
		if (t.cols.length > 2e3) notes.push(`${tname}: only the first 2000 columns were imported.`);
		const attr = (n) => e.attributes.find((a) => a.name.toLowerCase() === n.toLowerCase());
		for (const ix of t.indexes) {
			if (ix.exprs) {
				notes.push(`${tname}: index at line ${ix.line} uses an expression; expression indexes are not kept.`);
				continue;
			}
			const attrs = ix.cols.map(attr);
			if (!attrs.length || attrs.some((a) => !a)) {
				notes.push(`${tname}: index at line ${ix.line} names a column that does not exist; skipped.`);
				continue;
			}
			const has = (k) => ix.settings.some((s) => s.key === k);
			const ixName = ix.settings.find((s) => s.key === "name")?.value?.text;
			if (has("pk") || has("primary key")) {
				for (const a of attrs) {
					a.isPK = true;
					a.nullable = false;
				}
				if (ixName) e.pkName = ixName;
				continue;
			}
			const type = ix.settings.find((s) => s.key === "type")?.value?.text.toLowerCase();
			const def = {
				id: uid(),
				name: ixName ?? `${has("unique") ? "UQ" : "IX"}_${tname}_${attrs.map((a) => a.name).join("_")}`.replace(/\W+/g, "_"),
				unique: has("unique"),
				attributeIds: attrs.map((a) => a.id)
			};
			if (type && INDEX_KINDS.some((k) => k.id === type)) def.kind = type;
			else if (type && type !== "btree") notes.push(`${tname}: index type "${type.slice(0, 30)}" is not known; the default was used.`);
			e.indexes.push(def);
		}
		for (const c of t.checks) e.checks.push({
			id: uid(),
			name: (c.name ?? `CK_${tname}_${e.checks.length + 1}`).replace(/[\r\n]/g, " "),
			expression: c.expr
		});
		if (!e.checks.length) delete e.checks;
		const inSchema = takenNames.get(e.schema ?? "") ?? new NameSet();
		takenNames.set(e.schema ?? "", inSchema);
		e.name = inSchema.take(e.name, "_");
		model.entities.push(e);
		byKey.set(key(t.parts), e);
		if (t.alias) byKey.set(`alias:${t.alias.toLowerCase()}`, e);
	}
	for (const r of [...parsed.refs, ...inline]) {
		const where = `Ref at line ${r.line}`;
		if (r.op === "<>") {
			notes.push(`${where}: many-to-many references cannot exist in a physical model; add an associative table.`);
			continue;
		}
		const [childEp, parentEp] = r.op === ">" ? [r.left, r.right] : [r.right, r.left];
		const child = tableOf(childEp.table);
		const parent = tableOf(parentEp.table);
		if (!child || !parent) {
			notes.push(`${where}: table ${(!child ? childEp : parentEp).table.join(".")} does not exist; skipped.`);
			continue;
		}
		const find = (e, n) => e.attributes.find((a) => a.name.toLowerCase() === n.toLowerCase());
		const cAttrs = childEp.cols.map((n) => find(child, n));
		const pAttrs = parentEp.cols.map((n) => find(parent, n));
		if (cAttrs.some((a) => !a) || pAttrs.some((a) => !a) || cAttrs.length !== pAttrs.length) {
			notes.push(`${where}: a column does not exist or the two ends have different column counts; skipped.`);
			continue;
		}
		let pk = parent.attributes.filter((a) => a.isPK);
		if (!pk.length) {
			for (const a of pAttrs) {
				a.isPK = true;
				a.nullable = false;
			}
			pk = parent.attributes.filter((a) => a.isPK);
			notes.push(`${parent.name}: has no primary key; ${pAttrs.map((a) => a.name).join(", ")} referenced at line ${r.line} became the key.`);
		}
		if (pk.length !== pAttrs.length || pk.some((a) => !pAttrs.includes(a))) {
			notes.push(`${where}: ${child.name} -> ${parent.name} does not reference the primary key; columns kept, relationship skipped.`);
			continue;
		}
		const refKey = `${child.id}>${parent.id}>${cAttrs.map((a) => a.id).sort().join(",")}`;
		if (refKeys.has(refKey)) {
			notes.push(`${where}: the same reference is declared twice; skipped.`);
			continue;
		}
		refKeys.add(refKey);
		const pairs = pk.map((pa) => ({
			parentAttrId: pa.id,
			childAttrId: cAttrs[pAttrs.indexOf(pa)].id,
			migrated: false
		}));
		for (const pp of pairs) if (child.attributes.find((a) => a.id === pp.childAttrId).name.toLowerCase() !== parent.attributes.find((a) => a.id === pp.parentAttrId).name.toLowerCase()) Object.assign(pp, { roleNamed: true });
		const act = (k) => ACTIONS[r.settings.find((s) => s.key === k)?.value?.text.toLowerCase() ?? ""] ?? "NO ACTION";
		const rel = {
			id: uid(),
			name: relNames.take(r.name || `FK_${child.name}_${parent.name}`, "_"),
			parentId: parent.id,
			childId: child.id,
			type: cAttrs.every((a) => a.isPK) ? "identifying" : "non-identifying",
			optional: cAttrs.some((a) => a.nullable),
			cardinality: r.op === "-" ? "zero-or-one" : "zero-or-more",
			onDelete: act("delete"),
			onUpdate: act("update"),
			pairs
		};
		if (rel.type === "identifying") rel.optional = false;
		model.relationships.push(rel);
	}
	syncForeignKeys(model);
	const groups = [];
	for (const g of parsed.groups) {
		const ids = g.tables.map((t) => tableOf(t)?.id).filter((id) => !!id);
		if (ids.length !== g.tables.length) notes.push(`TableGroup ${g.name}: some tables do not exist and were left out.`);
		if (!ids.length) continue;
		groups.push({
			id: uid(),
			name: uniqueName(g.name, groups.map((x) => x.name), " "),
			entityIds: [...new Set(ids)],
			color: color6(g.color),
			description: g.note
		});
	}
	if (groups.length) model.groups = groups;
	const sub = mainSubmodel(model);
	sub.positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
	if (parsed.sticky.length) {
		const right = Math.max(0, ...Object.values(sub.positions).map((p) => p.x)) + 320;
		sub.notes = parsed.sticky.slice(0, 200).map((text, i) => ({
			id: uid(),
			text: text.slice(0, 2e4),
			x: right,
			y: 40 + i * 150,
			w: 260,
			h: 120
		}));
	}
	if (parsed.projectNote) notes.push(`Project note: ${parsed.projectNote.slice(0, 300)}`);
	return {
		model,
		notes,
		entities: model.entities.length,
		relationships: model.relationships.length,
		mappings: []
	};
}
// src/core/interop.ts
var MAX_ENTITIES = 5e3;
var MAX_FIELDS = 2e3;
var MAX_DEPTH = 24;
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var text = (v, max = 1e5) => typeof v === "string" && v.trim() ? v.slice(0, max) : void 0;
var safeKeys = (v) => Object.keys(v).filter((k) => k !== "__proto__" && k !== "constructor" && k !== "prototype");
/** YAML 1.2 (core schema) with alias expansion capped; no custom tags are executed. */
function parseYaml(source) {
	return parse(source, {
		schema: "core",
		version: "1.2",
		uniqueKeys: true,
		maxAliasCount: 100,
		prettyErrors: false,
		logLevel: "error"
	});
}
/** JSON first; YAML when the text is not JSON (OpenAPI and JSON Schema are often written in YAML). */
function parseJson(source, what) {
	try {
		return JSON.parse(source);
	} catch {}
	if (/^\s*[{[]/.test(source)) throw new Error(`Not valid JSON: this does not look like ${what}.`);
	let value;
	try {
		value = parseYaml(source);
	} catch (err) {
		const why = err instanceof Error ? err.message.split("\n")[0].slice(0, 160) : "";
		throw new Error(`Not valid JSON or YAML${why ? ` (${why})` : ""}: this does not look like ${what}.`);
	}
	if (!isObj(value) && !Array.isArray(value)) throw new Error(`Not valid JSON or YAML: this does not look like ${what}.`);
	return value;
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
	const entityNames = new NameSet();
	const relNames = new NameSet();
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
			name: entityNames.take(shape.name || "Entity", "_"),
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
				name: relNames.take(`FK_${child.name}_${parent.name}`, "_"),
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
	const root = parseJson(source, "an OpenAPI document");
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
var REQUIRED = 0;
var OPTIONAL = 1;
var REPEATED = 2;
var isGroup = (n) => n.children.length > 0 || n.el.type === void 0;
var isList = (n) => n.el.logical?.kind === "LIST" || n.el.convertedType === 3;
var isMap = (n) => n.el.logical?.kind === "MAP" || n.el.convertedType === 1 || n.el.convertedType === 2;
function parquetInt(el, physicalBits) {
	const CONVERTED = {
		11: [8, false],
		12: [16, false],
		13: [32, false],
		14: [64, false],
		15: [8, true],
		16: [16, true],
		17: [32, true],
		18: [64, true]
	};
	const lt = el.logical?.kind === "INTEGER" ? el.logical : void 0;
	const [bits, signed] = lt && lt.bitWidth ? [lt.bitWidth, lt.signed !== false] : CONVERTED[el.convertedType ?? -1] ?? [physicalBits, true];
	if (signed) return { type: bits <= 8 ? "TINYINT" : bits <= 16 ? "SMALLINT" : bits <= 32 ? "INTEGER" : "BIGINT" };
	return bits <= 8 ? { type: "SMALLINT" } : bits <= 16 ? { type: "INTEGER" } : bits <= 32 ? { type: "BIGINT" } : {
		type: "DECIMAL",
		length: 20,
		scale: 0
	};
}
/** Logical type of a Parquet leaf column. */
function parquetType(el, owner, notes) {
	const lt = el.logical;
	const ct = el.convertedType;
	if (lt?.kind === "DECIMAL" || ct === 5) {
		const precision = lt?.precision ?? el.precision;
		const scale = lt?.scale ?? el.scale ?? 0;
		if (precision && precision > 0 && precision <= 76) return {
			type: "DECIMAL",
			length: precision,
			scale: Math.min(Math.max(scale, 0), precision)
		};
		notes.push(`${owner}: decimal without a valid precision; imported as DECIMAL(38, 0).`);
		return {
			type: "DECIMAL",
			length: 38,
			scale: 0
		};
	}
	switch (el.type) {
		case 0: return { type: "BOOLEAN" };
		case 1:
			if (lt?.kind === "DATE" || ct === 6) return { type: "DATE" };
			if (lt?.kind === "TIME" || ct === 7) return { type: "TIME" };
			return parquetInt(el, 32);
		case 2:
			if (lt?.kind === "TIMESTAMP") return { type: lt.utc === false ? "DATETIME" : "TIMESTAMPTZ" };
			if (ct === 9 || ct === 10) return { type: "TIMESTAMPTZ" };
			if (lt?.kind === "TIME" || ct === 8) return { type: "TIME" };
			return parquetInt(el, 64);
		case 3:
			notes.push(`${owner}: INT96 is a legacy timestamp encoding; imported as DATETIME. Use TIMESTAMPTZ if the writer stored UTC instants (Spark does).`);
			return { type: "DATETIME" };
		case 4: return { type: "REAL" };
		case 5: return { type: "DOUBLE" };
		case 6:
			if (lt?.kind === "STRING" || lt?.kind === "ENUM" || ct === 0 || ct === 4) return { type: "TEXT" };
			if (lt?.kind === "JSON" || ct === 19) return { type: "JSON" };
			return { type: "BLOB" };
		case 7:
			if (lt?.kind === "UUID") return { type: "UNIQUEID" };
			if (lt?.kind === "FLOAT16") return { type: "REAL" };
			if (ct === 21) notes.push(`${owner}: INTERVAL has no portable SQL type; imported as BINARY(12).`);
			return {
				type: "BINARY",
				length: el.typeLength && el.typeLength > 0 && el.typeLength <= 65535 ? el.typeLength : void 0
			};
		default:
			notes.push(`${owner}: unknown physical type; kept as JSON.`);
			return { type: "JSON" };
	}
}
/** The element of a LIST group, following the format's rules for older two-level lists. */
function listElement(list) {
	if (list.children.length !== 1) return null;
	const repeated = list.children[0];
	if (repeated.el.repetition !== REPEATED) return null;
	if (!isGroup(repeated)) return {
		node: repeated,
		optional: false
	};
	if (repeated.children.length > 1 || repeated.el.name === "array" || repeated.el.name === `${list.el.name}_tuple`) return {
		node: repeated,
		optional: false
	};
	const el = repeated.children[0];
	return {
		node: el,
		optional: el.el.repetition === OPTIONAL
	};
}
/**
* Apache Parquet: the schema in the file footer becomes one entity; structures, lists and
* repeated fields become child entities linked by relationships, maps become JSON columns.
* `bytes` is the whole file or at least its footer and the 8 bytes after it.
*/
function importParquet(bytes, name = "Parquet", tableName) {
	const meta = readParquetMeta(bytes);
	const notes = [];
	const shapes = /* @__PURE__ */ new Map();
	const links = [];
	const table = (shapeName, nodes, depth, definition) => {
		if (depth > MAX_DEPTH) {
			notes.push(`${shapeName}: nested too deeply; not imported.`);
			return shapeName;
		}
		let unique = shapeName;
		for (let k = 2; shapes.has(unique); k++) unique = `${shapeName}_${k}`;
		const shape = {
			name: unique,
			definition,
			fields: []
		};
		shapes.set(unique, shape);
		const child = (field, inner, optionalValue, leaf) => {
			if (shapes.size >= MAX_ENTITIES) return;
			const childName = `${unique} ${titleCase(field)}`;
			if (leaf) {
				let n = childName;
				for (let k = 2; shapes.has(n); k++) n = `${childName}_${k}`;
				const t = isGroup(leaf) ? { type: "JSON" } : parquetType(leaf.el, `${n}.Value`, notes);
				shapes.set(n, {
					name: n,
					fields: [{
						name: "Value",
						type: t.type,
						length: t.length,
						scale: t.scale,
						nullable: optionalValue
					}]
				});
				links.push({
					parent: unique,
					child: n,
					optional: false
				});
				return;
			}
			links.push({
				parent: unique,
				child: table(childName, inner, depth + 1),
				optional: false
			});
		};
		for (const node of nodes.slice(0, MAX_FIELDS)) {
			const fname = node.el.name || "field";
			const owner = `${unique}.${fname}`;
			if (isGroup(node)) {
				if (isMap(node)) {
					shape.fields.push({
						name: fname,
						type: "JSON",
						nullable: node.el.repetition !== REQUIRED,
						definition: "Map of keys to values in the source file."
					});
					continue;
				}
				if (isList(node)) {
					const el = listElement(node);
					if (!el) {
						notes.push(`${owner}: list with an unexpected layout; kept as JSON.`);
						shape.fields.push({
							name: fname,
							type: "JSON",
							nullable: node.el.repetition !== REQUIRED
						});
					} else if (isGroup(el.node) && !isList(el.node) && !isMap(el.node)) child(fname, el.node.children, false);
					else child(fname, [], el.optional, el.node);
					continue;
				}
				child(fname, node.children, false);
				continue;
			}
			if (node.el.repetition === REPEATED) {
				child(fname, [], false, node);
				continue;
			}
			const t = parquetType(node.el, owner, notes);
			shape.fields.push({
				name: fname,
				type: t.type,
				length: t.length,
				scale: t.scale,
				nullable: node.el.repetition !== REQUIRED
			});
		}
		if (nodes.length > MAX_FIELDS) notes.push(`${unique}: only the first ${MAX_FIELDS} of ${nodes.length} columns were imported.`);
		detectKey(shape);
		return unique;
	};
	if (!meta.root.children.length) throw new Error("The Parquet schema has no columns.");
	const rows = meta.numRows.toString();
	table(tableName || name, meta.root.children, 0, `Read from an Apache Parquet file footer (${rows} rows${meta.createdBy ? `, written by ${meta.createdBy}` : ""}).`);
	return build(name, "logical", void 0, [...shapes.values()], links, notes);
}
var INTEROP_FORMATS = [
	{
		id: "jsonschema",
		label: "JSON Schema",
		extensions: ".json"
	},
	{
		id: "openapi",
		label: "OpenAPI / Swagger",
		extensions: ".json,.yaml,.yml"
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
	},
	{
		id: "parquet",
		label: "Apache Parquet (file schema)",
		extensions: ".parquet",
		binary: true
	},
	{
		id: "dbml",
		label: "DBML (dbdiagram.io)",
		extensions: ".dbml"
	}
];
/** True when the bytes start like a Parquet file ("PAR1"). */
var isParquetBytes = (b) => b.length >= 4 && b[0] === 80 && b[1] === 65 && b[2] === 82 && b[3] === 49;
/**
* Imports a schema file. Text formats take a string; Parquet takes the file bytes.
* `tableName` names the single table of a Parquet file (the file name without extension).
*/
function importInterop(format, source, name, tableName) {
	if (source.length > 67108864) throw new Error("File is too large.");
	if (format === "parquet") {
		if (typeof source === "string") throw new Error("A Parquet file is binary: open the file itself instead of pasting text.");
		return importParquet(source, name, tableName);
	}
	const text = typeof source === "string" ? source : new TextDecoder("utf-8").decode(source);
	switch (format) {
		case "jsonschema": return importJsonSchema(text, name);
		case "openapi": return importOpenApi(text, name);
		case "avro": return importAvro(text, name);
		case "protobuf": return importProtobuf(text, name);
		case "dbt": return importDbtManifest(text, name);
		case "dbml": return importDbml(text, name);
	}
}
/** Guesses the format of a schema file from its content. */
function detectInterop(source, fileName = "") {
	if (/\.proto$/i.test(fileName) || /^\s*(syntax\s*=|package\s+[\w.]+\s*;|message\s+\w+\s*\{)/m.test(source.slice(0, 2e4))) return "protobuf";
	if (/\.dbml$/i.test(fileName) || /^\s*(Table|Project|TableGroup|Enum)\s+("[^"\n]*"|[\w.]+)[^\n]*\{/im.test(source.slice(0, 2e4))) {
		if (!/^\s*[{[]/.test(source)) return "dbml";
	}
	let root;
	try {
		root = JSON.parse(source);
	} catch {
		if (!/^\s*(openapi|swagger|\$schema|\$defs|definitions|properties|type|title)\s*:/m.test(source.slice(0, 2e4))) return null;
		try {
			root = parseYaml(source);
		} catch {
			return null;
		}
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
var bsonOf = (model, a) => {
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
	return {
		bson,
		length,
		base
	};
};
/**
* mongosh script: one collection per table with a $jsonSchema validator, plus its indexes.
* Relationships marked "embedded" put the child inside its parent document: as a subdocument
* when the child cardinality is zero-or-one or exactly-one, as an array of subdocuments otherwise.
*/
function mongoValidators(model) {
	const out = [`// MongoDB collections for model "${model.name.replace(/[\r\n]/g, " ")}". Run with mongosh.`];
	const ents = new Map(model.entities.map((e) => [e.id, e]));
	const embeds = /* @__PURE__ */ new Map();
	const embeddedChild = /* @__PURE__ */ new Set();
	for (const r of model.relationships) {
		if (!r.embedded || r.type === "many-to-many" || r.parentId === r.childId) continue;
		if (ents.get(r.parentId)?.kind !== "table" || ents.get(r.childId)?.kind !== "table" || embeddedChild.has(r.childId)) continue;
		embeddedChild.add(r.childId);
		embeds.set(r.parentId, [...embeds.get(r.parentId) ?? [], r]);
	}
	const reached = /* @__PURE__ */ new Set();
	const walk = (id) => {
		if (reached.has(id)) return;
		reached.add(id);
		for (const r of embeds.get(id) ?? []) walk(r.childId);
	};
	for (const e of model.entities) if (e.kind === "table" && !embeddedChild.has(e.id)) walk(e.id);
	for (const e of model.entities) {
		if (e.kind !== "table" || reached.has(e.id)) continue;
		embeddedChild.delete(e.id);
		walk(e.id);
	}
	const schemaOf = (e, skip, path) => {
		const properties = {};
		const required = [];
		for (const a of e.attributes) {
			if (skip.has(a.id)) continue;
			const { bson, length, base } = bsonOf(model, a);
			const p = { bsonType: a.nullable ? [bson, "null"] : bson };
			if (bson === "string" && /CHAR/.test(base) && length !== void 0 && length > 0) p.maxLength = length;
			if (a.definition) p.description = a.definition;
			properties[a.name] = p;
			if (!a.nullable) required.push(a.name);
		}
		for (const r of embeds.get(e.id) ?? []) {
			const child = ents.get(r.childId);
			if (path.has(child.id)) continue;
			const name = uniqueName(child.name, Object.keys(properties), "_");
			const inner = schemaOf(child, new Set(r.pairs.map((pp) => pp.childAttrId)), /* @__PURE__ */ new Set([...path, child.id]));
			const doc = r.cardinality === "zero-or-one" || r.cardinality === "exactly-one" ? {
				...inner,
				bsonType: r.cardinality === "exactly-one" ? "object" : ["object", "null"]
			} : {
				bsonType: "array",
				items: inner,
				...r.cardinality === "one-or-more" ? { minItems: 1 } : {}
			};
			if (r.definition || r.verbPhrase) doc.description = r.definition ?? `${e.name} ${r.verbPhrase} ${child.name}`;
			properties[name] = doc;
			if (r.cardinality === "exactly-one" || r.cardinality === "one-or-more") required.push(name);
		}
		const schema = {
			bsonType: "object",
			title: e.name
		};
		if (e.definition) schema.description = e.definition;
		if (required.length) schema.required = required;
		schema.properties = properties;
		return schema;
	};
	for (const e of model.entities) {
		if (e.kind !== "table" || embeddedChild.has(e.id)) continue;
		const schema = schemaOf(e, /* @__PURE__ */ new Set(), /* @__PURE__ */ new Set([e.id]));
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
// src/core/semantic.ts
var BAD_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
var xml = (s) => s.replace(BAD_XML, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A valid XML NCName for any text. */
function ncName(s) {
	let n = s.normalize("NFC").trim().replace(/[^\p{L}\p{N}_.\-]+/gu, "_");
	if (!/^[\p{L}_]/u.test(n)) n = "_" + n;
	return n;
}
var logical = (model, a) => {
	const t = convertType(a, model.platform, void 0);
	return {
		base: t.dataType.toUpperCase(),
		length: t.length,
		scale: t.scale
	};
};
function xsdType(model, a, domain) {
	const { base, length, scale } = logical(model, a);
	const facets = [];
	let t = "xs:string";
	if ([
		"CHAR",
		"NCHAR",
		"VARCHAR",
		"NVARCHAR"
	].includes(base)) {
		if (length !== void 0 && length > 0 && length !== -1) facets.push(`<xs:maxLength value="${length}"/>`);
	} else if (base === "INTEGER") t = "xs:int";
	else if (base === "SMALLINT" || base === "TINYINT") t = "xs:short";
	else if (base === "BIGINT") t = "xs:long";
	else if (base === "DECIMAL" || base === "NUMERIC" || base === "MONEY") {
		t = "xs:decimal";
		if (base === "MONEY") facets.push("<xs:fractionDigits value=\"4\"/>");
		else if (length !== void 0 && length > 0) facets.push(`<xs:totalDigits value="${length}"/>`, `<xs:fractionDigits value="${Math.min(Math.max(scale ?? 0, 0), length)}"/>`);
	} else if (base === "REAL") t = "xs:float";
	else if (base === "FLOAT" || base === "DOUBLE") t = "xs:double";
	else if (base === "BOOLEAN") t = "xs:boolean";
	else if (base === "DATE") t = "xs:date";
	else if (base === "TIME") t = "xs:time";
	else if ([
		"DATETIME",
		"TIMESTAMP",
		"TIMESTAMPTZ"
	].includes(base)) t = "xs:dateTime";
	else if ([
		"BINARY",
		"VARBINARY",
		"BLOB"
	].includes(base)) t = "xs:base64Binary";
	else if (base === "UNIQUEID") facets.push("<xs:pattern value=\"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\"/>");
	else if (base === "XML") return {
		base: "xs:anyType",
		facets: []
	};
	const values = domain?.values ?? [];
	if (values.length) {
		const numeric = [
			"xs:int",
			"xs:short",
			"xs:long",
			"xs:decimal",
			"xs:float",
			"xs:double"
		].includes(t);
		if (numeric && !values.every((v) => /^-?\d+(\.\d+)?$/.test(v.trim()))) {
			t = "xs:string";
			facets.length = 0;
		}
		facets.push(...values.map((v) => `<xs:enumeration value="${xml(numeric && t !== "xs:string" ? v.trim() : v)}"/>`));
	}
	return {
		base: t,
		facets
	};
}
/**
* W3C XML Schema for the model: one complex type per entity, a root element holding every
* entity's rows, and the keys, unique constraints and references as xs:key / xs:unique / xs:keyref.
*/
function xmlSchema(model, domains = []) {
	const doms = new Map(domains.map((d) => [d.id, d]));
	const root = ncName(model.name);
	const typeNames = [];
	const elemNames = [];
	const constraintNames = [];
	const elemOf = /* @__PURE__ */ new Map();
	const fieldOf = /* @__PURE__ */ new Map();
	for (const e of model.entities) {
		const el = uniqueName(ncName(e.name), elemNames, "_");
		elemNames.push(el);
		elemOf.set(e.id, el);
		const used = [];
		const fields = /* @__PURE__ */ new Map();
		for (const a of e.attributes) {
			const f = uniqueName(ncName(a.name), used, "_");
			used.push(f);
			fields.set(a.id, f);
		}
		fieldOf.set(e.id, fields);
	}
	const doc = (text, pad) => text?.trim() ? [`${pad}<xs:annotation><xs:documentation>${xml(text.trim())}</xs:documentation></xs:annotation>`] : [];
	const out = [
		"<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
		`<!-- XML Schema for model "${xml(model.name).replace(/--/g, "- -")}", generated by Open Modeler. -->`,
		"<xs:schema xmlns:xs=\"http://www.w3.org/2001/XMLSchema\" elementFormDefault=\"qualified\">",
		`  <xs:element name="${root}">`,
		"    <xs:complexType>",
		"      <xs:sequence>"
	];
	const typeOf = /* @__PURE__ */ new Map();
	for (const e of model.entities) {
		const tn = uniqueName(`${elemOf.get(e.id)}Type`, typeNames, "_");
		typeNames.push(tn);
		typeOf.set(e.id, tn);
		out.push(`        <xs:element name="${elemOf.get(e.id)}" type="${tn}" minOccurs="0" maxOccurs="unbounded"/>`);
	}
	out.push("      </xs:sequence>", "    </xs:complexType>");
	const cname = (s) => {
		const n = uniqueName(ncName(s), constraintNames, "_");
		constraintNames.push(n);
		return n;
	};
	const keyOf = /* @__PURE__ */ new Map();
	const ident = (kind, name, e, ids, refer) => {
		const fields = fieldOf.get(e.id);
		out.push(`    <xs:${kind} name="${name}"${refer ? ` refer="${refer}"` : ""}>`, `      <xs:selector xpath="${elemOf.get(e.id)}"/>`);
		for (const id of ids) out.push(`      <xs:field xpath="${fields.get(id)}"/>`);
		out.push(`    </xs:${kind}>`);
	};
	for (const e of model.entities) {
		const pk = e.attributes.filter((a) => a.isPK).map((a) => a.id);
		if (pk.length) {
			const n = cname(e.pkName || `PK_${e.name}`);
			keyOf.set(e.id, n);
			ident("key", n, e, pk);
		}
		for (const ix of e.indexes) if (ix.unique && ix.attributeIds.length && ix.attributeIds.every((id) => fieldOf.get(e.id).has(id))) ident("unique", cname(ix.name), e, ix.attributeIds);
	}
	const ents = new Map(model.entities.map((e) => [e.id, e]));
	for (const r of model.relationships) {
		const parent = ents.get(r.parentId);
		const child = ents.get(r.childId);
		const refer = keyOf.get(r.parentId);
		if (!parent || !child || !refer || !r.pairs.length || r.type === "many-to-many") continue;
		const ordered = parent.attributes.filter((a) => a.isPK).map((a) => a.id).map((id) => r.pairs.find((p) => p.parentAttrId === id)?.childAttrId);
		if (ordered.some((id) => !id || !fieldOf.get(child.id).has(id))) continue;
		ident("keyref", cname(r.name), child, ordered, refer);
	}
	out.push("  </xs:element>");
	for (const e of model.entities) {
		out.push("", `  <xs:complexType name="${typeOf.get(e.id)}">`, ...doc(e.definition, "    "), "    <xs:sequence>");
		const fields = fieldOf.get(e.id);
		for (const a of e.attributes) {
			const t = xsdType(model, a, a.domainId ? doms.get(a.domainId) : void 0);
			const occurs = a.nullable && !a.isPK ? " minOccurs=\"0\"" : "";
			const docs = doc(a.definition, "        ");
			if (!t.facets.length && !docs.length) {
				out.push(`      <xs:element name="${fields.get(a.id)}" type="${t.base}"${occurs}/>`);
				continue;
			}
			out.push(`      <xs:element name="${fields.get(a.id)}"${t.facets.length ? "" : ` type="${t.base}"`}${occurs}>`, ...docs);
			if (t.facets.length) out.push("        <xs:simpleType>", `          <xs:restriction base="${t.base}">`, ...t.facets.map((f) => `            ${f}`), "          </xs:restriction>", "        </xs:simpleType>");
			out.push("      </xs:element>");
		}
		out.push("    </xs:sequence>", "  </xs:complexType>");
	}
	out.push("</xs:schema>");
	return out.join("\n") + "\n";
}
var ttl = (s) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}"`;
var iriPart = (s) => encodeURIComponent(s.normalize("NFC")).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
var XSD_RANGE = {
	INTEGER: "xsd:int",
	SMALLINT: "xsd:short",
	TINYINT: "xsd:short",
	BIGINT: "xsd:long",
	DECIMAL: "xsd:decimal",
	NUMERIC: "xsd:decimal",
	MONEY: "xsd:decimal",
	REAL: "xsd:float",
	FLOAT: "xsd:double",
	DOUBLE: "xsd:double",
	BOOLEAN: "xsd:boolean",
	DATE: "xsd:date",
	TIME: "xsd:time",
	DATETIME: "xsd:dateTime",
	TIMESTAMP: "xsd:dateTime",
	TIMESTAMPTZ: "xsd:dateTimeStamp",
	BINARY: "xsd:base64Binary",
	VARBINARY: "xsd:base64Binary",
	BLOB: "xsd:base64Binary"
};
/**
* OWL 2 ontology in Turtle: entities as classes, attributes as functional datatype properties,
* relationships as functional object properties (child to parent), NOT NULL and mandatory
* relationships as minimum cardinality 1, primary keys as owl:hasKey.
*/
function owlTurtle(model, base = `urn:modeler:${iriPart(model.name)}`) {
	const iri = (...parts) => `<${base}#${parts.map(iriPart).join(".")}>`;
	const out = [
		"@prefix owl: <http://www.w3.org/2002/07/owl#> .",
		"@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .",
		"@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .",
		"@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .",
		"",
		`<${base}> a owl:Ontology ;`,
		`  rdfs:label ${ttl(model.name)} .`
	];
	const ents = new Map(model.entities.map((e) => [e.id, e]));
	for (const e of model.entities) {
		const cls = iri(e.name);
		const props = [`  rdfs:label ${ttl(e.name)}`];
		if (e.definition?.trim()) props.push(`  rdfs:comment ${ttl(e.definition.trim())}`);
		out.push("", `${cls} a owl:Class ;`, props.join(" ;\n") + " .");
		const restrictions = [];
		for (const a of e.attributes) {
			const p = iri(e.name, a.name);
			const range = XSD_RANGE[logical(model, a).base] ?? "xsd:string";
			const lines = [
				`  rdfs:label ${ttl(a.name)}`,
				`  rdfs:domain ${cls}`,
				`  rdfs:range ${range}`
			];
			if (a.definition?.trim()) lines.push(`  rdfs:comment ${ttl(a.definition.trim())}`);
			out.push("", `${p} a owl:DatatypeProperty, owl:FunctionalProperty ;`, lines.join(" ;\n") + " .");
			if (!a.nullable || a.isPK) restrictions.push(p);
		}
		for (const r of model.relationships) {
			if (r.childId !== e.id || r.type === "many-to-many") continue;
			const parent = ents.get(r.parentId);
			if (!parent) continue;
			const p = iri(e.name, `${r.name}`);
			const lines = [
				`  rdfs:label ${ttl(r.verbPhrase ? `${r.verbPhrase}` : r.name)}`,
				`  rdfs:domain ${cls}`,
				`  rdfs:range ${iri(parent.name)}`
			];
			if (r.definition?.trim()) lines.push(`  rdfs:comment ${ttl(r.definition.trim())}`);
			out.push("", `${p} a owl:ObjectProperty, owl:FunctionalProperty ;`, lines.join(" ;\n") + " .");
			if (!r.optional) restrictions.push(p);
		}
		for (const p of restrictions) out.push(`${cls} rdfs:subClassOf [ a owl:Restriction ; owl:onProperty ${p} ; owl:minCardinality "1"^^xsd:nonNegativeInteger ] .`);
		const pk = e.attributes.filter((a) => a.isPK);
		if (pk.length) out.push(`${cls} owl:hasKey ( ${pk.map((a) => iri(e.name, a.name)).join(" ")} ) .`);
	}
	for (const r of model.relationships) {
		if (r.type !== "many-to-many") continue;
		const a = ents.get(r.parentId);
		const b = ents.get(r.childId);
		if (!a || !b) continue;
		out.push("", `${iri(a.name, r.name)} a owl:ObjectProperty ;`, `  rdfs:label ${ttl(r.verbPhrase || r.name)} ;`, `  rdfs:domain ${iri(a.name)} ;`, `  rdfs:range ${iri(b.name)} .`);
	}
	return out.join("\n") + "\n";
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
	const columns = await query(`select c.relname as tbl, a.attname as name,
            format_type(case when ty.typtype = 'd' then ty.typbasetype else a.atttypid end,
                        case when ty.typtype = 'd' then ty.typtypmod else a.atttypmod end) as type, a.attnotnull as notnull,
            pg_get_expr(d.adbin, d.adrelid) as def, a.attidentity as identity, col_description(c.oid, a.attnum) as comment
       from pg_attribute a
       join pg_type ty on ty.oid = a.atttypid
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
		throw new DbError("The PostgreSQL driver is not installed. Run \"npm install pg\" in the folder that holds open-modeler.mjs.");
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
// cli/open-modeler.ts
/**
* Open Modeler command line: the same engine as the desktop app, for CI/CD pipelines.
* Reads .dmj model files, SQL scripts and schema files from disk. The only commands that open a
* network connection are db-import, db-drift and db-apply, and only to the database you name.
*
* Exit codes: 0 ok, 1 usage or input error, 2 a check failed (validation problems, drift, differences).
*/
var HELP = `open-modeler <command> [options]

  validate <file.dmj> [--model NAME | --process NAME] [--fail-on error|warning|info]
                                                                      lint models and process diagrams; exit 2 when problems
                                                                      reach the level (default error)
  ddl      <file.dmj> --model NAME [--drop] [--quote] [--out FILE]    generate the DDL script of a physical model
  diff     <a.dmj> <b.dmj> --model NAME [--target NAME] [--sql]       changes that turn model NAME of b into model NAME of a; exit 2 when any
  drift    <file.dmj> --model NAME --ddl schema.sql [--sql]           compare a physical model with a database DDL dump; exit 2 on drift
  import   <file> [--format F] [--platform P] [--infer] [--out FILE.dmj]
                                                                      reverse engineer a DDL script (F = sql) or a schema file
                                                                      (F = ${INTEROP_FORMATS.map((f) => f.id).join(", ")}); F is guessed when omitted
  import   <file.bpmn> [--into FILE.dmj] [--out FILE.dmj]             read a BPMN 2.0 process (F = bpmn) into a new document,
                                                                      or into the document given by --into
  export   <file.dmj> --format csv|stm|jsonschema|dbt|html|avro|mongodb|crud|docx|dbml|xsd|owl [--model NAME] [--out FILE]
  export   <file.dmj> --format bpmn [--process NAME] [--out FILE]     a process diagram as BPMN 2.0 XML, with its layout
  models   <file.dmj>                                                 list the models in a file
  processes <file.dmj>                                                list the process diagrams in a file
  run      <script.mjs> <file.dmj> [--out FILE.dmj]                   run your own automation script against a model file

Live PostgreSQL (needs "npm install pg" next to open-modeler.mjs; connection from --url or MODELER_DB_URL):
  db-import [--schema public] [--infer] [--out FILE.dmj]              reverse engineer a live schema into a model file
  db-drift  <file.dmj> --model NAME [--schema public] [--sql]         compare a physical model with the live schema; exit 2 on drift
  db-apply  <file.dmj> --model NAME [--schema public] [--yes] [--allow-drop]
                                                                      make the live schema match the model, in one transaction.
                                                                      Without --yes it only prints the script. Statements that
                                                                      drop tables or columns are refused without --allow-drop.

Platforms: ${PLATFORMS.join(", ")}. Output goes to stdout unless --out is given.
Prefer MODELER_DB_URL to --url: command lines are visible to other users and stay in shell history.`;
var UsageError = class extends Error {};
/** First bytes of a file, without reading the rest. */
function readHead(path, n) {
	const fd = openSync(path, "r");
	try {
		const buf = Buffer.alloc(n);
		const got = readSync(fd, buf, 0, n, 0);
		return new Uint8Array(buf.subarray(0, got));
	} finally {
		closeSync(fd);
	}
}
/** Footer of a Parquet file and the 8 bytes after it: the schema, without the data. */
function readParquetTail(path) {
	const fd = openSync(path, "r");
	try {
		const size = fstatSync(fd).size;
		if (size < 12) throw new UsageError(`${path}: not a Parquet file (too short).`);
		const tail = Buffer.alloc(8);
		readSync(fd, tail, 0, 8, size - 8);
		let len;
		try {
			len = parquetFooterLength(new Uint8Array(tail));
		} catch (err) {
			throw new UsageError(`${path}: ${err.message}`);
		}
		if (len > 67108864) throw new UsageError(`${path}: the Parquet footer is too large.`);
		if (len + 8 > size) throw new UsageError(`${path}: the Parquet footer is cut short: the file is incomplete.`);
		const buf = Buffer.alloc(len + 8);
		readSync(fd, buf, 0, len + 8, size - 8 - len);
		return new Uint8Array(buf);
	} finally {
		closeSync(fd);
	}
}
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
		return parseDocument$1(text);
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
/** A process diagram by name; the only top diagram when no name is given. */
function pickProcess(doc, name) {
	const all = doc.processDiagrams ?? [];
	if (!all.length) throw new UsageError("This file has no process diagrams.");
	if (typeof name !== "string") {
		const parents = diagramParents(doc);
		const tops = all.filter((d) => !parents.has(d.id));
		if (tops.length === 1) return tops[0];
		throw new UsageError(`--process is required. Process diagrams: ${all.map((d) => d.name).join(", ")}`);
	}
	const d = all.find((x) => x.name === name) ?? all.find((x) => x.name.toLowerCase() === name.toLowerCase());
	if (!d) throw new UsageError(`No process diagram named "${name}". Process diagrams: ${all.map((x) => x.name).join(", ")}`);
	return d;
}
var looksLikeBpmn = (path, head) => /\.bpmn2?$/i.test(path) || head.includes("http://www.omg.org/spec/BPMN/20100524/MODEL") && /<([\w.-]+:)?definitions[\s>]/.test(head);
function emit(text, out) {
	if (typeof out === "string") {
		writeFileSync(out, text);
		process.stderr.write(`wrote ${out}\n`);
	} else if (typeof text !== "string") throw new UsageError("This format is binary: pass --out FILE.");
	else process.stdout.write(text.endsWith("\n") ? text : text + "\n");
}
/** Functions handed to automation scripts (open-modeler run). */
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
			const checked = parseDocument$1(serializeDocument(doc));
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
			if (opt.model && opt.process) throw new UsageError("Give --model or --process, not both.");
			const models = opt.process ? [] : opt.model ? [pick(doc, opt.model)] : doc.models.filter((m) => !m.baselineOf);
			let failing = 0;
			const rank = {
				error: 0,
				warning: 1,
				info: 2
			};
			for (const m of models) for (const issue of validateModel(m, doc.rules, {
				naming: doc.naming,
				propertyDefs: doc.propertyDefs
			})) {
				if (rank[issue.severity] > level) continue;
				failing++;
				emit(`${issue.severity.toUpperCase()}\t${m.name}\t${issue.message}`, void 0);
			}
			const one = opt.process ? pickProcess(doc, opt.process) : void 0;
			const diagrams = opt.model ? [] : one ? [one] : processDiagramsInOrder(doc);
			for (const d of diagrams) for (const issue of one ? bpmnIssuesDeep(doc, d) : bpmnIssues(doc, d)) {
				if (rank[issue.severity] > level) continue;
				failing++;
				emit(`${issue.severity.toUpperCase()}\tprocess ${d.name}\t${issue.message}`, void 0);
			}
			process.stderr.write(`${failing} problem(s) in ${models.length} model(s)${diagrams.length ? ` and ${diagrams.length} process diagram(s)` : ""}\n`);
			return failing ? 2 : 0;
		}
		case "processes": {
			const doc = load(files[0]);
			const parents = diagramParents(doc);
			for (const d of processDiagramsInOrder(doc)) {
				const p = parents.get(d.id);
				const owner = p ? (doc.processDiagrams ?? []).find((x) => x.id === p.diagramId) : void 0;
				const node = owner?.nodes.find((n) => n.id === p.nodeId);
				emit(`${d.name}\t${d.nodes.length} elements\t${d.flows.length} flows\t${d.pools.length} pools${owner ? `\tcontent of "${node?.name ?? ""}" in ${owner.name}` : ""}`, void 0);
			}
			if (!doc.processDiagrams?.length) process.stderr.write("no process diagrams\n");
			return 0;
		}
		case "ddl": {
			const doc = load(files[0]);
			emit(generateDDL(pick(doc, opt.model, true), {
				dropFirst: !!opt.drop,
				quoteAll: !!opt.quote,
				domains: doc.domains
			}), opt.out);
			return 0;
		}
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
			const all = compareModels(source, target, rename);
			const ops = command === "drift" ? deployableOps(all, source.platform) : all;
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
			const ops = deployableOps(compareModels(source, (await liveModel(opt.url, schema)).model), "postgres");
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
			const left = deployableOps(compareModels(source, (await liveModel(opt.url, schema)).model), "postgres");
			for (const op of left) process.stderr.write(`still different: ${describeOp(op)}\n`);
			process.stderr.write(`${ops.length} change(s) applied, ${left.length} difference(s) left\n`);
			return left.length ? 2 : 0;
		}
		case "import": {
			if (!files[0]) throw new UsageError("Missing input file.");
			const stem = files[0].replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
			const asked = typeof opt.format === "string" ? opt.format : void 0;
			if (asked === "bpmn" || !asked && looksLikeBpmn(files[0], new TextDecoder().decode(readHead(files[0], 2048)))) {
				let bytes;
				try {
					bytes = new Uint8Array(readFileSync(files[0]));
				} catch (err) {
					throw new UsageError(`Cannot read ${files[0]}: ${err.message}`);
				}
				const doc = typeof opt.into === "string" ? load(opt.into) : createDocument(stem);
				let res;
				try {
					res = importBpmn(doc, decodeXml(bytes), stem);
				} catch (err) {
					throw new UsageError(`${files[0]}: ${err.message}`);
				}
				for (const n of res.notes) process.stderr.write(`note: ${n}\n`);
				emit(serializeDocument(doc), opt.out);
				const d = res.diagram;
				process.stderr.write(`process "${d.name}": ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools${res.diagrams.length > 1 ? `, ${res.diagrams.length - 1} sub-process diagram(s)` : ""} (bpmn)\n`);
				return 0;
			}
			const parquet = asked === "parquet" || !asked && (/\.parquet$/i.test(files[0]) || isParquetBytes(readHead(files[0], 4)));
			const sql = parquet ? "" : readFileSync(files[0], "utf8");
			const format = parquet ? "parquet" : asked ?? (/\.(sql|ddl)$/i.test(files[0]) ? "sql" : detectInterop(sql, files[0]) ?? "sql");
			if (format !== "sql") {
				if (!INTEROP_FORMATS.some((f) => f.id === format)) throw new UsageError(`Unknown format "${format}". Use sql, ${INTEROP_FORMATS.map((f) => f.id).join(", ")}.`);
				let res;
				try {
					res = importInterop(format, parquet ? readParquetTail(files[0]) : sql, stem, stem);
				} catch (err) {
					if (err instanceof UsageError) throw err;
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
			if (format === "bpmn") {
				emit(bpmnXml(doc, pickProcess(doc, opt.process)), opt.out);
				return 0;
			}
			const text = format === "csv" ? dictionaryCsv(doc) : format === "stm" ? stmCsv(doc) : format === "html" ? generateReport(doc) : format === "jsonschema" ? jsonSchema(model()) : format === "dbt" ? dbtSchemaYaml(model()) : format === "avro" ? avroSchema(model()) : format === "mongodb" ? mongoValidators(model()) : format === "dbml" ? dbmlExport(model()) : format === "xsd" ? xmlSchema(model(), doc.domains) : format === "owl" ? owlTurtle(model()) : format === "crud" ? crudCsv(doc, model()) : format === "docx" ? generateDocx(doc, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) : null;
			if (text === null) throw new UsageError("--format must be csv, stm, jsonschema, dbt, html, avro, mongodb, crud, docx, dbml, xsd, owl or bpmn.");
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
