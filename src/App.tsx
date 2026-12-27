import { createSignal, For, onSettled, Show, untrack } from "solid-js";
import { Logo } from "~/components/Logo";
import { MoonIcon, MoreIcon, PlugIcon, SearchIcon, SquarePenIcon, SunIcon, UpDownIcon } from "~/components/icons";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "~/components/ui/sidebar";
import { Spinner } from "~/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import type { SavedProject } from "../agent/lib/store";
import { AdCard } from "./ads/AdCard";
import { Account, type AccountTab, type Person } from "./Account";
import { getAuth, takeFirst, type First } from "./auth";
import { Chat } from "./Chat";
import { ResultsPage } from "./ResultsPage";
import { Connections } from "./Connections";
import { removeCachedChat } from "./chat-cache";
import { continueProject, loadProjects, removeProject } from "./chats";
import { Link, navigate } from "./router";

/** What the main area shows. gone: the chat ended, but its ads are saved. */
type View = { kind: "chat"; id: string | undefined; first?: First } | { kind: "opening" } | { kind: "gone"; id: string };

const resultsInAddress = () => /^\/app\/[^/]+\/results\/?$/.test(location.pathname);
const idInAddress = () => /^\/app\/([^/]+)/.exec(location.pathname)?.[1];

function ageOf(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

function Projects(props: {
  items: SavedProject[] | undefined;
  query: string;
  failed: boolean;
  onRetry: () => void;
  active: string | undefined;
  onOpen: (id: string) => void;
  onRemove: (project: SavedProject) => void;
}) {
  const filtered = () => {
    const q = props.query.trim().toLowerCase();
    const list = props.items ?? [];
    return q ? list.filter((p) => p.title.toLowerCase().includes(q)) : list;
  };
  return (
    <SidebarGroup class="px-2 py-1">
      <SidebarGroupContent>
        <SidebarMenu class="gap-0.5">
          <For
            each={filtered()}
            keyed={(project) => project.id}
            fallback={
              <li class="px-2.5 py-2 text-[13px] text-muted-foreground">
                {props.items ? (props.query.trim() ? "No matching projects." : "No projects yet.") : props.failed ? "Could not load projects." : "Loading..."}
                <Show when={!props.items && props.failed}>
                  {" "}
                  <button type="button" class="font-medium text-foreground underline underline-offset-4" onClick={props.onRetry}>Try again</button>
                </Show>
              </li>
            }
          >
            {(project) => (
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={project().id === props.active}
                  class="h-auto flex-col items-stretch gap-0.5 rounded-xl px-2.5 py-2 text-left transition-colors data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                  onClick={() => props.onOpen(project().id)}
                >
                  <div class="flex w-full items-center gap-2 pr-4">
                    <span
                      class="size-1.5 shrink-0 rounded-full"
                      style={{ background: project().colours[0] ?? "var(--muted-foreground)" }}
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1 truncate text-[13.5px] font-medium">{project().title}</span>
                    <span class="shrink-0 text-[11px] text-muted-foreground/75 tabular-nums group-hover/menu-item:opacity-0">
                      {ageOf(project().createdAt)}
                    </span>
                  </div>
                  <span class="pl-3.5 text-[11.5px] text-muted-foreground">
                    {project().ads.length ? `${project().ads.length} ${project().ads.length === 1 ? "ad" : "ads"}` : "Draft"}
                  </span>
                </SidebarMenuButton>
                <DropdownMenu>
                  <DropdownMenuTrigger render={(trigger) => <SidebarMenuAction {...trigger} showOnHover aria-label={`More for ${project().title}`}><MoreIcon /></SidebarMenuAction>} />
                  <DropdownMenuContent class="rounded-xl">
                    <DropdownMenuItem onSelect={() => props.onRemove(project())}>Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            )}
          </For>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function Frame(props: { person: Person | undefined; onLoggedOut?: (() => void) | undefined }) {
  const [name, setName] = createSignal(untrack(() => props.person?.name ?? ""));
  const [account, setAccount] = createSignal<AccountTab>();
  const [query, setQuery] = createSignal("");
  const [dark, setDark] = createSignal(document.documentElement.classList.contains("dark"));
  const { isMobile, setOpenMobile } = useSidebar();
  const [projects, setProjects] = createSignal<SavedProject[]>();
  const [active, setActive] = createSignal<string>();
  const [view, setView] = createSignal<View>({ kind: "opening" });
  const [page, setPage] = createSignal(resultsInAddress() ? "results" : "chat");
  const [ask, setAsk] = createSignal<{ text: string }>();
  const [removing, setRemoving] = createSignal<SavedProject>();

  const toggleTheme = () => {
    const next = !untrack(dark);
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("adsedit:theme", next ? "dark" : "light"); } catch {}
  };

  // Back from the sign-in at another service.
  const returned = new URLSearchParams(location.search);
  const [connections, setConnections] = createSignal(returned.has("connected") || returned.has("problem"));
  const problem = returned.get("problem");
  const [problemOpen, setProblemOpen] = createSignal(problem !== null);
  if (returned.size) history.replaceState(null, "", location.pathname);

  const [failed, setFailed] = createSignal(false);
  const refresh = () =>
    void loadProjects().then((found) => {
      setFailed(!found);
      if (found) setProjects(found);
    });

  const show = async (id: string | undefined) => {
    if (untrack(isMobile)) setOpenMobile(false);
    setActive(id);
    setAsk(undefined);
    if (!id) {
      setView({ kind: "opening" });
      const first = await takeFirst();
      if (untrack(active) === undefined) setView({ kind: "chat", id, first });
      return;
    }
    setView({ kind: "chat", id });
  };

  const reopen = async (id: string) => {
    if (untrack(active) !== id) return;
    removeCachedChat(id);
    setView({ kind: "opening" });
    const nextId = await continueProject(id);
    if (untrack(active) !== id) return;
    if (nextId) {
      setActive(nextId);
      history.replaceState(null, "", `/app/${nextId}${untrack(page) === "results" ? "/results" : ""}`);
      refresh();
      setView({ kind: "chat", id: nextId });
      return;
    }
    setView({ kind: "gone", id });
  };

  const open = (id?: string) => {
    history.pushState(null, "", id ? `/app/${id}` : "/app");
    setPage("chat");
    void show(id);
  };

  const turnTo = (next: string) => {
    if (next === untrack(page)) return;
    history.pushState(null, "", `/app/${untrack(active)}${next === "results" ? "/results" : ""}`);
    setPage(next);
  };

  onSettled(() => {
    refresh();
    void show(idInAddress());
    const back = () => {
      setPage(resultsInAddress() ? "results" : "chat");
      if (idInAddress() !== untrack(active)) void show(idInAddress());
    };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  });

  const named = (id: string) => {
    if (untrack(active) === id) return;
    setActive(id);
    history.replaceState(null, "", `/app/${id}`);
  };

  const remove = async () => {
    const project = untrack(removing);
    setRemoving(undefined);
    if (!project || !(await removeProject(project.id))) return;
    removeCachedChat(project.id);
    refresh();
    if (untrack(active) === project.id) open();
  };

  const logOut = async () => {
    await (await getAuth())?.auth.signOut({ scope: "local" });
    props.onLoggedOut?.();
    navigate("/", { replace: true });
  };

  const project = () => projects()?.find((found) => found.id === active());
  const title = () => project()?.title ?? "New project";
  const onResults = () => page() === "results" && project() !== undefined;

  return (
    <>
      <Sidebar variant="inset">
        <SidebarHeader class="gap-2.5 px-2.5 pt-3 pb-2">
          <div class="flex items-center justify-between gap-2 px-1">
            <Link href="/" class="inline-flex items-center transition-opacity hover:opacity-85"><Logo class="h-6" /></Link>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="New project"
              title="New project"
              class="rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              onClick={() => open()}
            >
              <SquarePenIcon class="size-4" />
            </Button>
          </div>
          <InputGroup class="h-8.5 rounded-lg border-sidebar-border bg-background/60">
            <InputGroupAddon><SearchIcon class="size-3.5 text-muted-foreground" /></InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Search projects"
              placeholder="Search"
              class="text-[13px]"
              value={query()}
              onValueChange={(value: string) => setQuery(value)}
            />
          </InputGroup>
        </SidebarHeader>

        <SidebarContent>
          <Projects items={projects()} query={query()} failed={failed()} onRetry={refresh} active={active()} onOpen={open} onRemove={setRemoving} />
        </SidebarContent>

        <SidebarSeparator />

        <SidebarFooter class="gap-1.5 px-2 py-2">
          <div class="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              class="h-8.5 flex-1 justify-start gap-2 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              onClick={() => setConnections(true)}
            >
              <PlugIcon class="size-4" />
              <span>Connections</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={dark() ? "Switch to light mode" : "Switch to dark mode"}
              title={dark() ? "Light mode" : "Dark mode"}
              class="rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              onClick={toggleTheme}
            >
              <Show when={dark()} fallback={<MoonIcon class="size-4" />}><SunIcon class="size-4" /></Show>
            </Button>
          </div>

          <Show when={props.person}>
            {(person) => (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={(trigger) => (
                    <Button {...trigger} variant="ghost" aria-label="Your account" class="h-11 w-full justify-start gap-2.5 rounded-lg px-2 hover:bg-sidebar-accent">
                      <span class="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground uppercase">
                        {(name() || person().email)[0]}
                      </span>
                      <span class="min-w-0 flex-1 text-left leading-tight">
                        <Show when={name()}><span class="block truncate text-[12.5px] font-medium">{name()}</span></Show>
                        <span class="block truncate text-[11.5px] font-normal text-muted-foreground">{person().email}</span>
                      </span>
                      <UpDownIcon class="size-3.5 text-muted-foreground" />
                    </Button>
                  )}
                />
                <DropdownMenuContent class="w-56 rounded-xl">
                  <DropdownMenuItem onSelect={() => setAccount("profile")}>Your account</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setAccount("password")}>Change password</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void logOut()}>Log out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </Show>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset class="min-h-0 min-w-0 overflow-hidden border border-border/60 bg-background text-[15px] text-foreground">
        <header class="flex h-13 shrink-0 items-center gap-2.5 border-b border-border/60 bg-background/85 px-3.5 backdrop-blur-md">
          <SidebarTrigger class="rounded-lg text-muted-foreground hover:text-foreground" />
          <span class="min-w-0 truncate text-[13.5px] font-medium tracking-[-0.01em]">{title()}</span>
          <Show when={project()?.ads.length}>
            <Tabs value={page()} onValueChange={(value) => turnTo(String(value))} class="ml-auto">
              <TabsList class="h-8 rounded-lg p-0.5">
                <TabsTrigger value="chat" class="rounded-md px-3 text-[12.5px]">Chat</TabsTrigger>
                <TabsTrigger value="results" class="rounded-md px-3 text-[12.5px]">Results</TabsTrigger>
              </TabsList>
            </Tabs>
          </Show>
        </header>

        <Show when={onResults() && project()?.id} keyed>
          {(_id) => <ResultsPage project={project()!} canChat={view().kind === "chat"} onAsk={(text) => { turnTo("chat"); setAsk({ text }); }} onSaved={refresh} />}
        </Show>

        <div class={["flex min-h-0 flex-1 flex-col", { hidden: onResults() }]}>
          <Show when={view()} keyed>
            {(now) =>
              now.kind === "chat" ? (
                <Chat id={now.id} first={now.first} signedIn={props.person !== undefined} ask={ask()} savedAds={project()?.ads} onSession={named} onSaved={refresh} onGone={(goneId) => void reopen(goneId)} />
              ) : now.kind === "opening" ? (
                <p class="m-auto flex items-center gap-2 pb-[12vh] text-muted-foreground"><Spinner /> Opening</p>
              ) : (
                <div class="mx-auto w-full max-w-3xl overflow-y-auto px-4 py-8">
                  <p class="text-muted-foreground">We could not reconnect to this chat right now. Your ads are still here.</p>
                  <div class="grid grid-cols-2 gap-4 py-6 sm:grid-cols-3">
                    <For each={projects()?.find((project) => project.id === now.id)?.ads ?? []}>{(ad) => <AdCard ad={ad} />}</For>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <Button onClick={() => void reopen(now.id)}>Continue this project</Button>
                    <Button variant="outline" onClick={() => open()}>Start a new project</Button>
                  </div>
                </div>
              )
            }
          </Show>
        </div>
      </SidebarInset>

      <Show when={props.person}>
        {(person) => <Account person={{ email: person().email, name: name() }} tab={account()} onTab={setAccount} onName={setName} />}
      </Show>
      <Connections open={connections()} onOpenChange={setConnections} />
      <AlertDialog open={problemOpen()} onOpenChange={setProblemOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>The connection did not work</AlertDialogTitle>
            <AlertDialogDescription>{problem}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Close</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={removing() !== undefined} onOpenChange={(isOpen) => !isOpen && setRemoving(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing()?.title}?</AlertDialogTitle>
            <AlertDialogDescription>The project and its {removing()?.ads.length ?? 0} ads are deleted. You cannot undo this.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void remove()}>Delete</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function App(props: { person: Person | undefined; onLoggedOut?: (() => void) | undefined }) {
  return (
    <SidebarProvider class="h-dvh min-h-0">
      <Frame person={props.person} onLoggedOut={props.onLoggedOut} />
    </SidebarProvider>
  );
}
