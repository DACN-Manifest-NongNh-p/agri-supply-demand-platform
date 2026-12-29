import { useEffect, useId, useState } from "react"
import { Camera, FileText, RefreshCw, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const TYPES = ["image/jpeg", "image/png", "application/pdf"]
const MAX_MB = 10

/** Một loại giấy tờ, một ô. Trên điện thoại, trình duyệt cho chọn chụp ảnh hoặc lấy từ thư viện. */
export function FileUpload({ label, hint, optional, required, file, onChange, error }: { label: string; hint?: string; optional?: boolean; required?: boolean; file: File | null; onChange: (file: File | null) => void; error?: string }) {
  const id = useId()
  const [problem, setProblem] = useState<string>()
  const [preview, setPreview] = useState<string>()

  useEffect(() => {
    if (!file?.type.startsWith("image/")) return setPreview(undefined)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const pick = (next?: File) => {
    if (!next) return
    if (!TYPES.includes(next.type)) return setProblem("Chỉ nhận ảnh JPG, PNG hoặc file PDF.")
    if (next.size > MAX_MB * 1024 * 1024) return setProblem(`File lớn hơn ${MAX_MB} MB. Hãy chọn file nhỏ hơn.`)
    setProblem(undefined)
    onChange(next)
  }
  const message = problem ?? error
  const input = (
    <input
      id={id}
      type="file"
      accept={TYPES.join(",")}
      required={required}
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
        {label} {optional && <span className="font-normal text-muted-foreground">(không bắt buộc)</span>}
      </span>
      {input}
      {file ? (
        <div className="flex items-center gap-4 rounded-lg border bg-card p-3">
          {preview ? (
            <img src={preview} alt={`Ảnh đã chọn: ${label}`} className="h-16 w-24 rounded-md border object-cover" />
          ) : (
            <span className="grid h-16 w-24 place-items-center rounded-md bg-muted text-muted-foreground">
              <FileText />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate">{file.name}</p>
            <p className="text-sm text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB</p>
          </div>
          <Button asChild variant="ghost" size="icon" title="Đổi file">
            <label htmlFor={id} aria-label={`Đổi file ${label}`}>
              <RefreshCw />
            </label>
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Xóa file ${label}`} title="Xóa file" onClick={() => onChange(null)}>
            <Trash2 />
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
          <Camera className="size-5" /> Chụp hoặc chọn ảnh
        </label>
      )}
      <p id={`${id}-note`} role={message ? "alert" : undefined} className={cn("text-sm", message ? "text-destructive" : "text-muted-foreground")}>
        {message ?? hint ?? `Ảnh JPG, PNG hoặc PDF, tối đa ${MAX_MB} MB.`}
      </p>
    </div>
  )
}
