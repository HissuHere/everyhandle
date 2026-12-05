const segmenter = new Intl.Segmenter();
export const length = (text) => [...segmenter.segment(text ?? "")].length;

export function trim(text, max) {
  if (!max || length(text) <= max) return text;
  const cut = [...segmenter.segment(text)].slice(0, max - 1).map((s) => s.segment).join("");
  return `${cut.replace(/\s+\S*$/, "") || cut}…`;
}
