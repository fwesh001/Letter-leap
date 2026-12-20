import { ModeHeading, WordChain, WordEntry, WordPrompt } from './GameUI';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CLASSIC_DIFFICULTIES, classicMinimumLength, playClassicBot, secondsRemaining, startClassic, submitClassic } from './game/classic.ts';
import type { ClassicDifficulty, ClassicRound } from './game/classic.ts';
import { awaitingBot, BOT_DELAY_MS } from './game/solo-bot.ts';
import { loadGameDictionary } from './game/dictionary';

import { useProgress } from './progress/ProgressProvider';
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

export function ClassicGame() {
  const [dictionary, setDictionary] = useState<ReadonlySet<string>>();
  const [loadStatus, setLoadStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [round, setRound] = useState<ClassicRound>();
  const [remaining, setRemaining] = useState(0);
  const [word, setWord] = useState('');
  const [feedback, setFeedback] = useState('');
  const [difficulty, setDifficulty] = useState<ClassicDifficulty>('easy');
  const { owner, bests, record } = useProgress();
  const roundOwner = useRef('guest');
  const best = bests[`classic.${difficulty}`] ?? 0;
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
    record(roundOwner.current, `classic.${difficulty}`, score);
    replay.current?.focus();
  }, [difficulty, ended, score, record]);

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
    roundOwner.current = owner;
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

  const playing = !!round && !ended;
  const lowTime = remaining <= 10;
  return (
    <section className={playing ? 'in-round' : 'game-setup'} aria-labelledby="classic-title">
      <ModeHeading mode="classic" playing={playing}>
        <div className="heading-score"><span>Score</span> <strong>{score}</strong></div>
      </ModeHeading>
      {!playing && (
        <>
          {ended ? (
            <p className="result" role="status">{round.botStuck ? 'You win! The bot ran out of words.' : 'Time’s up.'} Final score: <strong>{score}</strong>. Chain: {round.words.length} {round.words.length === 1 ? 'word' : 'words'}.</p>
          ) : (
            <p>Start each word with the last letter of the bot’s word. Earn bonuses for long words, rare letters and streaks.</p>
          )}
          <fieldset className="difficulty" disabled={loadStatus === 'loading'}>
            <legend>Difficulty</legend>
            <div>
              {Object.entries(CLASSIC_DIFFICULTIES).map(([value, options]) => (
                <label key={value}>
                  <input type="radio" className="sr-only" name="difficulty" value={value} checked={value === difficulty}
                    onChange={() => {
                      setDifficulty(value as ClassicDifficulty);
                      setRound(undefined);
                      setFeedback('');
                    }} />
                  <span>{options.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <dl className="mode-rules">
            <div><dt>Time</dt><dd>{config.seconds}s</dd></div>
            <div><dt>Letters</dt><dd>{config.minimumLength}+</dd></div>
            <div><dt>Per word</dt><dd>+{config.bonusSeconds}s</dd></div>
          </dl>
          <p className="best-line">{config.label} personal best: <strong>{best}</strong></p>
          <button ref={replay} type="button" disabled={loadStatus === 'loading'} onClick={() => void start()}>
            {loadStatus === 'loading' ? 'Loading dictionary…' : loadStatus === 'error' ? 'Try again' : ended ? 'Play again' : 'Start Classic'}
          </button>
          {loadStatus === 'error' && <p role="alert">Couldn’t load the dictionary. Try again.</p>}
        </>
      )}
      {playing && (
        <>
          <div className="round-summary"><span>{config.label} · Best {best}</span><span>{round.words.length} in chain</span></div>
          <div id="classic-rule">
            <WordPrompt letter={round.nextLetter} minimum={classicMinimumLength(round)} turn={botTurn ? 'Bot’s turn' : 'Your turn'}>
              <strong className={lowTime ? 'clock urgent' : 'clock'} role="timer" aria-label="Time left">{remaining}s</strong>
            </WordPrompt>
          </div>
          <WordEntry letter={botTurn ? undefined : round.nextLetter} id="classic-word" label="Your word" input={entry} value={word} setValue={setWord}
            onSubmit={submit} waiting={botTurn} describedBy="classic-rule classic-feedback" />
          <span className="sr-only" role="status">{lowTime ? 'Time is running low.' : ''}</span>
          <p className="feedback" id="classic-feedback" role="status">{feedback}</p>
          <WordChain words={round.words} label="Word chain" />
        </>
      )}
    </section>
  );
}
