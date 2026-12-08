// src/components/AppHeader.tsx
import { AppNav } from "@/components/AppNav";

type AppHeaderProps = {
  showAdminLink?: boolean;
  className?: string;
  judgeName?: string;
};

export function AppHeader({ showAdminLink = false, className = "mb-4 lg:mb-12", judgeName }: AppHeaderProps) {
  return (
    <header className={`sticky top-0 z-50 flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 bg-background px-4 py-2 lg:flex-nowrap lg:gap-6 lg:py-3 ${className}`}>
      <img
        src="/images/5-across.png"
        alt="5 Across"
        width={1696}
        height={524}
        className="brand-logo-light h-10 w-auto shrink-0 lg:h-20"
      />
      <img
        src="/images/5-across-dark.png"
        alt=""
        width={1696}
        height={524}
        className="brand-logo-dark h-10 w-auto shrink-0 lg:h-20"
      />
      <AppNav showAdminLink={showAdminLink} judgeName={judgeName} />
    </header>
  );
}
