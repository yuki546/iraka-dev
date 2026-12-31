import { jaModel, Parser } from "budoux";

export interface PhraseSegment {
  text: string;
  offset: number;
}

const parser = new Parser(jaModel);

/** 日本語文字列を BudouX で文節ごとに分割し、開始位置付きで返す */
export function parseJapanesePhrases(input: string): PhraseSegment[] {
  if (!input) {
    return [];
  }

  const chunks = parser.parse(input);
  const segments: PhraseSegment[] = [];
  let currentOffset = 0;

  for (const text of chunks) {
    segments.push({ text, offset: currentOffset });
    currentOffset += text.length;
  }

  return segments;
}
