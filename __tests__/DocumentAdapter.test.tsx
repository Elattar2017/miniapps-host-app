import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from 'react-native';
import { createDocumentAdapter } from '../src/DocumentAdapter';

jest.mock('react-native-pdf', () => ({ __esModule: true, default: 'Pdf' }));
test('the embedded document page uses a non-cached local file and explicit paging without external actions', () => {
  const { Pdf } = createDocumentAdapter(jest.fn());
  const failed = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Pdf uri="file:///cache/sample.pdf" failed={failed} />);
  });
  const page = () => tree.root.findByType('Pdf' as any).props;
  const next = () => tree.root.findAllByType(Button).find(button => button.props.title === 'Next')!.props;
  expect(page().source).toEqual({ uri: 'file:///cache/sample.pdf', cache: false });
  expect(page().enableAnnotationRendering).toBe(false);
  expect(page().enableTextSelection).toBe(false);
  expect(page().enablePaging).toBe(true);
  expect(page().onPressLink('https://example.invalid')).toBeUndefined();
  act(() => page().onLoadComplete(2));
  expect(next().disabled).toBe(false);
  act(() => next().onPress());
  expect(page().page).toBe(2);
  expect(next().disabled).toBe(true);
  const previous = tree.root.findAllByType(Button).find(button => button.props.title === 'Previous')!.props;
  act(() => previous.onPress());
  expect(page().page).toBe(1);
  act(() => page().onError(Error('file:///cache/sample.pdf')));
  expect(failed).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});
