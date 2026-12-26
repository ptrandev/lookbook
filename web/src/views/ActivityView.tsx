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
        <p className="max-w-[48ch] pb-11 text-muted-foreground">
          Changes appear here when your agent updates your closet or you save an outfit.
        </p>
      )}
      {days.map(({ name, entries }) => (
        <section key={name}>
          <h3>{name}</h3>
          <ul className="mt-2.5 mb-10 max-w-205 border-t">
            {entries.map((entry) => (
              <ActivityRow key={entry.at + entry.text} entry={entry} />
            ))}
          </ul>
        </section>
      ))}
    </Main>
  );
}
