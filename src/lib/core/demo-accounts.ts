// DEMO ONLY: three made-up logins, one per role. They ship inside the app, so
// anyone can read them. They protect nothing and must never be used for anything
// real. ".invalid" is a reserved domain: no mail can reach these addresses.
export interface DemoAccount {
  label: string;
  email: string;
  password: string;
  personId: string; // the sample person who logs in
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: "Admin", email: "admin@start-hub.invalid", password: "demo-admin-2026", personId: "p-alex" },
  { label: "Member", email: "member@start-hub.invalid", password: "demo-member-2026", personId: "p-mika" },
  {
    label: "Participant",
    email: "participant@start-hub.invalid",
    password: "demo-participant-2026",
    personId: "p-toni",
  },
];

export function findAccount(email: string, password: string): DemoAccount | undefined {
  const wanted = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === wanted && a.password === password);
}
