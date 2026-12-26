import { Main, TitleBar } from '../components/Main.tsx';
import { PieceList } from '../components/PieceList.tsx';
import { useCloset } from '../store/ClosetContext.tsx';

export function WishlistView() {
  const { wanted } = useCloset();
  if (wanted.length > 0) return <PieceList items={wanted} title="Wishlist" filterKeys={['category']} />;
  return (
    <Main>
      <div className="max-w-[48ch] pb-11">
        <TitleBar title="Wishlist" />
        <p>Ask your agent to add a piece to your wishlist, then try it in an outfit here.</p>
      </div>
    </Main>
  );
}
