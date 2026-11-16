import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");

function markupWithId(tag, id, source = html) {
  const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return source.match(
    new RegExp(`<${tag}\\b(?=[^>]*\\bid="${escapedId}")[^>]*>[\\s\\S]*?<\\/${tag}>`, "i"),
  )?.[0];
}

test("auth form provides a password error region linked to its password input", () => {
  const form = markupWithId("form", "auth-form");
  assert.ok(form, "authentication form should be present");
  assert.match(form, /<input\b(?=[^>]*\bid="auth-password")(?=[^>]*\bname="password")[^>]*>/i);
  assert.match(form, /<p\b(?=[^>]*\bdata-error-for="password")[^>]*><\/p>/i);
});

test("detail dialog keeps its accessible heading outside replaceable content", () => {
  const dialog = markupWithId("dialog", "detail-dialog");
  assert.ok(dialog, "detail dialog should be present");
  const labelledBy = dialog.match(/\baria-labelledby="([^"]+)"/i)?.[1];
  assert.ok(labelledBy, "detail dialog should name its heading");

  const heading = markupWithId("h2", labelledBy, dialog);
  const dynamicBody = markupWithId("div", "detail-body", dialog);
  assert.ok(heading, "aria-labelledby must point to a real heading");
  assert.ok(dynamicBody, "loading, error, and resource content need a replaceable region");
  assert.ok(
    dialog.indexOf(heading) < dialog.indexOf(dynamicBody),
    "the accessible heading must remain outside the replaceable detail region",
  );
});

test("the hidden attribute overrides component display rules", () => {
  const hiddenRule = css.match(/\[hidden\]\s*\{([^}]*)\}/i)?.[1];
  assert.ok(hiddenRule, "a global hidden-state rule should be present");
  assert.match(hiddenRule, /display\s*:\s*none\s*!important/i);
});
