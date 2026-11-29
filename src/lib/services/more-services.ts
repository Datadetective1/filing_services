/**
 * Filings Filewell offers nationwide through Registered Agents Inc. beyond the services with
 * their own online checkout (registered agent, annual report, formation, agent switch).
 *
 * Source: the signed Wholesale Service Agreement (Oct 29, 2026, section 3) and the provider's
 * Wholesale Rates sheet (revised Nov 2025). Every service here is one the provider files for
 * us at a fixed wholesale rate plus any state fee, in every state.
 *
 * These are ordered by request: the customer tells us what they need, we confirm the state's
 * fee for their state and business type, then email the exact total with a secure payment
 * link. Nothing is charged until they pay that link, and we file only after they do. This
 * keeps every total exact without guessing a state fee we haven't checked.
 */

export const MORE_SERVICE_SLUGS = [
  "amendment",
  "foreign-qualification",
  "dissolution",
  "reinstatement",
  "certificate-of-good-standing",
  "certified-copies",
  "ein",
  "s-corp-election",
  "nonprofit-formation",
  "apostille",
] as const;

export type MoreServiceSlug = (typeof MORE_SERVICE_SLUGS)[number];

export function isMoreServiceSlug(v: unknown): v is MoreServiceSlug {
  return typeof v === "string" && (MORE_SERVICE_SLUGS as readonly string[]).includes(v);
}

export interface MoreService {
  slug: MoreServiceSlug;
  /** Short name for cards and menus. */
  name: string;
  /** Page title (H1 and search title), without the brand. */
  title: string;
  /** One line under the name on cards. */
  short: string;
  /** Opening paragraph on the service page. */
  lede: string;
  /** Our service fee in cents. */
  feeCents: number;
  /** Shown after the price: "+ state fee", or null when there is no government fee. */
  feeSuffix: string | null;
  /** A second price where the service has one (EIN without a US SSN or ITIN). */
  altPrice?: { label: string; feeCents: number };
  /** What the provider charges us, in cents (for the admin economics note; never shown publicly). */
  wholesaleCents: number;
  /** Who it's for, as three short points. */
  forWhom: string[];
  /** What we need from the customer, shown next to the form. */
  needs: string[];
  /** Plain questions and answers for the page and its FAQ markup. */
  faq: { q: string; a: string }[];
  /** Asks for the business's current state of formation and entity type in the form. */
  asksEntity: boolean;
}

const STATE_FEE = "+ state fee";

