import type { ReactNode } from "react";
import { Router, createPath, type Navigator, type To } from "react-router-dom";
import { useHostStore } from "@/hooks/useHostStore";

// React renders logical page paths. The host owns real URLs, including share and preview routes.
function href(to: To): string {
  const url = new URL(typeof to === "string" ? to : createPath(to), window.location.origin);
  const router = window.DStatusTheme.router;
  if (url.pathname === "/") {
    const home = new URL(router.href("home"), window.location.origin);
    for (const key of new Set(url.searchParams.keys())) home.searchParams.delete(key);
    for (const [key, value] of url.searchParams) home.searchParams.append(key, value);
    return home.pathname + home.search + url.hash;
  }
  if (url.pathname.startsWith("/node/")) {
    return router.href("node", { sid: decodeURIComponent(url.pathname.slice(6)) });
  }
  if (url.pathname === "/network-quality") return router.href("network-quality");
  return url.href;
}

const navigator: Navigator = {
  createHref: href,
  push: (to) => window.DStatusTheme.router.navigate(href(to)),
  replace: (to) => window.DStatusTheme.router.navigate(href(to), { replace: true }),
  go: (delta) => window.history.go(delta),
};

export function HostRouter({ children }: { children: ReactNode }) {
  const route = useHostStore(window.DStatusTheme.router.route);
  const url = new URL(route.url, window.location.origin);
  const pathname = route.page === "node" && route.params.sid
    ? "/node/" + encodeURIComponent(route.params.sid)
    : route.page === "home" ? "/" : "/" + route.page;
  return <Router navigator={navigator} location={{ pathname, search: url.search, hash: url.hash }}>{children}</Router>;
}
