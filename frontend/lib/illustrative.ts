// Visual aids only. Each curve passes through ONE research anchor and is labelled "Illustrative" in the UI.
export function saturating(refX: number, refY: number, xs: number[], x0: number, s = 40) {
  const f = (x: number) => 1 / (1 + Math.exp(-(x - x0) / s)); const f0 = f(xs[0]), fr = f(refX);
  return xs.map((x) => ({ x, y: refY * (f(x) - f0) / (fr - f0) }));
}
export const throughOrigin = (refX: number, refY: number, xs: number[]) => xs.map((x) => ({ x, y: (refY / refX) * x }));
