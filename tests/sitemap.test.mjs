import assert from "node:assert/strict"
import test from "node:test"
import { getPublicBlogPosts } from "../lib/blog.ts"

test("sitemap fetches the last partial page with stable ordering", async (t) => {
  const posts = Array.from({ length: 101 }, (_, id) => ({ slug: String(id) }))
  const calls = []
  t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url).searchParams
    const page = Number(params.get("page"))
    const pageSize = Number(params.get("pageSize"))
    calls.push([page, pageSize, params.get("sort")])
    return Response.json({
      code: 0,
      data: { page, pageSize, total: posts.length, items: posts.slice((page - 1) * pageSize, page * pageSize) },
    })
  })
  assert.deepEqual(await getPublicBlogPosts(), posts)
  assert.deepEqual(calls, [[1, 100, "time"], [2, 100, "time"]])
})