export const MORE_SERVICES: Record<MoreServiceSlug, MoreService> = {
  amendment: {
    slug: "amendment",
    name: "Amendment",
    title: "File an Amendment for Your LLC or Corporation",
    short: "Change your business name, address, members or managers on the state record.",
    lede: "Changed your business name, address, members, managers or purpose? We file the amendment with your state and send you the approved copy.",
    feeCents: 9900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 7500,
    forWhom: ["A new business name", "New members, managers or officers", "A new principal address"],
    needs: ["The business's legal name and state", "What's changing", "An email we can reach you at"],
    faq: [
      { q: "Which changes need an amendment?", a: "Usually a new legal name, a change to the members or managers listed with the state, or a change the state's formation document spells out. If a simple update form is enough in your state, we'll tell you and file that instead." },
      { q: "How much is the state fee?", a: "It depends on the state and the type of business. We confirm it for yours and email the exact total before you pay anything." },
    ],
    asksEntity: true,
  },
  "foreign-qualification": {
    slug: "foreign-qualification",
    name: "Foreign qualification",
    title: "Register Your Business in Another State",
    short: "Doing business in a second state? Register there as a foreign LLC or corporation.",
    lede: "Opening an office, hiring or selling in another state usually means registering there. We file your foreign registration, and we can be your registered agent there too.",
    feeCents: 9900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 7500,
    forWhom: ["An office or store in a second state", "Employees working in another state", "A lender or client asking for it"],
    needs: ["Your business's legal name and home state", "The state you're expanding into", "An email we can reach you at"],
    faq: [
      { q: "Do I need a registered agent in the new state?", a: "Yes. Every state asks for one. Ours is available in all 50 states and DC, and it can be added to the same order." },
      { q: "Do I need a certificate of good standing first?", a: "Many states ask for one from your home state. If yours does, we order it for you and include it in the total we send you." },
    ],
    asksEntity: true,
  },
  dissolution: {
    slug: "dissolution",
    name: "Dissolution or withdrawal",
    title: "Close Your LLC or Corporation the Right Way",
    short: "Close the business with the state so the fees and reports stop.",
    lede: "Closing up shop? Filing a dissolution (or a withdrawal, for a business registered in another state) ends the state's annual reports and fees.",
    feeCents: 9900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 7500,
    forWhom: ["A business you've stopped running", "A foreign registration you no longer need", "Stopping yearly reports and fees"],
    needs: ["The business's legal name and state", "Whether it was formed there or registered from another state", "An email we can reach you at"],
    faq: [
      { q: "Why not just stop filing?", a: "Most states keep charging fees and penalties until a business is formally closed, and a business dissolved by the state can still owe them. Filing it closes the record cleanly." },
      { q: "Does the state need anything else first?", a: "Some states want final reports or a tax clearance first. We check your state's rules and tell you before you pay." },
    ],
    asksEntity: true,
  },
  reinstatement: {
    slug: "reinstatement",
    name: "Reinstatement",
    title: "Reinstate a Dissolved or Inactive Business",
    short: "Bring a business the state dissolved or suspended back to good standing.",
    lede: "Missed reports or fees and the state dissolved or suspended your business? We file the reinstatement and any past reports the state requires.",
    feeCents: 14900,
    feeSuffix: "+ state fees",
    wholesaleCents: 7500,
    forWhom: ["A business dissolved for missed reports", "A suspended or forfeited business", "Getting back to good standing for a bank or a contract"],
    needs: ["The business's legal name and state", "What the state's record shows, if you know", "An email we can reach you at"],
    faq: [
      { q: "What does reinstatement cost?", a: "Our fee plus whatever the state charges, which can include past reports and penalties. We look up your business and email the exact total before you pay." },
      { q: "Can I keep my business name?", a: "Usually, if no one else has taken it while the business was inactive. We check that too." },
    ],
    asksEntity: true,
  },
  "certificate-of-good-standing": {
    slug: "certificate-of-good-standing",
    name: "Certificate of good standing",
    title: "Get a Certificate of Good Standing",
    short: "Official proof from the state that your business is active.",
    lede: "Banks, lenders, landlords and other states often ask for a certificate of good standing. We order it from your state and email it to you.",
    feeCents: 7900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 5000,
    forWhom: ["Opening a bank account or getting a loan", "Registering in another state", "Selling or buying a business"],
    needs: ["The business's legal name and state", "An email we can reach you at"],
    faq: [
      { q: "What if my business isn't in good standing?", a: "The state won't issue the certificate. We'll tell you what's missing, and we can file the reports or reinstatement to fix it." },
    ],
    asksEntity: true,
  },
  "certified-copies": {
    slug: "certified-copies",
    name: "Certified copies",
    title: "Order Certified Copies of Your Business Documents",
    short: "Certified copies of your articles and other filed documents.",
    lede: "Need a certified copy of your articles of organization, incorporation or another filed document? We order it from the state and send it to you.",
    feeCents: 7900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 5000,
    forWhom: ["A bank or lender's request", "An apostille for use abroad", "Replacing lost formation papers"],
    needs: ["The business's legal name and state", "Which documents you need", "An email we can reach you at"],
    faq: [
      { q: "Which documents can I get?", a: "Anything the state has on file for your business, such as the formation document, amendments and past reports." },
    ],
    asksEntity: true,
  },
  ein: {
    slug: "ein",
    name: "EIN (tax ID number)",
    title: "Get an EIN for Your Business",
    short: "Your federal tax ID number, for a bank account, payroll and taxes.",
    lede: "Your business needs an EIN to open a bank account, hire and file taxes. We get it from the IRS for you, including for owners without a US Social Security number.",
    feeCents: 7900,
    feeSuffix: null,
    altPrice: { label: "Owner without a US SSN or ITIN", feeCents: 14900 },
    wholesaleCents: 2500,
    forWhom: ["A new LLC or corporation", "A bank asking for a tax ID", "Foreign owners without an SSN"],
    needs: ["The business's legal name and state", "Whether the responsible owner has a US SSN or ITIN", "An email we can reach you at"],
    faq: [
      { q: "Is there a government fee?", a: "No. The IRS doesn't charge for an EIN. Our fee covers preparing and submitting the application for you." },
      { q: "I don't have a Social Security number. Can I still get one?", a: "Yes. Without an SSN or ITIN the IRS needs a different application, so it takes longer and our fee is higher." },
    ],
    asksEntity: true,
  },
  "s-corp-election": {
    slug: "s-corp-election",
    name: "S corporation election",
    title: "File Your S Corporation Election (Form 2553)",
    short: "Elect S corporation tax treatment for your LLC or corporation.",
    lede: "An S corporation election can lower self-employment tax for a profitable business. We prepare and file IRS Form 2553 for you.",
    feeCents: 14900,
    feeSuffix: null,
    wholesaleCents: 10000,
    forWhom: ["An LLC or corporation with steady profit", "Owners who've talked it over with their accountant", "Meeting the IRS deadline"],
    needs: ["The business's legal name, state and EIN", "The date the election should start", "An email we can reach you at"],
    faq: [
      { q: "Should my business be an S corporation?", a: "It depends on your income and taxes, so ask your accountant. We're not tax advisers. Once you've decided, we handle the filing." },
      { q: "Is there a government fee?", a: "No. The IRS doesn't charge to file Form 2553." },
    ],
    asksEntity: true,
  },
  "nonprofit-formation": {
    slug: "nonprofit-formation",
    name: "Nonprofit formation",
    title: "Form a Nonprofit Corporation",
    short: "Form a nonprofit corporation with your state.",
    lede: "Starting a charity, club or association? We form your nonprofit corporation with the state. Applying for 501(c)(3) status with the IRS is a separate step we don't file.",
    feeCents: 9900,
    feeSuffix: STATE_FEE,
    wholesaleCents: 7500,
    forWhom: ["Charities and community groups", "Clubs and associations", "A founding board ready to file"],
    needs: ["The nonprofit's name and state", "Its purpose, in a sentence", "An email we can reach you at"],
    faq: [
      { q: "Does this include 501(c)(3) tax exemption?", a: "No. That's an application to the IRS after the nonprofit is formed. We form the corporation with your state." },
    ],
    asksEntity: false,
  },
  apostille: {
    slug: "apostille",
    name: "Apostille",
    title: "Apostille for Business Documents Used Abroad",
    short: "Certify your business documents for use in another country.",
    lede: "Opening a bank account or doing business abroad? Many countries ask for an apostille on your formation documents or certificate of good standing. We get it for you.",
    feeCents: 44900,
    feeSuffix: "+ state fees",
    wholesaleCents: 40000,
    forWhom: ["Opening a bank account abroad", "Registering a branch in another country", "A foreign partner's request"],
    needs: ["The business's legal name and state", "Which documents and which country", "An email we can reach you at"],
    faq: [
      { q: "Which countries accept an apostille?", a: "Countries that are part of the Hague Apostille Convention. If yours isn't, tell us and we'll say what it needs instead." },
    ],
    asksEntity: true,
  },
};

