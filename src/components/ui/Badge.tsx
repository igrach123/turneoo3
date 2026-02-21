import { cn } from '../../lib/utils';

type BadgeVariant = 'success' | 'warning' | 'info' | 'error' | 'muted';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  success: 'bg-success/20 text-success border-success/30',
  warning: 'bg-warning/20 text-warning border-warning/30',
  info: 'bg-info/20 text-info border-info/30',
  error: 'bg-error/20 text-error border-error/30',
  muted: 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)]',
};

export function Badge({ variant = 'info', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'px-2 py-0.5 text-xs font-medium rounded-full border',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
