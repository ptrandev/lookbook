import { EmptyCloset } from '../components/EmptyCloset.tsx';
import { PieceList } from '../components/PieceList.tsx';
import { count } from '../lib/names.ts';
import { useCloset } from '../store/ClosetContext.tsx';

export function ClosetView() {
  const { owned, state } = useCloset();
  if (owned.length === 0) return <EmptyCloset />;
  const { wrong } = state;
  return (
    <PieceList items={owned} title="All clothes" filterKeys={['category', 'formality', 'warmth', 'kind']}>
      {wrong.length > 0 && (
        <p className="mb-4.5 text-muted-foreground">
          {count(wrong.length, 'piece')} couldn’t load ({wrong.join(', ')}). Ask your agent to run `lookbook check`.
        </p>
      )}
    </PieceList>
  );
}
