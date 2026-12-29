import blob from 'react-native-blob-util';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createSignatureAdapter, preparePng } from '../src/SignatureAdapter';
import type { SignatureRequest } from '@attar/enterprise-module-sdk';
jest.mock('react-native-blob-util', () => ({ __esModule: true, default: { config: jest.fn() } }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Rect: 'Rect', Path: 'Path' }));

it.each([false, true])('scopes PNG authorization and releases temporary data (cancel %s)', async cancel => {
  const controller = new AbortController();
  const { signal } = controller;
  const request: SignatureRequest = {
    tenantId: 't',
    moduleId: 'delivery',
    screenId: 's',
    userId: 'u',
    fieldId: 'signature',
    consentId: 'delivery_v1',
    consentText: 'Received.',
    method: 'drawn',
    accept: ['image/png'],
    maxSize: 2097152,
    signal,
  };
  const authorize = jest.fn(async () => ({ url: 'https://example.invalid/attachment', token: 'test' }));
  const transfer = Object.assign(
    Promise.resolve({ info: () => ({ status: 201 }), json: async () => ({ attachmentId: 'att_test' }) }),
    { uploadProgress: jest.fn(), cancel: jest.fn(async () => {}) },
  );
  const fetch = jest.fn(() => transfer);
  (blob.config as jest.Mock).mockReturnValue({ fetch });
  const file = preparePng('YQ==', request, authorize);
  const options = { signal, onProgress: jest.fn() };
  const result = file.upload(options);
  await Promise.resolve();
  expect(authorize).toHaveBeenCalledWith(request);
  expect(fetch).toHaveBeenCalledTimes(1);
  if (cancel) {
    controller.abort();
    await expect(result).rejects.toThrow();
    expect(transfer.cancel).toHaveBeenCalled();
  } else await expect(result).resolves.toEqual('att_test');
  file.release!();
  await expect(file.upload(options)).rejects.toThrow();
  expect(authorize).toHaveBeenCalledTimes(1);
});

it('requires movement, freezes the reviewed mark and ignores a cancelled PNG export', async () => {
  const authorize = jest.fn();
  const { Pad } = createSignatureAdapter({ authorize, alternative: jest.fn() });
  const onDrawing = jest.fn();
  const toDataURL = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Pad locked={false} onDrawing={onDrawing} />, { createNodeMock: () => ({ toDataURL }) });
  });
  const pad = tree.root.findByProps({ accessibilityLabel: 'Draw inside this box' }).props;
  const point = (x: number) => ({ nativeEvent: { locationX: x, locationY: 12 } });
  act(() => {
    pad.onResponderGrant(point(5));
    pad.onResponderMove(point(5));
  });
  expect(onDrawing).not.toHaveBeenCalled();
  act(() => pad.onResponderMove(point(27)));
  expect(onDrawing).toHaveBeenCalledTimes(1);
  act(() => tree.update(<Pad locked onDrawing={onDrawing} />));
  const review = tree.root.findByProps({ accessibilityLabel: 'Review your signature' }).props;
  expect(review.onStartShouldSetResponder()).toBe(false);
  act(() => review.onResponderMove(point(45)));
  expect(tree.root.findByType('Path' as any).props.d).toBe('M5 12L27 12');
  expect(toDataURL).not.toHaveBeenCalled();
  const controller = new AbortController();
  const result = onDrawing.mock.calls[0][0]({ signal: controller.signal });
  controller.abort();
  toDataURL.mock.calls[0][0]('YQ==');
  await expect(result).resolves.toBeNull();
  expect(authorize).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
