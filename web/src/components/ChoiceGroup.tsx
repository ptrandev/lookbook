import { useId, type ReactNode } from 'react';
import { RadioGroup, RadioGroupItem } from './ui/radio-group.tsx';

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
    <RadioGroup>
      {/* A group inside another group has a lighter title. */}
      <legend className="mb-2.5 font-bold in-[fieldset_fieldset]:font-normal">{title}</legend>
      <div className="flex flex-wrap gap-2.5">
        {choices.map((choice) => (
          <RadioGroupItem
            key={choice.value}
            name={group}
            value={choice.value}
            checked={choice.value === value}
            onChange={() => onChange(choice.value)}
          >
            {choice.picture}
            <span>{choice.name}</span>
          </RadioGroupItem>
        ))}
        {children}
      </div>
    </RadioGroup>
  );
}
