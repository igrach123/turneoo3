# 11 — UI/UX Design System & Component Library

## Overview
Dark-themed, esports-inspired design built with **Tailwind CSS v4**. Design tokens are defined in `src/index.css` using CSS custom properties (Tailwind CSS v4's native token system). Components use the `cn()` utility (combining `clsx` + `tailwind-merge`) for conditional class management.

---

## 11.1 Design Tokens (Tailwind CSS v4)

Defined in `src/index.css` using the `@theme` directive:

```css
/* src/index.css */
@import "tailwindcss";

@theme {
  /* Brand Colors (Bronze / Gold) */
  --color-primary-50: #fef7ec;
  --color-primary-100: #faebd3;
  --color-primary-400: #e2a54a;
  --color-primary-500: #c7843b;   /* Main brand (Bronze) */
  --color-primary-600: #a76929;
  --color-primary-700: #8c541f;
  --color-primary-900: #4a2a0d;

  /* Accent (Gold / Yellow feel) */
  --color-accent-400: #f6d191;
  --color-accent-500: #f3bd68;    /* Lighter Gold/Bronze accent */
  --color-accent-600: #d9a04a;

  /* Backgrounds (Dark Navy / Slate theme) */
  --color-bg-primary: #000101;    /* Deepest background (Almost Black) */
  --color-bg-secondary: #172531;  /* Cards, panels (Dark Navy) */
  --color-bg-tertiary: #2c4657;   /* Elevated elements (Dark Slate) */
  --color-bg-hover: #3d5869;      /* Hover states (Mid Slate) */
  --color-bg-active: #4d6473;     /* Active / selected (Light Slate) */

  /* Text */
  --color-text-primary: #f1f5f9;
  --color-text-secondary: #cbd5e1;
  --color-text-muted: #4d6473;    /* Slate */
  --color-text-accent: #f3bd68;   /* Gold */

  /* Status */
  --color-success: #22c55e;
  --color-warning: #f3bd68;       /* Gold doubles as warning */
  --color-error: #ef4444;
  --color-info: #4d6473;          /* Slate for info */

  /* Borders */
  --color-border-default: #2c4657;
  --color-border-hover: #4d6473;
  --color-border-focus: #c7843b;  /* Bronze focus */

  /* Fonts */
  --font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;
  --font-heading: 'Outfit', 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* Shadows */
  --shadow-glow: 0 0 20px rgba(199, 132, 59, 0.3); /* Bronze glow */

  /* Custom gradients */
  --gradient-brand: linear-gradient(135deg, #f3bd68 0%, #c7843b 100%);
  --gradient-hero: linear-gradient(135deg, #000101 0%, #172531 60%, #000101 100%);
}

/* Default body background */
body {
  background-color: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-family: var(--font-sans);
}
```

---

## 11.2 Utility Helper

```typescript
// src/lib/utils.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

---

## 11.3 Core Components

All base components live in `src/components/ui/`.

### Button

```typescript
// src/components/ui/Button.tsx
import { cn } from '../../lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', isLoading, className, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-semibold rounded-lg transition-all duration-150 cursor-pointer',
        {
          // Variants
          'bg-gradient-to-r from-primary-500 to-accent-500 text-white hover:scale-[1.02] hover:shadow-[var(--shadow-glow)]':
            variant === 'primary',
          'border border-[var(--color-border-default)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]':
            variant === 'secondary',
          'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)]':
            variant === 'ghost',
          'bg-error text-white hover:opacity-90':
            variant === 'danger',
          // Sizes
          'px-3 py-1.5 text-sm': size === 'sm',
          'px-4 py-2 text-base': size === 'md',
          'px-6 py-3 text-lg': size === 'lg',
          // Loading
          'opacity-60 cursor-not-allowed': isLoading,
        },
        className
      )}
      disabled={isLoading}
      {...props}
    >
      {isLoading ? <Spinner /> : children}
    </button>
  );
}
```

**Button Variants:**
```
Primary:   gradient bg + white text + glow on hover
Secondary: border only + filled on hover
Ghost:     no border + subtle bg on hover
Danger:    red bg + white text
Sizes:     sm (32px), md (40px), lg (48px)
```

### Card Component
```
┌─────────────────────────────────────┐
│  [Optional header image/banner]     │
├─────────────────────────────────────┤
│  Title                              │
│  Subtitle / meta text               │
│  Description...                     │
│                                     │
│  [Action Button]     [Secondary]    │
└─────────────────────────────────────┘
Classes: bg-[--color-bg-secondary] border border-[--color-border-default]
         rounded-xl shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all
```

### Tournament Card
```
┌─────────────────────────────────────┐
│  [Banner image]           🎮 icon  │
├─────────────────────────────────────┤
│  Tournament Name                    │
│  by Organization            status  │
│  📅 Feb 15  ⏰ 7PM  🌍 EU         │
│  👥 32/64   🏆 Single Elim        │
│  💰 $500 Prize Pool                │
│                          [Join →]  │
└─────────────────────────────────────┘
```

### Badge / Chip
```typescript
// src/components/ui/Badge.tsx
const variantClasses = {
  success: 'bg-success/20 text-success border-success/30',
  warning: 'bg-warning/20 text-warning border-warning/30',
  info: 'bg-info/20 text-info border-info/30',
  muted: 'bg-[--color-bg-tertiary] text-[--color-text-muted]',
};

