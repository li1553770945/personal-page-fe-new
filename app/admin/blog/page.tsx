"use client"

import { ChangeEvent, useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  Archive,
  Bot,
  Eye,
  FileClock,
  ImagePlus,
  Loader2,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  adminBlogPostsAPI,
  adminBlogRevisionsAPI,
  aiChatAPI,
  archiveBlogPostAPI,
  confirmBlogAssetAPI,
  createBlogPostAPI,
  deleteBlogPostAPI,
  restoreBlogRevisionAPI,
  saveBlogDraftAPI,
  setBlogPostPinnedAPI,
  signBlogAssetAPI,
  unpublishBlogPostAPI,
} from "@/api"
import { BlogPagination } from "@/components/blog/blog-pagination"
import { MarkdownContent } from "@/components/blog/markdown-content"
import { BLOG_PAGE_SIZE, pageCount } from "@/components/blog/paging"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { resolveApiRouteUrl } from "@/lib/api-url"
import { cn } from "@/lib/utils"
import { useNotification } from "@/store/notification"
import { useUser } from "@/store/user"
import type { BlogPostData, BlogRevisionData, SaveBlogPostRequest } from "@/types/api"

type EditorForm = {
  slug: string
  legacyPermalink: string
  title: string
  description: string
  contentMarkdown: string
  cover: string
  coverObjectPath: string
  categories: string
  tags: string
  changeSummary: string
  aiInstruction: string
}

const emptyForm: EditorForm = {
  slug: "",
  legacyPermalink: "",
  title: "",
  description: "",
  contentMarkdown: "",
  cover: "",
  coverObjectPath: "",
  categories: "",
  tags: "",
  changeSummary: "",
  aiInstruction: "",
}

const splitList = (value: string) => value
  .split(/[,，]/)
  .map((item) => item.trim())
  .filter(Boolean)

const formFromRevision = (post: BlogPostData, revision: BlogRevisionData | BlogPostData = post): EditorForm => ({
  slug: post.slug,
  legacyPermalink: post.legacyPermalink ?? "",
  title: revision.title,
  description: revision.description,
  contentMarkdown: revision.contentMarkdown ?? "",
  cover: revision.cover ?? "",
  coverObjectPath: revision.coverObjectPath ?? "",
  categories: revision.categories.join(", "),
  tags: revision.tags.join(", "),
  changeSummary: "",
  aiInstruction: "",
})

const editorFields = Object.keys(emptyForm) as (keyof EditorForm)[]

// Keep recovery copies scoped to this tab, account, article and server revision.
const recoveryKey = (userId: number, post: BlogPostData | null) =>
  `blog-editor:${userId}:${post?.databaseId ?? "new"}:${post?.draftRevisionId ?? 0}`

function storeCopy(key: string, form: EditorForm | null) {
  try {
    if (form) sessionStorage.setItem(key, JSON.stringify(form))
    else sessionStorage.removeItem(key)
  } catch {
    // Browsers can disable storage or reject a large draft. Keep the unload warning.
  }
}

function readCopy(key: string): EditorForm | null {
  try {
    const copy = JSON.parse(sessionStorage.getItem(key) || "null")
    if (copy && editorFields.every((field) => typeof copy[field] === "string")) return copy
  } catch {
    // An inaccessible or invalid local copy must not prevent editing.
  }
  return null
}

const imageDimensions = async (file: File) => {
  if ("createImageBitmap" in window) {
    const bitmap = await createImageBitmap(file)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  }
  const source = URL.createObjectURL(file)
  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new window.Image()
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
      image.onerror = reject
      image.src = source
    })
  } finally {
    URL.revokeObjectURL(source)
  }
}

export default function AdminBlogPage() {
  const { t } = useTranslation()
  const { user, refresh } = useUser()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    void refresh().then(() => setReady(true))
  }, [refresh])

  if (!ready) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="size-8 animate-spin text-primary" /></div>
  if (user?.role !== "super_admin") {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center">
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert className="size-5 text-destructive" />{t("blogAdmin.forbidden")}</CardTitle><CardDescription>{t("blogAdmin.forbiddenDescription")}</CardDescription></CardHeader></Card>
      </div>
    )
  }
  return <BlogEditor key={user.id} userId={user.id} />
}

