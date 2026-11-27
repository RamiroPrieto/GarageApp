import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';
import { requestPasswordReset, resetPassword } from '../../api/users.api';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input/Input';
import { PasswordInput } from '../../components/PasswordInput/PasswordInput';
import { useDialog } from '../../context/DialogContext';
import { useI18n } from '../../context/I18nContext';
import { RootStackParamList } from '../../navigation/navigation.types';
import { styles } from '../Login/Login.Styles';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation, route }: Props) {
  const { t } = useI18n();
  const { show } = useDialog();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async (action: () => Promise<void>) => {
    try {
      setError('');
      setLoading(true);
      await action();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : t('common.unknownError'));
    } finally {
      setLoading(false);
    }
  };

  const sendCode = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError(t('auth.invalidEmail')); return; }
    void run(async () => {
      await requestPasswordReset(email.trim());
      setStep('code');
    });
  };

  const changePassword = () => {
    if (!/^\d{6}$/.test(code.trim())) { setError(t('passwordReset.invalidCode')); return; }
    if (password.length < 8) { setError(t('auth.passwordMin')); return; }
    void run(async () => {
      await resetPassword(email.trim(), code.trim(), password);
      show(t('passwordReset.title'), t('passwordReset.done'), [{ text: t('common.ok'), onPress: () => navigation.goBack() }]);
    });
  };

  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView contentContainerStyle={[styles.form, { paddingTop: 90 }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>{t('passwordReset.title')}</Text>
      <Text style={[styles.dividerText, { fontSize: 13, marginHorizontal: 0, marginVertical: 18 }]}>{t(step === 'email' ? 'passwordReset.emailInfo' : 'passwordReset.codeInfo')}</Text>
      {step === 'email'
        ? <Input label={t('auth.email')} placeholder={t('auth.emailPlaceholder')} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        : <>
          <Input label={t('passwordReset.code')} placeholder="000000" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          <PasswordInput label={t('passwordReset.newPassword')} placeholder={t('auth.passwordPlaceholder')} value={password} onChangeText={setPassword} />
        </>}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button title={t(step === 'email' ? 'passwordReset.send' : 'passwordReset.change')} loading={loading} onPress={step === 'email' ? sendCode : changePassword} />
      <Pressable style={{ padding: 18 }} onPress={() => step === 'code' ? setStep('email') : navigation.goBack()}><Text style={[styles.dividerText, { textAlign: 'center', fontSize: 13 }]}>{t('passwordReset.back')}</Text></Pressable>
    </ScrollView>
  </KeyboardAvoidingView>;
}
