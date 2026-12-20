import { ModeHeading, WordChain, WordEntry, WordPrompt } from './GameUI';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { loadGameDictionary } from './game/dictionary';
import { awaitingBot } from './game/solo-bot.ts';
import { maxSurvivalHearts, playSurvivalBot, spendSurvivalToken, startSurvival, submitSurvival, SURVIVAL_BOT_DELAY_MS, wordsPerSurvivalFloor } from './game/survival.ts';
import type { SurvivalRun } from './game/survival.ts';

import { useProgress } from './progress/ProgressProvider';
const rejection = {
  empty: 'Type a word first.',
  repeated: 'That word is already in this chain.',
  'too-short': 'Your word is shorter than the floor minimum.',
  'wrong-letter': 'Start with the required letter.',
  'not-in-dictionary': 'That word is not in the dictionary.',
  'banned-letter': 'That word contains the corrupted letter.',
  ended: 'The run has ended.',
  'bot-turn': 'Wait for the bot’s turn.',
};

export function SurvivalGame() {
  const [run, setRun] = useState<SurvivalRun>();
  const [dictionary, setDictionary] = useState<ReadonlySet<string>>();
  const { owner, bests, record } = useProgress();
  const runOwner = useRef('guest');
  const best = bests['survival.floor'] ?? 0;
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
    record(runOwner.current, 'survival.floor', run.floor);
  }, [ended, run, record]);

  useEffect(() => {
    if (!run || !dictionary || !botTurn) return;
    const timer = window.setTimeout(() => {
      const next = playSurvivalBot(run, dictionary);
      setRun(current => current === run ? next : current);
      if (!next.botStuck) {
        const floor = next.floor > run.floor ? ` Floor ${next.floor} reached.` : '';
        setMessage(`Bot played ${next.words.at(-1)}. Your turn: ${next.nextLetter.toUpperCase()}.${floor}`);
      }
    }, SURVIVAL_BOT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [run, dictionary, botTurn]);

  async function start() {
    setLoading(true);
    setLoadError(false);
    try {
      setDictionary(await loadGameDictionary());
      runOwner.current = owner;
      setRun(startSurvival());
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
      const reward = [
        step.advanced && `Floor ${step.run.floor} reached.`,
        step.run.tokens > run.tokens && 'Rare combo! +1 token.',
        step.run.hearts > run.hearts && 'Perfect streak! +1 heart.',
      ].filter(Boolean).join(' ');
      setMessage(`${step.result.word} accepted. ${reward ? reward + ' ' : ''}Bot is thinking…`);
    } else {
      const cost = step.run.hearts < run.hearts ? ' One heart lost.' : '';
      if (cost) {
        setWord('');
        input.current?.focus();
      }
      setMessage(rejection[step.result.reason] + cost);
    }
  }

  function useToken(action: 'reset' | 'skip') {
    if (!run) return;
    const next = spendSurvivalToken(run, action);
    if (next === run) return;
    setRun(next);
    setWord('');
    const floor = next.floor > run.floor ? ` Floor ${next.floor} reached.` : '';
    setMessage(action === 'reset' ? `New starting letter: ${next.nextLetter.toUpperCase()}.` : `Safe skip used. No heart lost.${floor}`);
    // Spending the last token disables its button, so return focus to play.
    input.current?.focus();
  }

  return (
    <section className={alive ? 'in-round' : 'game-setup'} aria-labelledby="survival-title">
      <ModeHeading mode="survival" playing={alive}>
        {alive && <strong className="heart-count">
          <span aria-hidden="true">{'♥'.repeat(run.hearts)}{'♡'.repeat(maxSurvivalHearts - run.hearts)}</span>
          <span className="sr-only">{run.hearts} of {maxSurvivalHearts} hearts</span>
        </strong>}
      </ModeHeading>
      {!alive && (
        <>
          {ended ? <p className="result" role="status">{run.botStuck ? 'You win! The bot ran out of words.' : 'Run over.'} You reached floor {run.floor}.</p>
            : <p>No timer. Each mistake costs a heart. Every ten turns, the minimum word length goes up.</p>}
          <dl className="mode-rules">
            <div><dt>Hearts</dt><dd>{maxSurvivalHearts}</dd></div>
            <div><dt>Letters</dt><dd>3+</dd></div>
            <div><dt>Tokens</dt><dd>2</dd></div>
          </dl>
          <p className="best-line">Deepest floor: <strong>{best || 'None yet'}</strong></p>
          <button ref={replay} type="button" disabled={loading} onClick={() => void start()}>
            {loading ? 'Loading dictionary…' : ended ? 'Try Survival again' : 'Start Survival'}
          </button>
          {loadError && <p role="alert">Couldn’t load the dictionary. Try again.</p>}
        </>
      )}
      {alive && (
        <>
          <div className="floor-progress">
            <strong>Floor {run.floor}</strong>
            <progress aria-label="Floor progress" max={wordsPerSurvivalFloor} value={run.exchanges % wordsPerSurvivalFloor} />
            <span>{run.exchanges % wordsPerSurvivalFloor}/{wordsPerSurvivalFloor}</span>
          </div>
          <div id="survival-rule">
            <WordPrompt letter={run.nextLetter} minimum={run.floor} turn={botTurn ? 'Bot’s turn' : 'Your turn'} />
            {run.corruption && <p className="corruption">Avoid <strong>{run.corruption.letter.toUpperCase()}</strong> for {run.corruption.remaining} more {run.corruption.remaining === 1 ? 'turn' : 'turns'}.</p>}
          </div>
          <WordEntry letter={botTurn ? undefined : run.nextLetter} id="survival-word" label="Survival word" input={input} value={word} setValue={setWord}
            onSubmit={submit} waiting={botTurn} describedBy="survival-rule survival-feedback" />
          <p id="survival-feedback" className="feedback" role="status">{message}</p>
          <div className="tools-heading"><strong>{run.tokens} {run.tokens === 1 ? 'token' : 'tokens'}</strong><span>1 per use</span></div>
          <div className="survival-tools" role="group" aria-label="Survival token tools" aria-describedby="survival-token-help">
            <button type="button" className="back-button" disabled={botTurn || !run.tokens} onClick={() => useToken('reset')}>Reroll letter</button>
            <button type="button" className="back-button" disabled={botTurn || !run.tokens} onClick={() => useToken('skip')}>Safe skip</button>
          </div>
          <details id="survival-token-help">
            <summary>How tokens work</summary>
            <p>Reroll changes your starting letter. Safe skip advances the floor counter without risking a heart. Use two letters from Q, X, U, Z, V, W, Y in one word to earn a token.</p>
          </details>
          <WordChain words={run.words} label="Survival word chain" />
        </>
      )}
    </section>
  );
}
