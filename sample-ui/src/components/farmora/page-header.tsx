import { Fragment, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"

type Crumb = { label: string; to: string }

/** Đầu trang dùng chung: đường dẫn, tiêu đề, trạng thái, một câu mô tả và tối đa một nút chính. */
export function PageHeader({ title, description, badge, actions, crumbs }: { title: string; description?: ReactNode; badge?: ReactNode; actions?: ReactNode; crumbs?: Crumb[] }) {
  return (
    <header className="mb-5 flex flex-col gap-2 pt-6">
      {crumbs && (
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((crumb) => (
              <Fragment key={crumb.to + crumb.label}>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={crumb.to}>{crumb.label}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ))}
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      )}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-1 max-w-3xl text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2 max-sm:*:flex-1">{actions}</div>}
      </div>
    </header>
  )
}
