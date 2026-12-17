// Public, reversible permutation. Never store a password here.
export const profile = 'c9361a23cce51030'
export function personal(password: string) {
  const a = Array.from(password),
    out: string[] = []
  for (const k of [2, 0, 3, 1]) {
    const group = a.filter((_, i) => i % 4 === k)
    out.push(...(k % 2 ? group.reverse() : group))
  }
  return new TextEncoder().encode('MyCrypt/' + profile + '/1\0' + out.join(''))
}
