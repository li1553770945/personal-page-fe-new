import assert from "node:assert/strict"
import test from "node:test"
import { normalizeVuePressContainers as normalize } from "../components/blog/vuepress-containers.ts"

test("a bare closer ends a tip before the next heading", () => {
  const output = normalize(":::tip 示例\r\n提示正文\r\n:::  \r\n### 下一节\r\n正文")
  assert.match(output, /> \*\*示例\*\*\n> \n> 提示正文\n\n### 下一节\n正文$/)
  assert.doesNotMatch(output, /NOTE/)
})

test("nested quotes and details restore the enclosing level", () => {
  const output = normalize("::: details a < b\n::: warning\n::: note\n内层\n:::\n外层\n:::\n:::\n结束")
  assert.match(output, /<details><summary>a &lt; b<\/summary>/)
  assert.match(output, /> > 内层\n> \n> 外层/)
  assert.match(output, /<\/details>\n\n结束$/)
})

test("code fences, unsupported containers and stray delimiters remain literal", () => {
  for (const literal of [
    "````md\n::: tip\n```\n:::\n````",
    "~~~\n::: warning\n:::\n~~~",
    "::: unknown\ntext\n:::",
    ":::",
  ]) assert.equal(normalize(literal), literal)
  const quoted = normalize("::: tip\n```md\n:::\n```\n:::\nend")
  assert.match(quoted, /> :::\n> ```\n\nend$/)
})
