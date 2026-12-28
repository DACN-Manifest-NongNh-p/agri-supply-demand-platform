/** Hình giấy tờ giả lập để minh họa. Không bao giờ đưa ảnh CCCD thật vào trang mẫu. */
export function SamplePaper({ title, lines }: { title: string; lines: [string, string][] }) {
  return (
    <figure className="relative overflow-hidden rounded-lg border bg-muted p-5" aria-label={`Ảnh mẫu: ${title}`}>
      <span aria-hidden className="absolute inset-0 grid -rotate-12 place-items-center text-3xl font-bold text-foreground/10">
        GIẤY TỜ MẪU
      </span>
      <figcaption className="mb-3 text-center font-semibold">{title}</figcaption>
      <div className="flex gap-4">
        <span aria-hidden className="h-24 w-18 shrink-0 rounded-md bg-foreground/15" />
        <dl className="flex flex-col gap-1 text-sm">
          {lines.map(([label, value]) => (
            <div key={label}>
              <dt className="inline text-muted-foreground">{label}: </dt>
              <dd className="inline font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </figure>
  )
}
