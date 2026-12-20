import { AccountPanel } from './AccountPanel';
import { PersonalBests } from './PersonalBests';
import { useProgress } from './progress/ProgressProvider';
import { useLayoutEffect, useRef, useState } from 'react';
import { ClassicGame } from './ClassicGame';
import { SurvivalGame } from './SurvivalGame';
import { MultiplayerGame } from './MultiplayerGame';

const modes = [
  { id: 'classic', number: '01', mark: 'bolt', label: 'Classic', tag: 'TIME ATTACK', description: 'Race the clock against the bot and chase your best score.', Game: ClassicGame },
  { id: 'survival', number: '02', mark: 'heart', label: 'Survival', tag: 'ENDURANCE', description: 'Climb the floors, protect your hearts, and adapt to new rules.', Game: SurvivalGame },
  { id: 'multiplayer', number: '03', mark: 'versus', label: 'Multiplayer', tag: 'VERSUS', description: 'Share a room code and see who can keep the chain alive.', Game: MultiplayerGame },
] as const;
type Mode = typeof modes[number]['id'];
type Theme = 'light' | 'dark';
const themeKey = 'letter-leap-preview.theme';

function readTheme(): Theme | undefined {
  try {
    const saved = localStorage.getItem(themeKey);
    return saved === 'light' || saved === 'dark' ? saved : undefined;
  } catch { return undefined; }
}

const iconPaths = {
  bolt: 'M13 2 4 13h7l-1 9 10-12h-7l1-8Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  versus: 'M3 8h16m-4-4 4 4-4 4m6 4H5m4-4-4 4 4 4',
  arrow: 'M6 18 18 6M7 6h11v11',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20.5 14a8.6 8.6 0 0 1-10.5-10.5A8.7 8.7 0 1 0 20.5 14Z',
} as const;

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

function ChainArt() {
  return (
    <div className="chain-art" aria-hidden="true">
      <div className="art-top"><span><i /> CHAIN IN MOTION</span><span>FIG. 01</span></div>
      <svg className="tile-field" viewBox="0 0 510 282" fill="none">
        <ellipse cx="255" cy="141" rx="208" ry="85" stroke="#544d70" strokeDasharray="4 7" transform="rotate(-18 255 141)" />
        <ellipse cx="255" cy="141" rx="209" ry="103" stroke="#403a56" transform="rotate(19 255 141)" />
        <path d="M82 167C148 183 205 157 260 121C324 78 373 80 438 105" stroke="#9c85ff" strokeWidth="2" strokeDasharray="5 9" />
        <g className="arcade-spark" stroke="#e1ff65" strokeWidth="2.5"><path d="M80 62v26m-13-13h26m338 105v34m-17-17h34"/><path d="m361 48 12-12m-6 22 16-3M115 209l-12 12m20-4-5 15"/></g>
        <g transform="translate(83 109) rotate(-12 56 53)">
          <g className="arcade-tile tile-a"><rect y="10" width="110" height="108" rx="21" fill="#594391"/><rect width="110" height="108" rx="21" fill="#b7a3ff"/><text x="53" y="77" textAnchor="middle" fill="#181329">L</text><text className="tile-number" x="92" y="23" fill="#332855">1</text></g>
        </g>
        <g transform="translate(202 79) rotate(9 56 53)">
          <g className="arcade-tile tile-b"><rect y="11" width="112" height="110" rx="21" fill="#788737"/><rect width="112" height="110" rx="21" fill="#e1ff65"/><text x="54" y="79" textAnchor="middle" fill="#1b2310">E</text><text className="tile-number" x="95" y="23" fill="#333b15">1</text></g>
        </g>
        <g transform="translate(328 48) rotate(-11 56 53)">
          <g className="arcade-tile tile-c"><rect y="11" width="110" height="108" rx="21" fill="#8d5d72"/><rect width="110" height="108" rx="21" fill="#ffacd0"/><text x="54" y="78" textAnchor="middle" fill="#291826">A</text><text className="tile-number" x="93" y="23" fill="#5e3046">1</text></g>
        </g>
      </svg>
      <div className="art-bottom"><span>LAST LETTER SETS THE NEXT MOVE</span><span>↗</span></div>
    </div>
  );
}

