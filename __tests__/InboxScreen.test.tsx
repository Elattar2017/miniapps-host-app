import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {InboxScreen} from '../src/screens/InboxScreen';

jest.mock('@react-navigation/native', () => ({useIsFocused: () => true}));

const oldFetch = globalThis.fetch;
const inbox = (token: string) => (
  <InboxScreen baseUrl="http://127.0.0.1:3001" token={token} />
);
const response = (title: string) => ({
  ok: true,
  json: async () => ({
    data: [
      {
        id: '1',
        createdAt: '2026-01-01T00:00:00Z',
        payload: {title, body: 'Test body'},
      },
    ],
  }),
});
let tree: ReactTestRenderer;
const visibleText = () =>
  tree.root
    .findAll(node => typeof node.props.children === 'string')
    .map(node => node.props.children);

afterEach(() => {
  act(() => tree?.unmount());
  globalThis.fetch = oldFetch;
});

test('inbox shows a retry after failure and renders the message after recovery', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValueOnce({ok: false})
    .mockResolvedValueOnce(response('Recovered'));
  await act(async () => {
    tree = create(inbox('new'));
  });
  expect(visibleText()).toContain('Try again');
  await act(async () => {
    tree.root
      .findAll(
        node =>
          node.props.accessibilityRole === 'button' &&
          typeof node.props.onPress === 'function',
      )[0]
      .props.onPress();
  });
  expect(visibleText()).toContain('Recovered');
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://127.0.0.1:3001/api/notifications/inbox',
    expect.objectContaining({headers: {Authorization: 'Bearer new'}}),
  );
});

test('late response from a previous plan cannot replace the current inbox', async () => {
  let resolveOld!: (value: unknown) => void;
  const old = new Promise(resolve => {
    resolveOld = resolve;
  });
  const fetchInbox = jest
    .fn()
    .mockReturnValueOnce(old)
    .mockResolvedValueOnce(response('New plan'));
  globalThis.fetch = fetchInbox;
  await act(async () => {
    tree = create(inbox('old'));
  });
  await act(async () => {
    tree.update(inbox('new'));
  });
  expect(fetchInbox.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => {
    resolveOld(response('Previous plan'));
  });
  const screen = visibleText();
  expect(screen).toContain('New plan');
  expect(screen).not.toContain('Previous plan');
});
