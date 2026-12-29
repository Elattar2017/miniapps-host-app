import React, { useMemo, useState } from 'react';
import { View, Text, Button } from 'react-native';
import type { DocumentResolver, DocumentViewerAdapter, PdfProps } from '@attar/enterprise-module-sdk';

function PdfPage({ uri, failed }: PdfProps) {
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const source = useMemo(() => ({ uri, cache: false }), [uri]);
  const Pdf = require('react-native-pdf').default as typeof import('react-native-pdf').default;
  return (
    <View style={{ flex: 1 }}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1 }}
      >
        <Pdf
          style={{ flex: 1 }}
          source={source}
          enablePaging
          scrollEnabled={false}
          page={page}
          fitPolicy={2}
          enableAnnotationRendering={false}
          enableTextSelection={false}
          trustAllCerts={false}
          onPressLink={() => {}}
          onError={failed}
          onLoadComplete={total => setCount(total)}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button title="Previous" disabled={page === 1} onPress={() => setPage(page - 1)} />
        <Text accessibilityLiveRegion="polite">{count ? page + ' / ' + count : 'Loading…'}</Text>
        <Button title="Next" disabled={page >= count} onPress={() => setPage(page + 1)} />
      </View>
    </View>
  );
}
export function createDocumentAdapter(resolve: DocumentResolver): DocumentViewerAdapter {
  return { resolve, Pdf: PdfPage };
}
