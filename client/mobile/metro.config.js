const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The workspace glob makes Metro watch every package, and web's build output
// is large and never part of this bundle. Anchored to client/web so that no
// path inside a node_modules matches.
const webPackage = path.resolve(__dirname, "../web") + path.sep;
const webPackagePattern = new RegExp(
  "^" + webPackage.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&"),
);

config.resolver.blockList = [config.resolver.blockList, webPackagePattern]
  .flat()
  .filter(Boolean);

module.exports = config;
