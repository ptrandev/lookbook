import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Unit } from '../lib/units.ts';
import { MeasureField } from './MeasureField.tsx';

function setup(initial: number | null = null, unit: Unit = 'in') {
  const onChange = vi.fn();
  function Field() {
    const [value, setValue] = useState(initial);
    onChange.mockImplementation(setValue);
    return (
      <MeasureField title="Waist" value={value} defaultValue={32} range={[20, 64]} unit={unit} onChange={onChange} />
    );
  }
  render(<Field />);
  return { onChange, field: screen.getByLabelText(/^Waist/) };
}

describe('MeasureField', () => {
  it('shows the default as a placeholder', () => {
    const { field } = setup();
    expect(field).toHaveAttribute('placeholder', '32');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('converts centimeters', async () => {
    const { field, onChange } = setup(null, 'cm');
    await userEvent.type(field, '80');
    expect(onChange).toHaveBeenLastCalledWith(31.5);
    expect(field).toHaveValue(80);
  });
  it('rejects a value out of range', async () => {
    const { field, onChange } = setup();
    await userEvent.type(field, '99');
    expect(onChange).not.toHaveBeenCalled();
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('Enter 20 to 64');
    await userEvent.click(screen.getByRole('button', { name: 'Use the default waist' }));
    expect(field).toHaveValue(null);
    expect(field).toBeValid();
  });
  it('returns to the default when the field is empty', async () => {
    const { field, onChange } = setup(30);
    await userEvent.clear(field);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
