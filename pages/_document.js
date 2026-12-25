import { Html, Head, Main, NextScript } from "next/document";

// Runs before the first paint, otherwise dark mode flashes white on load.
const COLOR_MODE_SCRIPT = `
try {
  var saved = localStorage.getItem("lumen:colorMode");
  var dark = saved
    ? saved === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
} catch (error) {}
`;

export default function Document() {
  return (
    <Html lang="pt-BR" suppressHydrationWarning>
      <Head />
      <body>
        <script dangerouslySetInnerHTML={{ __html: COLOR_MODE_SCRIPT }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
