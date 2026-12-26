import { useId, useState, type ChangeEvent } from 'react';
import { fromUnit, rangeInUnit, toUnit, type Range, type Unit } from '../lib/units.ts';
import { Button } from './ui/button.tsx';
import { Input } from './ui/input.tsx';
import { Label } from './ui/label.tsx';

interface Props {
  title: string;
  /** Inches, or null for the default. */
  value: number | null;
  defaultValue: number;
  range: Range;
  unit: Unit;
  onChange: (value: number | null) => void;
}

/** A measurement around the body. An empty field means the default size. */
export function MeasureField({ title, value, defaultValue, range, unit, onChange }: Props) {
  const id = useId();
  const [low, high] = rangeInUnit(range, unit);
  // Text that is out of range stays in the field but doesn't change the value.
  const [typed, setTyped] = useState({ text: '', value, unit, isValid: true });
  const isTyped = typed.value === value && typed.unit === unit && typed.text !== '';
  const text = isTyped ? typed.text : value === null ? '' : toUnit(value, unit);
  const isInvalid = isTyped && !typed.isValid;

  const type = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const isValid = target.validity.valid;
    const next = !isValid ? value : target.value === '' ? null : fromUnit(target.valueAsNumber, unit);
    setTyped({ text: target.value, value: next, unit, isValid });
    if (next !== value) onChange(next);
  };
  const reset = () => {
    setTyped({ text: '', value: null, unit, isValid: true });
    onChange(null);
  };
  return (
    <div>
      <Label htmlFor={id} className="font-normal">
        {title} <span className="text-muted-foreground">({unit})</span>
      </Label>
      <Input
        id={id}
        className="placeholder:text-foreground"
        type="number"
        inputMode="decimal"
        min={low}
        max={high}
        step="any"
        placeholder={String(toUnit(defaultValue, unit))}
        value={text}
        aria-invalid={isInvalid}
        aria-describedby={`${id}-hint`}
        onChange={type}
      />
      <p id={`${id}-hint`} className={isInvalid ? 'text-destructive' : 'text-muted-foreground'}>
        {isInvalid ? `Enter ${low} to ${high}` : `${low} to ${high}`}
      </p>
      {(value !== null || isInvalid) && (
        <Button
          type="button"
          variant="link"
          size="text"
          aria-label={`Use the default ${title.toLowerCase()}`}
          onClick={reset}
        >
          Use default
        </Button>
      )}
    </div>
  );
}
