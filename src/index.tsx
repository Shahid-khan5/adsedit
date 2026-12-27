import { render } from "@solidjs/web";
import { createEffect, createMemo, createSignal, lazy, Loading, Match, Show, Switch } from "solid-js";
import "./App.css";

try {
  const saved = localStorage.getItem("adsedit:theme");
  document.documentElement.classList.toggle("dark", saved !== "light");
} catch {}
import { Spinner } from "~/components/ui/spinner";
import type { Person } from "./Account";
import { getAuth } from "./auth";
import type { AuthMode } from "./pages/AuthPage";
import { navigate, route } from "./router";

const AppView = lazy(() => import("./App"), { export: "App" });
const AuthView = lazy(() => import("./pages/AuthPage"), { export: "AuthPage" });
const LandingView = lazy(() => import("./pages/Landing"), { export: "Landing" });
const ExamplesView = lazy(() => import("./pages/Examples"), { export: "Examples" });
const HowItWorksView = lazy(() => import("./pages/HowItWorks"), { export: "HowItWorks" });
const IntegrationsView = lazy(() => import("./pages/Integrations"), { export: "Integrations" });
const FaqView = lazy(() => import("./pages/Faq"), { export: "Faq" });
const LegalView = lazy(() => import("./pages/Legal"), { export: "Legal" });

let googleChecked: Promise<boolean> | undefined;
/** Asks Supabase if Google login is switched on, cached once per page session. */
function googleIsOn(): Promise<boolean> {
  return (googleChecked ??= fetch("/config.json")
    .then((r) => r.json())
    .then((config: { supabaseUrl?: string; supabaseKey?: string }) =>
      config.supabaseUrl && config.supabaseKey
        ? fetch(`${config.supabaseUrl}/auth/v1/settings`, { headers: { apikey: config.supabaseKey } })
            .then((r) => r.json())
            .then((settings: { external?: { google?: boolean } }) => settings.external?.google === true, () => false)
        : false,
    )
    .catch(() => false));
}

type AuthState = { enabled: boolean; person: Person | undefined };

async function readAuth(): Promise<AuthState> {
  const auth = await getAuth();
  if (!auth) return { enabled: false, person: undefined };
  const session = (await auth.auth.getSession()).data.session;
  const email = session?.user.email;
  return {
    enabled: true,
    person: email ? { email, name: String(session.user.user_metadata.name ?? "") } : undefined,
  };
}

function PageFallback() {
  return (
    <div class="grid min-h-dvh place-items-center bg-background text-muted-foreground">
      <Spinner class="size-5" />
    </div>
  );
}

function AppGuard(props: { auth: AuthState; onLoggedOut: () => void }) {
  createEffect(
    () => props.auth.enabled && !props.auth.person,
    (mustSignIn) => {
      if (mustSignIn) navigate("/signup", { replace: true });
    },
  );
  return (
    <Show when={!props.auth.enabled || props.auth.person} fallback={<PageFallback />}>
      <AppView person={props.auth.person} onLoggedOut={props.onLoggedOut} />
    </Show>
  );
}

function AuthGuard(props: { mode: AuthMode; auth: AuthState; google: boolean; onAuthed: () => void }) {
  createEffect(
    () => !props.auth.enabled || (props.mode !== "reset" && props.auth.person !== undefined),
    (alreadyIn) => {
      if (alreadyIn) navigate("/app", { replace: true });
    },
  );
  return (
    <Show when={props.auth.enabled && (props.mode === "reset" || !props.auth.person)} fallback={<PageFallback />}>
      <AuthView mode={props.mode} google={props.google} onAuthed={props.onAuthed} />
    </Show>
  );
}

function Root() {
  const [authTick, setAuthTick] = createSignal(0);
  const refreshAuth = () => setAuthTick((n) => n + 1);
  const authState = createMemo(() => {
    authTick();
    return readAuth();
  });
  const google = createMemo(() => googleIsOn());

  const page = () => {
    const p = route();
    if (p === "/app" || p.startsWith("/app/")) return "app" as const;
    if (p === "/login" || p === "/signup" || p === "/forgot" || p === "/reset") return p.slice(1) as AuthMode;
    if (p === "/examples") return "examples" as const;
    if (p === "/how-it-works") return "how-it-works" as const;
    if (p === "/integrations") return "integrations" as const;
    if (p === "/faq") return "faq" as const;
    if (p === "/privacy") return "privacy" as const;
    if (p === "/terms") return "terms" as const;
    return "landing" as const;
  };

  createEffect(page, (now) => {
    const titles: Record<string, string> = {
      examples: "Examples: AdsEdit",
      "how-it-works": "How it works: AdsEdit",
      integrations: "Integrations: AdsEdit",
      faq: "FAQ: AdsEdit",
      privacy: "Privacy: AdsEdit",
      terms: "Terms: AdsEdit",
      login: "Log in: AdsEdit",
      signup: "Sign up: AdsEdit",
    };
    document.title = titles[now] ?? "AdsEdit: say what you sell, get the ads";
    const isWorkspace = now === "app" || now === "login" || now === "signup" || now === "forgot" || now === "reset";
    if (!isWorkspace) {
      document.documentElement.classList.add("dark");
    } else {
      try {
        document.documentElement.classList.toggle("dark", localStorage.getItem("adsedit:theme") !== "light");
      } catch {}
    }
  });

  return (
    <Loading fallback={<PageFallback />}>
      <Switch fallback={<LandingView />}>
        <Match when={page() === "app"}>
          <AppGuard auth={authState()} onLoggedOut={refreshAuth} />
        </Match>
        <Match when={page() === "login" || page() === "signup" || page() === "forgot" || page() === "reset"}>
          <AuthGuard mode={page() as AuthMode} auth={authState()} google={google()} onAuthed={refreshAuth} />
        </Match>
        <Match when={page() === "examples"}>
          <ExamplesView />
        </Match>
        <Match when={page() === "how-it-works"}>
          <HowItWorksView />
        </Match>
        <Match when={page() === "integrations"}>
          <IntegrationsView />
        </Match>
        <Match when={page() === "faq"}>
          <FaqView />
        </Match>
        <Match when={page() === "privacy"}>
          <LegalView page="privacy" />
        </Match>
        <Match when={page() === "terms"}>
          <LegalView page="terms" />
        </Match>
      </Switch>
    </Loading>
  );
}

render(() => <Root />, document.getElementById("root")!);
