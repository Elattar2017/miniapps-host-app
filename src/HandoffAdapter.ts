import { Alert, Clipboard, Linking, Platform, Share } from 'react-native';
import {
  handoffLabel,
  handoffTarget,
  type HandoffHandler,
  type HandoffRequest,
  type HandoffStatus,
} from '@attar/enterprise-module-sdk';

export type AllowHandoff = (request: HandoffRequest) => boolean;

function prompt(signal: AbortSignal, title: string, label: string, available: boolean) {
  return new Promise<'open' | 'copy' | 'cancel'>(resolve => {
    if (signal.aborted) return resolve('cancel');
    const finish = (choice: 'open' | 'copy' | 'cancel') => {
      signal.removeEventListener('abort', cancel);
      resolve(choice);
    };
    const cancel = () => finish('cancel');
    signal.addEventListener('abort', cancel, { once: true });
    Alert.alert(
      available ? title : 'App unavailable',
      label,
      [
        { text: 'Cancel', style: 'cancel', onPress: cancel },
        { text: 'Copy', onPress: () => finish('copy') },
        ...(available ? [{ text: title, onPress: () => finish('open') }] : []),
      ],
      { cancelable: true, onDismiss: cancel },
    );
  });
}

export function createHandoffHandler(allow: AllowHandoff): HandoffHandler {
  return async request => {
    const target = handoffTarget(request);
    if (!target) return 'invalid';
    const { signal } = request;
    const approved = () => !signal.aborted && allow(request) === true;
    if (!approved()) return 'denied';
    const label = handoffLabel(target);
    const title =
      target.action === 'share_link'
        ? 'Share link'
        : target.action === 'call'
        ? 'Open dialer'
        : 'Open directions';
    const url =
      target.action === 'call'
        ? 'tel:' + target.phoneNumber
        : target.action === 'open_directions'
        ? (Platform.OS === 'ios' ? 'https://maps.apple.com/?daddr=' : 'geo:0,0?q=') +
          target.latitude +
          ',' +
          target.longitude
        : undefined;
    const copy = (): HandoffStatus => {
      if (!approved()) return 'denied';
      Clipboard.setString(label);
      return 'copied';
    };
    let available = false;
    try {
      available = url ? await Linking.canOpenURL(url) : typeof Share.share === 'function';
    } catch {
      /* Offer copy. */
    }
    if (!approved()) return 'denied';
    const choice = await prompt(signal, title, label, available);
    if (choice === 'cancel') return available ? 'cancelled' : 'unavailable';
    if (choice === 'copy') return copy();
    if (!approved()) return 'denied';
    try {
      if (url) {
        await Linking.openURL(url);
        return 'opened';
      }
      const result = await Share.share({ message: label });
      if (result.action === Share.dismissedAction) return 'cancelled';
      // Android resolves at chooser launch even when the user later dismisses it.
      return Platform.OS === 'ios' && result.action === Share.sharedAction ? 'opened' : 'unconfirmed';
    } catch {
      if (!approved()) return 'denied';
      return (await prompt(signal, title, label, false)) === 'copy' ? copy() : 'unavailable';
    }
  };
}
