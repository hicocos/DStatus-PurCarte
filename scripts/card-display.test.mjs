import assert from "node:assert/strict";
import test from "node:test";
import { cardSections, localDefaults, readDisplaySettings, toggleCardTarget } from "../src/config/card-display.ts";

test("older visitor settings keep their width, bubble and traffic style and show all new card sections", () => {
  const old = { mainWidth: 72, enableWelcomeBubble: false, selectTrafficProgressStyle: "linear" };
  const settings = readDisplaySettings(old);
  for (const [key, value] of Object.entries(old)) assert.equal(settings[key], value);
  assert.deepEqual(settings.cardDisplay, localDefaults.cardDisplay);
  assert.ok(cardSections.every(key => settings.cardDisplay[key] === true));
  assert.equal(settings.cardDisplay.targetIds, null);
});

test("stored card sections and stable IDs survive reload without depending on the live target directory", () => {
  const previous = {
    ...localDefaults,
    cardDisplay: { trendStyle: "line", network: false, hardware: false, tags: false, latency: true, targetIds: ["target-7", "renamed", "target-7"] },
  };
  const settings = readDisplaySettings(JSON.parse(JSON.stringify(previous)));
  assert.equal(settings.cardDisplay.network, false);
  assert.equal(settings.cardDisplay.trendStyle, "line");
  assert.equal(settings.cardDisplay.hardware, false);
  assert.equal(settings.cardDisplay.tags, false);
  assert.equal(settings.cardDisplay.resources, true);
  assert.deepEqual(settings.cardDisplay.targetIds, ["target-7", "renamed"]);
  assert.deepEqual(readDisplaySettings(settings), settings);
});

test("invalid saved fields fall back independently and target selection can return to all", () => {
  assert.deepEqual(readDisplaySettings(null), localDefaults);
  const settings = readDisplaySettings({ mainWidth: 105, enableWelcomeBubble: false, cardDisplay: { resources: "false", targetIds: [null, "", 42] } });
  assert.equal(settings.mainWidth, 98);
  assert.equal(settings.enableWelcomeBubble, false);
  assert.equal(settings.cardDisplay.resources, true);
  assert.equal(settings.cardDisplay.targetIds, null);
  const first = toggleCardTarget(null, "T1");
  assert.deepEqual(first, ["T1"]);
  const both = toggleCardTarget(first, "T2");
  assert.deepEqual(both, ["T1", "T2"]);
  assert.deepEqual(first, ["T1"]);
  assert.deepEqual(toggleCardTarget(both, "T1"), ["T2"]);
  assert.equal(toggleCardTarget(first, "T1"), null);
});
