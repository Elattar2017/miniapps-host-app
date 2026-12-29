import React, { useEffect, useMemo, useRef } from 'react';
import { useIsFocused } from '@react-navigation/native';
import Video, { SelectedTrackType, TextTrackType, type ISO639_1 } from 'react-native-video';
import type { MediaPlayerAdapter, PlaybackProps } from '@attar/enterprise-module-sdk';
import { operatorOrigin } from './helpers/session';

export function createMediaAdapter(baseUrl: string): MediaPlayerAdapter {
  const origin = operatorOrigin(baseUrl);
  return { Player: NativePlayback, allows: url => !!origin && url.startsWith(origin + '/') };
}

function NativePlayback(p: PlaybackProps) {
  const focused = useIsFocused();
  const duration = useRef(0);
  const started = useRef(false);
  const buffering = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function clearInterruption() {
    if (pending.current !== undefined) clearTimeout(pending.current);
    pending.current = undefined;
  }
  useEffect(() => clearInterruption, []);
  const source = useMemo(
    () => ({
      uri: p.source,
      startPosition: Math.round(p.startSeconds * 1000),
      textTracks: p.captions
        ? [
            {
              uri: p.captions,
              type: TextTrackType.VTT,
              title: 'Captions',
              language: p.captionLanguage as ISO639_1,
            },
          ]
        : undefined,
    }),
    [p.source, p.startSeconds, p.captions, p.captionLanguage],
  );
  useEffect(() => {
    if (!focused) p.interrupt();
  }, [focused]);
  if (!focused) return null;
  return (
    <Video
      source={source}
      accessibilityLabel={p.label}
      style={
        p.mediaKind === 'video'
          ? { width: '100%', aspectRatio: 16 / 9, backgroundColor: 'black' }
          : { height: 1, width: 1 }
      }
      playInBackground={false}
      playWhenInactive={false}
      disableFocus={false}
      controls={false}
      selectedTextTrack={
        p.captions && p.showCaptions
          ? { type: SelectedTrackType.TITLE, value: 'Captions' }
          : { type: SelectedTrackType.DISABLED }
      }
      onLoad={e => {
        duration.current = e.duration;
        p.progress(p.startSeconds, e.duration);
      }}
      onProgress={e => p.progress(e.currentTime, duration.current)}
      onAudioBecomingNoisy={p.interrupt}
      onAudioFocusChanged={e => {
        if (!e.hasAudioFocus) p.interrupt();
      }}
      onBuffer={e => {
        buffering.current = e.isBuffering;
        if (e.isBuffering) clearInterruption();
      }}
      onPlaybackRateChange={e => {
        clearInterruption();
        if (e.playbackRate > 0) started.current = true;
        else if (started.current && !buffering.current && e.playbackRate === 0 && duration.current > 0) {
          // Allow an end event in this turn to complete before treating a stop as an interruption.
          pending.current = setTimeout(p.interrupt, 100);
        }
      }}
      onError={() => p.fail()}
      onEnd={() => {
        clearInterruption();
        p.complete();
      }}
    />
  );
}
