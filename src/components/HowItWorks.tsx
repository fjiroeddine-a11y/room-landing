import { APP_NAME } from "../config";

const STEPS = [
  {
    title: "Install locally",
    copy: "Grab the single AppImage for Linux, the installer for Windows, or the APK for Android. One download per platform; launch it like any other app.",
  },
  {
    title: "Choose a model",
    copy: "Create a profile for the free cloud model, or bring your own keys — add several and it fails over automatically — or run Ollama locally. Own keys and Ollama need no profile.",
  },
  {
    title: `Step into its ${APP_NAME} and see if it replies`,
    copy: "Open the door and say hello. It might answer right away. It might leave you on read. That's rather the point.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="section how">
      <div className="container">
        <div className="section-heading section-heading--center">
          <span className="section-label">How it works</span>
          <h2>From download to first hello.</h2>
          <p>
            Three small steps. No onboarding maze — a profile is only needed for the free cloud
            model and backup.
          </p>
        </div>

        <ol className="steps">
          {STEPS.map((step, index) => (
            <li className="step" key={step.title}>
              <div className="step-rule" aria-hidden="true">
                <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="step-line" />
              </div>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
