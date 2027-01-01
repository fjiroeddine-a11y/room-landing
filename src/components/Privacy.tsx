import { IconEyeOff, IconHardDrive, IconKey, IconShield } from "./Icons";

const PRIVACY_ITEMS = [
  {
    title: "100% local storage",
    copy: "Chats, memories, and settings live in a folder on your drive. Delete it and they're gone.",
    Icon: IconHardDrive,
  },
  {
    title: "Sandboxed execution",
    copy: "Its own OS is fenced off from your real files and desktop. 4 GB of RAM when your machine has room; a 1 GB compressed OS when it doesn't.",
    Icon: IconShield,
  },
  {
    title: "Zero telemetry",
    copy: "No analytics, no tracking, no phone-home on launch. Nothing is measured or sent back to us.",
    Icon: IconEyeOff,
  },
  {
    title: "Bring your own keys",
    copy: "Provider keys stay on your machine, never on our servers. Ollama doesn't need one at all.",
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
            No account needed to run it, no analytics, no copy of your conversations in the cloud.
            The only network traffic is to the model provider you choose.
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
