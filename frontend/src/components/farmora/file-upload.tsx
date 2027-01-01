import { useEffect, useId, useMemo, useState } from "react"
import { Camera, ExternalLink, FileText, RefreshCw, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { t } from "@/i18n"
import { formatSize } from "@/lib/verification/labels"
import { Button } from "@/components/ui/button"

const TYPES = ["image/jpeg", "image/png", "application/pdf"]
const MAX_MB = 10

/** A file already on the server. onOpen is missing when there is nothing to open. */
export type SavedFile = { name: string; onOpen?: () => void }

/** One kind of paper, one box. A phone offers its camera or its photo library. A new file stands in for the saved one. */
export function FileUpload({ label, hint, optional, file, saved, onChange, error }: { label: string; hint?: string; optional?: boolean; file: File | null; saved?: SavedFile; onChange: (file: File | null) => void; error?: string }) {
  const id = useId()
  const [problem, setProblem] = useState<string>()
  const preview = useMemo(() => (file?.type.startsWith("image/") ? URL.createObjectURL(file) : undefined), [file])
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const pick = (next?: File) => {
    if (!next) return
    if (!TYPES.includes(next.type)) return setProblem(t("controls.fileType"))
    if (next.size > MAX_MB * 1024 * 1024) return setProblem(t("controls.fileTooLarge", { max: MAX_MB }))
    setProblem(undefined)
    onChange(next)
  }
  const message = problem ?? error
  const input = (
    <input
      id={id}
      type="file"
      accept={TYPES.join(",")}
      aria-invalid={!!message}
      aria-describedby={`${id}-note`}
      className="peer sr-only"
      onChange={(event) => {
        pick(event.target.files?.[0])
        event.target.value = ""
      }}
    />
  )

  return (
    <div className="flex flex-col gap-2">
      <span className="font-medium">
        {label} {optional && <span className="font-normal text-muted-foreground">{t("controls.optional")}</span>}
      </span>
      {input}
      {file ? (
        <div className="flex items-center gap-4 rounded-lg border bg-card p-3">
          {preview ? (
            <img src={preview} alt={t("controls.chosenPhoto", { label })} className="h-16 w-24 shrink-0 rounded-md border object-cover" />
          ) : (
            <span className="grid h-16 w-24 place-items-center rounded-md bg-muted text-muted-foreground">
              <FileText />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate">{file.name}</p>
            <p className="text-sm text-muted-foreground">{formatSize(file.size)}</p>
          </div>
          <Button asChild variant="ghost" size="icon" title={t("controls.replaceFile")}>
            <label htmlFor={id} aria-label={`${t("controls.replaceFile")}: ${label}`}>
              <RefreshCw />
            </label>
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`${t("controls.removeFile")}: ${label}`} title={t("controls.removeFile")} onClick={() => onChange(null)}>
            <Trash2 />
          </Button>
        </div>
      ) : saved ? (
        <div className={cn("flex items-center gap-4 rounded-lg border bg-card p-3", message && "border-destructive")}>
          <span className="grid h-16 w-24 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
            <FileText />
          </span>
          <p className="min-w-0 flex-1 truncate">{saved.name}</p>
          {saved.onOpen && (
            <Button type="button" variant="ghost" size="icon" aria-label={`${t("common.view")}: ${label}`} title={t("common.view")} onClick={saved.onOpen}>
              <ExternalLink />
            </Button>
          )}
          <Button asChild variant="ghost" size="icon" title={t("controls.replaceFile")}>
            <label htmlFor={id} aria-label={`${t("controls.replaceFile")}: ${label}`}>
              <RefreshCw />
            </label>
          </Button>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            pick(event.dataTransfer.files[0])
          }}
          className={cn(
            "flex min-h-22 cursor-pointer items-center justify-center gap-3 rounded-lg border border-dashed border-input bg-card px-4 text-center font-medium text-primary hover:bg-accent peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
            message && "border-destructive"
          )}
        >
          <Camera className="size-5" /> {t("controls.takeOrChoosePhoto")}
        </label>
      )}
      <p id={`${id}-note`} role={message ? "alert" : undefined} className={cn("text-sm", message ? "text-destructive" : "text-muted-foreground")}>
        {message ?? hint ?? t("controls.fileRules", { max: MAX_MB })}
      </p>
    </div>
  )
}
