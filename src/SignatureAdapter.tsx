import React, { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type {
  SignatureAdapter,
  SignatureRequest,
  SignaturePadProps,
  PrepareSignature,
  PickedAttachment,
} from '@attar/enterprise-module-sdk';

export type SignatureOperator = {
  authorize: (request: SignatureRequest) => Promise<{ url: string; token: string }>;
  alternative: PrepareSignature;
};

export function preparePng(
  png: string,
  request: SignatureRequest,
  authorize: SignatureOperator['authorize'],
): PickedAttachment {
  png = png.replace(/\s/g, '');
  return {
    type: 'image/png',
    size: Math.floor((png.replace(/=+$/, '').length * 3) / 4),
    release() {
      png = '';
    },
    async upload({ signal, onProgress }) {
      if (!png || signal.aborted) throw Error('Unavailable');
      const { url, token } = await authorize({ ...request, signal });
      if (signal.aborted || !png || !token || !/^https:\/\/[^/\s]+\//i.test(url)) throw Error('Unavailable');
      const blob = require('react-native-blob-util')
        .default as typeof import('react-native-blob-util').default;
      const transfer = blob
        .config({ timeout: 60000, followRedirect: false })
        .fetch('POST', url, { Authorization: 'Bearer ' + token, 'Content-Type': 'multipart/form-data' }, [
          { name: 'file', filename: 'signature.png', type: 'image/png', data: png },
        ]);
      const abort = () => {
        void Promise.resolve(transfer.cancel()).catch(() => {});
      };
      signal.addEventListener('abort', abort);
      try {
        transfer.uploadProgress((sent, total) => {
          if (total > 0) onProgress(sent / total);
        });
        const response = await transfer;
        if (signal.aborted || response.info().status < 200 || response.info().status >= 300)
          throw Error('Upload failed');
        return (await response.json()).attachmentId;
      } finally {
        signal.removeEventListener('abort', abort);
      }
    },
  };
}

export function createSignatureAdapter(operator: SignatureOperator): SignatureAdapter {
  function Pad({ locked, onDrawing }: SignaturePadProps) {
    const svg = useRef<Svg>(null);
    const [path, draw] = useState('');
    const last = useRef('');
    const points = useRef(0);
    const prepare: PrepareSignature = request =>
      new Promise((resolve, reject) => {
        if (!svg.current || request.signal.aborted) return resolve(null);
        const abort = () => resolve(null);
        request.signal.addEventListener('abort', abort);
        try {
          svg.current.toDataURL(bytes => {
            request.signal.removeEventListener('abort', abort);
            if (request.signal.aborted) return resolve(null);
            if (!bytes) return reject(Error('Capture unavailable'));
            resolve(preparePng(bytes, request, operator.authorize));
          });
        } catch {
          request.signal.removeEventListener('abort', abort);
          reject(Error('Capture unavailable'));
        }
      });
    function append(event: GestureResponderEvent, move: boolean) {
      if (locked || points.current >= 4096) return;
      const { locationX, locationY } = event.nativeEvent;
      if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return;
      const point = Math.round(locationX) + ' ' + Math.round(locationY);
      if (move && (!last.current || point === last.current)) return;
      last.current = point;
      points.current++;
      const segment = (move ? 'L' : 'M') + point;
      draw(previous => previous + segment);
      if (move) onDrawing(prepare);
    }
    return (
      <View
        accessibilityLabel={locked ? 'Review your signature' : 'Draw inside this box'}
        style={{
          height: 180,
          overflow: 'hidden',
          borderRadius: 12,
          backgroundColor: 'white',
          borderWidth: 1,
          borderColor: '#64748B',
        }}
        onStartShouldSetResponder={() => !locked}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => append(e, false)}
        onResponderMove={e => append(e, true)}
      >
        <Svg ref={svg} pointerEvents="none" width="100%" height="100%">
          <Rect width="100%" height="100%" fill="#fff" />
          {!!path && (
            <Path
              d={path}
              fill="none"
              stroke="#172554"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </Svg>
      </View>
    );
  }
  return { Pad, alternative: operator.alternative };
}
