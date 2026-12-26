import { cache } from "react"

import type { ApiResponse, BlogPostData, BlogPostListData } from "@/types/api"

const serverApiBase = () => {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, "")
  }
  const proxy = process.env.NEXT_PUBLIC_API_PROXY_URL
  if (proxy && /^https?:\/\//i.test(proxy)) {
    return `${proxy.replace(/\/$/, "")}/api`
  }
  return "https://api.peacesheep.xyz/api"
}

async function fetchBlog<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${serverApiBase()}${path}`, {
      signal: AbortSignal.timeout(15000),
      headers: { Accept: "application/json" },
    })
    if (!response.ok) return null
    const body = (await response.json()) as ApiResponse<T>
    return body.code === 0 ? body.data : null
  } catch {
    return null
  }
}

// A static export has no opportunity to fetch the remaining sitemap pages later.
export const getPublicBlogPosts = cache(async () => {
  const posts = new Map<string, BlogPostData>()
  for (let page = 1; ; page++) {
    const data = await fetchBlog<BlogPostListData>(`/blog/posts?page=${page}&pageSize=100&sort=time`)
    if (!data || data.page !== page || data.pageSize < 1) {
      console.warn(`Could not load blog page ${page} for the sitemap`)
      break
    }
    for (const post of data.items) posts.set(post.slug, post)
    if (page * data.pageSize >= data.total || data.items.length === 0) break
  }
  return [...posts.values()]
})

export const getPublicBlogPost = cache(async (slug: string) =>
  fetchBlog<BlogPostData>(`/blog/posts/${encodeURIComponent(slug)}`)
)
