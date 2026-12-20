import type { FormEventHandler, ReactNode, Ref } from 'react';

const iconPaths = {
  bolt: 'M13 2 4 13h7l-1 9 10-12h-7l1-8Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  versus: 'M3 8h16m-4-4 4 4-4 4m6 4H5m4-4-4 4 4 4',
  arrow: 'M6 18 18 6M7 6h11v11',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20.5 14a8.6 8.6 0 0 1-10.5-10.5A8.7 8.7 0 1 0 20.5 14Z',
} as const;

export function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

export const headings = {
  classic: { title: 'Classic', icon: 'bolt', tag: 'Time attack' },
  survival: { title: 'Survival', icon: 'heart', tag: 'Endurance' },
  multiplayer: { title: 'Multiplayer', icon: 'versus', tag: 'Versus' },
} as const;

export function ModeHeading({ mode, playing, children }: {
  mode: keyof typeof headings; playing: boolean; children?: ReactNode;
}) {
  const { title, icon, tag } = headings[mode];
  return (
    <div className="mode-heading">
      <span className="mode-mark" aria-hidden="true"><Icon name={icon} /></span>
      <div>
        {!playing && <span className="micro">{tag}</span>}
        <h2 id={mode + '-title'}>{title}</h2>
      </div>
      {playing && children}
    </div>
  );
}

export function WordPrompt({ letter, minimum, turn, children }: {
  letter: string; minimum: number; turn: string; children?: ReactNode;
}) {
  return (
    <div className="word-prompt">
      <strong className="letter-tile"><span className="sr-only">Start with </span>{letter.toUpperCase()}</strong>
      <div className="turn-copy"><strong>{turn}</strong><span>{minimum}+ letters</span></div>
      {children}
    </div>
  );
}

export function WordEntry({ id, label, input, value, setValue, onSubmit, waiting, letter, describedBy }: {
  id: string; label: string; input: Ref<HTMLInputElement>; value: string; setValue: (word: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>; waiting: boolean; letter?: string; describedBy?: string;
}) {
  return (
    <form onSubmit={event => {
      if (waiting) event.preventDefault();
      else onSubmit(event);
    }}>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <div className="word-entry">
        <input id={id} ref={input} value={value} onChange={event => setValue(event.target.value)}
          placeholder={letter ? `Start with ${letter.toUpperCase()}` : "Wait for the bot"} autoComplete="off" autoCorrect="off" autoCapitalize="off"
          spellCheck={false} enterKeyHint="go" maxLength={64} aria-describedby={describedBy} />
        <button type="submit" disabled={waiting} onPointerDown={event => event.preventDefault()}>
          Play <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}

export function WordChain({ words, label, solo = true }: {
  words: readonly string[]; label: string; solo?: boolean;
}) {
  if (!words.length) return null;
  return (
    <div className="history">
      <h3 className="micro">Latest words</h3>
      <ul className="word-chain" aria-label={label}>
        {words.slice().reverse().map((item, index) => (
          <li key={item}>{solo && <strong>{(words.length - index) % 2 ? 'You' : 'Bot'}: </strong>}{item}</li>
        ))}
      </ul>
    </div>
  );
}
