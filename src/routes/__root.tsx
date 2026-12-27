import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "استوديو ليل الامسيات زفات و شيلات" },
      { name: "description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { name: "author", content: "Studio Layl" },
      { property: "og:title", content: "استوديو ليل الامسيات زفات و شيلات" },
      { property: "og:description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { name: "twitter:title", content: "استوديو ليل الامسيات زفات و شيلات" },
      { name: "twitter:description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@StudioLayal" },
      { name: "theme-color", content: "#c5a46d" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700&family=Amiri:wght@400;700&family=Tajawal:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.svg?v=2", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico?v=2", type: "image/x-icon" },
      { rel: "icon", href: "/favicon-64.png?v=2", type: "image/png", sizes: "64x64" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=2", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest?v=2" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
        <style>{`
          #layl-splash {
            position: fixed;
            inset: 0;
            z-index: 9999;
            display: grid;
            place-items: center;
            background: #171719;
            color: #c5a46d;
            transition: opacity 360ms ease, visibility 360ms ease;
          }
          #layl-splash.is-leaving {
            opacity: 0;
            visibility: hidden;
          }
          #layl-splash .splash-inner {
            display: grid;
            justify-items: center;
            gap: 16px;
            animation: layl-splash-pulse 1.7s ease-in-out infinite;
          }
          #layl-splash img {
            width: 92px;
            height: 92px;
            border-radius: 50%;
            object-fit: cover;
            box-shadow: 0 0 0 1px rgba(212, 175, 55, 0.36), 0 18px 55px rgba(0, 0, 0, 0.45);
          }
          #layl-splash span {
            color: rgba(241, 238, 231, 0.72);
            font: 600 10px/1 Alexandria, sans-serif;
            letter-spacing: 3px;
          }
          @keyframes layl-splash-pulse {
            0%, 100% { transform: scale(0.98); opacity: 0.78; }
            50% { transform: scale(1); opacity: 1; }
          }
          @media (prefers-reduced-motion: reduce) {
            #layl-splash .splash-inner { animation: none; }
            #layl-splash { transition: none; }
          }
        `}</style>
      </head>
      <body>
        <div id="layl-splash" role="status" aria-label="جارٍ تحميل استوديو ليل">
          <div className="splash-inner">
            <img src="/logo.webp" alt="استوديو ليل" width="92" height="92" />
            <span>STUDIO LAYL</span>
          </div>
        </div>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    const splash = document.getElementById("layl-splash");
    if (!splash) return;
    const frame = window.requestAnimationFrame(() => splash.classList.add("is-leaving"));
    const timer = window.setTimeout(() => splash.remove(), 420);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