function BlogEditor({ userId }: { userId: number }) {
  const { t, i18n } = useTranslation()
  const { notificationError, notificationSuccess, notificationInfo } = useNotification()
  const [posts, setPosts] = useState<BlogPostData[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState<BlogPostData | null>(null)
  const [revisions, setRevisions] = useState<BlogRevisionData[]>([])
  const [form, setForm] = useState<EditorForm>(emptyForm)
  const [savedForm, setSavedForm] = useState<EditorForm>(emptyForm)
  const dirty = editorFields.some((field) => form[field] !== savedForm[field])
  const draftKey = recoveryKey(userId, selected)
  const writtenKey = useRef<string | null>(null)
  const requestId = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const busy = loading || saving || uploading || generating

  useEffect(() => {
    if (!dirty) {
      if (writtenKey.current === draftKey) storeCopy(draftKey, null)
      writtenKey.current = null
      return
    }
    storeCopy(draftKey, form)
    writtenKey.current = draftKey
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty, draftKey, form])

  const notifyFailure = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    notificationError(t("blogAdmin.operationFailed"), message)
  }

  const canDiscard = () => !dirty || window.confirm(t("blogAdmin.unsavedConfirm"))

  const showEditor = (post: BlogPostData | null, baseline: EditorForm, history: BlogRevisionData[], recover = true) => {
    if (dirty) storeCopy(draftKey, null)
    const key = recoveryKey(userId, post)
    const copy = recover ? readCopy(key) : null
    const restoreCopy = copy && window.confirm(t("blogAdmin.restoreLocal"))
    if (copy && !restoreCopy) storeCopy(key, null)
    setSelected(post)
    setRevisions(history)
    setSavedForm(baseline)
    setForm(restoreCopy ? copy : baseline)
    const url = new URL(window.location.href)
    if (post) url.searchParams.set("post", String(post.databaseId))
    else url.searchParams.delete("post")
    window.history.replaceState(null, "", url)
  }

  const openPost = async (post: BlogPostData) => {
    if (!canDiscard()) return
    const request = ++requestId.current
    setLoading(true)
    try {
      const response = await adminBlogRevisionsAPI(post.databaseId)
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      const history = response.data ?? []
      const current = post.draftRevisionId
        ? history.find((item) => item.revisionId === post.draftRevisionId)
        : history[0]
      if (!current) throw new Error(t("blog.notFound"))
      showEditor(post, formFromRevision(post, current), history)
    } catch (error) {
      if (request === requestId.current) notifyFailure(error)
    } finally {
      if (request === requestId.current) setLoading(false)
    }
  }

  const loadPosts = async (nextPage = page, openId?: number) => {
    const request = ++requestId.current
    setLoading(true)
    try {
      const response = await adminBlogPostsAPI(`page=${nextPage}&pageSize=${BLOG_PAGE_SIZE}`)
      if (request !== requestId.current) return
      if (response.code !== 0 || !response.data) throw new Error(response.message)
      const last = pageCount(response.data.total, response.data.pageSize)
      if (nextPage > last) {
        await loadPosts(last, openId)
        return
      }
      const nextPosts = response.data.items ?? []
      setPosts(nextPosts)
      setPage(nextPage)
      setTotal(response.data.total)
      if (nextPage !== page) listRef.current?.scrollTo({ top: 0 })
      if (openId) {
        let current = nextPosts.find((post) => post.databaseId === openId)
        // Older servers ignore postId. Scan their remaining pages only on a deep link.
        const supportsLookup = response.data.totalAll !== undefined
        const lastLookup = supportsLookup ? 1 : last
        for (let index = 1; !current && index <= lastLookup; index++) {
          if (!supportsLookup && index === nextPage) continue
          const lookup = await adminBlogPostsAPI(`postId=${openId}&page=${index}&pageSize=${BLOG_PAGE_SIZE}`)
          if (request !== requestId.current) return
          if (lookup.code !== 0) throw new Error(lookup.message)
          current = lookup.data?.items?.find((post) => post.databaseId === openId)
        }
        if (!current) throw new Error(t("blog.notFound"))
        await openPost(current)
      }
    } catch (error) {
      if (request === requestId.current) notifyFailure(error)
    } finally {
      if (request === requestId.current) setLoading(false)
    }
  }

  useEffect(() => {
    const invalidate = () => ++requestId.current
    const requested = Number(new URLSearchParams(window.location.search).get("post"))
    const openId = Number.isSafeInteger(requested) && requested > 0 ? requested : undefined
    let active = true
    void loadPosts(1, openId).then(() => {
      if (active && !openId) showEditor(null, emptyForm, [])
    })
    return () => {
      active = false
      invalidate()
    }
    // The initial URL is consumed once per editor session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const newPost = () => {
    if (canDiscard()) showEditor(null, emptyForm, [])
  }

  const showSaved = async (post: BlogPostData, nextPage: number) => {
    // Commit the returned ID and base revision before reloading the sidebar.
    // A failed follow-up request must not turn another save into a second create.
    showEditor(post, formFromRevision(post), [], false)
    const request = requestId.current
    const history = await adminBlogRevisionsAPI(post.databaseId).catch((error) => {
      if (request === requestId.current) notifyFailure(error)
      return null
    })
    if (request !== requestId.current) return
    if (history?.code === 0) setRevisions(history.data ?? [])
    else if (history) notifyFailure(history.message)
    await loadPosts(nextPage)
  }

  const payload = (publishAfterSave: boolean): SaveBlogPostRequest => ({
    slug: form.slug.trim(),
    legacyPermalink: form.legacyPermalink.trim(),
    title: form.title.trim(),
    description: form.description.trim(),
    contentMarkdown: form.contentMarkdown,
    cover: form.cover.trim(),
    coverObjectPath: form.coverObjectPath.trim(),
    categories: splitList(form.categories),
    tags: splitList(form.tags),
    changeSummary: form.changeSummary.trim(),
    baseRevisionId: selected?.draftRevisionId,
    publishAfterSave,
  })

  const save = async (publishAfterSave: boolean) => {
    const request = ++requestId.current
    setSaving(true)
    try {
      const response = selected
        ? await saveBlogDraftAPI(selected.databaseId, payload(publishAfterSave))
        : await createBlogPostAPI(payload(publishAfterSave))
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      notificationSuccess(
        publishAfterSave ? t("blogAdmin.published") : t("blogAdmin.saved"),
        response.data.title
      )
      await showSaved(response.data, selected ? page : 1)
    } catch (error) {
      notifyFailure(error)
    } finally {
      setSaving(false)
    }
  }

  const mutateStatus = async (action: "unpublish" | "archive") => {
    if (!selected) return
    const request = ++requestId.current
    setSaving(true)
    try {
      const response = action === "unpublish"
        ? await unpublishBlogPostAPI(selected.databaseId)
        : await archiveBlogPostAPI(selected.databaseId)
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      notificationSuccess(t(action === "unpublish" ? "blogAdmin.unpublished" : "blogAdmin.archived"), form.title)
      setSelected({ ...selected, status: action === "unpublish" ? "draft" : "archived" })
      await loadPosts()
    } catch (error) {
      notifyFailure(error)
    } finally {
      setSaving(false)
    }
  }

  const togglePinned = async () => {
    if (!selected) return
    const request = ++requestId.current
    const nextPinned = !selected.pinned
    setSaving(true)
    try {
      const response = await setBlogPostPinnedAPI(selected.databaseId, nextPinned)
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      notificationSuccess(t(nextPinned ? "blogAdmin.pinned" : "blogAdmin.unpinned"), form.title)
      setSelected({ ...selected, pinned: nextPinned })
      await loadPosts()
    } catch (error) {
      notifyFailure(error)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!selected || !window.confirm(t("blogAdmin.deleteConfirm", { title: form.title }))) return
    const request = ++requestId.current
    setSaving(true)
    try {
      const response = await deleteBlogPostAPI(selected.databaseId)
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      notificationSuccess(t("blogAdmin.deleted"), form.title)
      showEditor(null, emptyForm, [])
      await loadPosts()
    } catch (error) {
      notifyFailure(error)
    } finally {
      setSaving(false)
    }
  }

  const restore = async (revision: BlogRevisionData) => {
    if (!selected || !canDiscard()) return
    const request = ++requestId.current
    setSaving(true)
    try {
      const response = await restoreBlogRevisionAPI(selected.databaseId, revision.revisionId)
      if (request !== requestId.current) return
      if (response.code !== 0) throw new Error(response.message)
      notificationSuccess(t("blogAdmin.restored"), t("blogAdmin.version", { version: revision.version }))
      await showSaved(response.data, page)
    } catch (error) {
      notifyFailure(error)
    } finally {
      setSaving(false)
    }
  }

  const insertMarkdown = (markdown: string) => {
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? form.contentMarkdown.length
    const end = textarea?.selectionEnd ?? start
    setForm((current) => ({
      ...current,
      contentMarkdown: `${current.contentMarkdown.slice(0, start)}${markdown}${current.contentMarkdown.slice(end)}`,
    }))
    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(start + markdown.length, start + markdown.length)
    })
  }

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!selected) {
      notificationInfo(t("blogAdmin.saveFirst"), t("blogAdmin.saveFirstDescription"))
      return
    }
    setUploading(true)
    try {
      const signed = await signBlogAssetAPI({
        postId: selected.databaseId,
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
        size: file.size,
      })
      if (signed.code !== 0 || !signed.data.signedUrl) throw new Error(signed.message)
      const upload = await fetch(signed.data.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/jpeg" },
        body: file,
      })
      if (!upload.ok) throw new Error(`${upload.status} ${upload.statusText}`)
      const size = await imageDimensions(file)
      const alt = file.name.replace(/\.[^.]+$/, "")
      const confirmed = await confirmBlogAssetAPI(signed.data.id, { ...size, alt })
      if (confirmed.code !== 0) throw new Error(confirmed.message)
      const url = resolveApiRouteUrl(confirmed.data.url) ?? confirmed.data.url
      insertMarkdown(`\n![${alt}](${url})\n`)
      notificationSuccess(t("blogAdmin.imageUploaded"), file.name)
    } catch (error) {
      notifyFailure(error)
    } finally {
      setUploading(false)
    }
  }

  const generateWithAI = async () => {
    const instruction = form.aiInstruction.trim()
    if (!instruction) {
      notificationInfo(t("blogAdmin.aiInstruction"), t("blogAdmin.aiInstructionHint"))
      return
    }
    setGenerating(true)
    let result = ""
    const prompt = i18n.language === "en"
      ? `You are assisting with a technical blog post. Follow this instruction: ${instruction}\nTitle: ${form.title}\nExisting draft:\n${form.contentMarkdown.slice(-6000)}\nReturn Markdown only.`
      : `你正在协助编写一篇技术博客。请完成这个要求：${instruction}\n标题：${form.title}\n现有草稿：\n${form.contentMarkdown.slice(-6000)}\n只返回可直接插入的 Markdown 正文。`
    try {
      await aiChatAPI({ message: prompt }, {
        onMessage: (message) => { result += message.data ?? "" },
        onFinished: () => undefined,
        onError: (error) => { throw error },
      })
      if (!result.trim()) throw new Error(t("blogAdmin.aiEmpty"))
      insertMarkdown(`\n\n${result.trim()}\n`)
      notificationSuccess(t("blogAdmin.aiDone"), t("blogAdmin.aiInserted"))
    } catch (error) {
      notifyFailure(error)
    } finally {
      setGenerating(false)
    }
  }

  const formatTime = (value: number) => new Intl.DateTimeFormat(i18n.language === "en" ? "en-US" : "zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value * 1000))

  return (
    <div className="mx-auto w-full max-w-7xl py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t("blogAdmin.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("blogAdmin.description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/admin/blog/comments"><MessageSquare className="size-4" />{t("blogAdmin.commentModeration")}</Link></Button>
          <Button variant="outline" onClick={() => void loadPosts(page, dirty ? undefined : selected?.databaseId)} disabled={busy}><RefreshCw className={cn("size-4", loading && "animate-spin")} />{t("blogAdmin.refresh")}</Button>
          <Button onClick={newPost} disabled={busy}><Plus className="size-4" />{t("blogAdmin.newPost")}</Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="h-fit xl:sticky xl:top-20">
          <CardHeader><CardTitle className="text-base">{t("blogAdmin.posts", { count: total })}</CardTitle></CardHeader>
          <CardContent ref={listRef} className="max-h-[55vh] space-y-2 overflow-y-auto">
            {posts.map((post) => (
              <button
                key={post.databaseId}
                type="button"
                disabled={busy}
                aria-current={selected?.databaseId === post.databaseId ? "true" : undefined}
                onClick={() => void openPost(post)}
                className={cn("w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent", selected?.databaseId === post.databaseId && "border-primary bg-primary/5")}
              >
                <span className="line-clamp-2 text-sm font-medium">{post.title}</span>
                <span className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{t(`blogAdmin.status.${post.status}`)}</span>
                  <span className="inline-flex items-center gap-2">{post.pinned && <span className="inline-flex items-center gap-1 text-primary"><Pin className="size-3" />{t("blogAdmin.pinBadge")}</span>}<span className="inline-flex items-center gap-1"><Eye className="size-3" />{post.viewCount ?? 0}</span><span>v{post.version}</span></span>
                </span>
              </button>
            ))}
          </CardContent>
          <BlogPagination page={page} total={total} disabled={busy} onChange={(next) => void loadPosts(next)} />
        </Card>

        <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{selected ? t("blogAdmin.editPost") : t("blogAdmin.createPost")}</CardTitle>
              <CardDescription>{selected ? t("blogAdmin.editDescription", { version: selected.version }) : t("blogAdmin.createDescription")}</CardDescription>
              {dirty && <p className="text-sm text-amber-700 dark:text-amber-300" role="status">{t("blogAdmin.unsaved")}</p>}
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2"><Label htmlFor="blog-title">{t("blogAdmin.fields.title")}</Label><Input id="blog-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="blog-slug">{t("blogAdmin.fields.slug")}</Label><Input id="blog-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="my-post" /></div>
                <div className="space-y-2"><Label htmlFor="blog-legacy">{t("blogAdmin.fields.legacyPermalink")}</Label><Input id="blog-legacy" value={form.legacyPermalink} onChange={(e) => setForm({ ...form, legacyPermalink: e.target.value })} placeholder="/pages/abc123/" /></div>
                <div className="space-y-2 md:col-span-2"><Label htmlFor="blog-description">{t("blogAdmin.fields.description")}</Label><Textarea id="blog-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} /></div>
                <div className="space-y-2"><Label htmlFor="blog-categories">{t("blogAdmin.fields.categories")}</Label><Input id="blog-categories" value={form.categories} onChange={(e) => setForm({ ...form, categories: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="blog-tags">{t("blogAdmin.fields.tags")}</Label><Input id="blog-tags" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
                <div className="space-y-2 md:col-span-2"><Label htmlFor="blog-cover">{t("blogAdmin.fields.cover")}</Label><Input id="blog-cover" value={form.cover} onChange={(e) => setForm({ ...form, cover: e.target.value })} /></div>
              </div>

              <div className="rounded-lg border bg-muted/30 p-3">
                <Label htmlFor="blog-ai">{t("blogAdmin.aiInstruction")}</Label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <Input id="blog-ai" value={form.aiInstruction} onChange={(e) => setForm({ ...form, aiInstruction: e.target.value })} placeholder={t("blogAdmin.aiInstructionHint")} />
                  <Button type="button" variant="secondary" loading={generating} onClick={() => void generateWithAI()}><Bot className="size-4" />{t("blogAdmin.aiWrite")}</Button>
                </div>
              </div>

              <Tabs defaultValue="edit">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TabsList><TabsTrigger value="edit">{t("blogAdmin.edit")}</TabsTrigger><TabsTrigger value="preview">{t("blogAdmin.preview")}</TabsTrigger></TabsList>
                  <div>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void uploadImage(event)} />
                    <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" />{t("blogAdmin.uploadImage")}</Button>
                  </div>
                </div>
                <TabsContent value="edit"><Textarea ref={textareaRef} value={form.contentMarkdown} onChange={(e) => setForm({ ...form, contentMarkdown: e.target.value })} className="min-h-[520px] font-mono text-sm leading-6" placeholder={t("blogAdmin.markdownPlaceholder")} /></TabsContent>
                <TabsContent value="preview"><div className="min-h-[520px] rounded-lg border bg-background p-5"><MarkdownContent content={form.contentMarkdown} /></div></TabsContent>
              </Tabs>

              <div className="space-y-2"><Label htmlFor="blog-summary">{t("blogAdmin.fields.changeSummary")}</Label><Input id="blog-summary" value={form.changeSummary} onChange={(e) => setForm({ ...form, changeSummary: e.target.value })} placeholder={t("blogAdmin.changeSummaryHint")} /></div>

              <div className="flex flex-wrap gap-2 border-t pt-5">
                <Button loading={saving} onClick={() => void save(false)}><Save className="size-4" />{t("blogAdmin.saveDraft")}</Button>
                <Button variant="secondary" loading={saving} onClick={() => void save(true)}><Send className="size-4" />{t("blogAdmin.saveAndPublish")}</Button>
                {selected?.status === "published" && <Button variant="outline" disabled={saving} onClick={() => void mutateStatus("unpublish")}><Eye className="size-4" />{t("blogAdmin.unpublish")}</Button>}
                {selected && <Button variant={selected.pinned ? "secondary" : "outline"} disabled={saving} onClick={() => void togglePinned()}><Pin className="size-4" />{t(selected.pinned ? "blogAdmin.unpin" : "blogAdmin.pin")}</Button>}
                {selected && <Button variant="outline" disabled={saving} onClick={() => void mutateStatus("archive")}><Archive className="size-4" />{t("blogAdmin.archive")}</Button>}
                {selected?.status === "published" && <Button asChild variant="outline"><Link href={`/blog/${selected.publishedSlug || selected.slug}`} target="_blank"><Eye className="size-4" />{t("blogAdmin.view")}</Link></Button>}
                {selected && <Button variant="destructive" disabled={saving} onClick={() => void remove()}><Trash2 className="size-4" />{t("blogAdmin.delete")}</Button>}
              </div>
            </CardContent>
          </Card>

          {selected && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><FileClock className="size-5" />{t("blogAdmin.history")}</CardTitle><CardDescription>{t("blogAdmin.historyDescription")}</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {revisions.map((revision) => (
                  <div key={revision.revisionId} className="flex flex-col justify-between gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
                    <div><p className="text-sm font-medium">{t("blogAdmin.version", { version: revision.version })} · {revision.title}</p><p className="mt-1 text-xs text-muted-foreground">{formatTime(revision.createdAt)} · {revision.authorUsername} · {revision.changeSummary || t("blogAdmin.noSummary")}</p></div>
                    <Button size="sm" variant="outline" disabled={saving || revision.revisionId === selected.draftRevisionId} onClick={() => void restore(revision)}><Undo2 className="size-4" />{t("blogAdmin.restore")}</Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </fieldset>
      </div>
    </div>
  )
}
