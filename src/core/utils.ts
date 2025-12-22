export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function uniq<T>(arr: T[]) {
  return Array.from(new Set(arr));
}

export function lowerBoundBy<T>(arr: T[], x: number, getKey: (v: T) => number) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (getKey(arr[mid]) < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function formatYear(y: number) {
  if (y < 0) return `前${-y}年`;
  return `${y}年`;
}

export function normalizeText(s: string) {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}


