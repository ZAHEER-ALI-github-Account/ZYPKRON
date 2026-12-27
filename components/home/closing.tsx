import { ButtonLink } from "@/components/ui/button";
import styles from "./home.module.css";

const LIMITS = [
  ["It is not reviewed.", "GraphLock is new. No cryptographer has checked it, so treat it as a study project."],
  ["The secret path is not the main protection.", "Four rounds allow 12.7 billion combinations. That is small next to a 256-bit key."],
  ["It is not a one-time pad.", "The Vernam step uses a keystream made from the key, not a random key as long as the message."],
  ["It cannot save a weak password.", "PBKDF2 only slows guessing down. A short or common password can still be guessed."],
];

const FAQ = [
  ["Is my message sent anywhere?", "No. Encryption runs in your browser, and there is no server that receives your message or password."],
  ["What if I forget the password?", "The message cannot be opened. There is no reset and no copy of the password."],
  ["How does the other person read it?", "They open the Encrypt page, choose Decrypt, and enter the encrypted text and the same password. Tell them the password in a different way, not in the same chat."],
  ["Why add AES if GraphLock already encrypts?", "AES-256-GCM is a public standard that experts have tested for years. It protects the message even if GraphLock has a weakness."],
  ["Is the algorithm a secret?", "No. Everything about it is public except your password. Security should depend on the key only."],
];

/** Section 7: honest limits and short answers. */
export function Limits() {
  return (
    <section className={styles.limits} aria-labelledby="limits-title">
      <div>
        <h2 id="limits-title" className="title-xl">
          What it is not
        </h2>
        <dl>
          {LIMITS.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={styles.faq}>
        <h2 className="title-xl">Short answers</h2>
        {FAQ.map(([question, answer], i) => (
          <details key={question} open={i === 0} name="faq">
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

const TEAM = [
  ["Z", "Zaheer Ali"],
  ["P", "Pawan"],
  ["K", "Karan"],
];

/** Section 8: the people behind the letters. */
export function Team() {
  return (
    <section className={styles.team} aria-labelledby="team-title">
      <h2 id="team-title" className="title-xl">
        Three letters, three people
      </h2>
      <ul>
        {TEAM.map(([letter, name]) => (
          <li key={letter}>
            <b aria-hidden="true">{letter}</b>
            <span>{name}</span>
          </li>
        ))}
      </ul>
      <div className={styles.teamFoot}>
        <p>
          ZYPKRON is our university Information Security project. The robot carries the same letters: ZPK-12, for the three of
          us and the twelve ciphers.
        </p>
        <ButtonLink href="/app" look="primary">
          Encrypt a message
        </ButtonLink>
      </div>
    </section>
  );
}
