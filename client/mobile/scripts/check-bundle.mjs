// Fails when the iOS bundle holds code that must stay off the phone. Lint sees
// only direct imports; the exported source map lists what was really bundled.
import { execSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FORBIDDEN = [
  /\/shared\/src\/(engine|draft)(\/|\.ts$)/,
  /\/shared\/src\/state\/thunks\//,
  /\/shared\/src\/calendar-core\/(eventHandlers|edit|interaction)(\/|\.ts$)/,
  // Anchored: expo-modules-core has a uuid folder of its own.
  /\/node_modules\/(rrule|uuid|@anthropic-ai)\//,
];
// A map that lists no shared source means the check is looking in the wrong place.
const EXPECTED = /\/shared\/src\/calendar-core\/model\//;

const output = mkdtempSync(path.join(tmpdir(), "mobile-bundle-"));
try {
  execSync(
    `npx expo export --platform ios --source-maps --output-dir "${output}"`,
    {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      stdio: "inherit",
      env: {
        EXPO_PUBLIC_API_URL: "http://127.0.0.1:8080",
        ...process.env,
        CI: "1",
      },
    },
  );
  const maps = readdirSync(output, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".map"));
  const sources = maps.flatMap((file) =>
    JSON.parse(readFileSync(path.join(output, file), "utf8")).sources.map(
      (source) => source.replaceAll("\\", "/"),
    ),
  );
  if (!sources.some((source) => EXPECTED.test(source))) {
    throw new Error("No shared calendar source in the exported source map.");
  }
  const found = sources.filter((source) =>
    FORBIDDEN.some((pattern) => pattern.test(source)),
  );
  if (found.length > 0) {
    throw new Error(`Must not be in the bundle:\n${found.join("\n")}`);
  }
  console.log(`Bundle check passed (${sources.length} sources).`);
} finally {
  rmSync(output, { recursive: true, force: true });
}
