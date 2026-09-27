import { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-2xl font-bold tracking-tight">About</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight">Profile</h2>
        <p className="text-foreground/80">
          はじめまして、Yukiと申します。高知県在住のマークアップエンジニアです。HTML/CSS/JavaScript/PHP/WordPressを用いたWeb制作に4年間携わり、デザインカンプからWebサイトを実装するスキルを培ってきました。現在はその経験を土台に、React/Next.jsを中心としたモダンなフロントエンド開発へのステップアップを目指して学習を進めています。
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight">Career</h2>
        <ol className="border-border flex flex-col gap-6 border-l pl-6">
          <li className="relative">
            <span className="bg-primary absolute top-1 left-[-1.6rem] h-2.5 w-2.5 rounded-full" />
            <p className="text-muted-foreground text-sm">2022.05 - 2026.08</p>
            <p className="font-bold">Web制作会社 / マークアップエンジニア</p>
            <p className="text-foreground/80 text-sm">
              WordPressを中心としたWebサイトの制作・運用・保守を担当。HTML/CSS/JavaScript/PHPによる実装やUI改善、サーバー設定・デプロイまで一貫して対応しました。また、Git
              FlowやSCSS導入を提案・推進し、開発フローの整備にも取り組みました。
            </p>
          </li>
          <li className="relative">
            <span className="bg-primary absolute top-1 left-[-1.6rem] h-2.5 w-2.5 rounded-full" />
            <p className="text-muted-foreground text-sm">2025.11 - 現在</p>
            <p className="font-bold">個人開発：本ポートフォリオサイトの構築</p>
            <p className="text-foreground/80 text-sm">
              Next.js (App Router) / TypeScript / Tailwind
              CSSを用いて構築。microCMSと連携し、ページ特性に応じてSSG/SSRを使い分け、GitHub
              ActionsによるCI環境の構築まで実践しています。
            </p>
          </li>
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight">Skills</h2>
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-muted-foreground mb-2 text-sm">
              Languages / Markup
            </p>
            <div className="flex flex-wrap gap-2">
              {["HTML", "CSS", "JavaScript", "TypeScript", "PHP"].map(
                (skill) => (
                  <span
                    key={skill}
                    className="bg-secondary text-secondary-foreground rounded-full px-2 py-1 text-sm"
                  >
                    {skill}
                  </span>
                ),
              )}
            </div>
          </div>

          <div>
            <p className="text-muted-foreground mb-2 text-sm">CMS</p>
            <div className="flex flex-wrap gap-2">
              {["WordPress", "EC-CUBE", "microCMS"].map((skill) => (
                <span
                  key={skill}
                  className="bg-secondary text-secondary-foreground rounded-full px-2 py-1 text-sm"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-muted-foreground mb-2 text-sm">
              Frameworks / Tools
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                "React",
                "Next.js",
                "Tailwind CSS",
                "Git",
                "GitHub Actions",
              ].map((skill) => (
                <span
                  key={skill}
                  className="bg-secondary text-secondary-foreground rounded-full px-2 py-1 text-sm"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight">
          Why I&apos;m Moving to Frontend
        </h2>
        <p className="text-foreground/80">
          レガシーな技術での「一回作って終わり」のサイト制作から抜け出して、モダンな開発環境で、UX・品質にこだわった“中身のある仕事”に深く関わりながら成長したいと考え、フロントエンドエンジニアへの転向を決意しました。長期的にはバックエンドも担い、フルスタックに働けるようになることを目標にしています。
        </p>
      </section>
    </div>
  );
}
