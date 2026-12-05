const LAYERS = [
  { n: 1, title: "Your OAuth app", where: "At the provider", text: "Registered once by you. Holds your client ID and secret, your redirect URI, the permissions you ask for, and its review status. This is where approval takes time." },
  { n: 2, title: "Your Composio auth config", where: "In Composio", text: "Tells Composio which OAuth app to use: Composio's managed app, or your own from layer 1." },
  { n: 3, title: "Your users' connections", where: "Each of your users", text: "Each user approves access once. They see the name of the app from layer 1 on the consent screen." },
];

export function OAuthExplainer() {
  return (
    <section aria-labelledby="explainer-h" className="rounded-2xl border border-zinc-200 bg-white p-6">
      <h2 id="explainer-h" className="text-lg font-semibold tracking-tight">What&apos;s an OAuth app, and why might you need one?</h2>
      <p className="mt-1 text-sm text-zinc-600">
        For your agent to act in someone&apos;s Gmail or Slack, that person has to approve access through an OAuth app. Composio already runs managed apps for many providers. You need your own when you want your name on the consent screen, custom permissions, or higher limits, and some providers make you pass a review first.
      </p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {LAYERS.map((l) => (
          <li key={l.n} className="rounded-xl bg-zinc-50 p-4 text-sm">
            <p className="text-xs text-zinc-500">{l.n}. {l.where}</p>
            <p className="font-medium text-zinc-900">{l.title}</p>
            <p className="mt-1 text-zinc-600">{l.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
