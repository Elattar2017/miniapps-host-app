import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {brand} from '../theme';

type Message = {
  id: string;
  createdAt: string;
  payload: {title: string; body: string};
};

type Props = {baseUrl: string; token: string};

// Refresh the authenticated subscriber inbox on focus and manual refresh.
export function InboxScreen({baseUrl, token}: Props) {
  const focused = useIsFocused();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    token: string;
    messages?: Message[];
  }>();

  useEffect(() => {
    if (!focused) return;
    setResult(undefined);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setResult({token});
    }, 10000);
    async function load() {
      try {
        const response = await fetch(baseUrl + '/api/notifications/inbox', {
          headers: {Authorization: 'Bearer ' + token},
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Inbox unavailable');
        const {data} = await response.json();
        if (
          !Array.isArray(data) ||
          !data.every(
            message =>
              typeof message?.id === 'string' &&
              typeof message.payload?.title === 'string' &&
              typeof message.payload?.body === 'string',
          )
        ) {
          throw new Error('Invalid inbox response');
        }
        if (!controller.signal.aborted) setResult({token, messages: data});
      } catch {
        if (!controller.signal.aborted) setResult({token});
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [baseUrl, token, focused, attempt]);

  if (!focused) return null;
  if (!result || result.token !== token) {
    return (
      <ActivityIndicator
        style={styles.loading}
        color={brand.purple}
        accessibilityLabel="Loading inbox"
      />
    );
  }
  const {messages} = result;
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.note}>
          {messages ? 'Latest messages' : 'Could not load your inbox.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setAttempt(n => n + 1)}
          hitSlop={10}
        >
          <Text style={styles.action}>
            {messages ? 'Refresh' : 'Try again'}
          </Text>
        </Pressable>
      </View>
      {messages && (
        <FlatList
          data={messages}
          keyExtractor={item => item.id}
          ListEmptyComponent={<Text style={styles.note}>No messages yet.</Text>}
          renderItem={({item}) => (
            <View style={styles.card}>
              <Text style={styles.title}>{item.payload.title}</Text>
              <Text style={styles.body}>{item.payload.body}</Text>
              <Text style={styles.note}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {flex: 1},
  container: {
    flex: 1,
    backgroundColor: brand.background,
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
  },
  action: {fontWeight: '600', color: brand.purple},
  note: {color: brand.textSecondary, fontSize: 13},
  card: {
    backgroundColor: brand.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  title: {fontSize: 16, color: brand.textPrimary, fontWeight: '700'},
  body: {fontSize: 15, color: brand.textPrimary, marginVertical: 8},
});
