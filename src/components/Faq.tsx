const QUESTIONS = [
  {
    q: "Is any of it sent to the cloud?",
    a: "Only the prompt itself, and only for the model you're talking to. Chats, memories, and settings stay in a folder on your drive. Choose Ollama and nothing leaves your machine at all.",
  },
  {
    q: "What if I don't have an API key?",
    a: "You can still use it. Pick a free cloud model hosted by us — no key and no account required — or run a local model with Ollama. Free cloud has fair-use limits; add your own key whenever you want more headroom.",
  },
  {
    q: "Can I add more than one key per provider?",
    a: "Yes. Stack as many keys as you like for the same provider — three Google Gemini keys, for example. It uses the first healthy key and switches automatically when one errors, gets rate-limited, or runs out of quota, then rotates back when it's healthy again.",
  },
  {
    q: "How big is its computer?",
    a: "It runs a full OS of its own: 4 GB of RAM when your machine has that to spare. If memory is tight, it switches to a compressed 1 GB OS instead. Either way, it's fenced off from your real desktop.",
  },
  {
    q: "Can I watch what it's doing?",
    a: "Yes. Open its computer to see the desktop, a live cursor, its browser, terminal, and whatever little game it's playing. You can also leave it alone and read the local log later.",
  },
  {
    q: "Does it need an account?",
    a: "Not to use it. Download it, pick a free cloud model, paste your own key, or run Ollama, and say hello. Logging in is optional — it's only for managing downloads and devices.",
  },
  {
    q: "What do I need to run it?",
    a: "Pop!_OS 22.04+ or Ubuntu 24.04+ (or any distro that runs AppImages), x86_64, and a model — a free cloud one, your own provider key, or Ollama. 8 GB of RAM is recommended, since its computer takes 4 GB — or 1 GB compressed.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="section faq">
      <div className="container faq-grid">
        <div className="faq-intro">
          <span className="section-label">Questions</span>
          <h2>Before you let it in.</h2>
          <p>The practical bits, without the sales voice.</p>
        </div>

        <div className="faq-list">
          {QUESTIONS.map((item, index) => (
            <details className="faq-item" key={item.q} open={index === 0}>
              <summary>
                <span>{item.q}</span>
                <span className="faq-icon" aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
