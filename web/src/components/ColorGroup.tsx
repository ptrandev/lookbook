import { capitalize } from '../lib/names.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';

function Swatch({ color }: { color: string }) {
  // The CSP blocks style attributes, but not the fill attribute.
  return (
    <svg className="swatch" viewBox="0 0 1 1" aria-hidden="true">
      <rect width="1" height="1" fill={color} />
    </svg>
  );
}

interface Props {
  title: string;
  /** Hex colors by name. */
  colors: Record<string, string>;
  value: string;
  onChange: (color: string) => void;
}

/** Named colors, and a color picker for any other color. */
export function ColorGroup({ title, colors, value, onChange }: Props) {
  const choices = Object.entries(colors).map(([name, color]) => ({
    value: color,
    name: capitalize(name),
    picture: <Swatch color={color} />,
  }));
  const isCustom = !Object.values(colors).includes(value);
  return (
    <ChoiceGroup title={title} choices={choices} value={value} onChange={onChange}>
      <label className={isCustom ? 'choice chosen' : 'choice'}>
        <input
          type="color"
          className="swatch"
          aria-label={`Choose custom ${title.toLowerCase()}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>Custom</span>
      </label>
    </ChoiceGroup>
  );
}
