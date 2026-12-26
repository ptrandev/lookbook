import { useId, useMemo, useState, type SyntheticEvent } from 'react';
import { useStoredState } from '../hooks/useStoredState.ts';
import { errorMessage } from '../lib/api.ts';
import { DEFAULT_MEASURES, defaultMeasures, type Measure } from '../lib/avatar.ts';
import { drawHead } from '../lib/drawing.ts';
import { capitalize } from '../lib/names.ts';
import type { Frame } from '../lib/types.ts';
import { heightOptions, isUnit, type Range, type Unit } from '../lib/units.ts';
import { useAvatar } from '../store/AvatarContext.tsx';
import { useCloset } from '../store/ClosetContext.tsx';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { ColorGroup } from './ColorGroup.tsx';
import { Drawing } from './Drawing.tsx';
import { MeasureField } from './MeasureField.tsx';
import { Button } from './ui/button.tsx';
import { Label } from './ui/label.tsx';
import { NativeSelect } from './ui/native-select.tsx';

const UNITS = [
  { value: 'in', name: 'Feet and inches' },
  { value: 'cm', name: 'Centimeters' },
];
const MEASURES: { key: Measure; title: string }[] = [
  { key: 'chest_in', title: 'Chest' },
  { key: 'waist_in', title: 'Waist' },
  { key: 'hips_in', title: 'Hips' },
];
const NO_RANGE: Range = [0, 999];

const named = (values: string[]) => values.map((value) => ({ value, name: capitalize(value) }));

function HeightField({ unit }: { unit: Unit }) {
  const id = useId();
  const { choices } = useCloset().state.avatar;
  const { look, change } = useAvatar();
  const options = heightOptions(choices.ranges.height_in ?? NO_RANGE, unit, look.height_in);
  return (
    <div>
      <Label htmlFor={id}>Height</Label>
      <NativeSelect
        id={id}
        className="mb-2 w-full max-w-50 focus:border-b-2 focus:outline-none"
        value={look.height_in}
        onChange={(event) => change({ height_in: Number(event.target.value) })}
      >
        {options.map(({ inches, text }) => (
          <option key={inches} value={inches}>
            {text}
          </option>
        ))}
      </NativeSelect>
      <p className="text-muted-foreground">Your height sets how long clothes look on your avatar.</p>
    </div>
  );
}

/** Build, shape, and measurements. They belong together: a build or shape sets all three measurements. */
function Body({ unit }: { unit: Unit }) {
  const { choices } = useCloset().state.avatar;
  const { look, change } = useAvatar();
  const defaults = defaultMeasures(look, choices);
  const isMeasured = MEASURES.some(({ key }) => look[key] !== null);
  return (
    <fieldset className="grid min-w-0 gap-5 border p-5">
      {/* The float keeps the title inside the border. */}
      <legend className="float-left font-bold">Body</legend>
      <div className="clear-both flex flex-wrap gap-x-10 gap-y-5">
        <ChoiceGroup
          title="Build"
          choices={named(choices.builds)}
          value={look.build}
          onChange={(build) => change({ build, ...DEFAULT_MEASURES })}
        />
        <ChoiceGroup
          title="Shape"
          choices={named(choices.shapes)}
          value={look.shape}
          onChange={(shape) => change({ shape, ...DEFAULT_MEASURES })}
        />
      </div>
      <div className="grid grid-cols-[repeat(3,minmax(0,160px))] gap-x-6">
        {MEASURES.map(({ key, title }) => (
          <MeasureField
            key={key}
            title={title}
            value={look[key]}
            defaultValue={defaults[key]}
            range={choices.ranges[key] ?? NO_RANGE}
            unit={unit}
            onChange={(value) => change({ [key]: value })}
          />
        ))}
      </div>
      <p className="text-muted-foreground">
        {isMeasured
          ? 'Using your measurements. Pick a build or shape to replace them with its sizes.'
          : `These are the sizes for a ${look.build}, ${look.shape} body. Enter your own for a closer match.`}
      </p>
    </fieldset>
  );
}

function HairStyles({ frame }: { frame: Frame }) {
  const { choices } = useCloset().state.avatar;
  const { look, change } = useAvatar();
  const styles = useMemo(
    () =>
      choices.hair.map((style) => ({
        value: style,
        name: style === 'none' ? 'No hair' : capitalize(style),
        picture: (
          <Drawing svg={drawHead({ ...frame, hair: style })} className="h-25 w-21 bg-stage forced-color-adjust-none" />
        ),
      })),
    [choices.hair, frame],
  );
  return (
    <ChoiceGroup
      title="Hairstyle"
      choices={styles}
      value={look.hair_style}
      onChange={(hair_style) => change({ hair_style })}
    />
  );
}

interface SaveBarProps {
  isSaving: boolean;
  message: { text: string; isBad: boolean };
  onUndo: () => void;
}

function SaveBar({ isSaving, message, onUndo }: SaveBarProps) {
  const { isUnsaved } = useAvatar();
  const text = message.text || (isUnsaved ? 'Unsaved changes.' : '');
  return (
    <div className="sticky bottom-0 z-1 flex flex-wrap items-center gap-x-5.5 border-t bg-background py-3.5">
      <Button disabled={!isUnsaved || isSaving}>Save</Button>
      <Button type="button" variant="link" size="text" disabled={!isUnsaved || isSaving} onClick={onUndo}>
        Undo changes
      </Button>
      <p className={message.isBad ? 'text-destructive' : 'text-muted-foreground'} role="status">
        {text}
      </p>
    </div>
  );
}

/** The avatar settings. `frame` is the body in the preview. */
export function AvatarForm({ frame }: { frame: Frame }) {
  const { choices } = useCloset().state.avatar;
  const { look, isUnsaved, change, save, undo } = useAvatar();
  const [unit, setUnit] = useStoredState<Unit>('localStorage', 'unit', 'in', isUnit);
  const [isSaving, setIsSaving] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [result, setResult] = useState({ text: '', isBad: false });

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await save();
      setResult({ text: 'Saved.', isBad: false });
    } catch (error) {
      setResult({ text: errorMessage(error), isBad: true });
    } finally {
      setIsSaving(false);
    }
  };
  const undoAll = () => {
    undo();
    setUndoCount(undoCount + 1);
    setResult({ text: '', isBad: false });
  };
  const message = isUnsaved && !result.isBad ? { text: '', isBad: false } : result;
  return (
    <form className="grid max-w-190 gap-7.5" onSubmit={(event) => void submit(event)}>
      <ChoiceGroup
        title="Units"
        choices={UNITS}
        value={unit}
        onChange={(value) => setUnit(value === 'cm' ? 'cm' : 'in')}
      />
      <HeightField unit={unit} />
      {/* The key also resets text that was out of range. */}
      <Body key={undoCount} unit={unit} />
      <ColorGroup title="Skin tone" colors={choices.skin} value={look.skin} onChange={(skin) => change({ skin })} />
      <HairStyles frame={frame} />
      <ColorGroup
        title="Hair color"
        colors={choices.hair_colors}
        value={look.hair_color}
        onChange={(hair_color) => change({ hair_color })}
      />
      <p className="text-muted-foreground">Ask your agent to add glasses to your closet.</p>
      <SaveBar isSaving={isSaving} message={message} onUndo={undoAll} />
    </form>
  );
}
