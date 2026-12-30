import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex min-h-11 shrink-0 items-center justify-center font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed data-disabled:cursor-not-allowed [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "rounded-full bg-primary text-primary-foreground hover:bg-brand-ink aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:hover:bg-muted data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:hover:bg-muted",
        outline:
          "rounded-full border bg-background hover:border-input hover:bg-muted aria-disabled:border-border aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:hover:border-border aria-disabled:hover:bg-muted data-disabled:border-border data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:hover:border-border data-disabled:hover:bg-muted",
        link: "border-b border-current hover:text-brand-ink aria-disabled:text-muted-foreground aria-disabled:hover:text-muted-foreground data-disabled:text-muted-foreground data-disabled:hover:text-muted-foreground",
      },
      size: {
        default: "gap-2 px-4 text-xs",
        lg: "min-h-13 gap-6 px-6 font-bold text-md",
        icon: "size-11",
        text: "gap-2 text-sm sm:gap-4 sm:text-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
