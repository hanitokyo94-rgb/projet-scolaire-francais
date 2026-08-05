/**
 * Migration check for the Applications buttons schema. Not a test-suite file —
 * the repo has no client/shared test runner. Run with:
 *   npx tsx scripts/check-applications-migration.ts
 */
import {
  mergeApplicationsConfig,
  LEGACY_BUTTON_ID,
  countButtons,
  parseSubmissionKey,
  submissionKey,
} from "../shared/config/applications-defaults.js";

let failures = 0;
function check(label: string, cond: boolean) {
  if (!cond) {
    failures++;
    console.error(`  FAIL  ${label}`);
  } else {
    console.log(`  ok    ${label}`);
  }
}

// A panel exactly as the pre-buttons schema stored it.
const legacyStored = {
  panels: [
    {
      id: "panel_abc123",
      name: "Staff Application",
      channelId: "111",
      reviewChannelId: "222",
      managerRoles: ["r_manager"],
      requiredRoles: ["r_member"],
      ignoredRoles: ["r_muted"],
      addRolesOnAccept: ["r_staff"],
      removeRolesOnAccept: ["r_applicant"],
      addRolesOnReject: ["r_denied"],
      dmMessageOnAccept: "Congrats {user}!",
      dmMessageOnReject: "Sorry {user}.",
      blockAfterReject: true,
      blockAfterAccept: true,
      buttonLabel: "Apply for Staff",
      buttonEmoji: "🛡️",
      blockedUsers: ["u_banned_1", "u_banned_2"],
      questions: [
        { id: "q1", text: "How old are you?", type: "short", required: true },
        { id: "q2", text: "Why you?", type: "long", required: false },
      ],
    },
  ],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

console.log("\nLegacy panel -> one button");
const once = mergeApplicationsConfig(legacyStored);
const p = once.panels[0];
const b = p.buttons[0];

check("panel id preserved", p.id === "panel_abc123");
check("panel name preserved", p.name === "Staff Application");
check("apply channel preserved", p.channelId === "111");
check("exactly one button", p.buttons.length === 1);
check("button id is the fixed legacy id", b.id === LEGACY_BUTTON_ID);
check("label preserved", b.label === "Apply for Staff");
check("emoji preserved", b.emoji === "🛡️");
check("review channel moved to button", b.reviewChannelId === "222");
check("managerRoles -> reviewerRoles", b.reviewerRoles.join() === "r_manager");
check("requiredRoles preserved", b.requiredRoles.join() === "r_member");
check("ignoredRoles preserved", b.ignoredRoles.join() === "r_muted");
check(
  "blockedUsers preserved",
  b.blockedUsers.join() === "u_banned_1,u_banned_2",
);
check("blockAfterAccept preserved", b.blockAfterAccept === true);
check("blockAfterReject preserved", b.blockAfterReject === true);
check("questions preserved", b.questions.length === 2 && b.questions[0].id === "q1");
check("question type preserved", b.questions[1].type === "long");
check("question required preserved", b.questions[1].required === false);
check("accept DM preserved", b.dmOnAccept.text === "Congrats {user}!");
check("deny DM preserved", b.dmOnDeny.text === "Sorry {user}.");
check(
  "addRolesOnAccept -> onAccept add_role",
  b.onAccept.some((a) => a.kind === "add_role" && a.roleIds.join() === "r_staff"),
);
check(
  "removeRolesOnAccept -> onAccept remove_role",
  b.onAccept.some((a) => a.kind === "remove_role" && a.roleIds.join() === "r_applicant"),
);
check(
  "addRolesOnReject -> onDeny add_role",
  b.onDeny.some((a) => a.kind === "add_role" && a.roleIds.join() === "r_denied"),
);
check("legacy message rebuilt", p.message.title === "📝 Staff Application");
check("updatedAt preserved", once.updatedAt === "2026-01-01T00:00:00.000Z");

console.log("\nIdempotency");
const twice = mergeApplicationsConfig(JSON.parse(JSON.stringify(once)));
const thrice = mergeApplicationsConfig(JSON.parse(JSON.stringify(twice)));
check("second pass equals first", JSON.stringify(twice) === JSON.stringify(once));
check("third pass equals second", JSON.stringify(thrice) === JSON.stringify(twice));
check("still one button after re-merge", twice.panels[0].buttons.length === 1);

console.log("\nEmpty buttons array is NOT re-migrated");
const emptied = mergeApplicationsConfig({
  panels: [{ ...legacyStored.panels[0], buttons: [], message: {} }],
});
check("user who deleted every button keeps zero", emptied.panels[0].buttons.length === 0);

console.log("\nEdge cases");
check("null config", mergeApplicationsConfig(null).panels.length === 0);
check("garbage config", mergeApplicationsConfig("nope").panels.length === 0);
check("missing panels array", mergeApplicationsConfig({}).panels.length === 0);
const noQ = mergeApplicationsConfig({ panels: [{ id: "p", name: "x" }] });
check("bare panel still yields a button", noQ.panels[0].buttons.length === 1);
check("bare panel button has a label", noQ.panels[0].buttons[0].label === "Apply");
const capped = mergeApplicationsConfig({
  panels: [
    {
      id: "p",
      name: "x",
      buttons: Array.from({ length: 40 }, (_, i) => ({ id: `b${i}`, label: `B${i}` })),
    },
  ],
});
check("buttons capped at Discord's 25", capped.panels[0].buttons.length === 25);
const manyQ = mergeApplicationsConfig({
  panels: [
    {
      id: "p",
      name: "x",
      questions: Array.from({ length: 9 }, (_, i) => ({ id: `q${i}`, text: `Q${i}` })),
    },
  ],
});
check("questions capped at 5", manyQ.panels[0].buttons[0].questions.length === 5);

console.log("\nSubmission keys");
check("round trip", parseSubmissionKey(submissionKey("panel_a_b", "btn_x")).panelId === "panel_a_b");
check(
  "round trip button",
  parseSubmissionKey(submissionKey("panel_a_b", "btn_x")).buttonId === "btn_x",
);
check(
  "legacy key falls back to the legacy button",
  parseSubmissionKey("panel_abc123").buttonId === LEGACY_BUTTON_ID,
);
check(
  "legacy key keeps its panel id",
  parseSubmissionKey("panel_abc123").panelId === "panel_abc123",
);

console.log("\nCounting");
check("countButtons", countButtons(once.panels) === 1);

console.log(
  failures === 0 ? "\nAll migration checks passed.\n" : `\n${failures} check(s) FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
