// An amount of dong written out in Vietnamese, as contracts state it next to the figures.
const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

/** 0–999. full: a larger group comes before, so hundreds and tens are said even when they are zero. */
function triple(value: number, full: boolean): string {
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const units = value % 10;
  const words: string[] = [];
  if (hundreds > 0 || full) words.push(DIGITS[hundreds], "trăm");
  if (tens > 1) words.push(DIGITS[tens], "mươi");
  else if (tens === 1) words.push("mười");
  else if (units > 0 && words.length > 0) words.push("linh");
  if (units > 0) words.push(units === 1 && tens > 1 ? "mốt" : units === 5 && tens > 0 ? "lăm" : DIGITS[units]);
  return words.join(" ");
}

function read(value: number, full: boolean): string {
  if (value >= 1_000_000_000) {
    const rest = value % 1_000_000_000;
    return `${read(Math.floor(value / 1_000_000_000), full)} tỷ${rest > 0 ? ` ${read(rest, true)}` : ""}`;
  }
  const groups: [number, string][] = [
    [Math.floor(value / 1_000_000), "triệu"],
    [Math.floor(value / 1_000) % 1_000, "nghìn"],
    [value % 1_000, ""],
  ];
  const words: string[] = [];
  for (const [group, name] of groups) {
    if (group === 0) continue;
    words.push(`${triple(group, full || words.length > 0)} ${name}`.trim());
  }
  return words.join(" ");
}

/** "Tám mươi bảy triệu đồng" for 87000000. */
export function dongInWords(amount: number): string {
  const value = Math.round(Math.abs(amount));
  const words = value === 0 ? DIGITS[0] : read(value, false);
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} đồng`;
}
