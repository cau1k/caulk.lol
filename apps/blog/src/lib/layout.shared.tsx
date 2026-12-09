import type { BaseLayoutProps } from "@/components/layout/shared";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Logo } from "@/components/logo";

export function baseOptions({ subtitle }: { subtitle?: string } = {}): BaseLayoutProps {
  return {
    nav: {
      title: <Logo size={48} variant={subtitle ? "subheader" : "text"} subtitle={subtitle} />,
    },
    links: [
      { text: "archive", url: "/posts" },
      { text: "links", url: "/links" },
      { text: "skills", url: "/skills" },
      { text: "about", url: "/about" },
    ],
    searchToggle: { enabled: false },
    themeSwitch: {
      component: <ThemeToggle />,
    },
  };
}
