"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { pageCount } from "./paging"

type Props = {
  page: number
  total: number
  pageSize?: number
  disabled?: boolean
  onChange: (page: number) => void
}

export function BlogPagination({ page, total, pageSize, disabled, onChange }: Props) {
  const { t } = useTranslation()
  const pages = pageCount(total, pageSize)
  if (pages <= 1) return null

  return (
    <nav className="mt-5 flex flex-wrap items-center justify-center gap-3" aria-label={t("blog.pagination")}>
      <Button type="button" variant="outline" size="icon-sm" disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)} aria-label={t("blog.previousPage")}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
        {t("blog.pageNumber", { page, pages })}
      </span>
      <Button type="button" variant="outline" size="icon-sm" disabled={disabled || page >= pages}
        onClick={() => onChange(page + 1)} aria-label={t("blog.nextPage")}>
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  )
}
