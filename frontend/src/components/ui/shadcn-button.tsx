import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] text-xs font-semibold uppercase tracking-[0.14em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141414] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.985] [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[#141414] text-white hover:bg-[#2b2b2b] dark:bg-white dark:text-[#111] dark:hover:bg-[#e2e2e2]',
        secondary: 'border border-[#141414] bg-white text-[#141414] hover:bg-[#f0f0f0] dark:border-white dark:bg-transparent dark:text-white dark:hover:bg-[#222]',
        outline: 'border border-[#d4d4d4] bg-transparent text-[#141414] hover:border-[#141414] hover:bg-[#f6f6f6] dark:border-[#3a3a3a] dark:text-white dark:hover:border-white dark:hover:bg-[#222]',
        ghost: 'text-[#141414] hover:bg-[#f0f0f0] dark:text-white dark:hover:bg-[#222]',
        destructive: 'bg-[#b71c1c] text-white hover:bg-[#8d1515]',
        link: 'text-[#141414] underline-offset-4 hover:underline dark:text-white',
      },
      size: {
        default: 'h-11 px-6 py-2',
        sm: 'h-9 px-4 text-[11px]',
        lg: 'h-12 px-8 text-sm py-3',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
