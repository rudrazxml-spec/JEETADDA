export function BonusTicker() {
  const text = "SIGN UP BONUS OF INR 100";

  return (
    <section className="bonus-ticker" aria-label="Sign up bonus announcement">
      <div className="bonus-ticker__track" aria-hidden>
        <span>{text}</span>
        <span>{text}</span>
        <span>{text}</span>
      </div>
    </section>
  );
}
