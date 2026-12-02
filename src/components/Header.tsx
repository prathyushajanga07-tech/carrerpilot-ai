interface HeaderProps {
  hasPlan: boolean;
  hasUnfinishedTasks: boolean;
  onJumpToSection: (sectionId: string) => void;
  onOpenReplan: () => void;
  onTryDemo: () => void;
}

export function Header({
  hasPlan,
  hasUnfinishedTasks,
  onJumpToSection,
  onOpenReplan,
  onTryDemo,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          CareerOS
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#profile-panel"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("profile-panel");
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Profile
          </a>
          <a
            href="#checklist-panel"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("checklist-panel");
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Weekly checklist
          </a>
          <a
            href="#replan"
            onClick={(e) => {
              e.preventDefault();
              if (hasPlan && hasUnfinishedTasks) {
                onOpenReplan();
              } else {
                onJumpToSection("profile-panel");
              }
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Replan week
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          {hasPlan && hasUnfinishedTasks ? (
            <button
              type="button"
              onClick={onOpenReplan}
              className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Replan my week
            </button>
          ) : (
            <button
              type="button"
              onClick={onTryDemo}
              className="min-h-[40px] rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Try demo profile
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
