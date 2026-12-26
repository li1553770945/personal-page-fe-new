import Image from "next/image"
import Link from "next/link"
import ReactMarkdown from "react-markdown"
import rehypeKatex from "rehype-katex"
import rehypeRaw from "rehype-raw"
import rehypeSanitize, { defaultSchema } from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"

import { resolveApiRouteUrl } from "@/lib/api-url"
import { cn } from "@/lib/utils"
import { normalizeVuePressContainers } from "./vuepress-containers"

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className", /^language-/, "math-inline", "math-display"]],
  },
}

export function MarkdownContent({ content, className }: { content: string; className?: string }) {
  return (
    <article className={cn("blog-markdown", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeKatex]}
        components={{
          a: ({ href = "", children, ...props }) => {
            const external = /^https?:\/\//i.test(href)
            return external ? (
              <a href={href} target="_blank" rel="noreferrer" {...props}>{children}</a>
            ) : (
              <Link href={href || "#"}>{children}</Link>
            )
          },
          img: ({ src, alt = "" }) => {
            const value = typeof src === "string" ? resolveApiRouteUrl(src) : undefined
            if (!value) return null
            return (
              <Image
                src={value}
                alt={alt}
                width={1200}
                height={675}
                sizes="(max-width: 768px) 100vw, 900px"
                className="h-auto max-h-[75vh] w-auto max-w-full rounded-lg border object-contain"
                unoptimized
              />
            )
          },
        }}
      >
        {normalizeVuePressContainers(content)}
      </ReactMarkdown>
    </article>
  )
}
