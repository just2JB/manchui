/** RefreshToken 모델의 메모리 흉내. DB 없이 로그인 세션을 확인하는 테스트에서 모델 자리에 끼운다 */
const store = { rows: [] };
let seq = 0;
const same = (a, b) => (a instanceof Date && b instanceof Date ? +a === +b : a === b);
const OPERATORS = {
  $ne: (got, value) => !same(got, value),
  $gte: (got, value) => got !== null && got >= value,
  $gt: (got, value) => got !== null && got > value,
};
const matches = (row, query) =>
  Object.entries(query).every(([key, want]) => {
    if (key === "$or") return want.some((part) => matches(row, part));
    const got = row[key] ?? null;
    if (want && typeof want === "object" && !(want instanceof Date)) {
      return Object.entries(want).every(([op, value]) => OPERATORS[op](got, value));
    }
    return same(got, want);
  });
const find = (query) => store.rows.find((row) => matches(row, query)) ?? null;
const FakeRefreshToken = {
  create: async (doc) => {
    const row = { _id: `t${++seq}`, rotatedAt: null, lastUsedAt: null, createdAt: new Date(), ...doc };
    store.rows.push(row);
    return row;
  },
  findOne: async (query) => (find(query) ? { ...find(query) } : null),
  findById: async (_id) => (find({ _id }) ? { ...find({ _id }) } : null),
  exists: async (query) => (find(query) ? { _id: find(query)._id } : null),
  updateOne: async (query, { $set }) => Object.assign(find(query) ?? {}, $set),
  updateMany: async (query, { $set }) => {
    store.rows.filter((row) => matches(row, query)).forEach((row) => Object.assign(row, $set));
  },
  findOneAndUpdate: async (query, { $set }) => {
    const row = find(query);
    return row ? { ...Object.assign(row, $set) } : null;
  },
  deleteMany: async (query) => {
    store.rows = store.rows.filter((row) => !matches(row, query));
  },
};

const modelPath = require.resolve("../models/RefreshToken");
require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: FakeRefreshToken };

module.exports = { store, FakeRefreshToken };
