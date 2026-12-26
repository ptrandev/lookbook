import { useId, type ReactNode } from 'react';

interface Choice {
  value: string;
  name: string;
  picture?: ReactNode;
}

interface Props {
  title: string;
  choices: Choice[];
  value: string;
  onChange: (value: string) => void;
  /** Extra controls after the radio buttons. */
  children?: ReactNode;
}

/** A group of radio buttons that look like tiles. */
export function ChoiceGroup({ title, choices, value, onChange, children }: Props) {
  const group = useId();
  return (
    <fieldset className="choices">
      <legend>{title}</legend>
      <div>
        {choices.map((choice) => (
          <label key={choice.value} className="choice">
            <input
              type="radio"
              className="sr"
              name={group}
              value={choice.value}
              checked={choice.value === value}
              onChange={() => onChange(choice.value)}
            />
            {choice.picture}
            <span>{choice.name}</span>
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  );
}
