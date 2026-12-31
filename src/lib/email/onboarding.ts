// Onboarding drip templates + a small render helper.
//
// Voice rules — every email in this file:
//   - Editorial-clinical, third-person about pets. No "your dog says…".
//   - One CTA per email. No secondary asks. No PS lines.
//   - No urgency ("hurry!", "act now!", "limited time!"). No exclamation
//     marks in subject lines. This is a behaviorist's clinic, not a
//     Groupon push.
//   - Every email footer includes a one-click unsubscribe link.
//   - Both HTML and plain-text versions provided — Resend sends both;
//     Gmail's clip-message-behavior is more forgiving when text is present.
//
// Design notes for the HTML:
//   - Table-based layout (email clients still on 2004 CSS).
//   - Inline styles only — no <style> blocks.
//   - Newsreader serif for headline, system-sans for body.
//   - Terracotta CTA button on paper background.
//   - Max width 560px; scales down cleanly on mobile.

const BRAND = {
  paper: "#F5F3E9",
  paperLight: "#FBFAF2",
  ink: "#1A1A1A",
  slate: "#606060",
  slateSoft: "#8A8A8A",
  terra: "#C46A45",
  rule: "#D8D2BF",
} as const;

const BASE = "https://app.pettranslator.ai";
const SITE = "https://pettranslator.ai";

type EmailPayload = {
  subject: string;
  html: string;
  text: string;
};

type EmailContext = {
  /** Fallback greeting when we don't know the user's name. */
  greetingName: string;
  /** Signed URL for a one-click unsubscribe. */
  unsubscribeUrl: string;
};

// ---- shared shell ----
// Every email inherits the same masthead + footer. Only the body block
// changes per drip stage. Keeps the visual system coherent across the
// 4-email arc.
function wrapHtml(bodyHtml: string, ctx: EmailContext): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PetTranslator.ai</title></head>
<body style="margin:0;padding:0;background:${BRAND.paper};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${BRAND.ink};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${BRAND.paper};padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;background:${BRAND.paperLight};border:1px solid ${BRAND.rule};">
        <!-- Masthead -->
        <tr><td style="padding:28px 32px 20px 32px;border-bottom:1px solid ${BRAND.rule};">
          <div style="font-family:'Newsreader',Georgia,serif;font-weight:500;font-size:22px;color:${BRAND.ink};letter-spacing:-0.01em;">
            PetTranslator<span style="color:${BRAND.terra};">.ai</span>
          </div>
          <div style="font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${BRAND.slateSoft};margin-top:4px;">
            § Behavioral analysis · AI-powered
          </div>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px;line-height:1.55;font-size:15px;color:${BRAND.ink};">
          ${bodyHtml}
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:24px 32px;border-top:1px solid ${BRAND.rule};font-size:12px;color:${BRAND.slateSoft};line-height:1.5;">
          <div style="margin-bottom:10px;">
            You're receiving this because you signed up at
            <a href="${SITE}" style="color:${BRAND.terra};text-decoration:none;">pettranslator.ai</a>.
            Only 4 onboarding emails will ever come from this address.
          </div>
          <div>
            <a href="${ctx.unsubscribeUrl}" style="color:${BRAND.slateSoft};text-decoration:underline;">Unsubscribe</a>
            &nbsp;·&nbsp;
            <a href="mailto:hello@pettranslator.ai" style="color:${BRAND.slateSoft};text-decoration:underline;">hello@pettranslator.ai</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function primaryButton(label: string, href: string): string {
  return `<div style="margin:24px 0;">
    <a href="${href}" style="display:inline-block;background:${BRAND.terra};color:${BRAND.paperLight};font-weight:600;font-size:15px;text-decoration:none;padding:12px 28px;border-radius:999px;">
      ${label}
    </a>
  </div>`;
}

function headline(text: string, emphasis?: string): string {
  const emHtml = emphasis
    ? `<em style="font-style:italic;color:${BRAND.terra};">${emphasis}</em>`
    : "";
  return `<h1 style="font-family:'Newsreader',Georgia,serif;font-weight:500;font-size:26px;line-height:1.2;letter-spacing:-0.02em;color:${BRAND.ink};margin:0 0 20px 0;">
    ${text} ${emHtml}
  </h1>`;
}

function lesson(ctx:EmailContext, subject:string, heading:string, paragraphs:string[], label:string, path:string):EmailPayload {
  const href=BASE+path;
  const body=headline(heading)+paragraphs.map(p=>`<p style="margin:0 0 16px 0;">${p}</p>`).join("")+primaryButton(label,href);
  return {subject,html:wrapHtml(body,ctx),text:[heading,...paragraphs,label+": "+href,"Unsubscribe: "+ctx.unsubscribeUrl].join("\n\n")};
}

export function welcomeEmail(ctx:EmailContext) {
  return lesson(ctx,"Welcome to PetTranslator.ai","What caught your eye?",[
    "Start with a clear photo or a short clip of one dog or cat. The report separates what’s visible from what it might mean. It isn’t a diagnosis.",
    "Your account includes three free analyses. If you chose to save a guest report, confirm it in the original browser within 30 minutes. It won’t use one of those three.",
  ],"Analyze a photo or video","/analyze");
}

export function daythreeEmail(ctx:EmailContext) {
  return lesson(ctx,"What happened just before?","Add the detail a photo can’t show",[
    "A photo might show your dog looking toward the door. It won’t tell you that the doorbell rang a moment earlier.",
    "Open a saved report and link it to your pet. Use the private journal to note what happened before and after. You don’t need another upload.",
  ],"Open my dashboard","/dashboard");
}

export function daySevenEmail(ctx:EmailContext) {
  return lesson(ctx,"How did the next encounter go?","Compare two moments",[
    "If you’ve noticed the same situation again, what changed? Even a note that it didn’t happen again can help you remember the week.",
    "You can compare two reports linked to the same pet in your journal. Pick similar situations and remember that camera angles can hide important details. Never recreate a stressful moment for a recording."
  ],"Find my pet’s journal","/dashboard");
}

export function dayFourteenEmail(ctx:EmailContext) {
  return lesson(ctx,"A quick introduction for your pet sitter","What should a sitter know?",[
    "You know how your pet likes to be greeted. A new sitter may not. Add your own instructions to a free behavior passport, then print it or create a link that expires in seven days.",
    "The link shares just the card. Your photos, journal and reports stay private. You can revoke the link at any time.",
    "This is the last welcome email. You can still request individual check-in reminders in your journal."
  ],"Open my pets","/pets");
}

// Registry — cron picks the right template by stage. Stage 1 = welcome sent
// (i.e. the NEXT one to send is index 2, day-3). Function signature is
// (nextStageToSend) → email builder or null if nothing due.
export function emailForStage(nextStage: 1 | 2 | 3 | 4): (ctx: EmailContext) => EmailPayload {
  switch (nextStage) {
    case 1: return welcomeEmail;
    case 2: return daythreeEmail;
    case 3: return daySevenEmail;
    case 4: return dayFourteenEmail;
  }
}
