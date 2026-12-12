import "./globals.css";
import type { Metadata } from "next";
import { Outfit, Space_Grotesk } from "next/font/google";

// The landing's two families (gnomon.xmartlabs.com): Outfit for running text
// and controls, Space Grotesk for display type and every figure.
const body = Outfit({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Gnomon",
  description: "Self-hosted team dashboard for gnomon build profiles",
};

// Applies the saved theme before paint so there is no light-to-dark flash on
// load. Reads localStorage directly — this runs before React hydrates. With no
// saved choice the dashboard is light, whatever the OS is set to, to match the
// landing (gnomon.xmartlabs.com), which has no dark mode; dark is opt-in via
// the header toggle.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("gn-theme");
    var theme = saved === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script below sets data-theme on
    // <html> before React hydrates (that's the point — no flash of the wrong
    // theme), so the server-rendered markup never has this attribute and a
    // mismatch here is expected, not a bug.
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
