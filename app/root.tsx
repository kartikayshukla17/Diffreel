import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import appCss from "./app.css?url";
import { DevAgentation } from "./components/dev-agentation";
import { DEFAULT_THEME, THEME_SCRIPT } from "./landing/theme";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Instrument+Sans:wdth,wght@75..100,400..700&family=Geist+Mono:wght@400;500&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    // The data attributes set up the landing page's kit. Its scripts add classes to <html> before React
    // hydrates, which is why the warning is off here.
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-ground="sky"
      data-buttons="solid"
      data-motion=""
      data-mode={DEFAULT_THEME.mode}
      data-palette={DEFAULT_THEME.palette}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <Meta />
        <Links />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant from theme.ts */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        {import.meta.env.DEV && <DevAgentation />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Something went wrong";
  let details = "The page could not be loaded. Try again.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "Page not found" : "Something went wrong";
    details =
      error.status === 404 ? "There is no page at this address." : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <>
      <link rel="stylesheet" href={appCss} />
      <main className="min-h-svh bg-surface p-8 font-sans text-body text-primary">
        <h1 className="text-title font-medium">{message}</h1>
        <p className="mt-2 text-secondary">{details}</p>
        <a className="mt-6 inline-block underline outline-focus" href="/">
          Go to the home page
        </a>
        {stack && (
          <pre className="mt-8 overflow-x-auto rounded-panel bg-screen p-4 font-mono text-ui">
            <code>{stack}</code>
          </pre>
        )}
      </main>
    </>
  );
}