export function Arcade() {
  const { owner } = useProgress();
  const [mode, setMode] = useState<Mode>();
  const [theme, setTheme] = useState(readTheme);
  const navigationRequested = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const active = modes.find(item => item.id === mode);

  useLayoutEffect(() => {
    if (!navigationRequested.current) return;
    navigationRequested.current = false;
    (mode ? panel.current : title.current)?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [mode]);

  function navigate(next?: Mode) {
    if (next === mode) return;
    navigationRequested.current = true;
    setMode(next);
  }

  function toggleTheme() {
    const effective = theme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = effective === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem(themeKey, next); } catch { /* Session-only theme. */ }
  }

  return (
    <div className="arcade" data-theme={theme}>
      <a className="skip-link" href="#arcade-main">Skip to content</a>
      <header className="site-header">
        <div className="site-inner">
          <button className="brand" type="button" onClick={() => navigate()} aria-label="Letter Leap home">
            <span className="brand-tile" aria-hidden="true">L<span><Icon name="arrow" /></span></span>
            <span>LETTER<span className="brand-divider">/</span>LEAP</span>
          </button>
          <div className="header-right">
            <span className="build-status"><i /> PLAYTEST BUILD</span>
            <button className="theme-switch" type="button" onClick={toggleTheme} aria-label="Switch color theme">
              <span className="sun" aria-hidden="true"><Icon name="sun" /></span><span className="moon" aria-hidden="true"><Icon name="moon" /></span>
            </button>
          </div>
        </div>
      </header>
      <main id="arcade-main" className="arcade-main" tabIndex={-1}>
        {!active && (
          <>
            <section className="hero" aria-labelledby="arcade-title">
              <div className="hero-copy">
                <p className="micro hero-label"><span>✦</span> THE WORD-CHAIN ARCADE</p>
                <h1 id="arcade-title" tabIndex={-1} ref={title}>One word.<br /><em>Next move.</em></h1>
                <p className="hero-description">Your last letter is their first. Chain words against the bot, climb floors, or go head-to-head with friends.</p>
                <button className="primary hero-start" type="button" onClick={() => navigate('classic')}>Play Classic <span aria-hidden="true">→</span></button>
              </div>
              <ChainArt />
            </section>
            <section className="mode-selection" aria-labelledby="mode-title">
              <div className="section-heading"><h2 id="mode-title">Pick your mode</h2><span className="micro">01 — 03</span></div>
              <ul className="mode-grid">
                {modes.map(item => (
                  <li key={item.id}>
                    <button className="mode-card" data-mode={item.id} type="button" onClick={() => navigate(item.id)}>
                      <span className="mode-top"><span className="mode-mark" aria-hidden="true"><Icon name={item.mark} /></span><span className="micro">{item.number} / {item.tag}</span></span>
                      <span className="mode-title">{item.label}<span aria-hidden="true"><Icon name="arrow" /></span></span>
                      <span className="mode-description">{item.description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <PersonalBests />
            <AccountPanel />
          </>
        )}
        <div className="play-view" hidden={!active} ref={panel} tabIndex={-1} aria-label={active ? `${active.label} game` : undefined}>
          {active && (
            <>
              <nav className="game-nav" aria-label="Game navigation">
                <button type="button" className="back-button" onClick={() => navigate()}>← All modes</button>
                <span className="micro">MODE {active.number} / {active.tag}</span>
              </nav>
              <h1 className="sr-only">{active.label} game</h1>
            </>
          )}
          {/* Solo runs belong to one player. Multiplayer rooms are independent of sign-in. */}
          {modes.map(({ id, Game }) => (
            <div className="game-panel" data-mode={id} key={id} hidden={mode !== id}>
              <Game key={id === 'multiplayer' ? id : owner} />
            </div>
          ))}
        </div>
      </main>
      <footer className="site-footer"><span>LETTER / LEAP</span><span>Keep the chain going<span aria-hidden="true"> ↗</span></span></footer>
    </div>
  );
}
