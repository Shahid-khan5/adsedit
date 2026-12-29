import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, Loading, Show, untrack } from "solid-js";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { explain, getAuth, reviewerLogin } from "./auth";
import { deleteAccount } from "./chats";

export type AccountTab = "profile" | "password" | "security";
export type Person = { email: string; name: string };

/** One form with a button, a busy state and one line for the result. */
function Form(props: { button: string; danger?: boolean; onSubmit: () => Promise<string>; children?: JSX.Element }) {
  const [busy, setBusy] = createSignal(false);
  const [done, setDone] = createSignal("");
  const [error, setError] = createSignal("");
  const submit = async () => {
    setBusy(true);
    setDone("");
    setError("");
    try {
      setDone(await props.onSubmit());
    } catch (problem) {
      setError(explain(problem as { code?: string; message: string }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <FieldGroup>
        {props.children}
        <Show when={error()}><p role="alert" class="text-destructive">{error()}</p></Show>
        <Show when={done()}><p role="status" class="text-success">{done()}</p></Show>
        <Button type="submit" size="lg" class="self-start" variant={props.danger ? "destructive" : "default"} disabled={busy()}>{busy() ? "One moment" : props.button}</Button>
      </FieldGroup>
    </form>
  );
}

async function login() {
  const auth = (await getAuth())?.auth;
  if (!auth) throw new Error("Login is not set up on this server.");
  return auth;
}

/** Signs in again, so an open computer alone is not enough to change the account. */
async function prove(email: string, password: string) {
  const auth = await login();
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) throw error.code === "invalid_credentials" ? new Error("Your current password is wrong.") : error;
  return auth;
}

export function Account(props: { person: Person; tab: AccountTab | undefined; onTab: (tab: AccountTab | undefined) => void; onName: (name: string) => void }) {
  const [name, setName] = createSignal(untrack(() => props.person.name));
  const [current, setCurrent] = createSignal("");
  const [next, setNext] = createSignal("");
  const [again, setAgain] = createSignal("");
  const [last, setLast] = createSignal("");
  const reviewer = createMemo(() => reviewerLogin());
  /** Many people share this account, so nobody may change its password or delete it here. */
  const shared = () => reviewer()?.email === props.person.email;

  const saveName = async () => {
    const value = name().trim();
    const { error } = await (await login()).updateUser({ data: { name: value } });
    if (error) throw error;
    props.onName(value);
    return "Saved.";
  };
  const savePassword = async () => {
    if (next() !== again()) throw new Error("The two new passwords are not the same.");
    const auth = await prove(props.person.email, current());
    const { error } = await auth.updateUser({ password: next() });
    if (error) throw error;
    await auth.signOut({ scope: "others" });
    setCurrent("");
    setNext("");
    setAgain("");
    return "Your password is changed. Other devices are logged out.";
  };
  const logOutOthers = async () => {
    const { error } = await (await login()).signOut({ scope: "others" });
    if (error) throw error;
    return "All other devices are logged out.";
  };
  const remove = async () => {
    const auth = await prove(props.person.email, last());
    const problem = await deleteAccount();
    if (problem) throw new Error(problem);
    // The account is gone, so only this browser has something left to clear.
    await auth.signOut({ scope: "local" });
    location.assign("/");
    return "Your account is deleted.";
  };

  return (
    <Dialog open={props.tab !== undefined} onOpenChange={(open) => !open && props.onTab(undefined)}>
      <DialogContent class="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Your account</DialogTitle>
          <DialogDescription>{props.person.email}</DialogDescription>
        </DialogHeader>
        <Tabs value={props.tab ?? "profile"} onValueChange={(tab) => props.onTab(tab as AccountTab)}>
          <TabsList>
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>
          <TabsContent value="profile" class="pt-4">
            <Form button="Save" onSubmit={saveName}>
              <Field>
                <FieldLabel for="account-name">Name</FieldLabel>
                <Input id="account-name" autocomplete="name" maxlength={80} value={name()} onValueChange={(value) => setName(value)} />
              </Field>
              <Field>
                <FieldLabel for="account-email">Email</FieldLabel>
                <Input id="account-email" type="email" value={props.person.email} disabled />
                <FieldDescription>You log in with this address.</FieldDescription>
              </Field>
            </Form>
          </TabsContent>
          <TabsContent value="password" class="pt-4">
            <Loading><Show when={!shared()} fallback={<p class="text-muted-foreground">Reviewers share this account, so its password cannot be changed here.</p>}>
            <Form button="Change password" onSubmit={savePassword}>
              {/* Lets a password manager know which account this is. */}
              <input type="email" autocomplete="username" value={props.person.email} readonly hidden />
              <Field>
                <FieldLabel for="password-now">Current password</FieldLabel>
                <Input id="password-now" type="password" autocomplete="current-password" required value={current()} onValueChange={(value) => setCurrent(value)} />
                <FieldDescription><a href="/forgot">Forgot your password?</a></FieldDescription>
              </Field>
              <Field>
                <FieldLabel for="password-new">New password</FieldLabel>
                <Input id="password-new" type="password" autocomplete="new-password" required minlength={8} value={next()} onValueChange={(value) => setNext(value)} />
                <FieldDescription>At least 8 characters.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel for="password-again">New password again</FieldLabel>
                <Input id="password-again" type="password" autocomplete="new-password" required minlength={8} value={again()} onValueChange={(value) => setAgain(value)} />
              </Field>
            </Form>
            </Show></Loading>
          </TabsContent>
          <TabsContent value="security" class="flex flex-col gap-6 pt-4">
            <Loading><Show when={!shared()} fallback={<p class="text-muted-foreground">Reviewers share this account, so it cannot be deleted here.</p>}>
            <section class="flex flex-col gap-3">
              <div>
                <h3 class="font-medium">Other devices</h3>
                <p class="text-muted-foreground">Log out everywhere except here. It can take up to an hour on a device that is open now.</p>
              </div>
              <Form button="Log out other devices" onSubmit={logOutOthers} />
            </section>
            <section class="flex flex-col gap-3 border-t pt-6">
              <div>
                <h3 class="font-medium">Delete account</h3>
                <p class="text-muted-foreground">This deletes your login, projects, ads, files and connections. You cannot undo it.</p>
              </div>
              <Form button="Delete my account" danger onSubmit={remove}>
                <Field>
                  <FieldLabel for="password-delete">Your password</FieldLabel>
                  <Input id="password-delete" type="password" autocomplete="current-password" required value={last()} onValueChange={(value) => setLast(value)} />
                </Field>
              </Form>
            </section>
            </Show></Loading>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
