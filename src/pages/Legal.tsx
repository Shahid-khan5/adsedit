import { For, Show } from "solid-js";
import { contact, Footer } from "~/components/Footer";
import { SiteNav } from "~/components/SiteNav";

type Section = readonly [title: string, ...text: string[]];

// Each line describes what the code does today. Change it when the code changes.
const privacy: Section[] = [
  ["What we store", "Your email address, your name if you add it, and a protected form of your password. Your projects, your messages, the website pages you ask us to read, the files and ad reports you add, and the ads, pictures and voices made for you."],
  ["Who works with your data", "Google Cloud runs the app. Google's Gemini models read your messages, files and website text to make the ads. Supabase stores your account, projects and chats."],
  ["Accounts you connect", "If you connect ElevenLabs or Higgsfield, we store the access key they give us in encrypted form. Your requests to them go to that company, under its own rules. You can disconnect at any time."],
  ["Cookies", "We use one cookie to recognise your browser for 30 days, one to remember if the sidebar is open, and a short one while you connect an account. Your browser also stores your login. We use no advertising or tracking cookies."],
  ["Limits", "We count requests per account and internet address, so one person cannot use up the service. These counts are kept in memory for up to a day. Google's server logs also record requests."],
  ["Deleting your data", "You can delete a project in the sidebar, or your whole account under Your account. This removes your login, projects, ads and connected accounts. The text of old chats can stay in our database until we remove it by hand."],
];
const terms: Section[] = [
  ["What AdsEdit is", "AdsEdit makes ads with AI. It is a test version. It can stop, change or lose data, so download the ads you want to keep."],
  ["Check before you post", "AI makes mistakes. Read each ad before you use it. You are responsible for what you publish, and for following the law and the rules of Facebook, Instagram or any other place you post it."],
  ["What you give us", "Only use websites, names, logos and pictures that you have the right to use. You allow us to process them to make your ads."],
  ["Your ads", "We do not claim any rights in the ads made for you. AI can make similar results for other people, so we cannot promise that an ad is unique."],
  ["Not allowed", "Do not make ads that are illegal, false, hateful, or that pretend to be someone else. Do not try to break the service or get around its limits. We can close accounts that do."],
  ["Price", "AdsEdit is free during the test, with a daily limit. Services you connect, such as ElevenLabs, can use your own credits there. AdsEdit asks before it spends them."],
  ["No guarantee", "We do not promise that the ads will bring sales, or that the service will always work."],
];

export function Legal(props: { page: "privacy" | "terms" }) {
  const isPrivacy = () => props.page === "privacy";
  return (
    <div class="flex min-h-dvh flex-col bg-background text-base text-foreground">
      <SiteNav />
      <main class="mx-auto w-full max-w-[1280px] flex-1 px-6 pt-16 pb-24 sm:pt-20">
        <div class="grid gap-12 lg:grid-cols-[0.75fr_1.45fr]">
          <div>
            <h1 class="text-4xl font-semibold tracking-[-0.04em] text-white sm:text-5xl">{isPrivacy() ? "Privacy" : "Terms"}</h1>
            <p class="mt-3 text-sm text-muted-foreground">Last changed on 27 December 2026.</p>
          </div>
          <div class="divide-y divide-white/8 border-y border-white/8">
            <For each={isPrivacy() ? privacy : terms}>
              {([title, ...text]) => (
                <section class="py-7">
                  <h2 class="text-lg font-semibold tracking-tight text-white">{title}</h2>
                  <For each={text}>{(line) => <p class="mt-2 leading-relaxed text-muted-foreground">{line}</p>}</For>
                </section>
              )}
            </For>
            <Show when={contact}>
              <section class="py-7">
                <h2 class="text-lg font-semibold tracking-tight text-white">Contact</h2>
                <p class="mt-2 text-muted-foreground">Write to <a class="text-foreground underline underline-offset-4" href={`mailto:${contact}`}>{contact}</a>.</p>
              </section>
            </Show>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
