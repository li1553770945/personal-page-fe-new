import assert from "node:assert/strict"
import test from "node:test"

import {
  BLOG_PAGE_SIZE,
  blogPageQuery,
  pageCount,
  readBlogFilters,
  updateBlogParams,
} from "../components/blog/paging.ts"

test("the 101st post is reachable on a new page", () => {
  assert.equal(BLOG_PAGE_SIZE, 20)
  assert.equal(pageCount(0), 1)
  assert.equal(pageCount(20), 1)
  assert.equal(pageCount(100), 5)
  assert.equal(pageCount(101), 6)
  assert.equal(pageCount(101, 50), 3)
  const params = new URLSearchParams("page=5")
  updateBlogParams(params, { page: 6 })
  assert.deepEqual(Object.fromEntries(new URLSearchParams(blogPageQuery(readBlogFilters(params)))), {
    page: "6", pageSize: "20", sort: "pinned",
  })
})

test("pagination retains all filters and passes literal search characters to the API", () => {
  const params = new URLSearchParams({ q: " C++ & Go ", tag: "C++", category: "教程", sort: "time", ref: "home" })
  updateBlogParams(params, { page: 2 })
  const filters = readBlogFilters(new URLSearchParams(params.toString()))
  assert.equal(params.get("ref"), "home")
  assert.deepEqual(Object.fromEntries(new URLSearchParams(blogPageQuery(filters))), {
    q: "C++ & Go", tag: "C++", category: "教程", sort: "time", page: "2", pageSize: "20",
  })
})

test("filter changes reset pagination and retain unrelated URL parameters", () => {
  const params = new URLSearchParams("q=test&tag=go&page=6&sort=time&ref=home")
  updateBlogParams(params, { category: "教程" })
  assert.equal(readBlogFilters(params).page, 1)
  assert.equal(params.get("sort"), "time")
  updateBlogParams(params, { q: "", tag: "", category: "", sort: "pinned" })
  assert.equal(params.toString(), "ref=home")
})

test("invalid page and sort values revert to defaults", () => {
  for (const page of ["", "-2", "1.5", "Infinity", "bogus", "0", Number.MAX_SAFE_INTEGER.toString()]) {
    const filters = readBlogFilters(new URLSearchParams({ page, sort: "unknown" }))
    assert.equal(filters.page, 1)
    assert.equal(filters.sort, "pinned")
  }
})
