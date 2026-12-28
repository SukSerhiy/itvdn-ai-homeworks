import { Eye, EyeOff, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { sessionKey, submitAuth, useSession } from "../lib/auth";

// Match the API's Zod email format.
const emailPattern =
  /^(?:[a-z0-9_'+-]+\.)*[a-z0-9_'+-]*[a-z0-9_+-]@(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/i;
function passwordErrors(value: string) {
  const length = Array.from(value).length;
  const errors: string[] = [];
  if (length < 8 || length > 128) errors.push("Use 8–128 characters.");
  if (!/\p{Lu}/u.test(value)) errors.push("Add an uppercase letter.");
  if (!/\p{Ll}/u.test(value)) errors.push("Add a lowercase letter.");
  if (!/\p{Nd}/u.test(value)) errors.push("Add a digit.");
  if (!/[\p{P}\p{S}]/u.test(value)) errors.push("Add a special character.");
  if (/\s/u.test(value)) errors.push("No spaces allowed.");
  return errors.join(" ");
}
const passwordHint =
  "Use 8–128 characters with at least one uppercase letter, one lowercase letter, one digit and one special character. No spaces.";
export function Profile() {
  const { data } = useSession();
  if (!data) return null;
  return (
    <>
      <h1 className="text-3xl font-bold">Profile</h1>
      <dl className="mt-6 max-w-lg space-y-2 rounded-xl border border-line bg-white p-6 wrap-anywhere">
        <dt className="text-muted">Name</dt>
        <dd>{data.name}</dd>
        <dt className="text-muted">Email</dt>
        <dd>{data.email}</dd>
      </dl>
    </>
  );
}
export function AuthForm({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [passwordStarted, setPasswordStarted] = useState(false);
  const emailError = passwordStarted && !emailPattern.test(email.trim());
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirmationStarted, setConfirmationStarted] = useState(false);
  const mismatch = confirmation !== "" && password !== confirmation;
  const passwordError = confirmationStarted ? passwordErrors(password) : "";
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const title = register ? "Create account" : "Log in";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;
    if (!emailPattern.test(fields.email.trim())) {
      setEmail(fields.email);
      setPasswordStarted(true);
      return;
    }
    if (register && !fields.name.trim()) return setError("Enter your name.");
    if (
      register &&
      (passwordErrors(fields.password) ||
        fields.password !== fields.confirmPassword)
    ) {
      setConfirmationStarted(true);
      return;
    }
    setPending(true);
    setError("");
    try {
      await submitAuth(register ? "register" : "login", fields);
      if (!register) {
        await client.cancelQueries({ queryKey: sessionKey });
        await client.invalidateQueries({ queryKey: sessionKey });
      }
      if (register)
        await navigate({
          to: "/check-email",
          replace: true,
        });
      else await navigate({ to: "/", replace: true });
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Unable to connect. Please try again."
          : (e as Error).message,
      );
    } finally {
      setPending(false);
    }
  }
  function field(
    label: string,
    name: string,
    type: string,
    autoComplete: string,
  ) {
    const isPassword = name === "password";
    const shown = isPassword && visible;
    const Icon = shown ? EyeOff : Eye;
    return (
      <div>
        <label htmlFor={name} className="block text-sm font-medium">
          {label}
        </label>
        <div className="relative mt-1">
          <input
            id={name}
            className={`block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-normal ${isPassword ? "pr-12" : ""}`}
            name={name}
            aria-invalid={
              (name === "email" && emailError) ||
              (name === "password" && !!passwordError) ||
              (name === "confirmPassword" && mismatch) ||
              undefined
            }
            aria-describedby={
              name === "email" && emailError
                ? "email-error"
                : register && name === "password"
                  ? "password-rules"
                  : name === "confirmPassword" && mismatch
                    ? "password-mismatch"
                    : undefined
            }
            onChange={({ target }) => {
              if (name === "email") setEmail(target.value);
              if (name === "password") {
                if (target.value) setPasswordStarted(true);
                if (register) setPassword(target.value);
              }
              if (name === "confirmPassword") {
                setConfirmation(target.value);
                if (target.value) setConfirmationStarted(true);
              }
            }}
            type={shown ? "text" : type}
            autoComplete={autoComplete}
            required
            maxLength={
              name === "name" ? 80 : name === "email" ? 254 : undefined
            }
          />
          {isPassword && (
            <button
              type="button"
              aria-label={shown ? "Hide password" : "Show password"}
              aria-controls={name}
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-lg text-muted hover:text-accent"
              onClick={() => setVisible((prev) => !prev)}
            >
              <Icon aria-hidden size={20} />
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-md space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8"
    >
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {register && field("Name", "name", "text", "name")}
      {field("Email", "email", "email", "username")}
      {emailError && (
        <p role="alert" id="email-error" className="text-sm text-red-700">
          {email.trim()
            ? "Enter a valid email address."
            : "Enter your email address."}
        </p>
      )}
      {field(
        "Password",
        "password",
        "password",
        register ? "new-password" : "current-password",
      )}
      {register && (
        <>
          <p
            id="password-rules"
            role={passwordError ? "alert" : undefined}
            className={
              passwordError ? "text-sm text-red-700" : "text-sm text-muted"
            }
          >
            {passwordError || passwordHint}
          </p>
          {field(
            "Confirm password",
            "confirmPassword",
            "password",
            "new-password",
          )}
          {mismatch && (
            <p
              id="password-mismatch"
              role="alert"
              className="text-sm text-red-700"
            >
              Passwords do not match.
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        disabled={pending || emailError || mismatch || !!passwordError}
        className="w-full cursor-pointer rounded-lg bg-accent py-3 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Please wait…" : title}
      </button>
      <p className="text-center text-sm text-muted">
        {register ? "Already registered? " : "New to Dev Radar? "}
        <Link
          className="font-semibold text-accent hover:underline"
          to={register ? "/login" : "/register"}
        >
          {register ? "Log in" : "Create account"}
        </Link>
      </p>
    </form>
  );
}

export function ConfirmEmail() {
  const token = useLocation({ select: (location) => location.hash });
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    setPending(true);
    try {
      await submitAuth("confirm", { token });
      setConfirmed(true);
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Connection failed. Please try again."
          : (e as Error).message,
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="mx-auto max-w-md space-y-5 rounded-2xl border border-line bg-white p-6 shadow-sm">
      <h1 className="text-3xl font-bold">
        {confirmed ? "Email confirmed" : "Confirm your email"}
      </h1>
      {confirmed ? (
        <p>You can now log in to Dev Radar.</p>
      ) : token ? (
        <button
          onClick={confirm}
          disabled={pending}
          className="w-full cursor-pointer rounded-lg bg-accent py-3 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Confirming…" : "Confirm registration"}
        </button>
      ) : (
        <p role="alert">Open the confirmation link in your email.</p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <div className="flex justify-between text-accent">
        <Link to="/login">Log in</Link>
        {!confirmed && <Link to="/register">Create account</Link>}
      </div>
    </section>
  );
}

export function CheckEmail() {
  return (
    <section
      lang="en"
      className="mx-auto max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 text-center shadow-sm sm:p-8"
    >
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-indigo-50 text-accent">
        <Mail aria-hidden size={28} />
      </div>
      <h1 className="text-3xl font-bold tracking-tight">Check your inbox</h1>
      <p>
        We sent you a link to confirm your email address. The link expires in 24
        hours.
      </p>
      <p className="text-sm text-muted">
        If you don’t see the email, check your spam folder.
      </p>
    </section>
  );
}
