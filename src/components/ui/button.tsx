import type { ComponentProps } from "react";
import { Slot } from "radix-ui";
import { cn } from "cn";

export function Button({
  asChild,
  className,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      data-slot="button"
      className={cn("button", className)}
      {...props}
    />
  );
}
