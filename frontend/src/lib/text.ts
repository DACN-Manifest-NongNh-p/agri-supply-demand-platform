/** Lower case without Vietnamese accents: "Đồng Tháp" and "dong thap" compare equal. */
export function fold(text: string | null | undefined) {
  return (text ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}

/** Every word of the query appears in one of the values. */
export function matchesQuery(query: string, values: (string | null | undefined)[]) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = values.map(fold).join(" ");
  return words.every((word) => haystack.includes(word));
}
