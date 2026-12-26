import { useRef, useState } from 'react';
import { copyText } from '../lib/clipboard.ts';
import { Main, TitleBar } from './Main.tsx';

const FIRST_MESSAGE =
  'Set up my closet with the `lookbook` command. Ask for my height and build, then ask for photos or shop links. ' +
  'Add each piece with its type, color, size, and photo. Check each drawing, then run `lookbook check` and fix what it finds.';

/** Start screen with a first message for the agent. */
export function EmptyCloset() {
  const message = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState('');
  const copy = async () => {
    if (!message.current) return;
    const isCopied = await copyText(message.current);
    setResult(
      isCopied
        ? 'Copied. Paste it into your agent’s chat.'
        : 'Copy the selected message with your keyboard or phone menu.',
    );
  };
  return (
    <Main>
      <div className="none">
        <TitleBar title="Your closet is empty" />
        <p>Send this to your agent to add clothes to your closet.</p>
        <textarea ref={message} readOnly value={FIRST_MESSAGE} aria-label="Message for your agent" />
        <button type="button" className="solid" onClick={() => void copy()}>
          Copy message
        </button>
        <p className="soft" role="status">
          {result}
        </p>
      </div>
    </Main>
  );
}
