export interface CareerEntry {
  readonly period: string;
  readonly title: string;
  readonly detail?: string;
}

export interface SkillGroup {
  readonly title: string;
  readonly items: readonly string[];
}

export const career: readonly CareerEntry[] = [
  {
    period: "2022年5月〜2026年8月（4年3ヶ月）",
    title: "Web制作会社でマークアップエンジニアとして勤務",
    detail:
      "新規制作や更新・保守、サーバー設定と公開を担当しました。Git FlowとSCSSの導入も提案し、進めました。",
  },
  {
    period: "2025年11月〜",
    title: "個人開発",
    detail:
      "Next.jsとTypeScriptで、このサイトと、地図データを3Dで表示するビューアを制作しています。",
  },
  {
    period: "2026年12月",
    title: "LPI Linux Essentials 取得",
  },
];

export const skills: readonly SkillGroup[] = [
  {
    title: "実務",
    items: [
      "HTML",
      "CSS（SCSS）",
      "JavaScript（jQuery）",
      "WordPress",
      "EC-CUBE",
      "PHP",
      "MySQL",
      "Linux サーバー",
      "Docker",
      "Git（Git Flow）",
      "Illustrator",
      "XD",
      "ChatGPT",
    ],
  },
  {
    title: "個人開発・学習",
    items: [
      "TypeScript",
      "React",
      "Next.js",
      "Tailwind CSS",
      "shadcn/ui",
      "microCMS",
      "Vercel",
      "GitHub Actions",
      "Claude Code",
      "Codex",
      "Antigravity",
    ],
  },
];
