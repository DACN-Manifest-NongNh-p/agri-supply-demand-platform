import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { DetailList } from "./display"
import { FormField } from "./form"

type Props = {
  trigger: ReactNode
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  /** Những con số người dùng sắp cam kết. */
  facts?: [string, ReactNode][]
}

/** Hỏi lại trước hành động khó hoàn tác. Nút ghi rõ hành động ("Chốt đơn"), không ghi "OK". */
export function ConfirmDialog({ onConfirm, ...props }: Props & { onConfirm: () => void }) {
  return <ActionDialog {...props} onConfirm={() => onConfirm()} />
}

/** Như trên, nhưng bắt buộc nêu lý do và nói rõ ai sẽ đọc lý do đó. */
export function ReasonDialog({ onConfirm, reader, ...props }: Props & { reader: string; onConfirm: (reason: string) => void }) {
  return <ActionDialog {...props} reader={reader} onConfirm={onConfirm} />
}

function ActionDialog({ trigger, title, description, confirmLabel, danger, facts, reader, onConfirm }: Props & { reader?: string; onConfirm: (reason: string) => void }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string>()
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setReason("")
        setError(undefined)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form
          className="contents"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (reader && reason.trim().length < 5) return setError("Hãy ghi lý do, ít nhất 5 ký tự.")
            setOpen(false)
            onConfirm(reason.trim())
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="text-base">{description}</DialogDescription>
          </DialogHeader>
          {facts && (
            <div className="rounded-lg bg-muted p-3">
              <DetailList columns={1} items={facts} />
            </div>
          )}
          {reader && (
            <FormField label="Lý do" hint={`${reader} sẽ đọc được lý do này.`} error={error}>
              {(control) => <Textarea {...control} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}
            </FormField>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Quay lại
            </Button>
            <Button type="submit" variant={danger ? "destructive" : "default"}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
