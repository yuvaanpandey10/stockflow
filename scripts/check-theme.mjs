import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = "apps/web/src";
const palette = String.raw`(?:bg|text|border|ring|from|via|to|shadow|divide|fill|stroke|outline|accent|placeholder)-(?:white|black|slate|gray|indigo|blue|emerald|green|amber|yellow|rose|red|sky|cyan|teal|orange|purple|pink|zinc|neutral|stone|lime|violet|fuchsia)(?:-\d{1,3})?(?:\/(?:[\w.]+|\[[^\]]+\]))?`;
const fixedPaletteClass = new RegExp(
  String.raw`(?:^|[\s"'\x60])(?:[a-z][\w-]*(?:-\[[^\]]+\])?:)*!?${palette}(?=$|[\s"'\x60])`,
  "g",
);
const rawColor = /#(?:[0-9a-f]{3,8})\b|\b(?:rgb|rgba|hsl|hsla)\s*\(/gi;
const violations = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(path);
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      const source = await readFile(path, "utf8");
      const checks = [
        ["fixed palette class", fixedPaletteClass],
        ["raw color", rawColor],
      ];

      for (const [kind, pattern] of checks) {
        pattern.lastIndex = 0;
        for (const match of source.matchAll(pattern)) {
          const line = source.slice(0, match.index).split("\n").length;
          violations.push(
            `${path}:${line}: ${kind}: ${match[0]}`,
          );
        }
      }
    }
  }
}

await walk(root);
if (violations.length) {
  console.error("Theme check failed. Use semantic theme tokens instead:\n");
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    "Theme check passed: no fixed palette classes or raw colors in web TSX/TS source.",
  );
}
