const QUESTIONS = [
  {
    q: "Is any of it sent to the cloud?",
    a: "Only what it takes to answer you. With Ollama, nothing leaves your machine. With a cloud model, the prompt goes to that provider — or through our relay for the free cloud model. Chats and memories stay in a folder on your drive unless you turn on chat backup.",
  },
  {
    q: "What if I don't have an API key?",
    a: "Create a profile and use a free cloud model on us — no key needed, with fair-use limits. Prefer to stay local? Ollama needs no key and no profile. You can add your own provider key anytime for more headroom.",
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
    a: "Not to run it. Download it and use Ollama or your own provider keys without ever signing in. A profile is required for the free cloud model and chat backup across devices — that's what the Sign up button is for.",
  },
  {
    q: "What do I need to run it?",
    a: "Linux (x86_64, one universal AppImage), Windows 10/11, macOS 13+ (Apple silicon or Intel), or Android 10+. A model — the free cloud one with a profile, your own provider key, or Ollama. 8 GB of RAM is recommended, since its computer takes 4 GB — or 1 GB compressed.",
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
