/** Produce that has a drawing (see components/farmora/crop-art.tsx). */
export type Crop = "mango" | "dragon" | "pomelo" | "avocado" | "durian" | "orange" | "leaf"

const WORDS: [string, Crop][] = [["dragon fruit", "dragon"], ["mango", "mango"], ["pomelo", "pomelo"], ["orange", "orange"], ["avocado", "avocado"], ["durian", "durian"], ["thanh long", "dragon"], ["xoài", "mango"], ["bưởi", "pomelo"], ["cam", "orange"], ["bơ", "avocado"], ["sầu riêng", "durian"]]
/** By the product's English or Vietnamese name. Mangosteen is not a mango. */
export const cropOf = (name: string): Crop => WORDS.find(([word]) => `${name.toLowerCase().replace(/[^\p{L}]+/gu, " ").trim()} `.startsWith(`${word} `))?.[1] ?? "leaf"

const TINTS: Record<Crop, string> = { mango: "#f5b32f", dragon: "#e2467c", pomelo: "#a9c44d", orange: "#f08a24", avocado: "#84a044", durian: "#b9a63c", leaf: "#7fa65a" }
/** A pale background in the colour of the fruit. */
export const cropTint = (crop: Crop, strength = 26) => ({ backgroundColor: `color-mix(in oklab, ${TINTS[crop]} ${strength}%, var(--card))` })
