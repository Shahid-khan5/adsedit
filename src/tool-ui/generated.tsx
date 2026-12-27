import type { Spec } from "@json-render/core";
import { Dynamic, type JSX } from "@solidjs/web";
import { For, Show, type Component } from "solid-js";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Progress } from "~/components/ui/progress";
import { Separator } from "~/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import type { ComponentName } from "../../agent/lib/ui-catalog";

type Tone = "neutral" | "good" | "warning" | "bad";
type Block<P> = Component<{ p: P; children?: JSX.Element }>;

export const toneClass: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  good: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  bad: "bg-destructive/10 text-destructive",
};

export const Stat: Block<{ label: string; value: string; note?: string | null }> = (props) => (
  <Card size="sm">
    <CardHeader>
      <CardDescription>{props.p.label}</CardDescription>
      <CardTitle class="text-lg font-semibold tabular-nums">{props.p.value}</CardTitle>
      <Show when={props.p.note}>
        <CardDescription class="text-xs">{props.p.note}</CardDescription>
      </Show>
    </CardHeader>
  </Card>
);

export const Share: Block<{ label: string; percent: number; value: string }> = (props) => (
  <div class="flex flex-col gap-1.5">
    <div class="flex justify-between gap-3">
      <span>{props.p.label}</span>
      <span class="font-medium tabular-nums">{props.p.value}</span>
    </div>
    <Progress value={props.p.percent} aria-label={props.p.label} />
  </div>
);

export const DataTable: Block<{ columns: string[]; rows: string[][] }> = (props) => (
  <Table>
    <TableHeader>
      <TableRow>
        <For each={props.p.columns}>
          {(name, i) => <TableHead class={i() ? "text-right" : "pl-0"}>{name}</TableHead>}
        </For>
      </TableRow>
    </TableHeader>
    <TableBody>
      <For each={props.p.rows}>
        {(row) => (
          <TableRow>
            <For each={row}>
              {(cell, i) => (
                <TableCell class={i() ? "text-right tabular-nums" : "pl-0 font-medium whitespace-normal"}>{cell}</TableCell>
              )}
            </For>
          </TableRow>
        )}
      </For>
    </TableBody>
  </Table>
);

// One solid-ui component for each name in the catalog.
const blocks = {
  Stack: (props) => <div class="flex w-full min-w-0 flex-col gap-3">{props.children}</div>,
  Grid: (props) => (
    <div class={["grid grid-cols-2 gap-3", { "sm:grid-cols-3": props.p.columns === 3, "sm:grid-cols-4": props.p.columns === 4 }]}>
      {props.children}
    </div>
  ),
  Card: (props) => (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{props.p.title}</CardTitle>
        <Show when={props.p.description}>
          <CardDescription>{props.p.description}</CardDescription>
        </Show>
      </CardHeader>
      <CardContent class="flex flex-col gap-3">{props.children}</CardContent>
    </Card>
  ),
  Stat,
  Text: (props) => <p class={{ "text-muted-foreground": props.p.muted }}>{props.p.text}</p>,
  Badge: (props) => <Badge class={toneClass[props.p.tone as Tone]}>{props.p.text}</Badge>,
  Progress: Share,
  Table: DataTable,
  Alert: (props) => (
    <Alert variant={props.p.tone === "bad" ? "destructive" : "default"}>
      <AlertTitle>{props.p.title}</AlertTitle>
      <AlertDescription>{props.p.text}</AlertDescription>
    </Alert>
  ),
  Separator: () => <Separator />,
  // The server has already checked every element against the catalog.
} satisfies Record<ComponentName, Block<any>>;

function Element(props: { spec: Spec; id: string }) {
  const element = () => props.spec.elements[props.id];
  return (
    <Show when={element()}>
      {(found) => (
        <Dynamic component={blocks[found().type as ComponentName] as Block<any>} p={found().props}>
          <For each={found().children ?? []}>{(id) => <Element spec={props.spec} id={id} />}</For>
        </Dynamic>
      )}
    </Show>
  );
}

export function GeneratedUI(props: { spec: Spec }) {
  return <Element spec={props.spec} id={props.spec.root} />;
}
