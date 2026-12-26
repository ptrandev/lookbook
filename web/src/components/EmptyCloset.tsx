import { useRef, useState } from 'react';
import { copyText } from '../lib/clipboard.ts';
import { Main, TitleBar } from './Main.tsx';
import { Button } from './ui/button.tsx';
import { Textarea } from './ui/textarea.tsx';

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
      <div className="max-w-[48ch] pb-11">
        <TitleBar title="Your closet is empty" />
        <p>Send this to your agent to add clothes to your closet.</p>
        <Textarea
          ref={message}
          className="mt-4 mb-3.5 min-h-49"
          readOnly
          value={FIRST_MESSAGE}
          aria-label="Message for your agent"
        />
        <Button type="button" onClick={() => void copy()}>
          Copy message
        </Button>
        <p className="text-muted-foreground" role="status">
          {result}
        </p>
      </div>
    </Main>
  );
}
