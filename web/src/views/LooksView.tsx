import type { ReactNode } from 'react';
import { LookCard } from '../components/LookCard.tsx';
import { Main, TitleBar } from '../components/Main.tsx';
import { RemoveButton } from '../components/RemoveButton.tsx';
import { useCloset } from '../store/ClosetContext.tsx';

function Section({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <>
      <TitleBar title={title} />
      {children.length > 0 ? <ul className="looks">{children}</ul> : <p className="none soft">{empty}</p>}
    </>
  );
}

/** Saved outfits and the daily picks from the agent. */
export function LooksView() {
  const { state } = useCloset();
  return (
    <Main isWide>
      <Section title="Saved outfits" empty="Name and save an outfit to see it here.">
        {state.outfits.map((outfit) => (
          <li key={outfit.name}>
            <LookCard outfit={outfit} />
            <RemoveButton name={outfit.name} />
          </li>
        ))}
      </Section>
      <Section
        title="Daily picks"
        empty="Ask your agent for daily outfit picks. This shows picks for up to seven days."
      >
        {state.days.map((outfit) => (
          <li key={`${outfit.date} ${outfit.name}`}>
            <LookCard outfit={outfit} day={outfit.date} />
          </li>
        ))}
      </Section>
    </Main>
  );
}
