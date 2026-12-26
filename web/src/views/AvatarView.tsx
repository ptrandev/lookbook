import { AvatarForm } from '../components/AvatarForm.tsx';
import { AvatarPreview } from '../components/AvatarPreview.tsx';
import { Main, TitleBar } from '../components/Main.tsx';
import { useAvatarPreview } from '../hooks/useAvatarPreview.ts';

export function AvatarView() {
  const { frame, parts, error } = useAvatarPreview();
  return (
    <>
      <AvatarPreview frame={frame} parts={parts} error={error} />
      <Main isWide>
        <TitleBar title="Avatar" />
        <AvatarForm frame={frame} />
      </Main>
    </>
  );
}
