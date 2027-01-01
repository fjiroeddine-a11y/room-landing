import { IconEyeOff, IconHardDrive, IconKey, IconShield } from "./Icons";

const PRIVACY_ITEMS = [
  {
    title: "Local by default",
    copy: "Chats, memories, and settings live in a folder on your drive. Leave backup off and they stay there. Turn it on and copies sync through your profile to your other devices.",
    Icon: IconHardDrive,
  },
  {
    title: "Sandboxed execution",
    copy: "Its own OS is fenced off from your real files and desktop. 4 GB of RAM when your machine has room; a 1 GB compressed OS when it doesn't.",
    Icon: IconShield,
  },
  {
    title: "Zero telemetry",
    copy: "No analytics, no tracking, no phone-home on launch. Nothing about how you use it is measured or sent back to us.",
    Icon: IconEyeOff,
  },
  {
    title: "Keys stay yours",
    copy: "Keys you add stay on your machine, never on our servers. Stack several per provider — it fails over when one stops working. Ollama needs none.",
    Icon: IconKey,
  },
];

export default function Privacy() {
  return (
    <section id="privacy" className="section privacy">
      <div className="container">
        <div className="section-heading section-heading--split">
          <div className="section-heading-main">
            <span className="section-label">Privacy</span>
            <h2>Yours, and only yours.</h2>
          </div>
          <p className="section-heading-copy">
            Run it locally without an account. No analytics, and no copy of your conversations in
            the cloud — unless you turn on chat backup. The only network traffic is to the model
            you pick: your own provider, a free cloud model, or none at all with Ollama.
          </p>
        </div>

        <div className="privacy-strip">
          {PRIVACY_ITEMS.map(({ title, copy, Icon }) => (
            <div className="privacy-item" key={title}>
              <div className="privacy-icon">
                <Icon width={18} height={18} />
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
