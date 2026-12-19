import type { ReactNode } from "react";

export default function Layout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="dark relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-background text-foreground">
      {children}
    </main>
  );
}
