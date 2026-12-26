import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { avatar, renderApp } from '../test-utils.tsx';

const option = (group: string, name: string) =>
  within(screen.getByRole('group', { name: group })).getByRole('radio', { name });
const save = () => screen.getByRole('button', { name: 'Save' });

describe('AvatarView', () => {
  it('shows the saved settings', async () => {
    renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    expect(option('Build', 'Regular')).toBeChecked();
    expect(option('Shape', 'Straight')).toBeChecked();
    expect(option('Skin tone', 'Medium')).toBeChecked();
    expect(option('Hairstyle', 'Short')).toBeChecked();
    expect(option('Hair color', 'Dark brown')).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Height' })).toHaveDisplayValue('5 ft 8 in');
    expect(save()).toBeDisabled();
  });
  it('saves the complete settings', async () => {
    const { server } = renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Skin tone', 'Deep'));
    await userEvent.type(screen.getByLabelText(/^Chest/), '40');
    await userEvent.selectOptions(screen.getByLabelText('Height'), '6 ft 0 in');
    await userEvent.click(save());
    expect(await screen.findByText('Saved.')).toBeVisible();
    // A slow computer can send a preview request during the save.
    expect(server.changes.find((change) => change.method === 'PUT')).toEqual({
      method: 'PUT',
      path: '/api/avatar',
      body: {
        settings: {
          height_in: 72,
          build: 'regular',
          shape: 'straight',
          chest_in: 40,
          waist_in: null,
          hips_in: null,
          skin: '#5b3a29',
          hair: { style: 'short', color: '#3a271d' },
        },
      },
    });
  });
  it('sends one preview request for quick changes', async () => {
    const { server } = renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    // fireEvent has no delay, so both clicks always come before the request.
    fireEvent.click(option('Shape', 'Curved'));
    fireEvent.click(option('Build', 'Broad'));
    await waitFor(() => expect(server.changes).not.toHaveLength(0));
    expect(server.changes).toHaveLength(1);
    expect(server.changes[0]).toMatchObject({
      path: '/api/avatar/preview',
      body: { settings: { build: 'broad', shape: 'curved' } },
    });
  });
  it.each([
    ['Build', 'Broad'],
    ['Shape', 'Curved'],
  ])('replaces the measures after a change of %s', async (group, name) => {
    const { server } = renderApp('/avatar', { avatar: { ...avatar, settings: { ...avatar.settings, chest_in: 34 } } });
    expect(await screen.findByLabelText(/^Chest/)).toHaveValue(34);
    expect(screen.getByText(/^Using your measurements/)).toBeVisible();
    await userEvent.click(option(group, name));
    expect(screen.getByLabelText(/^Chest/)).toHaveValue(null);
    expect(screen.getByText(/^These are the sizes for/)).toHaveTextContent(name.toLowerCase());
    await waitFor(() => expect(server.changes.at(-1)).toMatchObject({ body: { settings: { chest_in: null } } }));
    await userEvent.click(screen.getByRole('button', { name: 'Undo changes' }));
    expect(screen.getByLabelText(/^Chest/)).toHaveValue(34);
  });
  it('shows a preview error', async () => {
    const { server } = renderApp('/avatar');
    server.errors.set('/api/avatar/preview', { status: 400, error: 'Pick another build.' });
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Build', 'Broad'));
    expect(await screen.findByText('Pick another build.')).toBeVisible();
  });
  it('keeps the changes after a failed save', async () => {
    const { server } = renderApp('/avatar');
    server.errors.set('/api/avatar', { status: 500, error: 'The disk is full.' });
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Hairstyle', 'No hair'));
    await userEvent.click(save());
    expect(await screen.findByText('The disk is full.')).toBeVisible();
    expect(option('Hairstyle', 'No hair')).toBeChecked();
    expect(save()).toBeEnabled();
  });
  it('undoes the changes', async () => {
    renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Shape', 'Curved'));
    await userEvent.type(screen.getByLabelText(/^Waist/), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Undo changes' }));
    expect(screen.getByLabelText(/^Waist/)).toHaveValue(null);
    expect(option('Shape', 'Straight')).toBeChecked();
    expect(save()).toBeDisabled();
  });
  it('keeps the draft when the user leaves the view', async () => {
    renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Shape', 'Curved'));
    await userEvent.click(screen.getByRole('link', { name: /^Looks/ }));
    await userEvent.click(screen.getByRole('link', { name: /^Avatar\s*unsaved changes/ }));
    expect(option('Shape', 'Curved')).toBeChecked();
  });
  it('keeps the draft when the agent changes the avatar', async () => {
    const { server } = renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Shape', 'Curved'));
    server.update({ avatar: { ...avatar, profile: { ...avatar.profile, skin: '#5b3a29' } } });
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(option('Skin tone', 'Deep')).toBeChecked());
    expect(option('Shape', 'Curved')).toBeChecked();
  });
  it('remembers the unit', async () => {
    const { unmount } = renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    await userEvent.click(option('Units', 'Centimeters'));
    expect(screen.getByLabelText('Height')).toHaveDisplayValue('173 cm');
    unmount();
    renderApp('/avatar');
    await screen.findByRole('heading', { name: 'Avatar' });
    expect(option('Units', 'Centimeters')).toBeChecked();
  });
  it('accepts a custom color', async () => {
    renderApp('/avatar');
    fireEvent.change(await screen.findByLabelText('Choose custom hair color'), { target: { value: '#00ff00' } });
    expect(option('Hair color', 'Dark brown')).not.toBeChecked();
    expect(save()).toBeEnabled();
  });
});
