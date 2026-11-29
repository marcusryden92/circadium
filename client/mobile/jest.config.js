// The zone must observe DST; CI runners sit in UTC. Node reads TZ at first
// date use, so pinning it here covers the whole suite.
process.env.TZ = "Europe/Stockholm";

/** @type {import("jest").Config} */
module.exports = {
  preset: "jest-expo",
  roots: ["<rootDir>/__tests__"],
  testMatch: ["**/*.test.ts?(x)"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    // Web needs a newer React patch than the one React Native's renderer is
    // built as, so the hoisted copy is web's. Metro resolves the app's own
    // copy for every importer; this is the same rule for Jest.
    "^react($|/.*)": "<rootDir>/node_modules/react$1",
  },
};
