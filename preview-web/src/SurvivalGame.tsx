import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { loadGameDictionary } from './game/dictionary';
import { awaitingBot, BOT_DELAY_MS } from './game/solo-bot.ts';
import { playSurvivalBot, startSurvival, submitSurvival, wordsPerSurvivalFloor } from './game/survival.ts';
import type { SurvivalRun } from './game/survival.ts';

const FLOOR_KEY = 'letter-leap-preview.survival-best';
const rejection = {
  empty: 'Type a word first.',
  repeated: 'That word is already in this chain.',
  'too-short': 'Your word is shorter than the floor minimum.',
  'wrong-letter': 'Start with the required letter.',
  'not-in-dictionary': 'That word is not in the dictionary.',
  'banned-letter': 'This floor bans that letter.',
  ended: 'The run has ended.',
  'bot-turn': 'Wait for the bot’s turn.',
};

function savedFloor() {
  try {
    const floor = Number(localStorage.getItem(FLOOR_KEY));
    return Number.isSafeInteger(floor) && floor > 0 ? floor : 0;
  } catch {
    return 0;
  }
}

export function SurvivalGame() {
  const [run, setRun] = useState<SurvivalRun>();
  const [dictionary, setDictionary] = useState<ReadonlySet<string>>();
  const [best, setBest] = useState(savedFloor);
  const [word, setWord] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const alive = run !== undefined && run.hearts > 0 && !run.botStuck;
  const ended = run !== undefined && !alive;

  const botTurn = alive && awaitingBot(run.words);

  useEffect(() => {
    if (alive && !botTurn) input.current?.focus();
    if (ended) replay.current?.focus();
  }, [alive, ended, botTurn]);

  useEffect(() => {
    if (!ended || !run) return;
    setBest(previous => Math.max(previous, run.floor));
    try { localStorage.setItem(FLOOR_KEY, String(Math.max(savedFloor(), run.floor))); } catch { /* Optional storage. */ }
  }, [ended, run]);

  useEffect(() => {
    if (!run || !dictionary || !botTurn) return;
    const timer = window.setTimeout(() => {
      const next = playSurvivalBot(run, dictionary);
      setRun(current => current === run ? next : current);
      if (!next.botStuck) setMessage(`Bot played ${next.words.at(-1)}. Your turn: ${next.nextLetter.toUpperCase()}.`);
    }, BOT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [run, dictionary, botTurn]);

  async function start() {
    setLoading(true);
    setLoadError(false);
    try {
      setDictionary(await loadGameDictionary());
      setRun(startSurvival('a'));
      setWord('');
      setMessage('');
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!run || !dictionary) return;
    const step = submitSurvival(run, word, dictionary);
    setRun(step.run);
    if (step.result.accepted) {
      setWord('');
      setMessage(step.advanced ? `Floor ${step.run.floor}. New rule active. Bot is thinking…` : `${step.result.word} accepted. Bot is thinking…`);
    } else {
      const cost = step.run.hearts < run.hearts ? ' One heart lost.' : '';
      setMessage(rejection[step.result.reason] + cost);
    }
  }

  return (
    <section className="classic" aria-labelledby="survival-title">
      <h2 id="survival-title">Survival</h2>
      <p>Clear floors by chaining words with the bot. New rules kick in as you climb.</p>
      <p>Deepest floor: <strong>{best || 'None yet'}</strong></p>
      {!alive && (
        <>
          {ended && <p role="status">{run.botStuck ? 'You win! The bot ran out of words.' : 'Run over.'} You reached floor {run.floor}.</p>}
          <button ref={replay} type="button" disabled={loading} onClick={() => void start()}>
            {loading ? 'Loading dictionary…' : ended ? 'Try Survival again' : 'Start Survival'}
          </button>
          {loadError && <p role="alert">Couldn’t load the dictionary. Try again.</p>}
        </>
      )}
      {alive && (
        <>
          <div className="round-stats survival-stats">
            <p>Floor <strong>{run.floor}</strong></p>
            <p>Hearts <strong className="heart-count"><span aria-hidden="true">{'♥'.repeat(run.hearts)}{'♡'.repeat(3 - run.hearts)}</span><span className="sr-only">{run.hearts} of 3 hearts</span></strong></p>
            <p>Floor progress <strong>{run.wordsOnFloor}/{wordsPerSurvivalFloor} words</strong></p>
          </div>
          <p className="play-rule" id="survival-rule">{botTurn ? 'Bot starts with' : 'Start with'} <strong>{run.nextLetter.toUpperCase()}</strong>. Use at least {run.rule.minimumLength} letters.
            {run.rule.bannedLetter && <> No <strong>{run.rule.bannedLetter.toUpperCase()}</strong>.</>}
          </p>
          <form onSubmit={submit}>
            <label htmlFor="survival-word">Survival word</label>
            <div className="word-entry">
              <input id="survival-word" ref={input} value={word} onChange={(event) => setWord(event.target.value)}
                autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" maxLength={64}
                aria-describedby="survival-rule survival-feedback" disabled={botTurn} />
              <button type="submit" disabled={botTurn}>Play Survival word</button>
            </div>
          </form>
          <p id="survival-feedback" role="status">{message}</p>
          {run.words.length > 0 && <ul className="word-chain" aria-label="Survival word chain">{run.words.map((item, index) => <li key={item}><strong>{index % 2 ? 'Bot' : 'You'}:</strong> {item}</li>)}</ul>}
        </>
      )}
    </section>
  );
}
