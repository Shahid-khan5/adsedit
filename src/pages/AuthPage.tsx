import { createEffect, createMemo, createSignal, Loading, Show } from "solid-js";
import { explain, getAuth, reviewerLogin } from "~/auth";
import { Logo } from "~/components/Logo";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Link, navigate } from "~/router";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const words: Record<AuthMode, { title: string; text: string; button: string }> = {
  login: { title: "Welcome back", text: "Log in to see your ads.", button: "Log in" },
  signup: { title: "Create your account", text: "Then you see your first ideas in a few minutes.", button: "Create account" },
  forgot: { title: "Forgot your password?", text: "We send you a link to make a new one.", button: "Send the link" },
  reset: { title: "Choose a new password", text: "Use at least 8 characters.", button: "Save password" },
};

export function AuthPage(props: { mode: AuthMode; google: boolean; onAuthed?: () => void }) {
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [sent, setSent] = createSignal("");
  const text = () => words[props.mode];
  const reviewer = createMemo(() => reviewerLogin());

  createEffect(
    () => props.mode,
    () => {
      setError("");
      setSent("");
    },
  );

  const finishAuth = () => {
    props.onAuthed?.();
    navigate("/app", { replace: true });
  };

  const submit = async () => {
    const auth = (await getAuth())?.auth;
    if (!auth) return finishAuth();
    setError("");
    setBusy(true);
    try {
      const login = { email: email().trim(), password: password() };
      if (props.mode === "login") {
        const { error } = await auth.signInWithPassword(login);
        if (error) return void setError(explain(error));
        finishAuth();
      } else if (props.mode === "signup") {
        const { data, error } = await auth.signUp({ ...login, options: { emailRedirectTo: `${location.origin}/app` } });
        if (error) return void setError(explain(error));
        if (data.session) finishAuth();
        else setSent(`We sent a link to ${login.email}. Open it to finish.`);
      } else if (props.mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(login.email, { redirectTo: `${location.origin}/reset` });
        if (error) return void setError(explain(error));
        setSent(`If ${login.email} has an account, a link is on its way.`);
      } else {
        const { error } = await auth.updateUser({ password: login.password });
        if (error) return void setError(explain(error));
        finishAuth();
      }
    } catch {
      setError("I could not reach the login service. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };
  const openReviewer = async () => {
    setError("");
    setBusy(true);
    try {
      const auth = (await getAuth())?.auth;
      const login = await reviewerLogin();
      if (!auth || !login) return void setError("The reviewer account is not available. Please create an account.");
      const { error } = await auth.signInWithPassword(login);
      if (error) return void setError(error.code === "invalid_credentials" ? "The reviewer account is not available. Please create an account." : explain(error));
      finishAuth();
    } catch {
      setError("I could not reach the login service. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };
  const google = async () => {
    const result = await (await getAuth())?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/app` } });
    if (result?.error) setError(explain(result.error));
  };

  return (
    <div class="grid min-h-dvh bg-background text-sm lg:grid-cols-2">
      <div class="flex flex-col px-6 py-5">
        <Link href="/" class="self-start"><Logo class="h-8" /></Link>
        <main class="m-auto w-full max-w-sm py-10">
          <h1 class="text-2xl font-semibold tracking-[-0.025em]">{text().title}</h1>
          <p class="mt-1.5 text-muted-foreground">{text().text}</p>
          <Loading>
            <Show when={reviewer() && !sent() && (props.mode === "login" || props.mode === "signup")}>
              <section class="mt-6 rounded-2xl border bg-muted/40 p-4">
                <h2 class="font-medium">Reviewing for BuildSprint 2026?</h2>
                <p class="mt-1 text-muted-foreground">Open the shared account. You do not need to register.</p>
                <Button type="button" size="lg" class="mt-3 w-full rounded-xl" disabled={busy()} onClick={() => void openReviewer()}>Open reviewer account</Button>
              </section>
            </Show>
          </Loading>
          <Show
            when={!sent()}
            fallback={<Alert class="mt-6 rounded-2xl"><AlertDescription>{sent()}</AlertDescription></Alert>}
          >
            <form
              class="mt-7"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <FieldGroup>
                <Show when={props.google && (props.mode === "login" || props.mode === "signup")}>
                  <Button type="button" variant="outline" size="lg" class="rounded-xl" onClick={() => void google()}>Continue with Google</Button>
                </Show>
                <Show when={props.mode !== "reset"}>
                  <Field>
                    <FieldLabel for="email">Email</FieldLabel>
                    <Input id="email" type="email" autocomplete="email" required value={email()} onValueChange={(value) => setEmail(value)} />
                  </Field>
                </Show>
                <Show when={props.mode !== "forgot"}>
                  <Field>
                    <FieldLabel for="password">Password</FieldLabel>
                    <Input
                      id="password"
                      type="password"
                      autocomplete={props.mode === "login" ? "current-password" : "new-password"}
                      required
                      minlength={props.mode === "login" ? 1 : 8}
                      value={password()}
                      onValueChange={(value) => setPassword(value)}
                    />
                    <Show when={props.mode === "signup"}>
                      <FieldDescription>At least 8 characters.</FieldDescription>
                    </Show>
                    <Show when={props.mode === "login"}>
                      <FieldDescription><Link href="/forgot" class="hover:text-foreground">Forgot your password?</Link></FieldDescription>
                    </Show>
                  </Field>
                </Show>
                <Show when={error()}>
                  <p role="alert" class="text-destructive">{error()}</p>
                </Show>
                <Button type="submit" size="lg" class="rounded-xl" disabled={busy()}>{busy() ? "One moment" : text().button}</Button>
              </FieldGroup>
            </form>
          </Show>
          <p class="mt-6 text-muted-foreground">
            {props.mode === "signup" ? "Have an account? " : props.mode === "login" ? "New here? " : ""}
            <Link class="font-medium text-foreground underline underline-offset-4" href={props.mode === "login" ? "/signup" : "/login"}>
              {props.mode === "login" ? "Create an account" : props.mode === "signup" ? "Log in" : "Back to log in"}
            </Link>
          </p>
          <Show when={props.mode === "signup"}>
            <p class="mt-3 text-xs text-muted-foreground">
              By creating an account you accept the <Link class="underline underline-offset-4" href="/terms">terms</Link> and the <Link class="underline underline-offset-4" href="/privacy">privacy page</Link>.
            </p>
          </Show>
        </main>
      </div>
      <aside class="hidden place-items-center bg-sidebar p-12 lg:grid">
        <img src="/ads/flowers-2.webp" width="900" height="1125" alt="An example ad made with AdsEdit" class="w-full max-w-sm rounded-2xl shadow-xl ring-1 ring-black/5" />
      </aside>
    </div>
  );
}
