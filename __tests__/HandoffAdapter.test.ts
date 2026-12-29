import { Alert, Clipboard, Linking, Platform, Share } from 'react-native';
import { createHandoffHandler } from '../src/HandoffAdapter';
import type { HandoffRequest } from '@attar/enterprise-module-sdk';

const scope = { moduleId: 'm', userId: 'u', tenantId: 't', screenId: 's' };
const phone: HandoffRequest = {
  ...scope,
  signal: new AbortController().signal,
  action: 'call',
  phoneNumber: '+12025550123',
};
const link: HandoffRequest = {
  ...scope,
  signal: new AbortController().signal,
  action: 'share_link',
  link: 'https://example.org/help',
};
const original = Platform.OS;
afterEach(() => {
  Platform.OS = original;
  jest.restoreAllMocks();
});
function choose(label: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    const button = buttons?.find(b => b.text === label);
    if (!button) throw Error('Missing button');
    button.onPress?.();
  });
}
it('requires approval before showing a destination or checking app availability', async () => {
  const alert = choose('Open dialer');
  const check = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  const open = createHandoffHandler(() => false);
  expect(await open(phone)).toBe('denied');
  expect(alert).not.toHaveBeenCalled();
  expect(check).not.toHaveBeenCalled();
});
it('offers copy when the device has no handler and never opens the dialer', async () => {
  const alert = choose('Copy');
  const copy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => {});
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  expect(await createHandoffHandler(() => true)(phone)).toBe('copied');
  expect(alert.mock.calls[0][0]).toBe('App unavailable');
  expect(copy).toHaveBeenCalledWith('+12025550123');
  expect(open).not.toHaveBeenCalled();
});
it('opens the reviewed dialer target only after confirmation', async () => {
  choose('Open dialer');
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  expect(await createHandoffHandler(() => true)(phone)).toBe('opened');
  expect(open).toHaveBeenCalledWith('tel:+12025550123');
});
it('creates coordinate-only maps links', async () => {
  choose('Open directions');
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const request: HandoffRequest = {
    ...scope,
    signal: new AbortController().signal,
    action: 'open_directions',
    latitude: 0,
    longitude: -1.5,
  };
  const handler = createHandoffHandler(() => true);
  Platform.OS = 'ios';
  expect(await handler(request)).toBe('opened');
  expect(open).toHaveBeenLastCalledWith('https://maps.apple.com/?daddr=0,-1.5');
  Platform.OS = 'android';
  expect(await handler(request)).toBe('opened');
  expect(open).toHaveBeenLastCalledWith('geo:0,0?q=0,-1.5');
});
it('distinguishes iOS dismissal and Android chooser launch from confirmed share', async () => {
  choose('Share link');
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  const handler = createHandoffHandler(() => true);
  Platform.OS = 'android';
  expect(await handler(link)).toBe('unconfirmed');
  Platform.OS = 'ios';
  share.mockResolvedValueOnce({ action: Share.dismissedAction });
  expect(await handler(link)).toBe('cancelled');
  expect(await handler(link)).toBe('opened');
});
it('ignores confirmation from an expired session', async () => {
  const task = new AbortController();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  const result = createHandoffHandler(() => true)({ ...link, signal: task.signal });
  task.abort();
  alert.mock.calls[0][2]?.find(b => b.text === 'Share link')?.onPress?.();
  expect(await result).toBe('cancelled');
  expect(share).not.toHaveBeenCalled();
});
