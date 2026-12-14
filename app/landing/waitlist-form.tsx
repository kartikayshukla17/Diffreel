import {
  AlertCircleSolidIcon,
  CheckTickCircleSolidIcon,
  PlusSquareIcon,
} from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { AGENTS } from "./agent-logos";
import { ButtonBeam } from "./button-beam";
import { PixelRise } from "./pixel-rise";
import "./waitlist-form.css";

/*
  The waitlist form: two fields to fill in, two to skip, and an answer that takes the form's place.

  It checks on submit, never while someone is still typing. A field that fails says what to write beside
  it, and clears as soon as that is fixed. Before scripts load, the browser posts it the ordinary way.
*/

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LEAVE = 150; // ms: the form fades before the answer comes in, the same as in the CSS
const SAY_SENDING = 300; // ms: a quick answer never flashes "Joining"

const CHECKS = {
  name: (value: string) => (value ? "" : "Write your name."),
  email: (value: string) =>
    EMAIL.test(value) ? "" : "Write an email address, like name@example.com.",
};
type Field = keyof typeof CHECKS;
type Step = "ready" | "sending" | "leaving" | "joined";
type Entry = { email: string; agents: string[]; use: string };

const isField = (name: string): name is Field => name in CHECKS;

export function WaitlistForm() {
  const panel = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const answer = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>("ready");
  const [slow, setSlow] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failed, setFailed] = useState("");
  const [entry, setEntry] = useState<Entry>({ email: "", agents: [], use: "" });
  const again = useRef(false);

  // The words that were just pressed are gone, so focus goes to the ones that took their place
  useEffect(() => {
    if (step === "joined") answer.current?.focus({ preventScroll: true });
    if (step === "ready" && again.current) {
      again.current = false;
      form.current?.querySelector<HTMLInputElement>("#f-email")?.select();
    }
  }, [step]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step !== "ready") return;
    const data = new FormData(event.currentTarget);
    const said = (name: string) => String(data.get(name) ?? "").trim();

    const wrong: typeof errors = {};
    for (const name of Object.keys(CHECKS) as Field[]) {
      const error = CHECKS[name](said(name));
      if (error) wrong[name] = error;
    }
    setErrors(wrong);
    setFailed("");
    const first = Object.keys(wrong)[0];
    if (first) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }

    setStep("sending");
    const wait = setTimeout(() => setSlow(true), SAY_SENDING);
    try {
      const reply = await fetch("/waitlist", { method: "POST", body: data });
      if (!reply.ok) throw new Error(String(reply.status));
      setEntry({
        email: said("email"),
        agents: data.getAll("agent").map(String),
        use: said("use"),
      });
      // The answer is shorter than the form, so the panel keeps its height and the page does not jump
      if (panel.current) panel.current.style.minHeight = `${panel.current.offsetHeight}px`;
      setStep("leaving");
      setTimeout(() => {
        setSlow(false);
        setStep("joined");
        panel.current?.scrollIntoView({ block: "nearest" });
      }, LEAVE);
    } catch {
      setSlow(false);
      setStep("ready");
      setFailed("Not sent. Check your connection and try again. Your answers are still here.");
    } finally {
      clearTimeout(wait);
    }
  };

  const fix = (event: FormEvent<HTMLFormElement>) => {
    const { name, value } = event.target as HTMLInputElement;
    if (!isField(name) || !errors[name]) return;
    setErrors({ ...errors, [name]: CHECKS[name](value.trim()) });
  };

  const field = (name: Field) => ({
    id: `f-${name}`,
    name,
    required: true,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `f-${name}-err` : undefined,
  });
  const error = (name: Field) =>
    errors[name] && (
      <p className="join__error" id={`f-${name}-err`}>
        <PikaIcon icon={AlertCircleSolidIcon} size={18} />
        {errors[name]}
      </p>
    );

  return (
    <div ref={panel} className="join" data-step={step}>
      <form
        ref={form}
        className="join__form"
        action="/waitlist"
        method="post"
        aria-labelledby="waitlist-h"
        noValidate
        hidden={step === "joined"}
        onSubmit={submit}
        onInput={fix}
      >
        <div className="join__who">
          <div className="join__field">
            <label htmlFor="f-name">Name</label>
            <input
              {...field("name")}
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              maxLength={200}
            />
            {error("name")}
          </div>
          <div className="join__field">
            <label htmlFor="f-email">Email</label>
            <input
              {...field("email")}
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder="name@example.com"
              maxLength={254}
            />
            {error("email")}
          </div>
        </div>

        <fieldset className="join__field">
          <legend>
            Coding agents you use <span className="join__skip">Optional</span>
          </legend>
          <div className="join__agents">
            {AGENTS.map(({ name, Logo }) => (
              <label key={name} className="join__agent">
                <input type="checkbox" name="agent" value={name} />
                <Logo />
                {name}
                <PikaIcon className="join__tick" icon={CheckTickCircleSolidIcon} size={18} />
              </label>
            ))}
            <label className="join__agent">
              <input type="checkbox" name="agent" value="Another one" />
              <PikaIcon icon={PlusSquareIcon} size={20} />
              Another one
              <PikaIcon className="join__tick" icon={CheckTickCircleSolidIcon} size={18} />
            </label>
          </div>
        </fieldset>

        <div className="join__field">
          <label htmlFor="f-use">
            First video you would make <span className="join__skip">Optional</span>
          </label>
          <textarea
            id="f-use"
            name="use"
            rows={1}
            autoComplete="off"
            maxLength={2000}
            placeholder="How I fixed the webhook retries"
          />
        </div>

        <div className="join__send">
          <button
            className="btn btn--primary"
            type="submit"
            aria-disabled={step === "ready" ? undefined : true}
          >
            <ButtonBeam outside on={step === "ready" ? undefined : true} />
            {slow ? "Joining…" : "Join the waitlist"}
          </button>
          <p className="join__next">We’ll email you when you can use it.</p>
        </div>
        <p className="join__failed" role="status">
          {failed && <PikaIcon icon={AlertCircleSolidIcon} size={18} />}
          {failed || <span className="sr-only">{slow ? "Joining" : ""}</span>}
        </p>
      </form>

      {step === "joined" && (
        <div className="join__answer">
          <PixelRise />
          <svg className="join__check" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <circle cx="24" cy="24" r="22.5" />
            <path d="M15 24.8l6.2 6.2L33.4 18" pathLength="1" />
          </svg>
          <div>
            <h3 ref={answer} tabIndex={-1}>
              You’re on the waitlist
            </h3>
            <p>
              We’ll email <bdi>{entry.email}</bdi> when you can use Diffreel.
            </p>
          </div>
          {(entry.use || entry.agents.length > 0) && (
            <dl className="join__recap">
              {entry.use && (
                <div>
                  <dt>First video</dt>
                  <dd>{entry.use}</dd>
                </div>
              )}
              {entry.agents.length > 0 && (
                <div>
                  <dt>Coding agents</dt>
                  <dd>{entry.agents.join(", ")}</dd>
                </div>
              )}
            </dl>
          )}
          <div className="join__then">
            <a className="btn btn--secondary" href="#editor">
              <ButtonBeam />
              Try the editor
            </a>
            <button
              className="join__again"
              type="button"
              onClick={() => {
                again.current = true;
                setStep("ready");
              }}
            >
              Use another email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
