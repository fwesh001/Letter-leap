import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CLASSIC_DIFFICULTIES, classicMinimumLength, playClassicBot, secondsRemaining, startClassic, submitClassic } from './game/classic.ts';
import type { ClassicDifficulty, ClassicRound } from './game/classic.ts';
import { awaitingBot, BOT_DELAY_MS } from './game/solo-bot.ts';
import { loadGameDictionary } from './game/dictionary';

const BEST_KEY = 'letter-leap-preview.classic-best';
const messages = {
  empty: 'Type a word first.',
  repeated: 'That word is already in this chain.',
  'wrong-letter': 'Start with the highlighted letter.',
  'not-in-dictionary': 'That word is not in the dictionary.',
  'banned-letter': 'This word contains a banned letter.',
  expired: 'Time is up.',
  'bot-turn': 'Wait for the bot’s turn.',
  ended: 'This round is over.',
};

function readBest(difficulty: ClassicDifficulty): number {
  try {
    const saved = Number(localStorage.getItem(`${BEST_KEY}.${difficulty}`));
    return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

export function ClassicGame() {
  const [dictionary, setDictionary] = useState<ReadonlySet<string>>();
  const [loadStatus, setLoadStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [round, setRound] = useState<ClassicRound>();
  const [remaining, setRemaining] = useState(0);
  const [word, setWord] = useState('');
  const [feedback, setFeedback] = useState('');
  const [difficulty, setDifficulty] = useState<ClassicDifficulty>('easy');
  const [best, setBest] = useState(() => readBest('easy'));
  const config = CLASSIC_DIFFICULTIES[difficulty];
  const entry = useRef<HTMLInputElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!round) return;
    const refresh = () => setRemaining(secondsRemaining(round, performance.now()));
    refresh();
    const timer = window.setInterval(refresh, 100);
    return () => window.clearInterval(timer);
  }, [round]);

  const ended = round !== undefined && (remaining === 0 || round.botStuck === true);
  const botTurn = round !== undefined && !ended && awaitingBot(round.words);
  const score = round?.score ?? 0;

  useEffect(() => {
    if (!ended) return;
    setBest((previous) => Math.max(previous, score));
    try {
      localStorage.setItem(`${BEST_KEY}.${difficulty}`, String(Math.max(readBest(difficulty), score)));
    } catch {
      // The score remains usable for the current session.
    }
    replay.current?.focus();
  }, [difficulty, ended, score]);

  useEffect(() => {
    if (round && !ended && !botTurn) entry.current?.focus();
  }, [round, ended, botTurn]);

  useEffect(() => {
    if (!round || !dictionary || !botTurn) return;
    const timer = window.setTimeout(() => {
      const now = performance.now();
      const next = playClassicBot(round, dictionary, now);
      if (next === round) return;
      setRound(current => current === round ? next : current);
      if (!next.botStuck) setFeedback(`Bot played ${next.words.at(-1)}. Your turn: ${next.nextLetter.toUpperCase()}.`);
    }, BOT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [round, dictionary, botTurn]);

  async function start() {
    let words = dictionary;
    if (!words) {
      setLoadStatus('loading');
      try {
        words = await loadGameDictionary();
        if (!mounted.current) return;
        setDictionary(words);
      } catch {
        if (mounted.current) setLoadStatus('error');
        return;
      }
    }
    const openingLetters = ['a', 'c', 'e', 'm', 's', 't'];
    const open = openingLetters[Math.floor(Math.random() * openingLetters.length)] ?? 'a';
    setLoadStatus('idle');
    const now = performance.now();
    const next = startClassic(now, open, difficulty);
    setRemaining(secondsRemaining(next, now));
    setRound(next);
    setWord('');
    setFeedback('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!round || !dictionary) return;
    const { round: next, result } = submitClassic(round, word, dictionary, performance.now());
    if (!result.accepted) {
      setRound(next);
      setFeedback(result.reason === 'too-short'
        ? `Use at least ${classicMinimumLength(round)} letters.`
        : messages[result.reason]);
      if (result.reason === 'expired') setRemaining(0);
      else entry.current?.focus();
      return;
    }
    setRound(next);
    setWord('');
    setFeedback(`${result.word} accepted. +${config.bonusSeconds}s. Bot is thinking…`);
  }

  return (
    <section className="classic" aria-labelledby="classic-title">
      <h2 id="classic-title">Classic</h2>
      <p>Take turns with the bot and beat your best. Longer, rarer words and streaks earn bonus points.</p>
      {(!round || ended) && (
        <div className="classic-setup">
          <label htmlFor="classic-difficulty">Difficulty</label>
          <select id="classic-difficulty" value={difficulty} disabled={loadStatus === 'loading'} onChange={(event) => {
            const selected = event.target.value as ClassicDifficulty;
            setDifficulty(selected);
            setBest(readBest(selected));
            setRound(undefined);
            setFeedback('');
          }}>
            {Object.entries(CLASSIC_DIFFICULTIES).map(([value, options]) =>
              <option key={value} value={value}>{options.label}</option>)}
          </select>
          <p>{config.seconds}s to start · {config.minimumLength}+ letters · +{config.bonusSeconds}s per accepted word</p>
        </div>
      )}
      <p>{config.label} personal best: <strong>{best}</strong></p>
      {!round && (
        <>
          <button type="button" disabled={loadStatus === 'loading'} onClick={() => void start()}>
            {loadStatus === 'loading' ? 'Loading dictionary…' : loadStatus === 'error' ? 'Try again' : 'Start Classic'}
          </button>
          {loadStatus === 'error' && <p role="alert">Couldn’t load the dictionary. Try again.</p>}
        </>
      )}
      {round && !ended && (
        <>
          <div className="round-stats">
            <p aria-label="Required starting letter">{botTurn ? 'Bot starts with' : 'Start with'} <strong>{round.nextLetter.toUpperCase()}</strong></p>
            <p role="timer" aria-label="Time left">{remaining}s</p>
            <p>Minimum: <strong>{classicMinimumLength(round)} letters</strong></p>
            <p>Score: <strong>{score}</strong></p>
          </div>
          <form onSubmit={submit}>
            <label htmlFor="classic-word">Your word</label>
            <div className="word-entry">
              <input id="classic-word" ref={entry} value={word} onChange={(event) => setWord(event.target.value)}
                autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" maxLength={64}
                aria-describedby="classic-feedback" disabled={botTurn} />
              <button type="submit" disabled={botTurn}>Play word</button>
            </div>
          </form>
          <p role="status">{remaining > 0 && remaining <= 10 ? 'Time is running low.' : ''}</p>
          <p id="classic-feedback" role="status">{feedback}</p>
          {round.words.length > 0 && <ul className="word-chain" aria-label="Word chain">{round.words.map((item, index) => <li key={item}><strong>{index % 2 ? 'Bot' : 'You'}:</strong> {item}</li>)}</ul>}
        </>
      )}
      {ended && (
        <>
          <p role="status">{round.botStuck ? 'You win! The bot ran out of words.' : 'Time’s up.'} Final score: <strong>{score}</strong>. Chain: {round.words.length} {round.words.length === 1 ? 'word' : 'words'}.</p>
          <button ref={replay} type="button" onClick={() => void start()}>Play again</button>
        </>
      )}
    </section>
  );
}
