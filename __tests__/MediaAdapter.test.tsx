import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createMediaAdapter } from '../src/MediaAdapter';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('react-native-video', () => ({
  __esModule: true,
  default: 'Video',
  SelectedTrackType: { TITLE: 'title', DISABLED: 'disabled' },
  TextTrackType: { VTT: 'text/vtt' },
}));

test('allows only the operator origin and pauses on audio interruptions and navigation', () => {
  const { Player, allows } = createMediaAdapter('https://example.org');
  const scope = { tenantId: 't', moduleId: 'm', screenId: 's' };
  expect(allows('https://example.org/sample.mp4', scope)).toBe(true);
  expect(allows('https://example.org.evil.invalid/sample.mp4', scope)).toBe(false);
  const interrupt = jest.fn();
  const render = () => (
    <Player
      source="https://example.org/clip.mp4"
      mediaKind="video"
      startSeconds={5.25}
      label="Example"
      captions="https://example.org/clip.vtt"
      captionLanguage="en"
      showCaptions
      interrupt={interrupt}
      fail={jest.fn()}
      progress={jest.fn()}
      complete={jest.fn()}
    />
  );
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(render());
  });
  const props = tree.root.findByType('Video' as any).props;
  expect(props.source.startPosition).toBe(5250);
  expect(props.source.textTracks[0].language).toBe('en');
  expect(props.playInBackground).toBe(false);
  act(() => props.onAudioFocusChanged({ hasAudioFocus: false }));
  act(() => props.onAudioBecomingNoisy());
  expect(interrupt).toHaveBeenCalledTimes(2);
  mockFocused = false;
  act(() => tree.update(render()));
  expect(tree.toJSON()).toBeNull();
  expect(interrupt).toHaveBeenCalledTimes(3);
  act(() => tree.unmount());
});
