import { cn } from '../../lib/utils';

interface AvatarProps {
  src?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  level?: number;
  isOnline?: boolean;
  className?: string;
}

const sizeClasses = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
  '2xl': 'w-32 h-32',
};

const levelBadgeSizes = {
  xs: 'w-3 h-3 text-[8px]',
  sm: 'w-4 h-4 text-[10px]',
  md: 'w-5 h-5 text-xs',
  lg: 'w-6 h-6 text-sm',
  xl: 'w-8 h-8 text-base',
  '2xl': 'w-10 h-10 text-lg',
};

export function Avatar({ src, alt, size = 'md', level, isOnline, className }: AvatarProps) {
  const initials = alt?.slice(0, 2).toUpperCase() || '?';

  return (
    <div className={cn('relative inline-block', className)}>
      <div
        className={cn(
          'rounded-full overflow-hidden bg-[var(--color-bg-tertiary)] border-2 border-[var(--color-border-default)] flex items-center justify-center',
          sizeClasses[size]
        )}
      >
        {src ? (
          <img src={src} alt={alt || 'Avatar'} className="w-full h-full object-cover" />
        ) : (
          <span className="text-[var(--color-text-secondary)] font-medium">{initials}</span>
        )}
      </div>
      {isOnline && (
        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-success rounded-full border-2 border-[var(--color-bg-secondary)]" />
      )}
      {level !== undefined && (
        <span
          className={cn(
            'absolute bottom-0 left-0 flex items-center justify-center rounded-full bg-gradient-to-r from-primary-500 to-accent-500 text-white font-bold',
            levelBadgeSizes[size]
          )}
        >
          {level}
        </span>
      )}
    </div>
  );
}
