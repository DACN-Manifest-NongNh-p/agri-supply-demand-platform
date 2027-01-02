import { useState, type ReactNode } from "react"
import { t } from "@/i18n"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { DetailList } from "./display"
import { FormField } from "./form"

type Props = {
  /** Left out when the page itself opens the dialog with "open". */
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  /** What the user is about to commit to. */
  facts?: [string, ReactNode][]
  onConfirm: () => void
}

/** Asks again before an action that is hard to undo. The button names the action ("Delete warehouse"), never "OK". */
export function ConfirmDialog(props: Props) {
  return <ActionDialog {...props} />
}

/** The same, with a reason the other side will read. */
export function ReasonDialog({ onConfirm, reader, ...props }: Omit<Props, "onConfirm"> & { reader: string; onConfirm: (reason: string) => void }) {
  return <ActionDialog {...props} reader={reader} onConfirm={onConfirm} />
}

function ActionDialog({ trigger, open: shown, onOpenChange, title, description, confirmLabel, danger, facts, reader, onConfirm }: Omit<Props, "onConfirm"> & { reader?: string; onConfirm: (reason: string) => void }) {
  const [own, setOwn] = useState(false)
  const open = shown ?? own
  const setOpen = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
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
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="z-101">
        <form
          className="contents"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (reader && reason.trim().length < 5) return setError(t("controls.reasonTooShort"))
            setOpen(false)
            onConfirm(reason.trim())
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="text-base">{description}</DialogDescription>
          </DialogHeader>
          {facts && facts.length > 0 && (
            <div className="rounded-lg bg-muted p-3">
              <DetailList columns={1} items={facts} />
            </div>
          )}
          {reader && (
            <FormField label={t("common.reason")} hint={t("controls.reasonReadBy", { reader })} error={error}>
              {(control) => <Textarea {...control} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}
            </FormField>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("common.back")}
            </Button>
            <Button type="submit" data-agent-confirm variant={danger ? "destructive" : "default"}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
