import { ActivityRow } from '../components/ActivityRow.tsx';
import { Main, TitleBar } from '../components/Main.tsx';
import { byDay } from '../lib/activity.ts';
import { useCloset } from '../store/ClosetContext.tsx';

export function ActivityView() {
  const { state } = useCloset();
  const days = byDay(state.activity);
  return (
    <Main isWide>
      <TitleBar title="Activity" />
      {days.length === 0 && (
        <p className="none soft">Changes appear here when your agent updates your closet or you save an outfit.</p>
      )}
      {days.map(({ name, entries }) => (
        <section key={name}>
          <h3>{name}</h3>
          <ul className="log">
            {entries.map((entry) => (
              <ActivityRow key={entry.at + entry.text} entry={entry} />
            ))}
          </ul>
        </section>
      ))}
    </Main>
  );
}
