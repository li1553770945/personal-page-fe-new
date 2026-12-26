export const BLOG_PAGE_SIZE = 20

export function pageCount(total: number, pageSize = BLOG_PAGE_SIZE) {
  return Math.max(1, Math.ceil(total / pageSize))
}

export type BlogFilters = {
  q: string
  category: string
  tag: string
  sort: "pinned" | "time"
  page: number
}

export function readBlogFilters(params: Pick<URLSearchParams, "get">): BlogFilters {
  const page = Number(params.get("page"))
  return {
    q: params.get("q")?.trim() ?? "",
    category: params.get("category")?.trim() ?? "",
    tag: params.get("tag")?.trim() ?? "",
    sort: params.get("sort") === "time" ? "time" : "pinned",
    page: Number.isSafeInteger(page) && page > 0 && page <= Number.MAX_SAFE_INTEGER / BLOG_PAGE_SIZE ? page : 1,
  }
}

// Filter changes always restart at the first page. Keep unrelated URL parameters.
export function updateBlogParams(params: URLSearchParams, change: Partial<BlogFilters>) {
  const next = { ...readBlogFilters(params), page: 1, ...change }
  for (const key of ["q", "category", "tag", "sort", "page"] as const) {
    const value = String(next[key]).trim()
    if (!value || (key === "sort" && value === "pinned") || (key === "page" && value === "1")) {
      params.delete(key)
    } else {
      params.set(key, value)
    }
  }
}

export function blogPageQuery({ q, category, tag, sort, page }: BlogFilters) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(BLOG_PAGE_SIZE), sort })
  if (q) params.set("q", q)
  if (category) params.set("category", category)
  if (tag) params.set("tag", tag)
  return params.toString()
}
