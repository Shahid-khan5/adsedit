import type { ComponentProps } from "@solidjs/web";
import { createSignal, omit } from "solid-js";

const normalize = (path: string) => path.replace(/\/+$/, "") || "/";

const [pathname, setPathname] = createSignal(normalize(location.pathname));

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    setPathname(normalize(location.pathname));
  });
}

export const route = pathname;

/** Client-side navigation without reloading the page. */
export function navigate(to: string, options?: { replace?: boolean }) {
  const url = new URL(to, location.origin);
  if (url.origin !== location.origin) {
    location.assign(to);
    return;
  }
  const next = normalize(url.pathname);
  const full = `${url.pathname}${url.search}${url.hash}`;
  if (options?.replace) history.replaceState(null, "", full);
  else history.pushState(null, "", full);
  setPathname(next);
  if (!url.hash) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

/** Anchor tag that uses instant SPA navigation for same-origin routes. */
export function Link(props: ComponentProps<"a"> & { href: string; replace?: boolean }) {
  const rest = omit(props, "href", "replace", "onClick");
  return (
    <a
      {...rest}
      href={props.href}
      onClick={(event) => {
        if (typeof props.onClick === "function") props.onClick(event);
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          props.target === "_blank" ||
          props.href.startsWith("#") ||
          props.href.startsWith("mailto:") ||
          /^https?:\/\//i.test(props.href)
        ) {
          return;
        }
        event.preventDefault();
        navigate(props.href, { replace: props.replace ?? false });
      }}
    />
  );
}
