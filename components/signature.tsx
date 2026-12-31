/** 「Yuki / マークアップエンジニア」の署名 */
export function Signature() {
  return (
    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold text-sm before:h-[3px] before:w-7 before:shrink-0 before:bg-brand sm:gap-x-3.5 sm:text-md">
      <span className="font-bold text-lg tracking-tight sm:text-xl">Yuki</span>
      <span
        aria-hidden="true"
        className="h-4 w-px shrink-0 rotate-20 bg-input"
      />
      <span>マークアップエンジニア</span>
    </p>
  );
}
