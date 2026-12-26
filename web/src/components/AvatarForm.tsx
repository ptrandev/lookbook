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
    <div className="height">
      <label htmlFor={id}>Height</label>
      <select
        id={id}
        className="field"
        value={look.height_in}
        onChange={(event) => change({ height_in: Number(event.target.value) })}
      >
        {options.map(({ inches, text }) => (
          <option key={inches} value={inches}>
            {text}
          </option>
        ))}
      </select>
      <p className="soft">Your height sets how long clothes look on your avatar.</p>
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
    <fieldset className="body">
      <legend>Body</legend>
      <div className="figures">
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
      <div className="measures">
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
      <p className="soft">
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
        picture: <Drawing svg={drawHead({ ...frame, hair: style })} />,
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
    <div className="avatar-save">
      <button className="solid" disabled={!isUnsaved || isSaving}>
        Save
      </button>
      <button type="button" className="quiet" disabled={!isUnsaved || isSaving} onClick={onUndo}>
        Undo changes
      </button>
      <p className={message.isBad ? 'bad' : 'soft'} role="status">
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
    <form className="avatar-form" onSubmit={(event) => void submit(event)}>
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
      <p className="soft">Ask your agent to add glasses to your closet.</p>
      <SaveBar isSaving={isSaving} message={message} onUndo={undoAll} />
    </form>
  );
}
