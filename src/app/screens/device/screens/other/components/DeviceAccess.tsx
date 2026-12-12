import React, {useState} from 'react';
import {StyleSheet} from 'react-native';
import {
  Button,
  Divider,
  List,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import {useTranslation} from 'react-i18next';

import {KeyboardAvoidingContainer} from '@lib/components/KeyboardAvoidingContainer';
import {KeyboardAwareScrollView} from '@lib/components/KeyboardAwareScrollView';
import SaveBanner from '@lib/components/SaveBanner';
import {useActiveWiRocDevice} from '@lib/hooks/useActiveWiRocDevice';
import {useNotify} from '@lib/hooks/useNotify';
import {
  useWiRocPropertyMutation,
  useWiRocPropertyQuery,
} from '@lib/hooks/useWiRocPropertyQuery';
import {useStore} from '@store/index';

const configObj = require('../../../../../../../config/config.json');

export default function DeviceAccess() {
  const {t} = useTranslation();
  const deviceId = useActiveWiRocDevice();
  const notify = useNotify();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const {data: deviceName} = useWiRocPropertyQuery(deviceId, 'device/name');
  const bleConnectionStatus = useStore(
    state => state.wiRocDevices[deviceId]?.bleConnection?.status,
  );
  const isConnected = bleConnectionStatus === 'connected';

  const {data: savedLongPoll, isLoading: isLoadingLongPoll} =
    useWiRocPropertyQuery(deviceId, 'mcp/longpoll/enabled', {
      defaultValue: false,
    });

  const [pendingLongPoll, setPendingLongPoll] = useState<boolean | null>(null);
  const isLongPollDirty =
    pendingLongPoll !== null && pendingLongPoll !== savedLongPoll;
  const longPollValue =
    (isLongPollDirty ? pendingLongPoll : savedLongPoll) ?? false;

  const {mutate: updateLongPoll, isPending: isSavingLongPoll} =
    useWiRocPropertyMutation(deviceId, 'mcp/longpoll/enabled', {
      onError: () => {
        notify({type: 'error', message: t('Kunde inte uppdatera')});
      },
    });

  const saveLongPoll = () => {
    updateLongPoll(longPollValue, {
      onSuccess: () => setPendingLongPoll(null),
    });
  };

  const [bannerTop, setBannerTop] = useState(0);

  const grantAccess = async () => {
    if (!email || !password) {
      notify({
        type: 'error',
        message: t('Ange både e-postadress och lösenord'),
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        'https://monitor.wiroc.se/api/v1/DeviceAccess/grant',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Authorization': configObj.apiKey,
          },
          body: JSON.stringify({
            BTAddress: deviceId,
            UserEmail: email,
            UserPassword: password,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `HTTP ${response.status}`);
      }

      notify({
        type: 'info',
        message: t('Åtkomst beviljad till {{device}} för {{user}}', {
          device: deviceName ?? deviceId,
          user: email,
        }),
      });
      setEmail('');
      setPassword('');
    } catch (err) {
      notify({
        type: 'error',
        message:
          t('Kunde inte bevilja åtkomst: ') +
          (err instanceof Error ? err.message : t('Okänt fel')),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingContainer style={styles.scrollView}>
      <SaveBanner
        visible={isLongPollDirty}
        save={saveLongPoll}
        reload={() => setPendingLongPoll(null)}
        onHideAnimationFinished={() => setBannerTop(0)}
        onShowAnimationFinished={() => setBannerTop(133)}
      />
      <KeyboardAwareScrollView
        style={[styles.scrollView, {marginTop: bannerTop}]}
        contentContainerStyle={styles.container}>
        <Text style={styles.explanation}>
          {t(
            'Ange din email och lösenord till monitor.wiroc.se för att ge dig åtkomst att redigera denna enhet på monitor.wiroc.se',
          )}
        </Text>
        <TextInput
          mode="outlined"
          label={t('E-post')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          disabled={!isConnected || isLoading}
          style={styles.input}
        />
        <TextInput
          mode="outlined"
          label={t('Lösenord')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          disabled={!isConnected || isLoading}
          style={styles.input}
        />
        <Button
          icon="account-key"
          mode="contained"
          loading={isLoading}
          disabled={!isConnected || isLoading}
          onPress={grantAccess}
          style={styles.button}>
          {t('Ge åtkomst till enhet')}
        </Button>
        <Divider style={styles.divider} />
        <Text style={styles.sectionTitle}>
          {t('Fjärrstyrning från monitor')}
        </Text>
        <Text style={styles.explanation}>
          {t(
            'Låter enheten hämta kommandon från monitor.wiroc.se. Aktivera endast på en enhet per nätverk.',
          )}
        </Text>
        <List.Item
          title={t('Hämta kommandon')}
          description={longPollValue ? t('På') : t('Av')}
          left={props => <List.Icon {...props} icon="remote" />}
          right={props => (
            <Switch
              {...props}
              value={longPollValue}
              disabled={!isConnected || isLoadingLongPoll || isSavingLongPoll}
              onValueChange={value => setPendingLongPoll(value)}
            />
          )}
        />
      </KeyboardAwareScrollView>
    </KeyboardAvoidingContainer>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: 'rgb(255, 251, 255)',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingLeft: 16,
    paddingTop: 24,
    paddingRight: 16,
    paddingBottom: 0,
    backgroundColor: 'rgb(255, 251, 255)',
  },
  explanation: {
    fontSize: 14,
    color: '#424242',
    marginBottom: 24,
    lineHeight: 20,
  },
  divider: {
    marginVertical: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  input: {
    marginBottom: 16,
  },
  button: {
    marginTop: 8,
    padding: 6,
  },
});
