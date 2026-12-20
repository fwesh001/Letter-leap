import { metrics } from './progress/bests';
import type { Metric } from './progress/bests';
import { useProgress } from './progress/ProgressProvider';

const labels: Record<Metric, string> = {
  'classic.easy': 'Classic · Easy',
  'classic.medium': 'Classic · Medium',
  'classic.hard': 'Classic · Hard',
  'survival.floor': 'Survival',
};

export function PersonalBests() {
  const { bests, account, resolving, sync } = useProgress();
  const source = resolving ? 'Checking sign-in' : !account ? 'This browser'
    : sync === 'synced' ? 'Account synced' : sync === 'offline' ? 'Sync paused' : 'Syncing';
  return (
    <section className="personal-bests" aria-labelledby="bests-title">
      <div className="section-heading">
        <h2 id="bests-title">Personal bests</h2>
        <span className="micro">{source}</span>
      </div>
      {resolving ? <p>Checking your records…</p> : metrics.some(metric => bests[metric]) ? <dl>
        {metrics.map(metric => {
          const value = bests[metric];
          return (
            <div key={metric}>
              <dt>{labels[metric]}</dt>
              <dd>{!value ? <span className="no-best">No best yet</span>
                : metric === 'survival.floor' ? <>Floor {value}</> : <>{value} <small>pts</small></>}</dd>
            </div>
          );
        })}
      </dl> : <p>Set your first record in Classic or Survival.</p>}
    </section>
  );
}
