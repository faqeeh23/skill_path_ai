import assert from "node:assert/strict";
import test from "node:test";
import { milestones } from "../../src/pages/journey.mjs";

test("each homepage technology retains its example dialog content", () => {
  assert.deepEqual(milestones.map(step => step.label), ["Git", "HTML", "CSS", "JavaScript", "React", "MySQL", "Laravel"]);
  for (const step of milestones) {
    assert.ok(step.title && step.detail, step.label);
  }
});
