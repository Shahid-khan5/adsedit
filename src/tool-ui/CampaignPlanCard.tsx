import { createSignal, For, Show } from "solid-js";
import { CheckIcon, XIcon } from "~/components/icons";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import type { CampaignPlan } from "../../agent/lib/campaign-plan";
import type { ToolProps } from "./parts";

const eur = (n: number) => `€${n.toFixed(2).replace(/\.00$/, "")}`;

/** Renders the deterministic campaign plan card with Approve and Refuse (+ reason) controls. */
export function CampaignPlanCard(props: {
  plan: CampaignPlan;
  interactionId?: string | undefined;
  busy: boolean;
  respond: ToolProps["respond"];
}) {
  const [refusing, setRefusing] = createSignal(false);
  const [reason, setReason] = createSignal("");

  const submitRefusal = (event: Event) => {
    event.preventDefault();
    if (!props.interactionId) return;
    const text = reason().trim();
    props.respond(props.interactionId, "refuse", text || undefined);
    setRefusing(false);
    setReason("");
  };

  const canDecide = () => Boolean(props.interactionId) && props.plan.status === "pending";

  return (
    <Card class="overflow-hidden rounded-2xl border border-border/80 bg-card/85 shadow-sm" data-testid="campaign-plan-card">
      <CardHeader class="gap-2 pb-3">
        <div class="flex flex-wrap items-center gap-2">
          <CardTitle class="text-lg font-semibold tracking-[-0.02em]">
            Campaign plan{props.plan.version > 1 ? ` (v${props.plan.version})` : ""} — {props.plan.businessName}
          </CardTitle>
          <Show when={props.plan.exampleData}>
            <Badge variant="outline" class="border-amber-500/40 bg-amber-500/10 text-amber-400">
              Example data
            </Badge>
          </Show>
          <Show when={props.plan.status === "approved"}>
            <Badge class="bg-success/15 text-success">Approved</Badge>
          </Show>
          <Show when={props.plan.status === "refused"}>
            <Badge variant="destructive">Refused</Badge>
          </Show>
        </div>
        <CardDescription class="text-[13px] leading-relaxed">
          Linked {props.plan.linked.customers} customers, {props.plan.linked.orders} orders, and {props.plan.linked.offers} offers by ID ({props.plan.channels} · Ads in {props.plan.adLanguage}
          <Show when={props.plan.deadline}> · Last order {props.plan.deadline}</Show>).
        </CardDescription>
      </CardHeader>

      <CardContent class="flex flex-col gap-5 pt-0 text-[13.5px]">
        <Show when={props.plan.changes.length > 0}>
          <div class="rounded-xl border border-primary/30 bg-primary/8 px-3.5 py-2.5">
            <p class="text-xs font-semibold tracking-wide text-primary uppercase">What changed</p>
            <ul class="mt-1.5 flex flex-col gap-1 text-[13px] text-foreground">
              <For each={props.plan.changes}>{(change) => <li>• {change}</li>}</For>
            </ul>
          </div>
        </Show>

        {/* 1. Limit checks */}
        <section class="flex flex-col gap-2">
          <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Limit checks</h4>
          <div class="grid gap-2.5 sm:grid-cols-3">
            <For each={props.plan.checks}>
              {(check) => (
                <div class="flex flex-col gap-1 rounded-xl border border-border/70 bg-background/60 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-muted-foreground">{check.label}</span>
                    <span class={["inline-flex items-center gap-1 text-xs font-semibold", check.ok ? "text-success" : "text-destructive"]}>
                      <Show when={check.ok} fallback={<XIcon class="size-3.5" />}><CheckIcon class="size-3.5" /></Show>
                      {check.ok ? "OK" : "Over limit"}
                    </span>
                  </div>
                  <p class="text-[14px] font-semibold text-foreground tabular-nums">{check.actual}</p>
                  <p class="text-[11.5px] text-muted-foreground">{check.limit} · {check.note}</p>
                </div>
              )}
            </For>
          </div>
        </section>

        <Separator />

        {/* 2. 3 Customer groups */}
        <section class="flex flex-col gap-2.5">
          <div>
            <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">3 Customer groups</h4>
            <p class="mt-1 text-[13px] leading-relaxed text-foreground">{props.plan.targetWhy}</p>
          </div>
          <div class="overflow-x-auto rounded-xl border border-border/70 bg-background/50">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Group</TableHead>
                  <TableHead class="text-right">Customers</TableHead>
                  <TableHead class="text-right">Orders</TableHead>
                  <TableHead class="text-right">Revenue</TableHead>
                  <TableHead class="text-right">Margin</TableHead>
                  <TableHead class="text-right">Ad spend</TableHead>
                  <TableHead class="text-right">Profit after ads</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <For each={props.plan.groups}>
                  {(group) => (
                    <TableRow class={group.target ? "bg-primary/6" : ""}>
                      <TableCell class="font-medium whitespace-normal">
                        <div class="flex items-center gap-2">
                          <span>{group.name}</span>
                          <Show when={group.target}>
                            <Badge variant="secondary" class="text-[10.5px]">Target</Badge>
                          </Show>
                        </div>
                      </TableCell>
                      <TableCell class="text-right tabular-nums">{group.customers}</TableCell>
                      <TableCell class="text-right tabular-nums">{group.orders}</TableCell>
                      <TableCell class="text-right tabular-nums">{eur(group.revenueEur)}</TableCell>
                      <TableCell class="text-right tabular-nums">{group.marginPercent}%</TableCell>
                      <TableCell class="text-right tabular-nums">{eur(group.adSpendEur)}</TableCell>
                      <TableCell class="text-right font-semibold tabular-nums">
                        {eur(group.profitAfterAdsEur)}
                        <span class="block text-[11px] font-normal text-muted-foreground">{eur(group.profitAfterAdsPerCustomerEur)}/cust</span>
                      </TableCell>
                    </TableRow>
                  )}
                </For>
              </TableBody>
            </Table>
          </div>
        </section>

        <Separator />

        {/* 3. 2 Campaign plans compared */}
        <section class="flex flex-col gap-2.5">
          <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">2 Campaign plans compared</h4>
          <div class="grid gap-3 md:grid-cols-2">
            <For each={props.plan.plans}>
              {(option) => (
                <div
                  class={[
                    "flex flex-col gap-2 rounded-xl border p-3.5",
                    option.winner ? "border-primary/50 bg-primary/6" : "border-border/70 bg-background/50",
                  ]}
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[14px] font-semibold text-foreground">{option.name}</span>
                    <Badge variant={option.winner ? "default" : "outline"} class="shrink-0 text-[11px]">
                      {option.winner ? "Chosen" : "Not chosen"}
                    </Badge>
                  </div>
                  <p class="text-xs text-muted-foreground">
                    Target: <span class="font-medium text-foreground">{option.groupName}</span> · {option.product} ({eur(option.priceAfterDiscountEur)}, {option.discountPercent}% off, {option.marginPercent}% margin)
                  </p>
                  <p class="text-xs text-muted-foreground">
                    Budget: <span class="font-medium text-foreground">{eur(option.totalBudgetEur)}</span> over {option.days} days ({eur(option.dailyBudgetEur)}/day)
                  </p>
                  <p class="text-[12.5px] leading-relaxed text-foreground/90">{option.why}</p>
                </div>
              )}
            </For>
          </div>
          <p class="text-[12.5px] leading-relaxed text-muted-foreground">
            <strong class="font-medium text-foreground">Why the other plan lost:</strong> {props.plan.loserWhy}
          </p>
          <Show when={props.plan.disqualifiedOffers.length > 0}>
            <div class="rounded-xl border border-destructive/25 bg-destructive/6 px-3 py-2 text-xs text-muted-foreground">
              <strong class="font-medium text-foreground">Excluded offers:</strong>{" "}
              <For each={props.plan.disqualifiedOffers}>
                {(bad, i) => (
                  <>
                    {i() > 0 ? " " : ""}
                    {bad.offerId} ({bad.offer}, {bad.discountPercent}% off) — {bad.reason}
                  </>
                )}
              </For>
            </div>
          </Show>
        </section>

        {/* 4. Data gaps */}
        <Show when={props.plan.unknowns.length > 0}>
          <div class="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 text-xs text-muted-foreground">
            <p class="font-medium text-foreground">What the files cannot answer</p>
            <ul class="mt-1 flex flex-col gap-0.5">
              <For each={props.plan.unknowns}>{(gap) => <li>• {gap}</li>}</For>
            </ul>
          </div>
        </Show>

        {/* 5. Refusal reason recorded */}
        <Show when={props.plan.status === "refused" && props.plan.refusalReason}>
          <p class="rounded-xl border border-destructive/25 bg-destructive/8 px-3 py-2 text-[13px] text-foreground">
            <strong class="font-medium">Refusal reason:</strong> {props.plan.refusalReason}
          </p>
        </Show>

        {/* 6. Approve / Refuse actions */}
        <Show when={canDecide()}>
          <div class="flex flex-col gap-2.5 border-t border-border/70 pt-3">
            <Show
              when={refusing()}
              fallback={
                <div class="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    class="rounded-xl"
                    onClick={() => props.respond(props.interactionId!, "approve")}
                  >
                    Approve plan
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    class="rounded-xl"
                    onClick={() => setRefusing(true)}
                  >
                    Refuse
                  </Button>
                  <span class="text-xs text-muted-foreground">No ads are made until you approve.</span>
                </div>
              }
            >
              <form class="flex flex-col gap-2 sm:flex-row" onSubmit={submitRefusal}>
                <Input
                  aria-label="Reason for refusing"
                  placeholder="Why refuse? e.g. Max 15% discount and 400 EUR budget"
                  value={reason()}
                  onValueChange={(value: string) => setReason(value)}
                  class="flex-1"
                />
                <div class="flex gap-2">
                  <Button type="submit" variant="destructive" size="sm" class="h-8 rounded-lg">
                    Send refusal
                  </Button>
                  <Button type="button" variant="ghost" size="sm" class="h-8 rounded-lg" onClick={() => setRefusing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </Show>
          </div>
        </Show>
      </CardContent>
    </Card>
  );
}
