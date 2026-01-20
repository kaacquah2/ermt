'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { OnboardingFlow } from '@/components/onboarding-flow';
import { KeyboardShortcuts } from '@/components/keyboard-shortcuts';

export function ConditionalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <>
      <div className="flex h-screen">
        <Sidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-auto bg-slate-50 dark:bg-slate-900 p-6 animate-fade-in-up">
            {children}
          </main>
        </div>
      </div>
      <OnboardingFlow />
      <KeyboardShortcuts />
    </>
  );
}
