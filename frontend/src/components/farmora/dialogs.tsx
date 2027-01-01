import { useState, type ReactNode } from "react"
import { t } from "@/i18n"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DetailList } from "./display"

type Props = {
  trigger: ReactNode
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  /** What the user is about to commit to. */
  facts?: [string, ReactNode][]
  onConfirm: () => void
}

/** Asks again before an action that is hard to undo. The button names the action ("Delete warehouse"), never "OK". */
export function ConfirmDialog({ trigger, title, description, confirmLabel, danger, facts, onConfirm }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-base">{description}</DialogDescription>
        </DialogHeader>
        {facts && facts.length > 0 && (
          <div className="rounded-lg bg-muted p-3">
            <DetailList columns={1} items={facts} />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t("common.back")}
          </Button>
          <Button
            type="button"
            data-agent-confirm
            variant={danger ? "destructive" : "default"}
            onClick={() => {
              setOpen(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
