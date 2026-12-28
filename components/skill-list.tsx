import { skills } from "@/lib/profile";

/** 使ってきた技術。実務と個人開発・学習に分けて表示する */
export function SkillList() {
  return (
    <div className="grid gap-7 sm:grid-cols-2 sm:gap-10">
      {skills.map(({ title, items }) => (
        <div key={title}>
          <h3 className="mb-3 font-bold text-lg sm:mb-4">{title}</h3>
          <ul className="flex flex-wrap gap-1.5 sm:gap-2">
            {items.map((item) => (
              <li
                key={item}
                className="inline-flex w-fit items-center rounded-[5px] border bg-card px-2.5 py-1 font-medium text-xs sm:px-3 sm:text-sm"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
