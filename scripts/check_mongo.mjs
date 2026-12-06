// Runs the generated mongosh script against a stand-in `db` object and checks every call.
// This proves the script is valid JavaScript and that the validators use only BSON type names
// MongoDB documents. It does not replace a run against a real server.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const BSON = new Set(['double', 'string', 'object', 'array', 'binData', 'objectId', 'bool', 'date', 'null', 'regex', 'javascript', 'int', 'timestamp', 'long', 'decimal', 'minKey', 'maxKey']);
const calls = { collections: [], indexes: [] };
const db = {
  createCollection(name, options) {
    calls.collections.push({ name, options });
  },
  getCollection(name) {
    return { createIndex: (keys, options) => calls.indexes.push({ name, keys, options }) };
  },
};
vm.runInNewContext(readFileSync(process.argv[2], 'utf8'), { db });
let fail = 0;
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) fail = 1;
};
check(`${calls.collections.length} collections created`, calls.collections.length === 7);
check('every validator is a $jsonSchema object schema', calls.collections.every((c) => c.options.validator.$jsonSchema.bsonType === 'object'));
const types = calls.collections.flatMap((c) => Object.values(c.options.validator.$jsonSchema.properties).flatMap((p) => [].concat(p.bsonType)));
check(`all ${types.length} bsonType values are documented BSON types`, types.every((t) => BSON.has(t)));
check('required lists name existing properties', calls.collections.every((c) => (c.options.validator.$jsonSchema.required ?? []).every((r) => r in c.options.validator.$jsonSchema.properties)));
check(`${calls.indexes.length} indexes, each on existing fields`, calls.indexes.length >= 8 && calls.indexes.every((i) => {
  const props = calls.collections.find((c) => c.name === i.name).options.validator.$jsonSchema.properties;
  return Object.keys(i.keys).length > 0 && Object.keys(i.keys).every((k) => k in props);
}));
process.exit(fail);