export function moreServices(): MoreService[] {
  return MORE_SERVICE_SLUGS.map((s) => MORE_SERVICES[s]);
}

export function moreServicePath(slug: MoreServiceSlug): string {
  return `/business-services/${slug}`;
}

export type RequestEntityType = "llc" | "corporation" | "nonprofit" | "other";

export interface ServiceRequestInput {
  service: MoreServiceSlug;
  stateCode: string;
  entityType: RequestEntityType | null;
  businessName: string;
  email: string;
  details: string | null;
  /** EIN only: the owner has no US SSN or ITIN. */
  noSsn: boolean;
}

const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;

/** Validates a request. Pure, so the form and the tests share it. */
export function validateServiceRequest(
  raw: Record<string, unknown>,
  isStateCode: (code: string) => boolean,
): { ok: true; value: ServiceRequestInput } | { ok: false; error: string } {
  const s = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string).trim() : "");
  const service = s("service");
  if (!isMoreServiceSlug(service)) return { ok: false, error: "Choose a service." };
  const def = MORE_SERVICES[service];
  const stateCode = s("stateCode").toUpperCase();
  if (!/^[A-Z]{2}$/.test(stateCode) || !isStateCode(stateCode)) return { ok: false, error: "Choose a state." };
  let entityType: RequestEntityType | null = null;
  if (def.asksEntity) {
    const e = s("entityType");
    if (e !== "llc" && e !== "corporation" && e !== "nonprofit" && e !== "other") return { ok: false, error: "Choose the type of business." };
    entityType = e;
  } else if (service === "nonprofit-formation") {
    entityType = "nonprofit";
  }
  const businessName = s("businessName").replace(/\s+/g, " ");
  if (businessName.length < 2 || businessName.length > 200) return { ok: false, error: "Enter the business's name." };
  const email = s("email").toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  const details = s("details").slice(0, 2000) || null;
  const noSsn = service === "ein" && (raw.noSsn === "on" || raw.noSsn === true);
  return { ok: true, value: { service, stateCode, entityType, businessName, email, details, noSsn } };
}

/** The service fee that applies to this request (EIN without an SSN has its own). */
export function requestFeeCents(input: Pick<ServiceRequestInput, "service" | "noSsn">): number {
  const def = MORE_SERVICES[input.service];
  return input.noSsn && def.altPrice ? def.altPrice.feeCents : def.feeCents;
}
