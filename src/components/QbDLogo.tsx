interface QbDLogoProps {
  variant?: 'full' | 'compact';
  className?: string;
}

export const QbDLogo = ({ variant = 'full', className = '' }: QbDLogoProps) => {
  if (variant === 'compact') {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary">
            <span className="text-xl font-bold text-primary-foreground">Q</span>
          </div>
          <div className="absolute -right-1 -top-1 flex gap-0.5">
            <div className="h-1.5 w-1.5 rounded-full bg-info"></div>
            <div className="h-1.5 w-1.5 rounded-full bg-accent"></div>
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-none text-primary">QbD</span>
          <span className="text-xs font-semibold leading-none text-muted-foreground">Group</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary">
          <span className="text-2xl font-bold text-primary-foreground">Q</span>
        </div>
        <div className="absolute -right-1 -top-1 flex gap-0.5">
          <div className="h-2 w-2 rounded-full bg-info"></div>
          <div className="h-2 w-2 rounded-full bg-accent"></div>
        </div>
      </div>
      <div className="flex flex-col">
        <span className="text-2xl font-bold leading-tight text-primary">QbD Group</span>
        <span className="text-sm font-semibold leading-none text-muted-foreground">Toxicology Unit</span>
      </div>
    </div>
  );
};
