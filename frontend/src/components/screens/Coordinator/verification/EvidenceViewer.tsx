// The papers of a profile, one at a time. Photos can be enlarged and turned; a PDF opens in the browser's own reader.
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { DetailList, EmptyState, LoadError } from "@/components/farmora/display";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { displayValue, fieldsOf } from "@/lib/verification/documentFields";
import { DOCUMENT_LABEL } from "@/lib/verification/labels";
import type { Doc } from "@/lib/verification/types";
import { t } from "@/i18n";

const STEP = 50;
const SMALLEST = 50;
const LARGEST = 400;

// The land paper goes by the short name the facts beside it use.
const labelOf = (doc: Doc) => (doc.documentType === "LAND_USE_PROOF" ? t("coordinator.review.landPaper") : (DOCUMENT_LABEL[doc.documentType] ?? doc.documentType));

export function EvidenceViewer({ documents, load }: { documents: Doc[]; /** Returns the address of a downloaded file. */ load: (docId: string) => Promise<string> }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [turn, setTurn] = useState(0);
  const doc = documents[index];
  if (!doc) return <EmptyState title={t("coordinator.review.noPapers")} description={t("coordinator.review.noPapersHint")} />;

  const show = (next: number) => {
    setIndex(next);
    setZoom(100);
    setTurn(0);
  };
  const photo = !!doc.fileName && !!doc.contentType?.startsWith("image/");

  return (
    <section aria-label={t("common.documents")} className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 md:p-6">
      <div className="flex flex-wrap gap-2">
        {documents.map((item, position) => (
          <Button key={item.id} type="button" variant={position === index ? "default" : "outline"} aria-pressed={position === index} onClick={() => show(position)}>
            {labelOf(item)}
          </Button>
        ))}
      </div>

      {/* Focusable, so the keyboard can scroll an enlarged photo. */}
      <div tabIndex={0} role="group" aria-label={labelOf(doc)} className="h-96 grow overflow-auto rounded-lg border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/60 md:h-[33rem]">
        {doc.fileName ? <PaperFile key={doc.id} doc={doc} load={load} zoom={zoom} turn={turn} /> : <TypedPaper doc={doc} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {photo && (
          <>
            <Button type="button" variant="outline" size="icon" aria-label={t("coordinator.review.zoomOut")} disabled={zoom <= SMALLEST} onClick={() => setZoom(zoom - STEP)}>
              <ZoomOut />
            </Button>
            <span role="status" className="tabular min-w-12 text-center">
              {zoom}%
            </span>
            <Button type="button" variant="outline" size="icon" aria-label={t("coordinator.review.zoomIn")} disabled={zoom >= LARGEST} onClick={() => setZoom(zoom + STEP)}>
              <ZoomIn />
            </Button>
            <Button type="button" variant="outline" size="icon" aria-label={t("coordinator.review.turn")} onClick={() => setTurn((turn + 90) % 360)}>
              <RotateCw />
            </Button>
          </>
        )}
        <span className="tabular ml-auto">{t("coordinator.review.paperOf", { position: index + 1, total: documents.length })}</span>
        <Button type="button" variant="outline" size="icon" aria-label={t("coordinator.review.previousPaper")} disabled={index === 0} onClick={() => show(index - 1)}>
          <ChevronLeft />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label={t("coordinator.review.nextPaper")} disabled={index === documents.length - 1} onClick={() => show(index + 1)}>
          <ChevronRight />
        </Button>
      </div>
    </section>
  );
}

function PaperFile({ doc, load, zoom, turn }: { doc: Doc; load: (docId: string) => Promise<string>; zoom: number; turn: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    let opened: string | null = null;
    load(doc.id).then(
      (next) => {
        if (!live) return URL.revokeObjectURL(next);
        opened = next;
        setUrl(next);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
      if (opened) URL.revokeObjectURL(opened);
    };
    // `load` is a new function on every render; the paper and the attempt say when to load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, attempt]);

  if (failed) {
    const retry = () => {
      setFailed(false);
      setAttempt(attempt + 1);
    };
    return (
      <div className="p-4">
        <LoadError onRetry={retry} />
      </div>
    );
  }
  if (!url) return <Skeleton role="status" aria-label={t("common.loading")} className="size-full rounded-none" />;
  if (!doc.contentType?.startsWith("image/")) return <iframe src={url} title={doc.fileName ?? labelOf(doc)} className="size-full" />;

  // At 100% the whole photo fits the frame; turned on its side, it fits the other way round.
  const sideways = turn % 180 !== 0;
  return (
    <div className="grid @container-size place-items-center overflow-hidden" style={{ width: `${zoom}%`, height: `${zoom}%`, margin: zoom < 100 ? "auto" : undefined }}>
      <img
        src={url}
        alt={labelOf(doc)}
        onError={() => setFailed(true)}
        className="max-w-none object-contain p-3"
        style={{ width: sideways ? "100cqh" : "100cqw", height: sideways ? "100cqw" : "100cqh", rotate: `${turn}deg` }}
      />
    </div>
  );
}

/** A paper declared field by field, without a photo. */
function TypedPaper({ doc }: { doc: Doc }) {
  const values = doc.details ?? {};
  return (
    <div className="p-4">
      <DetailList items={fieldsOf(doc.documentType).filter((field) => values[field.key]).map((field) => [field.label, displayValue(field, values[field.key])])} />
    </div>
  );
}