export function Badge({ variant = 'info', children }: BadgeProps) {
  return (
    <span className={cn('px-2 py-0.5 text-xs font-medium rounded-full border', variantClasses[variant])}>
      {children}
    </span>
  );
}
```

Status badges:
```
[Registration Open] → success variant (green)
[In Progress]       → warning variant (gold)
[Completed]         → muted variant (slate)
[Single Elim]       → info variant (slate)
```

### Input Fields

```
┌─────────────────────────────────┐
│ Label                            │
│ ┌─────────────────────────────┐ │
│ │ 🔍 Placeholder...          │ │  bg-[--color-bg-tertiary]
│ └─────────────────────────────┘ │  border focus:border-[--color-border-focus]
│ Helper text or error message     │  focus:ring-2 ring-primary-500/20
└─────────────────────────────────┘
```

### Modal / Dialog

```
┌─────────────────────────────────┐
│  ×        Title                 │
├─────────────────────────────────┤
│  Modal content                  │
│                                  │
├─────────────────────────────────┤
│           [Cancel] [Confirm]    │
└─────────────────────────────────┘
Backdrop: fixed inset-0 bg-black/70 backdrop-blur-sm
Animation: opacity-0 → opacity-100 + scale-95 → scale-100
```

### Tabs

```
[Overview] [Participants] [Brackets] [Rules]
   ────
Active: text-[--color-text-primary] + bottom border with gradient
Inactive: text-[--color-text-secondary]
```

### Avatar

```
Sizes: xs (w-6), sm (w-8), md (w-10), lg (w-16), xl (w-24), 2xl (w-32)
Shape: rounded-full with optional gradient border
Online dot: absolute bottom-0 right-0 w-2.5 h-2.5 bg-success rounded-full
Level badge: small absolute badge bottom-left showing level number
```

---

## 11.4 Bracket Visualization

### Single/Double Elimination Bracket
```
Round 1          Quarterfinals       Semifinals         Finals
┌───────────┐
│ Player 1  │──┐
│ Score: 2  │  │  ┌───────────┐
└───────────┘  ├──│ Winner    │──┐
┌───────────┐  │  │ Score     │  │
│ Player 2  │──┘  └───────────┘  │  ┌───────────┐
│ Score: 0  │                    ├──│ Winner    │── 🏆
└───────────┘                    │  │ Score     │
┌───────────┐                    │  └───────────┘
│ Player 3  │──┐  ┌───────────┐  │
│ Score: 1  │  ├──│ Winner    │──┘
└───────────┘  │  └───────────┘
┌───────────┐  │
│ Player 4  │──┘
│ Score: 3  │
└───────────┘
```

**Implementation:**
- Use CSS Grid or flexbox for layout; SVG `<path>` for connector lines
- Each match = a clickable `<div>` card
- Color coding via Tailwind:
  - `completed` → `border-success`
  - `in_progress` → `border-warning animate-pulse`
  - `pending/ready` → `border-[--color-border-default]`
- Click match → side panel opens with scores, participants, chat
- Horizontal scroll for 64+ player brackets
- Optional zoom controls with CSS `transform: scale()`

### Round Robin Standings Table
```
┌─────────────────────────────────────────────────┐
│  #  │ Player   │ W │ L │ D │ PF │ PA │ Diff   │
│  1  │ Alpha    │ 4 │ 1 │ 0 │ 12 │  5 │ +7     │
│  2  │ Beta     │ 3 │ 2 │ 0 │ 10 │  8 │ +2     │
└─────────────────────────────────────────────────┘
```

---

## 11.5 Responsive Breakpoints (Tailwind Default)

| Prefix | Width | Target |
|---|---|---|
| `sm:` | 640px | Large phone |
| `md:` | 768px | Tablet |
| `lg:` | 1024px | Desktop |
| `xl:` | 1280px | Large desktop |
| `2xl:` | 1536px | Ultra-wide |

**Mobile adaptations:**
- Bracket: `overflow-x-auto` + scroll
- Navigation: hamburger menu (Lucide `Menu` icon) + slide-out drawer
- Tournament cards: single-column stack
- Chat: full-screen overlay

---

## 11.6 Animations & Micro-interactions

All using Tailwind CSS transitions + custom CSS animations:

```css
/* src/index.css */
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-4px); }
  40%, 80% { transform: translateX(4px); }
}

@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.animate-shake { animation: shake 0.4s ease-in-out; }
.animate-fade-in-up { animation: fade-in-up 0.3s ease-out; }
```

- **Button hover:** `hover:scale-[1.02]` + glow shadow
- **Card hover:** `hover:-translate-y-0.5` + `hover:shadow-lg`
- **Page transitions:** `animate-fade-in-up` on mount
- **Notification bell:** `animate-shake` on new notification
- **Loading states:** skeleton screens using `animate-pulse` with placeholder divs
- **Bracket lines:** CSS transition drawing on first render
