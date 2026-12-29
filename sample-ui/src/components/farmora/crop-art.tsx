import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { plain } from "@/lib/format"

/*
 * Hình lát cắt nông sản, dùng khi hàng chưa có ảnh thật, trên lịch mùa vụ và ở các trang trống.
 * Đây là file duy nhất trong thư viện được viết mã màu, vì màu ở đây là màu của quả.
 */
export type Crop = "mango" | "dragon" | "pomelo" | "avocado" | "durian" | "orange" | "leaf"

const around = (count: number, draw: (angle: number) => ReactNode) => Array.from({ length: count }, (_, index) => draw((360 / count) * index))
const SEEDS = [[38, 40], [50, 34], [62, 41], [44, 50], [56, 49], [34, 53], [66, 54], [48, 60], [59, 62], [40, 64], [52, 71], [46, 42], [55, 41], [38, 47], [63, 48], [51, 54]]

function citrus(rind: string, pith: string, flesh: string, segments: number) {
  return (
    <>
      <circle cx="50" cy="50" r="42" fill={rind} />
      <circle cx="50" cy="50" r="36" fill={pith} />
      {around(segments, (angle) => (
        <path key={angle} d={segments > 9 ? "M50 46 C44 36 42 26 44 20 Q50 17 56 20 C58 26 56 36 50 46Z" : "M50 46 C42 36 39 26 41 20 Q50 16 59 20 C61 26 58 36 50 46Z"} fill={flesh} transform={`rotate(${angle} 50 50)`} />
      ))}
    </>
  )
}

const CROPS: Record<Crop, { tint: string; draw: ReactNode }> = {
  mango: {
    tint: "#f5b32f",
    draw: (
      <>
        <path d="M22 66C10 46 28 14 56 14c24 0 36 20 30 42C80 79 58 90 42 86 32 84 26 75 22 66Z" fill="#ee8a2c" />
        <path d="M27 64C18 47 33 20 56 20c19 0 29 17 24 35-5 19-23 28-37 25-8-2-12-8-16-16Z" fill="#ffc940" />
        <path d="M40 66c-7-11 3-28 17-31 11-2 16 7 12 17-5 13-22 24-29 14Z" fill="#f7e3a1" />
        <path d="M46 63c-2-9 6-19 16-22M50 66c2-8 7-14 14-18" stroke="#d9b45c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M54 15c1-7 6-11 12-12M58 13c8-6 19-6 26 1-8 6-19 6-26-1Z" fill="#3f7d3f" stroke="#2f6340" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  dragon: {
    tint: "#e2467c",
    draw: (
      <>
        {around(9, (angle) => <path key={angle} d="M41 18C44 9 49 5 55 0c0 7 3 13 5 18Z" fill={angle % 80 ? "#d62e6b" : "#7fae45"} transform={`rotate(${angle} 50 51)`} />)}
        <circle cx="50" cy="51" r="36" fill="#e2467c" />
        <circle cx="50" cy="51" r="30" fill="#b3164f" />
        {SEEDS.map(([x, y], index) => <ellipse key={index} cx={x} cy={y} rx="1.7" ry="1.2" fill="#2b0615" transform={`rotate(${index * 37} ${x} ${y})`} />)}
        <path d="M29 42c3-6 7-10 12-12" stroke="#d64a7d" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  pomelo: { tint: "#a9c44d", draw: citrus("#8fb03f", "#fbf3d9", "#f0908f", 9) },
  orange: { tint: "#f08a24", draw: citrus("#e67a17", "#ffe9bf", "#f9a13a", 10) },
  avocado: {
    tint: "#84a044",
    draw: (
      <>
        <path d="M50 6c13 0 17 13 20 25 3 11 13 20 13 35 0 17-14 29-33 29S17 83 17 66c0-15 10-24 13-35C33 19 37 6 50 6Z" fill="#2f4a26" />
        <path d="M50 11c10 0 13 11 16 22 3 11 12 19 12 33 0 14-12 24-28 24S22 80 22 66c0-14 9-22 12-33 3-11 6-22 16-22Z" fill="#a8c253" />
        <path d="M50 17c7 0 9 9 12 19 3 11 11 17 11 30 0 11-10 19-23 19s-23-8-23-19c0-13 8-19 11-30 3-10 5-19 12-19Z" fill="#eef0a9" />
        <circle cx="50" cy="64" r="15" fill="#7a4a26" />
        <path d="M41 60c2-4 5-6 9-6" stroke="#b07a4c" strokeWidth="3" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  durian: {
    tint: "#b9a63c",
    draw: (
      <>
        {around(22, (angle) => <path key={angle} d="M45 16 50 3l5 13Z" fill="#7c8a35" transform={`rotate(${angle} 50 52)`} />)}
        <circle cx="50" cy="52" r="38" fill="#93a040" />
        <circle cx="50" cy="52" r="32" fill="#f4eccb" />
        {around(4, (angle) => <ellipse key={angle} cx="50" cy="35" rx="10" ry="12" fill="#f0c63f" transform={`rotate(${angle + 45} 50 52)`} />)}
      </>
    ),
  },
  leaf: {
    tint: "#7fa65a",
    draw: (
      <>
        <path d="M18 82C12 42 38 12 86 14c4 46-24 76-68 68Z" fill="#4f8a2b" />
        <path d="M18 82C22 56 44 30 86 14 60 46 44 64 18 82Z" fill="#a3c34b" />
        <path d="M14 90C30 62 50 40 74 25" stroke="#24441a" strokeWidth="3" strokeLinecap="round" fill="none" />
      </>
    ),
  },
}

const WORDS: [string, Crop][] = [["xoai", "mango"], ["thanh long", "dragon"], ["buoi", "pomelo"], ["cam", "orange"], ["bo ", "avocado"], ["sau rieng", "durian"]]
export const cropOf = (name: string): Crop => WORDS.find(([word]) => plain(`${name} `).startsWith(word))?.[1] ?? "leaf"

export function CropArt({ crop, className }: { crop: Crop; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("size-10 shrink-0", className)}>
      {CROPS[crop].draw}
    </svg>
  )
}

/** Nhánh ba lá, hình nền của khối màu. Lấy màu từ lớp text-…, đặt ở góc và luôn nằm dưới nội dung. */
export function Sprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("pointer-events-none", className)} fill="currentColor">
      <path d="M50 92C30 72 30 34 52 8c18 28 18 62-2 84Z" />
      <path d="M46 94C22 92 6 74 4 46c24 4 40 22 42 48Z" />
      <path d="M54 94c2-24 16-42 42-46-2 28-18 44-42 46Z" />
    </svg>
  )
}

/** Nền nhạt theo màu quả, tự dịu lại ở nền tối. */
export const cropTint = (crop: Crop, strength = 26) => ({ backgroundColor: `color-mix(in oklab, ${CROPS[crop].tint} ${strength}%, var(--card))` })

/** Tên nông sản kèm hình lát cắt: nhìn hình là nhận ra dòng cần tìm trong bảng. */
export function ProductCell({ name, sub }: { name: string; sub: ReactNode }) {
  const crop = cropOf(name)
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-md" style={cropTint(crop, 14)}><CropArt crop={crop} className="size-6" /></span>
      <span><span className="block font-medium">{name}</span><span className="block text-sm text-muted-foreground">{sub}</span></span>
    </span>
  )
}
